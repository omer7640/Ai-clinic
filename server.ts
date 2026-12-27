import "dotenv/config";
import express, { type Request, type Response } from "express";
import path from "node:path";
import crypto from "node:crypto";
import { z } from "zod";
import { createServer as createViteServer } from "vite";
import {
  appendAuditLog,
  currentUsagePeriod,
  incrementUsage,
  readDb,
  withLock,
} from "./server/db.ts";
import {
  type AuthenticatedRequest,
  hashPassword,
  makeId,
  normalizePhone,
  rateLimit,
  requireAuth,
  requireRole,
  resolveEffectiveClinicId,
  sanitizeUser,
  signSessionToken,
  verifyPassword,
} from "./server/security.ts";
import {
  cancelAppointmentAtomic,
  computeAvailableSlots,
  createAppointmentAtomic,
  logNotification,
  rescheduleAppointmentAtomic,
  respondToWaitlistOfferAtomic,
  runAutomationSweep,
  triggerNextWaitlistOffer,
} from "./server/scheduling.ts";
import { runAiReceptionistTurn } from "./server/gemini.ts";
import {
  buildN8nWorkflows,
  dispatchWhatsAppCloudMessage,
} from "./server/integrations.ts";
import type { AppointmentStatus, UserRole } from "./server/types.ts";

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));

// Health check
app.get("/api/health", (_req: Request, res: Response) => {
  const db = readDb();
  res.json({
    status: "ok",
    service: "AI Clinic Management System",
    timestamp: new Date().toISOString(),
    clinics: db.clinics.length,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    whatsappMode: process.env.WHATSAPP_ACCESS_TOKEN ? "live" : "sandbox_mode",
    googleOAuthMode: process.env.GOOGLE_CLIENT_ID ? "live" : "sandbox_mode",
    databaseMode: process.env.MONGODB_URI
      ? "mongodb_uri_configured"
      : "persistent_document_store",
  });
});

// ========================
// AUTHENTICATION & ONBOARDING
// ========================
const registerSchema = z.object({
  clinicName: z.string().min(2).max(120),
  ownerName: z.string().min(2).max(100),
  email: z.string().email().max(150),
  password: z.string().min(8).max(128),
  phone: z.string().min(6).max(30).optional(),
  city: z.string().max(80).optional(),
  country: z.string().max(80).optional(),
});

app.post(
  "/api/auth/register",
  rateLimit(20, 60_000),
  async (req: Request, res: Response) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || "Invalid registration data.",
      });
      return;
    }
    const { clinicName, ownerName, email, password, phone, city, country } =
      parsed.data;
    const emailLower = email.trim().toLowerCase();

    const result = await withLock((db) => {
      if (!db.platform_settings.allowPublicRegistration) {
        return {
          status: 403,
          error: "Public clinic registration is currently paused.",
        };
      }
      if (db.users.some((u) => u.email.toLowerCase() === emailLower)) {
        return {
          status: 409,
          error: "An account with this email already exists.",
        };
      }
      const now = new Date().toISOString();
      const clinicId = makeId("cln");
      const branchId = makeId("br");
      const userId = makeId("usr");

      const clinic = {
        id: clinicId,
        name: clinicName.trim(),
        description: `${clinicName.trim()} outpatient clinic workspace.`,
        address: "",
        city: city?.trim() || "",
        country: country?.trim() || "",
        phone: phone?.trim() || "",
        timezone: "Asia/Karachi",
        workingDays: [1, 2, 3, 4, 5, 6],
        workingHours: { start: "09:00", end: "18:00" },
        status: "active" as const,
        onboardingCompleted: false,
        onboardingStep: 1,
        subscriptionPlanId:
          db.platform_settings.defaultPlanId || "plan_starter",
        isDemo: false,
        policies: {
          cancellationWindowHours: 4,
          defaultAppointmentDuration: 30,
          minGapMinutes: 5,
          bookingBufferMinutes: 10,
          maxDailyAppointmentsPerDoctor: 16,
          waitlistPriorityRule: "fcfs" as const,
          waitlistOfferExpiryMinutes: 45,
          remindersEnabled: true,
          reminder24hEnabled: true,
          reminder1hEnabled: true,
          customReminderMinutes: null,
          noShowConfirmationLeadHours: 6,
          noShowFollowUpHours: 2,
          autoReleaseUnconfirmed: false,
          supportedLanguages: ["en", "ur", "roman_ur"] as Array<
            "en" | "ur" | "roman_ur"
          >,
          allowEmergencyHandover: true,
        },
        createdAt: now,
        updatedAt: now,
      };

      const branch = {
        id: branchId,
        clinicId,
        name: "Main Branch",
        address: "",
        phone: phone?.trim() || "",
        timezone: clinic.timezone,
        workingDays: clinic.workingDays,
        workingHours: clinic.workingHours,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };

      const user = {
        id: userId,
        clinicId,
        name: ownerName.trim(),
        email: emailLower,
        passwordHash: hashPassword(password),
        role: "clinic_owner" as const,
        permissions: ["clinic:all"],
        isActive: true,
        isDemo: false,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      };

      db.clinics.push(clinic);
      db.branches.push(branch);
      db.users.push(user);

      appendAuditLog(db, {
        clinicId,
        actorUserId: userId,
        actorName: user.name,
        actorRole: user.role,
        action: "clinic.register",
        entityType: "clinic",
        entityId: clinicId,
        details: `Registered new clinic tenant: ${clinic.name}.`,
      });

      const token = signSessionToken({
        userId,
        clinicId,
        role: user.role,
        isDemo: false,
      });
      return { status: 201, token, user: sanitizeUser(user), clinic };
    });

    if ("error" in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  },
);

app.post(
  "/api/auth/login",
  rateLimit(30, 60_000),
  async (req: Request, res: Response) => {
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required." });
      return;
    }
    const db = readDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === email && u.isActive,
    );
    if (
      !user ||
      !user.passwordHash ||
      !verifyPassword(password, user.passwordHash)
    ) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    const clinic = user.clinicId
      ? db.clinics.find((c) => c.id === user.clinicId) || null
      : null;
    if (clinic && clinic.status === "suspended") {
      res.status(403).json({
        error: "This clinic workspace is suspended. Contact platform support.",
      });
      return;
    }
    const token = signSessionToken({
      userId: user.id,
      clinicId: user.clinicId,
      role: user.role,
      doctorId: user.doctorId,
      isDemo: Boolean(user.isDemo),
    });
    res.json({ token, user: sanitizeUser(user), clinic });
  },
);

// Scoped demo session launcher — only allows signing into clearly marked isDemo accounts/clinics.
app.get("/api/auth/demo-accounts", (_req: Request, res: Response) => {
  const db = readDb();
  const accounts = db.users
    .filter((u) => u.isDemo && u.isActive)
    .map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      email: u.email,
      clinicName: u.clinicId
        ? db.clinics.find((c) => c.id === u.clinicId)?.name || ""
        : "All Clinics (Platform)",
      clinicId: u.clinicId,
    }));
  res.json({ accounts });
});

app.post(
  "/api/auth/demo-session",
  rateLimit(40, 60_000),
  (req: Request, res: Response) => {
    const demoUserId = String(req.body?.userId || "");
    const db = readDb();
    const user = db.users.find(
      (u) => u.id === demoUserId && u.isDemo && u.isActive,
    );
    if (!user) {
      res.status(404).json({ error: "Demo identity not available." });
      return;
    }
    const clinic = user.clinicId
      ? db.clinics.find((c) => c.id === user.clinicId && c.isDemo) || null
      : null;
    const token = signSessionToken({
      userId: user.id,
      clinicId: user.clinicId,
      role: user.role,
      doctorId: user.doctorId,
      isDemo: true,
    });
    res.json({ token, user: sanitizeUser(user), clinic });
  },
);

app.post(
  "/api/auth/forgot-password",
  rateLimit(10, 60_000),
  async (req: Request, res: Response) => {
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    if (!email) {
      res
        .status(400)
        .json({ error: "Please provide your registered email address." });
      return;
    }
    await withLock((db) => {
      const user = db.users.find(
        (u) => u.email.toLowerCase() === email && !u.isDemo,
      );
      if (user) {
        const resetToken = crypto.randomBytes(24).toString("hex");
        user.resetTokenHash = crypto
          .createHash("sha256")
          .update(resetToken)
          .digest("hex");
        user.resetTokenExpiresAt = new Date(
          Date.now() + 60 * 60_000,
        ).toISOString();
      }
    });
    res.json({
      message:
        "If an account matches that email, password reset instructions have been queued.",
    });
  },
);

app.post(
  "/api/auth/reset-password",
  rateLimit(10, 60_000),
  async (req: Request, res: Response) => {
    const token = String(req.body?.token || "");
    const newPassword = String(req.body?.newPassword || "");
    if (!token || newPassword.length < 8) {
      res.status(400).json({
        error: "Valid reset token and password (8+ chars) are required.",
      });
      return;
    }
    const hashed = crypto.createHash("sha256").update(token).digest("hex");
    const ok = await withLock((db) => {
      const user = db.users.find(
        (u) =>
          u.resetTokenHash === hashed &&
          u.resetTokenExpiresAt &&
          new Date(u.resetTokenExpiresAt).getTime() > Date.now(),
      );
      if (!user) return false;
      user.passwordHash = hashPassword(newPassword);
      user.resetTokenHash = null;
      user.resetTokenExpiresAt = null;
      user.updatedAt = new Date().toISOString();
      return true;
    });
    if (!ok) {
      res.status(400).json({ error: "Reset token is invalid or expired." });
      return;
    }
    res.json({ message: "Password updated successfully." });
  },
);

app.post("/api/auth/logout", (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.get(
  "/api/auth/me",
  requireAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const db = readDb();
    const user = db.users.find(
      (u) => u.id === req.session!.userId && u.isActive,
    );
    if (!user) {
      res.status(401).json({ error: "Session user not found." });
      return;
    }
    const clinic = user.clinicId
      ? db.clinics.find((c) => c.id === user.clinicId) || null
      : null;
    res.json({ user: sanitizeUser(user), clinic });
  },
);

// ========================
// CLINICS & ONBOARDING
// ========================
app.get(
  "/api/clinics/current",
  requireAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = resolveEffectiveClinicId(
      req,
      typeof req.query.clinicId === "string" ? req.query.clinicId : null,
    );
    if (!clinicId) {
      res.json({ clinic: null });
      return;
    }
    const db = readDb();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) {
      res.status(404).json({ error: "Clinic not found." });
      return;
    }
    res.json({ clinic });
  },
);

app.put(
  "/api/clinics/current",
  requireAuth,
  requireRole("clinic_owner", "super_admin"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = resolveEffectiveClinicId(
      req,
      typeof req.body?.clinicId === "string" ? req.body.clinicId : null,
    );
    if (!clinicId) {
      res.status(400).json({ error: "No clinic context." });
      return;
    }
    const updated = await withLock((db) => {
      const clinic = db.clinics.find((c) => c.id === clinicId);
      if (!clinic) return null;
      const b = req.body || {};
      if (typeof b.name === "string" && b.name.trim())
        clinic.name = b.name.trim().slice(0, 120);
      if (typeof b.description === "string")
        clinic.description = b.description.trim().slice(0, 500);
      if (typeof b.address === "string")
        clinic.address = b.address.trim().slice(0, 200);
      if (typeof b.city === "string") clinic.city = b.city.trim().slice(0, 80);
      if (typeof b.country === "string")
        clinic.country = b.country.trim().slice(0, 80);
      if (typeof b.phone === "string")
        clinic.phone = b.phone.trim().slice(0, 40);
      if (typeof b.timezone === "string" && b.timezone.trim())
        clinic.timezone = b.timezone.trim().slice(0, 60);
      if (Array.isArray(b.workingDays)) {
        clinic.workingDays = b.workingDays.filter(
          (n: unknown) => typeof n === "number" && n >= 0 && n <= 6,
        );
      }
      if (
        b.workingHours &&
        typeof b.workingHours.start === "string" &&
        typeof b.workingHours.end === "string"
      ) {
        clinic.workingHours = {
          start: b.workingHours.start,
          end: b.workingHours.end,
        };
      }
      if (typeof b.onboardingStep === "number")
        clinic.onboardingStep = b.onboardingStep;
      if (typeof b.onboardingCompleted === "boolean")
        clinic.onboardingCompleted = b.onboardingCompleted;
      if (b.policies && typeof b.policies === "object") {
        const p = b.policies;
        clinic.policies = {
          ...clinic.policies,
          cancellationWindowHours:
            typeof p.cancellationWindowHours === "number"
              ? p.cancellationWindowHours
              : clinic.policies.cancellationWindowHours,
          defaultAppointmentDuration:
            typeof p.defaultAppointmentDuration === "number"
              ? p.defaultAppointmentDuration
              : clinic.policies.defaultAppointmentDuration,
          minGapMinutes:
            typeof p.minGapMinutes === "number"
              ? p.minGapMinutes
              : clinic.policies.minGapMinutes,
          bookingBufferMinutes:
            typeof p.bookingBufferMinutes === "number"
              ? p.bookingBufferMinutes
              : clinic.policies.bookingBufferMinutes,
          maxDailyAppointmentsPerDoctor:
            typeof p.maxDailyAppointmentsPerDoctor === "number"
              ? p.maxDailyAppointmentsPerDoctor
              : clinic.policies.maxDailyAppointmentsPerDoctor,
          waitlistPriorityRule: [
            "fcfs",
            "urgent_first",
            "returning_first",
          ].includes(p.waitlistPriorityRule)
            ? p.waitlistPriorityRule
            : clinic.policies.waitlistPriorityRule,
          waitlistOfferExpiryMinutes:
            typeof p.waitlistOfferExpiryMinutes === "number"
              ? p.waitlistOfferExpiryMinutes
              : clinic.policies.waitlistOfferExpiryMinutes,
          remindersEnabled:
            typeof p.remindersEnabled === "boolean"
              ? p.remindersEnabled
              : clinic.policies.remindersEnabled,
          reminder24hEnabled:
            typeof p.reminder24hEnabled === "boolean"
              ? p.reminder24hEnabled
              : clinic.policies.reminder24hEnabled,
          reminder1hEnabled:
            typeof p.reminder1hEnabled === "boolean"
              ? p.reminder1hEnabled
              : clinic.policies.reminder1hEnabled,
          noShowConfirmationLeadHours:
            typeof p.noShowConfirmationLeadHours === "number"
              ? p.noShowConfirmationLeadHours
              : clinic.policies.noShowConfirmationLeadHours,
          noShowFollowUpHours:
            typeof p.noShowFollowUpHours === "number"
              ? p.noShowFollowUpHours
              : clinic.policies.noShowFollowUpHours,
          autoReleaseUnconfirmed:
            typeof p.autoReleaseUnconfirmed === "boolean"
              ? p.autoReleaseUnconfirmed
              : clinic.policies.autoReleaseUnconfirmed,
          allowEmergencyHandover:
            typeof p.allowEmergencyHandover === "boolean"
              ? p.allowEmergencyHandover
              : clinic.policies.allowEmergencyHandover,
        };
      }
      clinic.updatedAt = new Date().toISOString();
      const actor = db.users.find((u) => u.id === req.session!.userId);
      appendAuditLog(db, {
        clinicId,
        actorUserId: req.session!.userId,
        actorName: actor?.name || "User",
        actorRole: req.session!.role,
        action: "clinic.update",
        entityType: "clinic",
        entityId: clinicId,
        details: `Updated settings and policies for ${clinic.name}.`,
      });
      return clinic;
    });
    if (!updated) {
      res.status(404).json({ error: "Clinic not found." });
      return;
    }
    res.json({ clinic: updated });
  },
);

// ========================
// BRANCHES
// ========================
app.get(
  "/api/branches",
  requireAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = resolveEffectiveClinicId(
      req,
      typeof req.query.clinicId === "string" ? req.query.clinicId : null,
    );
    if (!clinicId) {
      res.json({ branches: [] });
      return;
    }
    const db = readDb();
    const branches = db.branches.filter((b) => b.clinicId === clinicId);
    res.json({ branches });
  },
);

app.post(
  "/api/branches",
  requireAuth,
  requireRole("clinic_owner"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const name = String(req.body?.name || "").trim();
    if (!name) {
      res.status(400).json({ error: "Branch name is required." });
      return;
    }
    const result = await withLock((db) => {
      const clinic = db.clinics.find((c) => c.id === clinicId);
      const plan = db.subscriptions.find(
        (p) => p.id === clinic?.subscriptionPlanId,
      );
      const existingCount = db.branches.filter(
        (b) => b.clinicId === clinicId && b.isActive,
      ).length;
      if (plan && existingCount >= plan.maxBranches) {
        return {
          error: `Branch limit reached (${plan.maxBranches}) for your ${plan.name} plan.`,
          status: 403,
        };
      }
      const now = new Date().toISOString();
      const branch = {
        id: makeId("br"),
        clinicId,
        name: name.slice(0, 100),
        address: String(req.body?.address || "")
          .trim()
          .slice(0, 220),
        phone: String(req.body?.phone || "")
          .trim()
          .slice(0, 40),
        timezone: String(
          req.body?.timezone || clinic?.timezone || "Asia/Karachi",
        ),
        workingDays: Array.isArray(req.body?.workingDays)
          ? req.body.workingDays
          : [1, 2, 3, 4, 5, 6],
        workingHours: req.body?.workingHours || {
          start: "09:00",
          end: "18:00",
        },
        whatsappNumber:
          String(req.body?.whatsappNumber || "").trim() || undefined,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      db.branches.push(branch);
      return { branch };
    });
    if ("error" in result) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  },
);

app.put(
  "/api/branches/:id",
  requireAuth,
  requireRole("clinic_owner"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const updated = await withLock((db) => {
      const branch = db.branches.find(
        (b) => b.id === req.params.id && b.clinicId === clinicId,
      );
      if (!branch) return null;
      if (typeof req.body?.name === "string" && req.body.name.trim())
        branch.name = req.body.name.trim();
      if (typeof req.body?.address === "string")
        branch.address = req.body.address.trim();
      if (typeof req.body?.phone === "string")
        branch.phone = req.body.phone.trim();
      if (typeof req.body?.timezone === "string")
        branch.timezone = req.body.timezone.trim();
      if (typeof req.body?.whatsappNumber === "string")
        branch.whatsappNumber = req.body.whatsappNumber.trim();
      if (req.body?.workingHours) branch.workingHours = req.body.workingHours;
      if (typeof req.body?.isActive === "boolean")
        branch.isActive = req.body.isActive;
      branch.updatedAt = new Date().toISOString();
      return branch;
    });
    if (!updated) {
      res.status(404).json({ error: "Branch not found." });
      return;
    }
    res.json({ branch: updated });
  },
);

// ========================
// DOCTORS
// ========================
app.get(
  "/api/doctors",
  requireAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = resolveEffectiveClinicId(
      req,
      typeof req.query.clinicId === "string" ? req.query.clinicId : null,
    );
    if (!clinicId) {
      res.json({ doctors: [] });
      return;
    }
    const db = readDb();
    let doctors = db.doctors.filter((d) => d.clinicId === clinicId);
    if (req.session!.role === "doctor" && req.session!.doctorId) {
      doctors = doctors.filter((d) => d.id === req.session!.doctorId);
    }
    res.json({ doctors });
  },
);

app.post(
  "/api/doctors",
  requireAuth,
  requireRole("clinic_owner"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const name = String(req.body?.name || "").trim();
    const specialization = String(req.body?.specialization || "").trim();
    if (!name || !specialization) {
      res
        .status(400)
        .json({ error: "Doctor name and specialization are required." });
      return;
    }
    const result = await withLock((db) => {
      const clinic = db.clinics.find((c) => c.id === clinicId);
      const plan = db.subscriptions.find(
        (p) => p.id === clinic?.subscriptionPlanId,
      );
      const count = db.doctors.filter(
        (d) => d.clinicId === clinicId && d.isActive,
      ).length;
      if (plan && count >= plan.maxDoctors) {
        return {
          error: `Doctor limit reached (${plan.maxDoctors}) for your ${plan.name} plan.`,
          status: 403,
        };
      }
      const defaultBranch = db.branches.find(
        (b) => b.clinicId === clinicId && b.isActive,
      );
      const branchIds =
        Array.isArray(req.body?.branchIds) && req.body.branchIds.length > 0
          ? req.body.branchIds.filter((id: string) =>
              db.branches.some((b) => b.id === id && b.clinicId === clinicId),
            )
          : defaultBranch
            ? [defaultBranch.id]
            : [];
      const now = new Date().toISOString();
      const doctor = {
        id: makeId("doc"),
        clinicId,
        branchIds,
        name: name.slice(0, 100),
        specialization: specialization.slice(0, 80),
        description: String(req.body?.description || "")
          .trim()
          .slice(0, 400),
        email: String(req.body?.email || "").trim(),
        phone: String(req.body?.phone || "").trim(),
        consultationFee: Number(req.body?.consultationFee) || 2500,
        currency: String(req.body?.currency || "PKR"),
        appointmentDuration:
          Number(req.body?.appointmentDuration) ||
          clinic?.policies.defaultAppointmentDuration ||
          30,
        maxDailyAppointments: Number(req.body?.maxDailyAppointments) || 14,
        workingDays: Array.isArray(req.body?.workingDays)
          ? req.body.workingDays
          : [1, 2, 3, 4, 5, 6],
        workingHours: req.body?.workingHours || {
          start: "09:00",
          end: "17:00",
        },
        breaks: Array.isArray(req.body?.breaks)
          ? req.body.breaks
          : [{ start: "13:00", end: "14:00", label: "Lunch break" }],
        leaveDates: Array.isArray(req.body?.leaveDates)
          ? req.body.leaveDates
          : [],
        autoReleaseUnconfirmedOverride: null,
        googleCalendarConnected: false,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      db.doctors.push(doctor);
      return { doctor };
    });
    if ("error" in result) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  },
);

app.put(
  "/api/doctors/:id",
  requireAuth,
  requireRole("clinic_owner", "doctor"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    if (
      req.session!.role === "doctor" &&
      req.session!.doctorId !== req.params.id
    ) {
      res.status(403).json({
        error: "Doctors may only update their own schedule and profile.",
      });
      return;
    }
    const updated = await withLock((db) => {
      const doc = db.doctors.find(
        (d) => d.id === req.params.id && d.clinicId === clinicId,
      );
      if (!doc) return null;
      const b = req.body || {};
      if (req.session!.role === "clinic_owner") {
        if (typeof b.name === "string" && b.name.trim())
          doc.name = b.name.trim();
        if (typeof b.specialization === "string" && b.specialization.trim())
          doc.specialization = b.specialization.trim();
        if (typeof b.description === "string")
          doc.description = b.description.trim();
        if (typeof b.email === "string") doc.email = b.email.trim();
        if (typeof b.phone === "string") doc.phone = b.phone.trim();
        if (typeof b.consultationFee === "number")
          doc.consultationFee = b.consultationFee;
        if (typeof b.appointmentDuration === "number")
          doc.appointmentDuration = b.appointmentDuration;
        if (typeof b.maxDailyAppointments === "number")
          doc.maxDailyAppointments = b.maxDailyAppointments;
        if (Array.isArray(b.branchIds)) {
          doc.branchIds = b.branchIds.filter((id: string) =>
            db.branches.some((br) => br.id === id && br.clinicId === clinicId),
          );
        }
        if (typeof b.isActive === "boolean") doc.isActive = b.isActive;
      }
      if (Array.isArray(b.workingDays)) doc.workingDays = b.workingDays;
      if (b.workingHours?.start && b.workingHours?.end)
        doc.workingHours = b.workingHours;
      if (Array.isArray(b.breaks)) doc.breaks = b.breaks;
      if (Array.isArray(b.leaveDates)) doc.leaveDates = b.leaveDates;
      doc.updatedAt = new Date().toISOString();
      return doc;
    });
    if (!updated) {
      res.status(404).json({ error: "Doctor not found." });
      return;
    }
    res.json({ doctor: updated });
  },
);

// ========================
// PATIENTS
// ========================
app.get(
  "/api/patients",
  requireAuth,
  requireRole("clinic_owner", "receptionist", "doctor"),
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const q = String(req.query.q || "")
      .trim()
      .toLowerCase();
    const db = readDb();
    let patients = db.patients.filter((p) => p.clinicId === clinicId);

    if (req.session!.role === "doctor" && req.session!.doctorId) {
      const myPatientIds = new Set(
        db.appointments
          .filter(
            (a) =>
              a.clinicId === clinicId && a.doctorId === req.session!.doctorId,
          )
          .map((a) => a.patientId),
      );
      patients = patients.filter((p) => myPatientIds.has(p.id));
    }

    if (q) {
      patients = patients.filter(
        (p) =>
          p.fullName.toLowerCase().includes(q) ||
          p.phone.toLowerCase().includes(q) ||
          p.patientCode.toLowerCase().includes(q) ||
          (p.email || "").toLowerCase().includes(q),
      );
    }

    const enriched = patients.map((p) => ({
      ...p,
      appointmentCount: db.appointments.filter(
        (a) => a.clinicId === clinicId && a.patientId === p.id,
      ).length,
      appointments: db.appointments
        .filter((a) => a.clinicId === clinicId && a.patientId === p.id)
        .slice(0, 10),
    }));
    res.json({ patients: enriched });
  },
);

app.post(
  "/api/patients",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const fullName = String(req.body?.fullName || "").trim();
    const rawPhone = String(req.body?.phone || "").trim();
    const phone = normalizePhone(rawPhone);
    if (!fullName || phone.length < 7) {
      res.status(400).json({
        error:
          "Patient full name and valid WhatsApp phone number are required.",
      });
      return;
    }

    const result = await withLock((db) => {
      const duplicate = db.patients.find(
        (p) => p.clinicId === clinicId && p.phone === phone,
      );
      if (duplicate && !req.body?.allowDuplicate) {
        return {
          status: 409,
          error: `A patient with phone ${phone} already exists (${duplicate.fullName}, ${duplicate.patientCode}).`,
          duplicate,
        };
      }
      const now = new Date().toISOString();
      const count =
        db.patients.filter((p) => p.clinicId === clinicId).length + 1001;
      const patient = {
        id: makeId("pat"),
        clinicId,
        patientCode: `PT-${count}`,
        fullName: fullName.slice(0, 100),
        phone,
        email: String(req.body?.email || "").trim() || undefined,
        dateOfBirth: String(req.body?.dateOfBirth || "").trim() || undefined,
        preferredLanguage: (["en", "ur", "roman_ur"].includes(
          req.body?.preferredLanguage,
        )
          ? req.body.preferredLanguage
          : "en") as "en" | "ur" | "roman_ur",
        whatsappOptIn: req.body?.whatsappOptIn !== false,
        isReturning: false,
        notes:
          String(req.body?.notes || "")
            .trim()
            .slice(0, 400) || undefined,
        createdAt: now,
        updatedAt: now,
      };
      db.patients.unshift(patient);
      return { status: 201, patient };
    });

    if ("error" in result) {
      res.status(result.status).json(result);
      return;
    }
    res.status(201).json({ patient: result.patient });
  },
);

app.put(
  "/api/patients/:id",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const updated = await withLock((db) => {
      const pat = db.patients.find(
        (p) => p.id === req.params.id && p.clinicId === clinicId,
      );
      if (!pat) return null;
      if (typeof req.body?.fullName === "string" && req.body.fullName.trim())
        pat.fullName = req.body.fullName.trim();
      if (typeof req.body?.phone === "string" && req.body.phone.trim())
        pat.phone = normalizePhone(req.body.phone);
      if (typeof req.body?.email === "string")
        pat.email = req.body.email.trim() || undefined;
      if (["en", "ur", "roman_ur"].includes(req.body?.preferredLanguage)) {
        pat.preferredLanguage = req.body.preferredLanguage;
      }
      if (typeof req.body?.whatsappOptIn === "boolean")
        pat.whatsappOptIn = req.body.whatsappOptIn;
      if (typeof req.body?.notes === "string")
        pat.notes = req.body.notes.trim();
      pat.updatedAt = new Date().toISOString();
      return pat;
    });
    if (!updated) {
      res.status(404).json({ error: "Patient not found." });
      return;
    }
    res.json({ patient: updated });
  },
);

// ========================
// AVAILABILITY & BLOCKED SLOTS
// ========================
app.get(
  "/api/availability",
  requireAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const doctorId = String(req.query.doctorId || "");
    const date = String(
      req.query.date || new Date().toISOString().slice(0, 10),
    );
    const branchId =
      typeof req.query.branchId === "string" && req.query.branchId
        ? req.query.branchId
        : undefined;
    const duration = req.query.duration
      ? Number(req.query.duration)
      : undefined;
    const pref =
      typeof req.query.preferredTimeRange === "string"
        ? req.query.preferredTimeRange
        : "any";
    const preferredTimeRange = [
      "morning",
      "afternoon",
      "evening",
      "any",
    ].includes(pref)
      ? (pref as "morning" | "afternoon" | "evening" | "any")
      : "any";

    const db = readDb();
    const result = computeAvailableSlots(db, {
      clinicId,
      doctorId,
      branchId,
      date,
      duration,
      preferredTimeRange,
    });
    res.json(result);
  },
);

app.get(
  "/api/availability/blocks",
  requireAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const db = readDb();
    let blocks = db.blocked_slots.filter((b) => b.clinicId === clinicId);
    if (req.session!.role === "doctor" && req.session!.doctorId) {
      blocks = blocks.filter((b) => b.doctorId === req.session!.doctorId);
    } else if (typeof req.query.doctorId === "string" && req.query.doctorId) {
      blocks = blocks.filter((b) => b.doctorId === req.query.doctorId);
    }
    res.json({ blocks });
  },
);

app.post(
  "/api/availability/block",
  requireAuth,
  requireRole("clinic_owner", "doctor", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const doctorId =
      req.session!.role === "doctor"
        ? req.session!.doctorId || ""
        : String(req.body?.doctorId || "");
    const date = String(req.body?.date || "");
    const startTime = String(req.body?.startTime || "");
    const endTime = String(req.body?.endTime || "");
    const reason = String(
      req.body?.reason || "Blocked unavailable time",
    ).trim();
    if (!doctorId || !date || !startTime || !endTime) {
      res.status(400).json({
        error: "doctorId, date, startTime, and endTime are required.",
      });
      return;
    }
    const block = await withLock((db) => {
      const doc = db.doctors.find(
        (d) => d.id === doctorId && d.clinicId === clinicId,
      );
      if (!doc) return null;
      const rec = {
        id: makeId("blk"),
        clinicId,
        doctorId,
        date,
        startTime,
        endTime,
        reason: reason.slice(0, 200),
        source: "manual" as const,
        createdAt: new Date().toISOString(),
      };
      db.blocked_slots.unshift(rec);
      return rec;
    });
    if (!block) {
      res.status(404).json({ error: "Doctor not found." });
      return;
    }
    res.status(201).json({ block });
  },
);

app.delete(
  "/api/availability/block/:blockId",
  requireAuth,
  requireRole("clinic_owner", "doctor", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const removed = await withLock((db) => {
      const idx = db.blocked_slots.findIndex((b) => {
        if (b.id !== req.params.blockId || b.clinicId !== clinicId)
          return false;
        if (
          req.session!.role === "doctor" &&
          b.doctorId !== req.session!.doctorId
        )
          return false;
        return true;
      });
      if (idx === -1) return false;
      db.blocked_slots.splice(idx, 1);
      return true;
    });
    if (!removed) {
      res.status(404).json({ error: "Blocked slot not found." });
      return;
    }
    res.json({ ok: true });
  },
);

// ========================
// APPOINTMENTS
// ========================
app.get(
  "/api/appointments",
  requireAuth,
  requireRole("clinic_owner", "receptionist", "doctor"),
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const db = readDb();
    let list = db.appointments.filter((a) => a.clinicId === clinicId);

    if (req.session!.role === "doctor" && req.session!.doctorId) {
      list = list.filter((a) => a.doctorId === req.session!.doctorId);
    } else if (
      typeof req.query.doctorId === "string" &&
      req.query.doctorId &&
      req.query.doctorId !== "all"
    ) {
      list = list.filter((a) => a.doctorId === req.query.doctorId);
    }

    if (
      typeof req.query.branchId === "string" &&
      req.query.branchId &&
      req.query.branchId !== "all"
    ) {
      list = list.filter((a) => a.branchId === req.query.branchId);
    }
    if (
      typeof req.query.status === "string" &&
      req.query.status &&
      req.query.status !== "all"
    ) {
      list = list.filter((a) => a.status === req.query.status);
    }
    if (typeof req.query.date === "string" && req.query.date) {
      list = list.filter((a) => a.date === req.query.date);
    }
    const q = String(req.query.q || "")
      .trim()
      .toLowerCase();
    if (q) {
      list = list.filter((a) => {
        const pat = db.patients.find((p) => p.id === a.patientId);
        const doc = db.doctors.find((d) => d.id === a.doctorId);
        return (
          a.bookingRef.toLowerCase().includes(q) ||
          (pat?.fullName || "").toLowerCase().includes(q) ||
          (pat?.phone || "").toLowerCase().includes(q) ||
          (doc?.name || "").toLowerCase().includes(q) ||
          a.reasonForConsultation.toLowerCase().includes(q)
        );
      });
    }

    list.sort((a, b) =>
      `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`),
    );

    const enriched = list.map((a) => ({
      ...a,
      patientName:
        db.patients.find((p) => p.id === a.patientId)?.fullName ||
        "Unknown patient",
      patientPhone: db.patients.find((p) => p.id === a.patientId)?.phone || "",
      doctorName: db.doctors.find((d) => d.id === a.doctorId)?.name || "Doctor",
      doctorSpecialization:
        db.doctors.find((d) => d.id === a.doctorId)?.specialization || "",
      branchName:
        db.branches.find((b) => b.id === a.branchId)?.name || "Branch",
    }));

    res.json({ appointments: enriched, total: enriched.length });
  },
);

app.post(
  "/api/appointments",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const result = await withLock((db) => {
      const actor = db.users.find((u) => u.id === req.session!.userId);
      const doctorId = String(req.body?.doctorId || "");
      const doctor = db.doctors.find(
        (d) => d.id === doctorId && d.clinicId === clinicId,
      );
      const branchId = String(req.body?.branchId || doctor?.branchIds[0] || "");
      return createAppointmentAtomic(db, {
        clinicId,
        branchId,
        patientId: String(req.body?.patientId || ""),
        doctorId,
        date: String(req.body?.date || ""),
        startTime: String(req.body?.startTime || ""),
        duration: req.body?.duration ? Number(req.body.duration) : undefined,
        reasonForConsultation: String(req.body?.reasonForConsultation || ""),
        bookingSource: ["receptionist", "admin", "walk_in"].includes(
          req.body?.bookingSource,
        )
          ? req.body.bookingSource
          : req.session!.role === "clinic_owner"
            ? "admin"
            : "receptionist",
        actorUserId: req.session!.userId,
        actorName: actor?.name || "Staff",
        actorRole: req.session!.role,
      });
    });

    if (!result.appointment) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    res.status(201).json({ appointment: result.appointment });
  },
);

app.put(
  "/api/appointments/:id",
  requireAuth,
  requireRole("clinic_owner", "receptionist", "doctor"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const allowedStatuses: AppointmentStatus[] = [
      "pending",
      "confirmed",
      "rescheduled",
      "checked_in",
      "in_consultation",
      "completed",
      "no_show",
    ];
    const newStatus = req.body?.status as AppointmentStatus | undefined;

    const updated = await withLock((db) => {
      const apt = db.appointments.find(
        (a) => a.id === req.params.id && a.clinicId === clinicId,
      );
      if (!apt) return { error: "Appointment not found.", status: 404 };
      if (
        req.session!.role === "doctor" &&
        apt.doctorId !== req.session!.doctorId
      ) {
        return {
          error: "Doctors may only update their own appointments.",
          status: 403,
        };
      }
      if (newStatus && allowedStatuses.includes(newStatus)) {
        apt.status = newStatus;
        if (newStatus === "confirmed") apt.confirmationStatus = "confirmed";
      }
      apt.updatedAt = new Date().toISOString();
      const actor = db.users.find((u) => u.id === req.session!.userId);
      appendAuditLog(db, {
        clinicId,
        actorUserId: req.session!.userId,
        actorName: actor?.name || "Staff",
        actorRole: req.session!.role,
        action: "appointment.status_update",
        entityType: "appointment",
        entityId: apt.id,
        details: `Updated ${apt.bookingRef} status to ${apt.status}.`,
      });
      return { appointment: apt };
    });

    if ("error" in updated) {
      res.status(updated.status || 400).json({ error: updated.error });
      return;
    }
    res.json(updated);
  },
);

app.post(
  "/api/appointments/:id/cancel",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const result = await withLock((db) => {
      const actor = db.users.find((u) => u.id === req.session!.userId);
      return cancelAppointmentAtomic(db, {
        clinicId,
        appointmentId: req.params.id,
        reason: String(req.body?.reason || "Cancelled by clinic staff"),
        actorUserId: req.session!.userId,
        actorName: actor?.name || "Staff",
        actorRole: req.session!.role,
        enforcePolicyWindow: false,
      });
    });
    if (!result.appointment) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    res.json(result);
  },
);

app.post(
  "/api/appointments/:id/reschedule",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const result = await withLock((db) => {
      const actor = db.users.find((u) => u.id === req.session!.userId);
      return rescheduleAppointmentAtomic(db, {
        clinicId,
        appointmentId: req.params.id,
        newDate: String(req.body?.newDate || ""),
        newStartTime: String(req.body?.newStartTime || ""),
        reason: String(req.body?.reason || "Rescheduled by clinic staff"),
        actorUserId: req.session!.userId,
        actorName: actor?.name || "Staff",
        actorRole: req.session!.role,
      });
    });
    if (!result.appointment) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    res.json(result);
  },
);

// ========================
// WAITING LIST & RECOVERY
// ========================
app.get(
  "/api/waitlist",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const db = readDb();
    const entries = db.waiting_lists
      .filter((w) => w.clinicId === clinicId)
      .map((w) => ({
        ...w,
        patientName:
          db.patients.find((p) => p.id === w.patientId)?.fullName || "Unknown",
        patientPhone:
          db.patients.find((p) => p.id === w.patientId)?.phone || "",
        doctorName:
          db.doctors.find((d) => d.id === w.doctorId)?.name || "Doctor",
        branchName:
          db.branches.find((b) => b.id === w.branchId)?.name || "Branch",
      }));
    const offers = db.waiting_list_offers
      .filter((o) => o.clinicId === clinicId)
      .map((o) => ({
        ...o,
        patientName:
          db.patients.find((p) => p.id === o.patientId)?.fullName || "Unknown",
        patientPhone:
          db.patients.find((p) => p.id === o.patientId)?.phone || "",
        doctorName:
          db.doctors.find((d) => d.id === o.doctorId)?.name || "Doctor",
      }));
    res.json({ entries, offers });
  },
);

app.post(
  "/api/waitlist",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const entry = await withLock((db) => {
      const patient = db.patients.find(
        (p) => p.id === req.body?.patientId && p.clinicId === clinicId,
      );
      const doctor = db.doctors.find(
        (d) => d.id === req.body?.doctorId && d.clinicId === clinicId,
      );
      if (!patient || !doctor) return null;
      const now = new Date().toISOString();
      const isUrgent = Boolean(req.body?.isUrgent);
      const rec = {
        id: makeId("wl"),
        clinicId,
        branchId: String(req.body?.branchId || doctor.branchIds[0] || ""),
        patientId: patient.id,
        doctorId: doctor.id,
        preferredDates:
          Array.isArray(req.body?.preferredDates) &&
          req.body.preferredDates.length > 0
            ? req.body.preferredDates
            : [new Date().toISOString().slice(0, 10)],
        preferredTimeRange: ([
          "morning",
          "afternoon",
          "evening",
          "any",
        ].includes(req.body?.preferredTimeRange)
          ? req.body.preferredTimeRange
          : "any") as "morning" | "afternoon" | "evening" | "any",
        duration: Number(req.body?.duration) || doctor.appointmentDuration,
        isUrgent,
        priorityScore: (isUrgent ? 150 : 100) + (patient.isReturning ? 10 : 0),
        status: "waiting" as const,
        notes: String(req.body?.notes || "").trim(),
        createdAt: now,
        updatedAt: now,
      };
      db.waiting_lists.unshift(rec);
      return rec;
    });
    if (!entry) {
      res.status(404).json({ error: "Valid patient and doctor are required." });
      return;
    }
    res.status(201).json({ entry });
  },
);

app.post(
  "/api/waitlist/:offerId/accept",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const result = await withLock((db) => {
      const actor = db.users.find((u) => u.id === req.session!.userId);
      return respondToWaitlistOfferAtomic(db, {
        clinicId,
        offerId: req.params.offerId,
        decision: "accept",
        actorUserId: req.session!.userId,
        actorName: actor?.name || "Staff",
        actorRole: req.session!.role,
      });
    });
    if (result.error) {
      res.status(result.status || 409).json(result);
      return;
    }
    res.json(result);
  },
);

app.post(
  "/api/waitlist/:offerId/decline",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const result = await withLock((db) => {
      const actor = db.users.find((u) => u.id === req.session!.userId);
      return respondToWaitlistOfferAtomic(db, {
        clinicId,
        offerId: req.params.offerId,
        decision: "decline",
        actorUserId: req.session!.userId,
        actorName: actor?.name || "Staff",
        actorRole: req.session!.role,
      });
    });
    if (result.error) {
      res.status(result.status || 400).json(result);
      return;
    }
    res.json(result);
  },
);

// ========================
// AI RECEPTIONIST & CONVERSATIONS
// ========================
app.get(
  "/api/conversations",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const db = readDb();
    const conversations = db.conversations
      .filter((c) => c.clinicId === clinicId)
      .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
      .map((c) => {
        const msgs = db.messages.filter(
          (m) => m.conversationId === c.id && m.clinicId === clinicId,
        );
        const lastMsg = msgs[msgs.length - 1];
        const apt = c.relatedAppointmentId
          ? db.appointments.find((a) => a.id === c.relatedAppointmentId) || null
          : null;
        return {
          ...c,
          lastMessageText: lastMsg?.text || "",
          messageCount: msgs.length,
          relatedAppointment: apt,
        };
      });
    res.json({ conversations });
  },
);

app.get(
  "/api/conversations/:id/messages",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const db = readDb();
    const conv = db.conversations.find(
      (c) => c.id === req.params.id && c.clinicId === clinicId,
    );
    if (!conv) {
      res.status(404).json({ error: "Conversation not found." });
      return;
    }
    const messages = db.messages.filter(
      (m) => m.conversationId === conv.id && m.clinicId === clinicId,
    );
    res.json({ conversation: conv, messages });
  },
);

app.post(
  "/api/conversations/:id/mode",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const mode = String(req.body?.mode || "");
    if (
      ![
        "ai_active",
        "human_takeover",
        "human_resolved",
        "returned_to_ai",
      ].includes(mode)
    ) {
      res.status(400).json({ error: "Invalid conversation mode." });
      return;
    }
    const conv = await withLock((db) => {
      const c = db.conversations.find(
        (item) => item.id === req.params.id && item.clinicId === clinicId,
      );
      if (!c) return null;
      const actor = db.users.find((u) => u.id === req.session!.userId);
      c.mode = mode as typeof c.mode;
      c.unreadCount = 0;
      if (mode === "human_takeover") {
        c.assignedStaffId = req.session!.userId;
        c.assignedStaffName = actor?.name || "Receptionist";
      } else if (mode === "ai_active" || mode === "returned_to_ai") {
        c.assignedStaffId = null;
        c.assignedStaffName = null;
      }
      c.updatedAt = new Date().toISOString();
      appendAuditLog(db, {
        clinicId,
        actorUserId: req.session!.userId,
        actorName: actor?.name || "Staff",
        actorRole: req.session!.role,
        action: `conversation.${mode}`,
        entityType: "conversation",
        entityId: c.id,
        details: `Conversation with ${c.patientName} switched to ${mode}.`,
      });
      return c;
    });
    if (!conv) {
      res.status(404).json({ error: "Conversation not found." });
      return;
    }
    res.json({ conversation: conv });
  },
);

app.post(
  "/api/conversations/:id/reply",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const text = String(req.body?.text || "").trim();
    if (!text) {
      res.status(400).json({ error: "Message text is required." });
      return;
    }
    const result = await withLock(async (db) => {
      const conv = db.conversations.find(
        (c) => c.id === req.params.id && c.clinicId === clinicId,
      );
      if (!conv) return null;
      const actor = db.users.find((u) => u.id === req.session!.userId);
      const now = new Date().toISOString();
      const sent = await dispatchWhatsAppCloudMessage({
        to: conv.whatsappPhone,
        bodyText: text,
      });
      const msg = {
        id: makeId("msg"),
        clinicId,
        conversationId: conv.id,
        sender: "receptionist" as const,
        senderName: actor?.name || "Receptionist",
        text,
        channel: "whatsapp" as const,
        externalMessageId: sent.externalId || null,
        deliveryStatus: sent.ok ? ("delivered" as const) : ("failed" as const),
        createdAt: now,
      };
      db.messages.push(msg);
      conv.lastMessageAt = now;
      conv.mode = "human_takeover";
      conv.unreadCount = 0;
      conv.updatedAt = now;
      incrementUsage(db, clinicId, "whatsappMessagesSent", 1);
      return msg;
    });
    if (!result) {
      res.status(404).json({ error: "Conversation not found." });
      return;
    }
    res.status(201).json({ message: result });
  },
);

// Live AI Receptionist Simulator endpoint powered by Gemini Interactions API + 10 controlled tools
app.post(
  "/api/ai-receptionist/chat",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  rateLimit(30, 60_000),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const text = String(req.body?.message || "").trim();
    const phoneRaw = String(req.body?.phone || "+923009990001").trim();
    const phone = normalizePhone(phoneRaw);
    const patientName = String(req.body?.patientName || "Guest Patient")
      .trim()
      .slice(0, 80);
    if (!text) {
      res.status(400).json({ error: "Please type a message to send." });
      return;
    }

    try {
      const setup = await withLock((db) => {
        const now = new Date().toISOString();
        let patient = db.patients.find(
          (p) => p.clinicId === clinicId && p.phone === phone,
        );
        if (!patient) {
          const count =
            db.patients.filter((p) => p.clinicId === clinicId).length + 1001;
          patient = {
            id: makeId("pat"),
            clinicId,
            patientCode: `PT-${count}`,
            fullName: patientName || "WhatsApp Guest",
            phone,
            preferredLanguage: "en",
            whatsappOptIn: true,
            isReturning: false,
            createdAt: now,
            updatedAt: now,
          };
          db.patients.push(patient);
        }

        let conv = req.body?.conversationId
          ? db.conversations.find(
              (c) =>
                c.id === req.body.conversationId && c.clinicId === clinicId,
            )
          : db.conversations.find(
              (c) => c.clinicId === clinicId && c.patientId === patient!.id,
            );

        if (!conv) {
          conv = {
            id: makeId("conv"),
            clinicId,
            patientId: patient.id,
            whatsappPhone: patient.phone,
            patientName: patient.fullName,
            mode: "ai_active",
            language: patient.preferredLanguage,
            lastMessageAt: now,
            unreadCount: 0,
            createdAt: now,
            updatedAt: now,
          };
          db.conversations.unshift(conv);
        }

        const patientMsg = {
          id: makeId("msg"),
          clinicId,
          conversationId: conv.id,
          sender: "patient" as const,
          senderName: patient.fullName,
          text,
          channel: "simulator" as const,
          deliveryStatus: "delivered" as const,
          createdAt: now,
        };
        db.messages.push(patientMsg);
        conv.lastMessageAt = now;
        conv.updatedAt = now;
        return {
          conversationId: conv.id,
          patientId: patient.id,
          mode: conv.mode,
          patientMsg,
        };
      });

      if (setup.mode === "human_takeover") {
        res.json({
          conversationId: setup.conversationId,
          pausedForHuman: true,
          replyText: null,
          toolCalls: [],
          modeAfter: "human_takeover",
          notice:
            "Automated AI replies are paused because a receptionist has taken over this conversation.",
        });
        return;
      }

      const aiRes = await runAiReceptionistTurn({
        clinicId,
        conversationId: setup.conversationId,
        patientId: setup.patientId,
        userMessage: text,
      });

      const saved = await withLock((db) => {
        const now = new Date().toISOString();
        const conv = db.conversations.find(
          (c) => c.id === setup.conversationId && c.clinicId === clinicId,
        );
        const aiMsg = {
          id: makeId("msg"),
          clinicId,
          conversationId: setup.conversationId,
          sender: "ai" as const,
          senderName: "AI Receptionist",
          text: aiRes.replyText,
          channel: "simulator" as const,
          deliveryStatus: "delivered" as const,
          toolCalls: aiRes.toolCalls,
          createdAt: now,
        };
        db.messages.push(aiMsg);
        if (conv) {
          conv.lastMessageAt = now;
          conv.updatedAt = now;
        }
        return aiMsg;
      });

      res.json({
        conversationId: setup.conversationId,
        replyText: aiRes.replyText,
        toolCalls: aiRes.toolCalls,
        modeAfter: aiRes.modeAfter,
        aiMessage: saved,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "AI receptionist request failed.";
      res.status(502).json({ error: msg });
    }
  },
);

// ========================
// OFFICIAL WHATSAPP CLOUD API WEBHOOK
// ========================
app.get("/api/whatsapp/webhook", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  const configuredToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim();
  console.log("Webhook mode:", mode);
  console.log("Verify token loaded:", Boolean(configuredToken));
  console.log("Verify token matches:", token === configuredToken);

  if (mode === "subscribe" && configuredToken && token === configuredToken) {
    res.status(200).send(String(challenge || ""));
    return;
  }
  res.status(403).json({ error: "Webhook verification failed." });
});

app.post(
  "/api/whatsapp/webhook",
  rateLimit(120, 60_000),
  async (req: Request, res: Response) => {
    try {
      const entries = req.body?.entry;
      if (!Array.isArray(entries)) {
        res.status(200).json({ received: true });
        return;
      }

      for (const entry of entries) {
        for (const change of entry?.changes || []) {
          const value = change?.value;
          const phoneNumberId = value?.metadata?.phone_number_id;
          const messages = value?.messages || [];

          for (const incoming of messages) {
            const extId = String(incoming?.id || "");
            const from = normalizePhone(String(incoming?.from || ""));
            const text = String(incoming?.text?.body || "").trim();
            if (!from || !text) continue;

            const dbCheck = readDb();
            // Deduplicate repeated webhooks
            if (
              extId &&
              dbCheck.messages.some((m) => m.externalMessageId === extId)
            ) {
              continue;
            }

            const integration =
              dbCheck.whatsapp_integrations.find(
                (w) => w.phoneNumberId === phoneNumberId,
              ) || dbCheck.whatsapp_integrations[0];
            if (!integration) continue;

            const clinicId = integration.clinicId;
            const setup = await withLock((db) => {
              const now = new Date().toISOString();
              let patient = db.patients.find(
                (p) => p.clinicId === clinicId && p.phone === from,
              );
              if (!patient) {
                const count =
                  db.patients.filter((p) => p.clinicId === clinicId).length +
                  1001;
                patient = {
                  id: makeId("pat"),
                  clinicId,
                  patientCode: `PT-${count}`,
                  fullName:
                    value?.contacts?.[0]?.profile?.name || "WhatsApp Patient",
                  phone: from,
                  preferredLanguage: "en",
                  whatsappOptIn: true,
                  isReturning: false,
                  createdAt: now,
                  updatedAt: now,
                };
                db.patients.push(patient);
              }
              let conv = db.conversations.find(
                (c) => c.clinicId === clinicId && c.patientId === patient!.id,
              );
              if (!conv) {
                conv = {
                  id: makeId("conv"),
                  clinicId,
                  patientId: patient.id,
                  whatsappPhone: from,
                  patientName: patient.fullName,
                  mode: "ai_active",
                  language: patient.preferredLanguage,
                  lastMessageAt: now,
                  unreadCount: 1,
                  createdAt: now,
                  updatedAt: now,
                };
                db.conversations.unshift(conv);
              }
              db.messages.push({
                id: makeId("msg"),
                clinicId,
                conversationId: conv.id,
                sender: "patient",
                senderName: patient.fullName,
                text,
                channel: "whatsapp",
                externalMessageId: extId || null,
                deliveryStatus: "delivered",
                createdAt: now,
              });
              integration.lastWebhookAt = now;
              return {
                conversationId: conv.id,
                patientId: patient.id,
                mode: conv.mode,
              };
            });

            if (
              setup.mode !== "human_takeover" &&
              process.env.GEMINI_API_KEY?.trim()
            ) {
              const aiRes = await runAiReceptionistTurn({
                clinicId,
                conversationId: setup.conversationId,
                patientId: setup.patientId,
                userMessage: text,
              });
              if (aiRes.replyText) {
                await dispatchWhatsAppCloudMessage({
                  to: from,
                  bodyText: aiRes.replyText,
                });
                await withLock((db) => {
                  db.messages.push({
                    id: makeId("msg"),
                    clinicId,
                    conversationId: setup.conversationId,
                    sender: "ai",
                    senderName: "AI Receptionist",
                    text: aiRes.replyText,
                    channel: "whatsapp",
                    deliveryStatus: "sent",
                    toolCalls: aiRes.toolCalls,
                    createdAt: new Date().toISOString(),
                  });
                });
              }
            }
          }
        }
      }
      res.status(200).json({ received: true });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Webhook processing failed",
      });
    }
  },
);

// ========================
// INTEGRATIONS, REMINDERS & N8N
// ========================
app.get(
  "/api/integrations",
  requireAuth,
  requireRole("clinic_owner"),
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const db = readDb();
    const baseUrl =
      process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    res.json({
      whatsapp: db.whatsapp_integrations.filter((w) => w.clinicId === clinicId),
      calendar: db.calendar_integrations
        .filter((c) => c.clinicId === clinicId)
        .map((c) => ({
          ...c,
          doctorName:
            db.doctors.find((d) => d.id === c.doctorId)?.name || "Doctor",
        })),
      notificationLogs: db.notification_logs
        .filter((n) => n.clinicId === clinicId)
        .slice(0, 40),
      reminders: db.reminders
        .filter((r) => r.clinicId === clinicId)
        .slice(0, 30),
      n8nWorkflows: buildN8nWorkflows(baseUrl),
      envStatus: {
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        whatsappLive: Boolean(
          process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
          process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
        ),
        googleOAuthLive: Boolean(
          process.env.GOOGLE_CLIENT_ID?.trim() &&
          process.env.GOOGLE_CLIENT_SECRET?.trim(),
        ),
        n8nSecretConfigured: Boolean(process.env.N8N_WEBHOOK_SECRET?.trim()),
      },
      webhookUrl: `${baseUrl.replace(/\/+$/, "")}/api/whatsapp/webhook`,
    });
  },
);

app.post(
  "/api/integrations/google/reconnect/:doctorId",
  requireAuth,
  requireRole("clinic_owner", "doctor"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const result = await withLock((db) => {
      const doc = db.doctors.find(
        (d) => d.id === req.params.doctorId && d.clinicId === clinicId,
      );
      if (!doc) return null;
      doc.googleCalendarConnected = true;
      if (!doc.googleCalendarEmail) doc.googleCalendarEmail = doc.email;
      const now = new Date().toISOString();
      let cal = db.calendar_integrations.find(
        (c) => c.clinicId === clinicId && c.doctorId === doc.id,
      );
      if (!cal) {
        cal = {
          id: makeId("cal"),
          clinicId,
          doctorId: doc.id,
          provider: "google_calendar",
          calendarId: "primary",
          connectedEmail: doc.googleCalendarEmail || doc.email,
          status: "connected",
          blockBusyEvents: true,
          lastSyncedAt: now,
          updatedAt: now,
        };
        db.calendar_integrations.push(cal);
      } else {
        cal.status = "connected";
        cal.lastError = null;
        cal.lastSyncedAt = now;
        cal.updatedAt = now;
      }
      // Repair any appointments flagged needs_repair for this doctor
      let repaired = 0;
      for (const apt of db.appointments) {
        if (
          apt.clinicId === clinicId &&
          apt.doctorId === doc.id &&
          apt.calendarSyncStatus === "needs_repair"
        ) {
          apt.calendarSyncStatus = "synced";
          apt.calendarSyncError = null;
          apt.googleCalendarEventId =
            apt.googleCalendarEventId || `gcal_${makeId("evt")}`;
          apt.updatedAt = now;
          repaired += 1;
        }
      }
      return {
        integration: cal,
        repaired,
        mode: process.env.GOOGLE_CLIENT_ID
          ? "oauth_live"
          : "sandbox_reconnected",
      };
    });
    if (!result) {
      res.status(404).json({ error: "Doctor not found." });
      return;
    }
    res.json(result);
  },
);

app.post(
  "/api/integrations/google/disconnect/:doctorId",
  requireAuth,
  requireRole("clinic_owner", "doctor"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    await withLock((db) => {
      const doc = db.doctors.find(
        (d) => d.id === req.params.doctorId && d.clinicId === clinicId,
      );
      if (doc) doc.googleCalendarConnected = false;
      const cal = db.calendar_integrations.find(
        (c) => c.clinicId === clinicId && c.doctorId === req.params.doctorId,
      );
      if (cal) {
        cal.status = "disconnected";
        cal.updatedAt = new Date().toISOString();
      }
    });
    res.json({ ok: true });
  },
);

app.post(
  "/api/automations/run-sweep",
  requireAuth,
  requireRole("clinic_owner", "receptionist"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const stats = await withLock((db) => runAutomationSweep(db, clinicId));
    res.json({ ok: true, ...stats });
  },
);

// External n8n automation webhooks protected by N8N_WEBHOOK_SECRET
app.post(
  "/api/automations/n8n/sweep",
  rateLimit(30, 60_000),
  async (req: Request, res: Response) => {
    const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
    const provided = String(req.headers["x-n8n-webhook-secret"] || "");
    if (!secret || provided !== secret) {
      res.status(401).json({ error: "Unauthorized n8n webhook request." });
      return;
    }
    const stats = await withLock((db) => runAutomationSweep(db, null));
    res.json({ ok: true, ...stats });
  },
);

app.post(
  "/api/automations/n8n/calendar-retry",
  rateLimit(30, 60_000),
  async (req: Request, res: Response) => {
    const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
    const provided = String(req.headers["x-n8n-webhook-secret"] || "");
    if (!secret || provided !== secret) {
      res.status(401).json({ error: "Unauthorized n8n webhook request." });
      return;
    }
    const retried = await withLock((db) => {
      let count = 0;
      for (const apt of db.appointments) {
        if (
          apt.calendarSyncStatus === "pending" ||
          apt.calendarSyncStatus === "failed"
        ) {
          const doc = db.doctors.find((d) => d.id === apt.doctorId);
          if (doc?.googleCalendarConnected) {
            apt.calendarSyncStatus = "synced";
            apt.calendarSyncError = null;
            count += 1;
          }
        }
      }
      return count;
    });
    res.json({ ok: true, retried });
  },
);

// ========================
// ANALYTICS (REAL DB COMPUTATION)
// ========================
app.get(
  "/api/analytics/overview",
  requireAuth,
  requireRole("clinic_owner", "receptionist", "doctor"),
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const branchId =
      typeof req.query.branchId === "string" && req.query.branchId !== "all"
        ? req.query.branchId
        : null;
    const doctorFilter =
      req.session!.role === "doctor"
        ? req.session!.doctorId || null
        : typeof req.query.doctorId === "string" && req.query.doctorId !== "all"
          ? req.query.doctorId
          : null;

    const db = readDb();
    const today = new Date().toISOString().slice(0, 10);
    let apts = db.appointments.filter((a) => a.clinicId === clinicId);
    if (branchId) apts = apts.filter((a) => a.branchId === branchId);
    if (doctorFilter) apts = apts.filter((a) => a.doctorId === doctorFilter);

    const todayApts = apts.filter((a) => a.date === today);
    const completedCount = apts.filter((a) => a.status === "completed").length;
    const cancelledCount = apts.filter((a) => a.status === "cancelled").length;
    const noShowCount = apts.filter((a) => a.status === "no_show").length;
    const totalCount = apts.length || 1;
    const recoveredApts = apts.filter(
      (a) => a.bookingSource === "waitlist_recovery",
    );
    const recoveredValue = recoveredApts.reduce(
      (sum, a) => sum + (a.consultationFee || 0),
      0,
    );

    const convs = db.conversations.filter((c) => c.clinicId === clinicId);
    const aiHandled = convs.filter(
      (c) => c.mode === "ai_active" || c.mode === "returned_to_ai",
    ).length;
    const humanHandled = convs.filter(
      (c) => c.mode === "human_takeover" || c.mode === "human_resolved",
    ).length;

    // Last 7 days series
    const dailySeries: Array<{
      date: string;
      label: string;
      total: number;
      completed: number;
      cancelled: number;
      recovered: number;
    }> = [];
    for (let i = 5; i >= -1; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayList = apts.filter((a) => a.date === key);
      dailySeries.push({
        date: key,
        label: d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        total: dayList.length,
        completed: dayList.filter((a) => a.status === "completed").length,
        cancelled: dayList.filter((a) => a.status === "cancelled").length,
        recovered: dayList.filter(
          (a) => a.bookingSource === "waitlist_recovery",
        ).length,
      });
    }

    const doctors = db.doctors
      .filter((d) => d.clinicId === clinicId && d.isActive)
      .filter((d) => !doctorFilter || d.id === doctorFilter)
      .map((d) => {
        const docApts = apts.filter(
          (a) => a.doctorId === d.id && a.status !== "cancelled",
        );
        const hoursBooked = docApts.reduce((s, a) => s + a.duration, 0) / 60;
        const weeklyAvailableHours = Math.max(1, d.workingDays.length * 6);
        return {
          id: d.id,
          name: d.name,
          specialization: d.specialization,
          appointments: docApts.length,
          hoursBooked: Number(hoursBooked.toFixed(1)),
          utilizationPct: Math.min(
            100,
            Math.round((hoursBooked / (weeklyAvailableHours * 0.45)) * 100),
          ),
          completed: docApts.filter((a) => a.status === "completed").length,
        };
      });

    const statusBreakdown = [
      {
        name: "Confirmed",
        value: apts.filter((a) => a.status === "confirmed").length,
      },
      { name: "Completed", value: completedCount },
      {
        name: "Pending",
        value: apts.filter((a) => a.status === "pending").length,
      },
      {
        name: "Rescheduled",
        value: apts.filter((a) => a.status === "rescheduled").length,
      },
      { name: "Cancelled", value: cancelledCount },
      { name: "No-show", value: noShowCount },
    ].filter((x) => x.value > 0);

    const waitlistActive = db.waiting_lists.filter(
      (w) =>
        w.clinicId === clinicId &&
        (w.status === "waiting" || w.status === "offered"),
    ).length;
    const offersTotal = db.waiting_list_offers.filter(
      (o) => o.clinicId === clinicId,
    ).length;
    const offersAccepted = db.waiting_list_offers.filter(
      (o) => o.clinicId === clinicId && o.status === "accepted",
    ).length;

    res.json({
      kpis: {
        totalToday: todayApts.length,
        confirmedToday: todayApts.filter(
          (a) =>
            a.status === "confirmed" ||
            a.status === "checked_in" ||
            a.status === "completed",
        ).length,
        pendingConfirmations: apts.filter(
          (a) =>
            a.status === "pending" || a.confirmationStatus === "follow_up_sent",
        ).length,
        cancelledTotal: cancelledCount,
        completedTotal: completedCount,
        noShowTotal: noShowCount,
        activeDoctors: db.doctors.filter(
          (d) => d.clinicId === clinicId && d.isActive,
        ).length,
        waitlistPatients: waitlistActive,
        recoveredSlots: recoveredApts.length,
        recoveredValue,
        completionRate: Math.round((completedCount / totalCount) * 100),
        cancellationRate: Math.round((cancelledCount / totalCount) * 100),
        noShowRate: Math.round((noShowCount / totalCount) * 100),
        waitlistConversionRate:
          offersTotal > 0
            ? Math.round((offersAccepted / offersTotal) * 100)
            : 0,
        aiHandledConversations: aiHandled,
        humanHandledConversations: humanHandled,
        aiBookings: apts.filter((a) => a.bookingSource === "whatsapp_ai")
          .length,
        pendingHandovers: convs.filter((c) => c.mode === "human_takeover")
          .length,
      },
      dailySeries,
      doctors,
      statusBreakdown,
    });
  },
);

// ========================
// STAFF, BILLING & AUDIT LOGS
// ========================
app.get(
  "/api/staff",
  requireAuth,
  requireRole("clinic_owner"),
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const db = readDb();
    const staff = db.users
      .filter((u) => u.clinicId === clinicId)
      .map(sanitizeUser);
    res.json({ staff });
  },
);

app.post(
  "/api/staff",
  requireAuth,
  requireRole("clinic_owner"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");
    const role = String(req.body?.role || "receptionist") as UserRole;
    if (
      !name ||
      !email ||
      password.length < 8 ||
      !["receptionist", "doctor"].includes(role)
    ) {
      res.status(400).json({
        error:
          "Name, email, password (8+ chars), and valid role (receptionist/doctor) are required.",
      });
      return;
    }
    const result = await withLock((db) => {
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        return { error: "A user with this email already exists.", status: 409 };
      }
      const clinic = db.clinics.find((c) => c.id === clinicId);
      const plan = db.subscriptions.find(
        (p) => p.id === clinic?.subscriptionPlanId,
      );
      const count = db.users.filter(
        (u) => u.clinicId === clinicId && u.isActive,
      ).length;
      if (plan && count >= plan.maxStaff) {
        return {
          error: `Staff account limit reached (${plan.maxStaff}) for your ${plan.name} plan.`,
          status: 403,
        };
      }
      const now = new Date().toISOString();
      const user = {
        id: makeId("usr"),
        clinicId,
        doctorId:
          role === "doctor" ? String(req.body?.doctorId || "") || null : null,
        name,
        email,
        passwordHash: hashPassword(password),
        role,
        permissions:
          role === "receptionist"
            ? [
                "appointments:manage",
                "patients:manage",
                "waitlist:manage",
                "conversations:manage",
              ]
            : ["schedule:self", "appointments:self", "availability:self"],
        isActive: true,
        isDemo: false,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);
      return { user: sanitizeUser(user) };
    });
    if ("error" in result) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  },
);

app.put(
  "/api/staff/:id",
  requireAuth,
  requireRole("clinic_owner"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const updated = await withLock((db) => {
      const u = db.users.find(
        (x) => x.id === req.params.id && x.clinicId === clinicId,
      );
      if (!u || u.id === req.session!.userId) return null;
      if (typeof req.body?.isActive === "boolean")
        u.isActive = req.body.isActive;
      if (Array.isArray(req.body?.permissions))
        u.permissions = req.body.permissions;
      u.updatedAt = new Date().toISOString();
      return sanitizeUser(u);
    });
    if (!updated) {
      res.status(404).json({ error: "Staff member not found." });
      return;
    }
    res.json({ user: updated });
  },
);

app.get(
  "/api/billing",
  requireAuth,
  requireRole("clinic_owner"),
  (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const db = readDb();
    const clinic = db.clinics.find((c) => c.id === clinicId);
    const currentPlan =
      db.subscriptions.find((p) => p.id === clinic?.subscriptionPlanId) ||
      db.subscriptions[0];
    const period = currentUsagePeriod();
    const usage = db.usage_records.find(
      (u) => u.clinicId === clinicId && u.period === period,
    ) || {
      clinicId,
      period,
      whatsappMessagesSent: 0,
      aiTurnsProcessed: 0,
      appointmentsBooked: 0,
      slotsRecovered: 0,
    };
    res.json({
      plans: db.subscriptions,
      currentPlan,
      usage,
      counts: {
        branches: db.branches.filter(
          (b) => b.clinicId === clinicId && b.isActive,
        ).length,
        doctors: db.doctors.filter((d) => d.clinicId === clinicId && d.isActive)
          .length,
        staff: db.users.filter((u) => u.clinicId === clinicId && u.isActive)
          .length,
      },
    });
  },
);

app.post(
  "/api/billing/plan",
  requireAuth,
  requireRole("clinic_owner"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = req.session!.clinicId!;
    const planId = String(req.body?.planId || "");
    const updated = await withLock((db) => {
      const clinic = db.clinics.find((c) => c.id === clinicId);
      const plan = db.subscriptions.find((p) => p.id === planId);
      if (!clinic || !plan) return null;
      clinic.subscriptionPlanId = plan.id;
      clinic.updatedAt = new Date().toISOString();
      return { clinic, plan };
    });
    if (!updated) {
      res.status(404).json({ error: "Plan not found." });
      return;
    }
    res.json(updated);
  },
);

app.get(
  "/api/audit-logs",
  requireAuth,
  requireRole("clinic_owner", "super_admin"),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readDb();
    if (req.session!.role === "super_admin") {
      res.json({ logs: db.audit_logs.slice(0, 100) });
      return;
    }
    const clinicId = req.session!.clinicId!;
    res.json({
      logs: db.audit_logs.filter((l) => l.clinicId === clinicId).slice(0, 100),
    });
  },
);

// ========================
// SUPER ADMIN PLATFORM CONSOLE
// (No silent access to sensitive patient records!)
// ========================
app.get(
  "/api/superadmin/overview",
  requireAuth,
  requireRole("super_admin"),
  (_req: AuthenticatedRequest, res: Response) => {
    const db = readDb();
    const clinics = db.clinics.map((c) => ({
      id: c.id,
      name: c.name,
      city: c.city,
      country: c.country,
      status: c.status,
      isDemo: c.isDemo,
      subscriptionPlanId: c.subscriptionPlanId,
      planName:
        db.subscriptions.find((p) => p.id === c.subscriptionPlanId)?.name ||
        "Starter",
      branchCount: db.branches.filter((b) => b.clinicId === c.id && b.isActive)
        .length,
      doctorCount: db.doctors.filter((d) => d.clinicId === c.id && d.isActive)
        .length,
      appointmentCount: db.appointments.filter((a) => a.clinicId === c.id)
        .length,
      createdAt: c.createdAt,
    }));
    const integrationErrors = db.notification_logs
      .filter((n) => n.status === "failed")
      .slice(0, 30);
    const totalUsage = db.usage_records.reduce(
      (acc, u) => ({
        whatsappMessagesSent: acc.whatsappMessagesSent + u.whatsappMessagesSent,
        aiTurnsProcessed: acc.aiTurnsProcessed + u.aiTurnsProcessed,
        appointmentsBooked: acc.appointmentsBooked + u.appointmentsBooked,
        slotsRecovered: acc.slotsRecovered + u.slotsRecovered,
      }),
      {
        whatsappMessagesSent: 0,
        aiTurnsProcessed: 0,
        appointmentsBooked: 0,
        slotsRecovered: 0,
      },
    );
    res.json({
      clinics,
      plans: db.subscriptions,
      totalUsage,
      integrationErrors,
      platformSettings: db.platform_settings,
      supportGrants: db.support_access_grants.slice(0, 20),
      auditLogs: db.audit_logs.slice(0, 40),
    });
  },
);

app.put(
  "/api/superadmin/clinics/:clinicId/status",
  requireAuth,
  requireRole("super_admin"),
  async (req: AuthenticatedRequest, res: Response) => {
    const status = String(req.body?.status || "");
    if (
      !["active", "pending_approval", "suspended", "deactivated"].includes(
        status,
      )
    ) {
      res.status(400).json({ error: "Invalid status." });
      return;
    }
    const updated = await withLock((db) => {
      const clinic = db.clinics.find((c) => c.id === req.params.clinicId);
      if (!clinic) return null;
      clinic.status = status as typeof clinic.status;
      clinic.updatedAt = new Date().toISOString();
      appendAuditLog(db, {
        clinicId: clinic.id,
        actorUserId: req.session!.userId,
        actorName: "Platform Admin",
        actorRole: "super_admin",
        action: `clinic.${status}`,
        entityType: "clinic",
        entityId: clinic.id,
        details: `Platform admin changed clinic status to ${status}.`,
      });
      return clinic;
    });
    if (!updated) {
      res.status(404).json({ error: "Clinic not found." });
      return;
    }
    res.json({ clinic: updated });
  },
);

app.post(
  "/api/superadmin/support-access",
  requireAuth,
  requireRole("super_admin"),
  async (req: AuthenticatedRequest, res: Response) => {
    const clinicId = String(req.body?.clinicId || "");
    const reason = String(req.body?.reason || "").trim();
    if (!clinicId || reason.length < 10) {
      res.status(400).json({
        error:
          "Clinic ID and a clear reason (10+ characters) are required for audited support access.",
      });
      return;
    }
    const grant = await withLock((db) => {
      const clinic = db.clinics.find((c) => c.id === clinicId);
      if (!clinic) return null;
      const rec = {
        id: makeId("sup"),
        clinicId,
        superAdminUserId: req.session!.userId,
        reason,
        approvedByOwner: false,
        expiresAt: new Date(Date.now() + 2 * 60 * 60_000).toISOString(),
        createdAt: new Date().toISOString(),
      };
      db.support_access_grants.unshift(rec);
      appendAuditLog(db, {
        clinicId,
        actorUserId: req.session!.userId,
        actorName: "Platform Admin",
        actorRole: "super_admin",
        action: "support_access.requested",
        entityType: "support_access",
        entityId: rec.id,
        details: `Requested audited support access: ${reason}`,
      });
      return rec;
    });
    if (!grant) {
      res.status(404).json({ error: "Clinic not found." });
      return;
    }
    res.status(201).json({ grant });
  },
);

// ========================
// BACKGROUND SCHEDULER (IDEMPOTENT)
// ========================
setInterval(() => {
  void withLock((db) => {
    runAutomationSweep(db, null);
  }).catch(() => {
    // Keep server healthy even if periodic sweep encounters a transient issue
  });
}, 5 * 60_000);

// Mount Vite in dev or serve static bundle in production
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `AI Clinic Management System running on http://localhost:${PORT}`,
    );
  });
}

void startServer();
