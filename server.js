// server.ts
import "dotenv/config";
import express from "express";
import path2 from "node:path";
import crypto2 from "node:crypto";
import { z } from "zod";
import { createServer as createViteServer } from "vite";

// server/db.ts
import fs from "node:fs";
import path from "node:path";

// server/seed.ts
function dateOffset(daysFromToday) {
  const d = /* @__PURE__ */ new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function isoOffsetMinutes(mins) {
  return new Date(Date.now() + mins * 6e4).toISOString();
}
function createSeedDatabase() {
  const today = dateOffset(0);
  const tomorrow = dateOffset(1);
  const day2 = dateOffset(2);
  const day3 = dateOffset(3);
  const y1 = dateOffset(-1);
  const y2 = dateOffset(-2);
  const y3 = dateOffset(-3);
  const y4 = dateOffset(-4);
  const y5 = dateOffset(-5);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const period = `${(/* @__PURE__ */ new Date()).getUTCFullYear()}-${String((/* @__PURE__ */ new Date()).getUTCMonth() + 1).padStart(2, "0")}`;
  return {
    subscriptions: [
      {
        id: "plan_starter",
        name: "Starter",
        targetAudience: "For solo practices",
        billingCycle: "monthly",
        priceDisplay: "Custom / Free Trial",
        maxBranches: 1,
        maxDoctors: 2,
        maxStaff: 3,
        monthlyWhatsAppMessages: 1e3,
        monthlyAiTurns: 1500,
        features: ["AI WhatsApp Receptionist", "Smart Appointment Booking", "24h & 1h Reminders", "Basic Analytics"]
      },
      {
        id: "plan_growth",
        name: "Growth",
        targetAudience: "For multi-doctor clinics",
        billingCycle: "monthly",
        priceDisplay: "Custom Enterprise",
        maxBranches: 5,
        maxDoctors: 15,
        maxStaff: 20,
        monthlyWhatsAppMessages: 1e4,
        monthlyAiTurns: 15e3,
        features: [
          "Everything in Starter",
          "Multi-Branch Management",
          "Smart Waitlist Recovery",
          "Google Calendar Sync",
          "No-Show Follow-Up Engine",
          "Human Handover Console"
        ]
      },
      {
        id: "plan_enterprise",
        name: "Network",
        targetAudience: "For clinic groups & hospitals",
        billingCycle: "annual",
        priceDisplay: "Contract Pricing",
        maxBranches: 25,
        maxDoctors: 100,
        maxStaff: 150,
        monthlyWhatsAppMessages: 1e5,
        monthlyAiTurns: 12e4,
        features: [
          "Everything in Growth",
          "Dedicated n8n Automation",
          "Audited Support Access",
          "Priority SLA & Backups",
          "Custom Role Permissions"
        ]
      }
    ],
    platform_settings: {
      id: "platform_global",
      platformName: "AI Clinic Management System",
      supportEmail: "support@aiclinic-platform.example",
      allowPublicRegistration: true,
      defaultPlanId: "plan_starter",
      updatedAt: now
    },
    clinics: [
      {
        id: "clinic_crescent",
        name: "Crescent Medical Center",
        description: "Multi-specialty outpatient clinic offering General Medicine, Dermatology, and Cardiology with automated WhatsApp reception.",
        address: "42-B Clifton Boulevard, Block 5",
        city: "Karachi",
        country: "Pakistan",
        phone: "+92 21 3580 4100",
        timezone: "Asia/Karachi",
        workingDays: [1, 2, 3, 4, 5, 6],
        workingHours: { start: "09:00", end: "18:00" },
        status: "active",
        onboardingCompleted: true,
        onboardingStep: 5,
        subscriptionPlanId: "plan_growth",
        isDemo: true,
        policies: {
          cancellationWindowHours: 4,
          defaultAppointmentDuration: 30,
          minGapMinutes: 5,
          bookingBufferMinutes: 10,
          maxDailyAppointmentsPerDoctor: 16,
          waitlistPriorityRule: "fcfs",
          waitlistOfferExpiryMinutes: 45,
          remindersEnabled: true,
          reminder24hEnabled: true,
          reminder1hEnabled: true,
          customReminderMinutes: null,
          noShowConfirmationLeadHours: 6,
          noShowFollowUpHours: 2,
          autoReleaseUnconfirmed: false,
          supportedLanguages: ["en", "ur", "roman_ur"],
          allowEmergencyHandover: true
        },
        createdAt: isoOffsetMinutes(-60 * 24 * 45),
        updatedAt: now
      },
      {
        id: "clinic_margalla",
        name: "Margalla Health Clinic",
        description: "Independent family health and pediatrics clinic operating in Sector F-7.",
        address: "14 Jinnah Super Market, F-7 Markaz",
        city: "Islamabad",
        country: "Pakistan",
        phone: "+92 51 265 9920",
        timezone: "Asia/Karachi",
        workingDays: [1, 2, 3, 4, 5],
        workingHours: { start: "09:00", end: "17:00" },
        status: "active",
        onboardingCompleted: true,
        onboardingStep: 5,
        subscriptionPlanId: "plan_starter",
        isDemo: true,
        policies: {
          cancellationWindowHours: 6,
          defaultAppointmentDuration: 20,
          minGapMinutes: 5,
          bookingBufferMinutes: 10,
          maxDailyAppointmentsPerDoctor: 18,
          waitlistPriorityRule: "urgent_first",
          waitlistOfferExpiryMinutes: 30,
          remindersEnabled: true,
          reminder24hEnabled: true,
          reminder1hEnabled: true,
          customReminderMinutes: 180,
          noShowConfirmationLeadHours: 4,
          noShowFollowUpHours: 2,
          autoReleaseUnconfirmed: true,
          supportedLanguages: ["en", "roman_ur"],
          allowEmergencyHandover: true
        },
        createdAt: isoOffsetMinutes(-60 * 24 * 20),
        updatedAt: now
      }
    ],
    branches: [
      {
        id: "branch_cmc_main",
        clinicId: "clinic_crescent",
        name: "Main Campus",
        address: "42-B Clifton Boulevard, Block 5, Karachi",
        phone: "+92 21 3580 4100",
        timezone: "Asia/Karachi",
        workingDays: [1, 2, 3, 4, 5, 6],
        workingHours: { start: "09:00", end: "18:00" },
        whatsappNumber: "+92 300 555 0190",
        isActive: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 45),
        updatedAt: now
      },
      {
        id: "branch_cmc_dha",
        clinicId: "clinic_crescent",
        name: "DHA Phase 6",
        address: "Suite 304, Bukhari Commercial Lane 4, Karachi",
        phone: "+92 21 3524 8810",
        timezone: "Asia/Karachi",
        workingDays: [1, 2, 3, 4, 5],
        workingHours: { start: "10:00", end: "18:00" },
        whatsappNumber: "+92 300 555 0191",
        isActive: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 30),
        updatedAt: now
      },
      {
        id: "branch_mhc_main",
        clinicId: "clinic_margalla",
        name: "F-7 Markaz Branch",
        address: "14 Jinnah Super Market, F-7 Markaz, Islamabad",
        phone: "+92 51 265 9920",
        timezone: "Asia/Karachi",
        workingDays: [1, 2, 3, 4, 5],
        workingHours: { start: "09:00", end: "17:00" },
        whatsappNumber: "+92 321 555 0240",
        isActive: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 20),
        updatedAt: now
      }
    ],
    doctors: [
      {
        id: "doc_ahmed",
        clinicId: "clinic_crescent",
        branchIds: ["branch_cmc_main", "branch_cmc_dha"],
        name: "Dr. Ahmed Khan",
        avatarUrl: "/src/assets/images/doctor_ahmed_1798123523620.jpg",
        specialization: "General Physician",
        description: "MBBS, FCPS Internal Medicine. Focuses on preventive care, diabetes follow-ups, fever management, and routine consultations.",
        email: "ahmed.khan@crescentmed.example",
        phone: "+92 300 101 2001",
        consultationFee: 3e3,
        currency: "PKR",
        appointmentDuration: 30,
        maxDailyAppointments: 14,
        workingDays: [1, 2, 3, 4, 5, 6],
        workingHours: { start: "09:00", end: "17:00" },
        breaks: [{ start: "13:00", end: "14:00", label: "Lunch break" }],
        leaveDates: [dateOffset(6)],
        autoReleaseUnconfirmedOverride: null,
        googleCalendarConnected: true,
        googleCalendarEmail: "dr.ahmed.clinic@gmail.com",
        isActive: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 45),
        updatedAt: now
      },
      {
        id: "doc_sara",
        clinicId: "clinic_crescent",
        branchIds: ["branch_cmc_main"],
        name: "Dr. Sara Malik",
        avatarUrl: "/src/assets/images/doctor_sara_1798123526732.jpg",
        specialization: "Dermatologist",
        description: "MBBS, MD Dermatology. Specializes in eczema, acne management, allergy evaluation, and clinical skin procedures.",
        email: "sara.malik@crescentmed.example",
        phone: "+92 300 101 2002",
        consultationFee: 4500,
        currency: "PKR",
        appointmentDuration: 30,
        maxDailyAppointments: 12,
        workingDays: [1, 2, 3, 4, 5, 6],
        workingHours: { start: "10:00", end: "18:00" },
        breaks: [{ start: "13:30", end: "14:30", label: "Midday break" }],
        leaveDates: [],
        autoReleaseUnconfirmedOverride: null,
        googleCalendarConnected: true,
        googleCalendarEmail: "dr.sara.derm@gmail.com",
        isActive: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 40),
        updatedAt: now
      },
      {
        id: "doc_ali",
        clinicId: "clinic_crescent",
        branchIds: ["branch_cmc_main", "branch_cmc_dha"],
        name: "Dr. Ali Raza",
        avatarUrl: "/src/assets/images/doctor_ali_1798123526207.jpg",
        specialization: "Cardiologist",
        description: "MBBS, MRCP Cardiology. Outpatient cardiac evaluation, hypertension monitoring, ECG review, and cholesterol management.",
        email: "ali.raza@crescentmed.example",
        phone: "+92 300 101 2003",
        consultationFee: 5500,
        currency: "PKR",
        appointmentDuration: 45,
        maxDailyAppointments: 10,
        workingDays: [1, 2, 3, 4, 5, 6],
        workingHours: { start: "09:30", end: "16:30" },
        breaks: [{ start: "12:30", end: "13:30", label: "Lunch break" }],
        leaveDates: [],
        autoReleaseUnconfirmedOverride: false,
        googleCalendarConnected: false,
        isActive: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 35),
        updatedAt: now
      },
      {
        id: "doc_nadia",
        clinicId: "clinic_margalla",
        branchIds: ["branch_mhc_main"],
        name: "Dr. Nadia Qureshi",
        specialization: "Pediatrician",
        description: "Child health, vaccination schedules, and developmental consultations.",
        email: "nadia@margallahealth.example",
        phone: "+92 321 440 1010",
        consultationFee: 2800,
        currency: "PKR",
        appointmentDuration: 20,
        maxDailyAppointments: 18,
        workingDays: [1, 2, 3, 4, 5],
        workingHours: { start: "09:00", end: "16:00" },
        breaks: [{ start: "13:00", end: "13:30", label: "Lunch" }],
        leaveDates: [],
        autoReleaseUnconfirmedOverride: null,
        googleCalendarConnected: true,
        googleCalendarEmail: "nadia.margalla@gmail.com",
        isActive: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 20),
        updatedAt: now
      },
      {
        id: "doc_kamran",
        clinicId: "clinic_margalla",
        branchIds: ["branch_mhc_main"],
        name: "Dr. Kamran Siddiqui",
        specialization: "Family Physician",
        description: "Adult primary care, annual checkups, and preventive screenings.",
        email: "kamran@margallahealth.example",
        phone: "+92 321 440 1011",
        consultationFee: 2500,
        currency: "PKR",
        appointmentDuration: 20,
        maxDailyAppointments: 16,
        workingDays: [1, 2, 3, 4, 5],
        workingHours: { start: "10:00", end: "17:00" },
        breaks: [{ start: "13:00", end: "14:00", label: "Break" }],
        leaveDates: [],
        autoReleaseUnconfirmedOverride: null,
        googleCalendarConnected: false,
        isActive: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 18),
        updatedAt: now
      }
    ],
    users: [
      {
        id: "usr_superadmin",
        clinicId: null,
        name: "Platform Admin",
        email: "admin@aiclinic-platform.example",
        passwordHash: "",
        role: "super_admin",
        permissions: ["platform:manage", "clinics:approve", "analytics:platform"],
        isActive: true,
        isDemo: true,
        emailVerified: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 60),
        updatedAt: now
      },
      {
        id: "usr_cmc_owner",
        clinicId: "clinic_crescent",
        name: "Farhan Sheikh",
        email: "owner@crescentmed.example",
        passwordHash: "",
        role: "clinic_owner",
        permissions: ["clinic:all"],
        isActive: true,
        isDemo: true,
        emailVerified: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 45),
        updatedAt: now
      },
      {
        id: "usr_cmc_reception",
        clinicId: "clinic_crescent",
        branchIds: ["branch_cmc_main"],
        name: "Hina Tariq",
        email: "reception@crescentmed.example",
        passwordHash: "",
        role: "receptionist",
        permissions: ["appointments:manage", "patients:manage", "waitlist:manage", "conversations:manage"],
        isActive: true,
        isDemo: true,
        emailVerified: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 40),
        updatedAt: now
      },
      {
        id: "usr_cmc_doc_ahmed",
        clinicId: "clinic_crescent",
        doctorId: "doc_ahmed",
        name: "Dr. Ahmed Khan",
        email: "ahmed.khan@crescentmed.example",
        passwordHash: "",
        role: "doctor",
        permissions: ["schedule:self", "appointments:self", "availability:self"],
        isActive: true,
        isDemo: true,
        emailVerified: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 45),
        updatedAt: now
      },
      {
        id: "usr_mhc_owner",
        clinicId: "clinic_margalla",
        name: "Zainab Mirza",
        email: "owner@margallahealth.example",
        passwordHash: "",
        role: "clinic_owner",
        permissions: ["clinic:all"],
        isActive: true,
        isDemo: true,
        emailVerified: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 20),
        updatedAt: now
      }
    ],
    patients: [
      {
        id: "pat_01",
        clinicId: "clinic_crescent",
        patientCode: "PT-1001",
        fullName: "Bilal Mahmood",
        phone: "+923002221101",
        email: "bilal.m@example.com",
        preferredLanguage: "en",
        whatsappOptIn: true,
        isReturning: true,
        notes: "Prefers morning slots before noon.",
        createdAt: isoOffsetMinutes(-60 * 24 * 30),
        updatedAt: now
      },
      {
        id: "pat_02",
        clinicId: "clinic_crescent",
        patientCode: "PT-1002",
        fullName: "Ayesha Siddiqui",
        phone: "+923002221102",
        email: "ayesha.s@example.com",
        preferredLanguage: "roman_ur",
        whatsappOptIn: true,
        isReturning: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 26),
        updatedAt: now
      },
      {
        id: "pat_03",
        clinicId: "clinic_crescent",
        patientCode: "PT-1003",
        fullName: "Usman Farooq",
        phone: "+923002221103",
        preferredLanguage: "en",
        whatsappOptIn: true,
        isReturning: false,
        createdAt: isoOffsetMinutes(-60 * 24 * 14),
        updatedAt: now
      },
      {
        id: "pat_04",
        clinicId: "clinic_crescent",
        patientCode: "PT-1004",
        fullName: "Sana Javed",
        phone: "+923002221104",
        preferredLanguage: "ur",
        whatsappOptIn: true,
        isReturning: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 10),
        updatedAt: now
      },
      {
        id: "pat_05",
        clinicId: "clinic_crescent",
        patientCode: "PT-1005",
        fullName: "Imran Qadir",
        phone: "+923002221105",
        preferredLanguage: "en",
        whatsappOptIn: true,
        isReturning: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 9),
        updatedAt: now
      },
      {
        id: "pat_06",
        clinicId: "clinic_crescent",
        patientCode: "PT-1006",
        fullName: "Mariam Hussain",
        phone: "+923002221106",
        preferredLanguage: "roman_ur",
        whatsappOptIn: true,
        isReturning: false,
        createdAt: isoOffsetMinutes(-60 * 24 * 5),
        updatedAt: now
      },
      {
        id: "pat_07",
        clinicId: "clinic_crescent",
        patientCode: "PT-1007",
        fullName: "Danish Raza",
        phone: "+923002221107",
        preferredLanguage: "en",
        whatsappOptIn: true,
        isReturning: false,
        createdAt: isoOffsetMinutes(-60 * 24 * 3),
        updatedAt: now
      },
      {
        id: "pat_08",
        clinicId: "clinic_crescent",
        patientCode: "PT-1008",
        fullName: "Nadia Saleem",
        phone: "+923002221108",
        preferredLanguage: "en",
        whatsappOptIn: false,
        isReturning: true,
        notes: "Opted out of automated promotional messages; keep manual reminders.",
        createdAt: isoOffsetMinutes(-60 * 24 * 2),
        updatedAt: now
      },
      {
        id: "pat_m01",
        clinicId: "clinic_margalla",
        patientCode: "MH-2001",
        fullName: "Hamza Abbasi",
        phone: "+923215009901",
        preferredLanguage: "en",
        whatsappOptIn: true,
        isReturning: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 12),
        updatedAt: now
      },
      {
        id: "pat_m02",
        clinicId: "clinic_margalla",
        patientCode: "MH-2002",
        fullName: "Rabia Nawaz",
        phone: "+923215009902",
        preferredLanguage: "roman_ur",
        whatsappOptIn: true,
        isReturning: false,
        createdAt: isoOffsetMinutes(-60 * 24 * 8),
        updatedAt: now
      }
    ],
    doctor_availability: [],
    blocked_slots: [
      {
        id: "blk_01",
        clinicId: "clinic_crescent",
        doctorId: "doc_ahmed",
        date: today,
        startTime: "16:00",
        endTime: "16:30",
        reason: "Hospital ward round (synced from Google Calendar)",
        source: "google_calendar",
        externalEventId: "gcal_ext_901",
        createdAt: isoOffsetMinutes(-60 * 12)
      },
      {
        id: "blk_02",
        clinicId: "clinic_crescent",
        doctorId: "doc_sara",
        date: tomorrow,
        startTime: "11:00",
        endTime: "11:30",
        reason: "Clinical laser maintenance",
        source: "manual",
        createdAt: isoOffsetMinutes(-60 * 8)
      }
    ],
    appointments: [
      // Today — Crescent
      {
        id: "apt_01",
        bookingRef: "CMC-4101A",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_01",
        doctorId: "doc_ahmed",
        date: today,
        startTime: "09:30",
        endTime: "10:00",
        duration: 30,
        reasonForConsultation: "Quarterly blood pressure & glucose follow-up",
        status: "completed",
        bookingSource: "whatsapp_ai",
        consultationFee: 3e3,
        confirmationStatus: "confirmed",
        confirmationSentAt: isoOffsetMinutes(-60 * 18),
        followUpSentAt: null,
        reschedulingHistory: [],
        googleCalendarEventId: "gcal_evt_4101",
        calendarSyncStatus: "synced",
        reminder24hSent: true,
        reminder1hSent: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 2),
        updatedAt: now
      },
      {
        id: "apt_02",
        bookingRef: "CMC-4102B",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_02",
        doctorId: "doc_sara",
        date: today,
        startTime: "10:30",
        endTime: "11:00",
        duration: 30,
        reasonForConsultation: "Persistent facial rash evaluation",
        status: "checked_in",
        bookingSource: "whatsapp_ai",
        consultationFee: 4500,
        confirmationStatus: "confirmed",
        confirmationSentAt: isoOffsetMinutes(-60 * 14),
        followUpSentAt: null,
        reschedulingHistory: [],
        googleCalendarEventId: "gcal_evt_4102",
        calendarSyncStatus: "synced",
        reminder24hSent: true,
        reminder1hSent: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 2),
        updatedAt: now
      },
      {
        id: "apt_03",
        bookingRef: "CMC-4103C",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_03",
        doctorId: "doc_ali",
        date: today,
        startTime: "11:00",
        endTime: "11:45",
        duration: 45,
        reasonForConsultation: "Routine ECG review and lipid panel",
        status: "confirmed",
        bookingSource: "receptionist",
        consultationFee: 5500,
        confirmationStatus: "confirmed",
        confirmationSentAt: isoOffsetMinutes(-60 * 10),
        followUpSentAt: null,
        reschedulingHistory: [],
        googleCalendarEventId: null,
        calendarSyncStatus: "needs_repair",
        calendarSyncError: "Doctor Google Calendar authorization not connected yet.",
        reminder24hSent: true,
        reminder1hSent: false,
        createdAt: isoOffsetMinutes(-60 * 24),
        updatedAt: now
      },
      {
        id: "apt_04",
        bookingRef: "CMC-4104D",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_04",
        doctorId: "doc_ahmed",
        date: today,
        startTime: "11:30",
        endTime: "12:00",
        duration: 30,
        reasonForConsultation: "Seasonal cough and fatigue",
        status: "pending",
        bookingSource: "whatsapp_ai",
        consultationFee: 3e3,
        confirmationStatus: "follow_up_sent",
        confirmationSentAt: isoOffsetMinutes(-60 * 10),
        followUpSentAt: isoOffsetMinutes(-60 * 3),
        reschedulingHistory: [],
        googleCalendarEventId: "gcal_evt_4104",
        calendarSyncStatus: "synced",
        reminder24hSent: true,
        reminder1hSent: false,
        createdAt: isoOffsetMinutes(-60 * 20),
        updatedAt: now
      },
      {
        id: "apt_05",
        bookingRef: "CMC-4105E",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_05",
        doctorId: "doc_ahmed",
        date: today,
        startTime: "14:30",
        endTime: "15:00",
        duration: 30,
        reasonForConsultation: "Follow-up after lab work",
        status: "confirmed",
        bookingSource: "waitlist_recovery",
        consultationFee: 3e3,
        confirmationStatus: "confirmed",
        confirmationSentAt: isoOffsetMinutes(-120),
        followUpSentAt: null,
        reschedulingHistory: [],
        googleCalendarEventId: "gcal_evt_4105",
        calendarSyncStatus: "synced",
        reminder24hSent: false,
        reminder1hSent: false,
        createdAt: isoOffsetMinutes(-120),
        updatedAt: now
      },
      {
        id: "apt_06",
        bookingRef: "CMC-4106F",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_06",
        doctorId: "doc_sara",
        date: today,
        startTime: "15:00",
        endTime: "15:30",
        duration: 30,
        reasonForConsultation: "Skin allergy consultation",
        status: "confirmed",
        bookingSource: "walk_in",
        consultationFee: 4500,
        confirmationStatus: "confirmed",
        confirmationSentAt: null,
        followUpSentAt: null,
        reschedulingHistory: [],
        googleCalendarEventId: "gcal_evt_4106",
        calendarSyncStatus: "pending",
        reminder24hSent: false,
        reminder1hSent: false,
        createdAt: isoOffsetMinutes(-45),
        updatedAt: now
      },
      // Tomorrow & upcoming
      {
        id: "apt_07",
        bookingRef: "CMC-4107G",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_dha",
        patientId: "pat_07",
        doctorId: "doc_ahmed",
        date: tomorrow,
        startTime: "10:00",
        endTime: "10:30",
        duration: 30,
        reasonForConsultation: "Annual physical examination",
        status: "confirmed",
        bookingSource: "whatsapp_ai",
        consultationFee: 3e3,
        confirmationStatus: "confirmed",
        reschedulingHistory: [],
        googleCalendarEventId: "gcal_evt_4107",
        calendarSyncStatus: "synced",
        reminder24hSent: false,
        reminder1hSent: false,
        createdAt: isoOffsetMinutes(-60 * 6),
        updatedAt: now
      },
      {
        id: "apt_08",
        bookingRef: "CMC-4108H",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_08",
        doctorId: "doc_sara",
        date: day2,
        startTime: "12:00",
        endTime: "12:30",
        duration: 30,
        reasonForConsultation: "Acne treatment review",
        status: "rescheduled",
        bookingSource: "whatsapp_ai",
        consultationFee: 4500,
        confirmationStatus: "unconfirmed",
        reschedulingHistory: [
          {
            previousDate: tomorrow,
            previousStartTime: "15:00",
            previousEndTime: "15:30",
            newDate: day2,
            newStartTime: "12:00",
            newEndTime: "12:30",
            reason: "Patient requested morning/noon slot via WhatsApp",
            changedBy: "AI Receptionist",
            changedAt: isoOffsetMinutes(-180)
          }
        ],
        googleCalendarEventId: "gcal_evt_4108",
        calendarSyncStatus: "synced",
        reminder24hSent: false,
        reminder1hSent: false,
        createdAt: isoOffsetMinutes(-60 * 24 * 3),
        updatedAt: now
      },
      {
        id: "apt_09",
        bookingRef: "CMC-4109J",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_01",
        doctorId: "doc_ali",
        date: day3,
        startTime: "10:15",
        endTime: "11:00",
        duration: 45,
        reasonForConsultation: "Hypertension follow-up",
        status: "confirmed",
        bookingSource: "admin",
        consultationFee: 5500,
        confirmationStatus: "confirmed",
        reschedulingHistory: [],
        googleCalendarEventId: null,
        calendarSyncStatus: "not_connected",
        reminder24hSent: false,
        reminder1hSent: false,
        createdAt: isoOffsetMinutes(-60 * 12),
        updatedAt: now
      },
      // Historical past 5 days for rich real analytics
      {
        id: "apt_h1",
        bookingRef: "CMC-3901A",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_02",
        doctorId: "doc_ahmed",
        date: y1,
        startTime: "10:00",
        endTime: "10:30",
        duration: 30,
        reasonForConsultation: "Routine checkup",
        status: "completed",
        bookingSource: "whatsapp_ai",
        consultationFee: 3e3,
        confirmationStatus: "confirmed",
        reschedulingHistory: [],
        calendarSyncStatus: "synced",
        reminder24hSent: true,
        reminder1hSent: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 4),
        updatedAt: now
      },
      {
        id: "apt_h2",
        bookingRef: "CMC-3902B",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_03",
        doctorId: "doc_sara",
        date: y1,
        startTime: "11:30",
        endTime: "12:00",
        duration: 30,
        reasonForConsultation: "Dermatitis follow-up",
        status: "completed",
        bookingSource: "waitlist_recovery",
        consultationFee: 4500,
        confirmationStatus: "confirmed",
        reschedulingHistory: [],
        calendarSyncStatus: "synced",
        reminder24hSent: true,
        reminder1hSent: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 3),
        updatedAt: now
      },
      {
        id: "apt_h3",
        bookingRef: "CMC-3903C",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_04",
        doctorId: "doc_ali",
        date: y1,
        startTime: "14:00",
        endTime: "14:45",
        duration: 45,
        reasonForConsultation: "Chest palpitations review",
        status: "no_show",
        bookingSource: "receptionist",
        consultationFee: 5500,
        confirmationStatus: "unconfirmed",
        reschedulingHistory: [],
        calendarSyncStatus: "not_connected",
        reminder24hSent: true,
        reminder1hSent: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 4),
        updatedAt: now
      },
      {
        id: "apt_h4",
        bookingRef: "CMC-3804D",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_dha",
        patientId: "pat_05",
        doctorId: "doc_ahmed",
        date: y2,
        startTime: "09:30",
        endTime: "10:00",
        duration: 30,
        reasonForConsultation: "Blood sugar evaluation",
        status: "completed",
        bookingSource: "whatsapp_ai",
        consultationFee: 3e3,
        confirmationStatus: "confirmed",
        reschedulingHistory: [],
        calendarSyncStatus: "synced",
        reminder24hSent: true,
        reminder1hSent: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 5),
        updatedAt: now
      },
      {
        id: "apt_h5",
        bookingRef: "CMC-3805E",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_06",
        doctorId: "doc_sara",
        date: y2,
        startTime: "14:30",
        endTime: "15:00",
        duration: 30,
        reasonForConsultation: "Hair fall consultation",
        status: "cancelled",
        bookingSource: "whatsapp_ai",
        consultationFee: 4500,
        confirmationStatus: "declined",
        cancellationReason: "Work travel conflict",
        reschedulingHistory: [],
        calendarSyncStatus: "synced",
        reminder24hSent: true,
        reminder1hSent: false,
        createdAt: isoOffsetMinutes(-60 * 24 * 6),
        updatedAt: now
      },
      {
        id: "apt_h6",
        bookingRef: "CMC-3706F",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_07",
        doctorId: "doc_ali",
        date: y3,
        startTime: "10:30",
        endTime: "11:15",
        duration: 45,
        reasonForConsultation: "Blood pressure monitoring",
        status: "completed",
        bookingSource: "whatsapp_ai",
        consultationFee: 5500,
        confirmationStatus: "confirmed",
        reschedulingHistory: [],
        calendarSyncStatus: "not_connected",
        reminder24hSent: true,
        reminder1hSent: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 6),
        updatedAt: now
      },
      {
        id: "apt_h7",
        bookingRef: "CMC-3607G",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_01",
        doctorId: "doc_ahmed",
        date: y4,
        startTime: "11:00",
        endTime: "11:30",
        duration: 30,
        reasonForConsultation: "General fever check",
        status: "completed",
        bookingSource: "waitlist_recovery",
        consultationFee: 3e3,
        confirmationStatus: "confirmed",
        reschedulingHistory: [],
        calendarSyncStatus: "synced",
        reminder24hSent: true,
        reminder1hSent: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 7),
        updatedAt: now
      },
      {
        id: "apt_h8",
        bookingRef: "CMC-3508H",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_08",
        doctorId: "doc_sara",
        date: y5,
        startTime: "15:00",
        endTime: "15:30",
        duration: 30,
        reasonForConsultation: "Eczema cream follow-up",
        status: "completed",
        bookingSource: "receptionist",
        consultationFee: 4500,
        confirmationStatus: "confirmed",
        reschedulingHistory: [],
        calendarSyncStatus: "synced",
        reminder24hSent: true,
        reminder1hSent: true,
        createdAt: isoOffsetMinutes(-60 * 24 * 8),
        updatedAt: now
      },
      // Margalla Health Clinic — isolated tenant data
      {
        id: "apt_m01",
        bookingRef: "MHC-8101A",
        clinicId: "clinic_margalla",
        branchId: "branch_mhc_main",
        patientId: "pat_m01",
        doctorId: "doc_nadia",
        date: today,
        startTime: "10:00",
        endTime: "10:20",
        duration: 20,
        reasonForConsultation: "Pediatric immunization visit",
        status: "confirmed",
        bookingSource: "whatsapp_ai",
        consultationFee: 2800,
        confirmationStatus: "confirmed",
        reschedulingHistory: [],
        calendarSyncStatus: "synced",
        reminder24hSent: true,
        reminder1hSent: false,
        createdAt: isoOffsetMinutes(-60 * 16),
        updatedAt: now
      },
      {
        id: "apt_m02",
        bookingRef: "MHC-8102B",
        clinicId: "clinic_margalla",
        branchId: "branch_mhc_main",
        patientId: "pat_m02",
        doctorId: "doc_kamran",
        date: tomorrow,
        startTime: "11:00",
        endTime: "11:20",
        duration: 20,
        reasonForConsultation: "General checkup",
        status: "pending",
        bookingSource: "receptionist",
        consultationFee: 2500,
        confirmationStatus: "unconfirmed",
        reschedulingHistory: [],
        calendarSyncStatus: "not_connected",
        reminder24hSent: false,
        reminder1hSent: false,
        createdAt: isoOffsetMinutes(-60 * 8),
        updatedAt: now
      }
    ],
    waiting_lists: [
      {
        id: "wl_01",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_06",
        doctorId: "doc_ahmed",
        preferredDates: [today, tomorrow],
        preferredTimeRange: "morning",
        duration: 30,
        isUrgent: false,
        priorityScore: 100,
        status: "waiting",
        notes: "Flexible for any cancellation before 1 PM.",
        createdAt: isoOffsetMinutes(-60 * 18),
        updatedAt: now
      },
      {
        id: "wl_02",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_07",
        doctorId: "doc_ahmed",
        preferredDates: [today, tomorrow],
        preferredTimeRange: "any",
        duration: 30,
        isUrgent: true,
        priorityScore: 150,
        status: "waiting",
        notes: "Needs early lab review.",
        createdAt: isoOffsetMinutes(-60 * 12),
        updatedAt: now
      },
      {
        id: "wl_03",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        patientId: "pat_03",
        doctorId: "doc_sara",
        preferredDates: [tomorrow, day2],
        preferredTimeRange: "afternoon",
        duration: 30,
        isUrgent: false,
        priorityScore: 95,
        status: "waiting",
        createdAt: isoOffsetMinutes(-60 * 6),
        updatedAt: now
      }
    ],
    waiting_list_offers: [
      {
        id: "wlo_01",
        clinicId: "clinic_crescent",
        waitlistEntryId: "wl_01",
        patientId: "pat_05",
        doctorId: "doc_ahmed",
        branchId: "branch_cmc_main",
        sourceCancelledAppointmentId: "apt_h5",
        slotKey: `doc_ahmed|${today}|14:30`,
        date: today,
        startTime: "14:30",
        endTime: "15:00",
        duration: 30,
        status: "accepted",
        expiresAt: isoOffsetMinutes(-60),
        respondedAt: isoOffsetMinutes(-120),
        createdAt: isoOffsetMinutes(-150)
      }
    ],
    conversations: [
      {
        id: "conv_01",
        clinicId: "clinic_crescent",
        patientId: "pat_02",
        whatsappPhone: "+923002221102",
        patientName: "Ayesha Siddiqui",
        mode: "ai_active",
        relatedAppointmentId: "apt_02",
        language: "roman_ur",
        lastMessageAt: isoOffsetMinutes(-25),
        unreadCount: 0,
        createdAt: isoOffsetMinutes(-60 * 14),
        updatedAt: isoOffsetMinutes(-25)
      },
      {
        id: "conv_02",
        clinicId: "clinic_crescent",
        patientId: "pat_04",
        whatsappPhone: "+923002221104",
        patientName: "Sana Javed",
        mode: "human_takeover",
        assignedStaffId: "usr_cmc_reception",
        assignedStaffName: "Hina Tariq",
        relatedAppointmentId: "apt_04",
        handoverReason: "Patient asked about insurance panel billing verification.",
        language: "en",
        lastMessageAt: isoOffsetMinutes(-12),
        unreadCount: 1,
        createdAt: isoOffsetMinutes(-60 * 5),
        updatedAt: isoOffsetMinutes(-12)
      },
      {
        id: "conv_03",
        clinicId: "clinic_margalla",
        patientId: "pat_m01",
        whatsappPhone: "+923215009901",
        patientName: "Hamza Abbasi",
        mode: "ai_active",
        relatedAppointmentId: "apt_m01",
        language: "en",
        lastMessageAt: isoOffsetMinutes(-40),
        unreadCount: 0,
        createdAt: isoOffsetMinutes(-60 * 16),
        updatedAt: isoOffsetMinutes(-40)
      }
    ],
    messages: [
      {
        id: "msg_01",
        clinicId: "clinic_crescent",
        conversationId: "conv_01",
        sender: "patient",
        senderName: "Ayesha Siddiqui",
        text: "Assalam o Alaikum, mujhe skin doctor se appointment chahiye kal subah.",
        channel: "whatsapp",
        deliveryStatus: "delivered",
        createdAt: isoOffsetMinutes(-42)
      },
      {
        id: "msg_02",
        clinicId: "clinic_crescent",
        conversationId: "conv_01",
        sender: "ai",
        senderName: "AI Receptionist",
        text: "Walaikum Assalam Ayesha! Crescent Medical Center mein hamari dermatologist Dr. Sara Malik hain. Main unki subah ki availability check kar deti hoon: 10:30 AM available hai. Kya main ye slot confirm kar doon?",
        channel: "whatsapp",
        deliveryStatus: "read",
        toolCalls: [
          {
            toolName: "get_doctors",
            args: { specialization: "Dermatologist" },
            resultSummary: "Found Dr. Sara Malik (30 min, PKR 4500)",
            status: "ok",
            timestamp: isoOffsetMinutes(-41)
          },
          {
            toolName: "get_doctor_availability",
            args: { doctorId: "doc_sara", preferredTimeRange: "morning" },
            resultSummary: "3 available morning slots returned",
            status: "ok",
            timestamp: isoOffsetMinutes(-41)
          }
        ],
        createdAt: isoOffsetMinutes(-41)
      },
      {
        id: "msg_03",
        clinicId: "clinic_crescent",
        conversationId: "conv_01",
        sender: "patient",
        senderName: "Ayesha Siddiqui",
        text: "Ji 10:30 AM confirm kar dein.",
        channel: "whatsapp",
        deliveryStatus: "delivered",
        createdAt: isoOffsetMinutes(-26)
      },
      {
        id: "msg_04",
        clinicId: "clinic_crescent",
        conversationId: "conv_01",
        sender: "ai",
        senderName: "AI Receptionist",
        text: "Aapki appointment Dr. Sara Malik ke saath 10:30 AM par confirm ho gayi hai. Booking reference: CMC-4102B. Aapko 1 ghanta pehle reminder bhej diya jayega.",
        channel: "whatsapp",
        deliveryStatus: "read",
        toolCalls: [
          {
            toolName: "create_appointment",
            args: { doctorId: "doc_sara", startTime: "10:30" },
            resultSummary: "Booked atomically: CMC-4102B",
            status: "ok",
            timestamp: isoOffsetMinutes(-25)
          }
        ],
        createdAt: isoOffsetMinutes(-25)
      },
      {
        id: "msg_05",
        clinicId: "clinic_crescent",
        conversationId: "conv_02",
        sender: "patient",
        senderName: "Sana Javed",
        text: "Hi, does Crescent accept State Life panel insurance directly for Dr. Ahmed?",
        channel: "whatsapp",
        deliveryStatus: "delivered",
        createdAt: isoOffsetMinutes(-18)
      },
      {
        id: "msg_06",
        clinicId: "clinic_crescent",
        conversationId: "conv_02",
        sender: "ai",
        senderName: "AI Receptionist",
        text: "I want to make sure you get accurate billing information. I am transferring this conversation to our reception desk so a team member can confirm panel coverage.",
        channel: "whatsapp",
        deliveryStatus: "read",
        toolCalls: [
          {
            toolName: "transfer_to_receptionist",
            args: { reason: "Insurance panel billing verification" },
            resultSummary: "Conversation handed over; AI paused",
            status: "ok",
            timestamp: isoOffsetMinutes(-17)
          }
        ],
        createdAt: isoOffsetMinutes(-17)
      },
      {
        id: "msg_07",
        clinicId: "clinic_crescent",
        conversationId: "conv_02",
        sender: "receptionist",
        senderName: "Hina Tariq",
        text: "Hello Sana, we accept State Life reimbursement receipts on arrival. Please bring your panel card when checking in.",
        channel: "whatsapp",
        deliveryStatus: "delivered",
        createdAt: isoOffsetMinutes(-12)
      }
    ],
    reminders: [
      {
        id: "rem_01",
        clinicId: "clinic_crescent",
        appointmentId: "apt_03",
        patientId: "pat_03",
        type: "1h_reminder",
        scheduledFor: isoOffsetMinutes(45),
        status: "pending",
        idempotencyKey: "apt_03:1h_reminder",
        createdAt: isoOffsetMinutes(-60 * 12)
      },
      {
        id: "rem_02",
        clinicId: "clinic_crescent",
        appointmentId: "apt_04",
        patientId: "pat_04",
        type: "no_show_confirmation",
        scheduledFor: isoOffsetMinutes(-60 * 10),
        status: "sent",
        idempotencyKey: "apt_04:no_show_confirmation",
        sentAt: isoOffsetMinutes(-60 * 10),
        createdAt: isoOffsetMinutes(-60 * 20)
      },
      {
        id: "rem_03",
        clinicId: "clinic_crescent",
        appointmentId: "apt_05",
        patientId: "pat_05",
        type: "1h_reminder",
        scheduledFor: isoOffsetMinutes(90),
        status: "pending",
        idempotencyKey: "apt_05:1h_reminder",
        createdAt: isoOffsetMinutes(-120)
      }
    ],
    calendar_integrations: [
      {
        id: "cal_01",
        clinicId: "clinic_crescent",
        doctorId: "doc_ahmed",
        provider: "google_calendar",
        calendarId: "primary",
        connectedEmail: "dr.ahmed.clinic@gmail.com",
        status: "connected",
        blockBusyEvents: true,
        lastSyncedAt: isoOffsetMinutes(-5),
        updatedAt: now
      },
      {
        id: "cal_02",
        clinicId: "clinic_crescent",
        doctorId: "doc_sara",
        provider: "google_calendar",
        calendarId: "primary",
        connectedEmail: "dr.sara.derm@gmail.com",
        status: "connected",
        blockBusyEvents: true,
        lastSyncedAt: isoOffsetMinutes(-8),
        updatedAt: now
      },
      {
        id: "cal_03",
        clinicId: "clinic_crescent",
        doctorId: "doc_ali",
        provider: "google_calendar",
        calendarId: "primary",
        connectedEmail: "ali.raza@crescentmed.example",
        status: "expired",
        blockBusyEvents: true,
        lastSyncedAt: isoOffsetMinutes(-60 * 48),
        lastError: "OAuth refresh token expired. Reconnect Google Calendar to resume sync.",
        updatedAt: now
      }
    ],
    whatsapp_integrations: [
      {
        id: "wa_01",
        clinicId: "clinic_crescent",
        branchId: "branch_cmc_main",
        phoneNumberId: "dev_phone_cmc_01",
        businessAccountId: "dev_waba_cmc",
        displayPhoneNumber: "+92 300 555 0190",
        verifyTokenConfigured: Boolean(process.env.WHATSAPP_VERIFY_TOKEN),
        status: process.env.WHATSAPP_ACCESS_TOKEN ? "connected" : "sandbox_mode",
        approvedTemplates: [
          "appointment_confirmation_v1",
          "appointment_reminder_24h_v1",
          "appointment_reminder_1h_v1",
          "waitlist_slot_offer_v1",
          "attendance_confirmation_v1"
        ],
        lastWebhookAt: isoOffsetMinutes(-18),
        updatedAt: now
      },
      {
        id: "wa_02",
        clinicId: "clinic_margalla",
        branchId: "branch_mhc_main",
        phoneNumberId: "dev_phone_mhc_01",
        businessAccountId: "dev_waba_mhc",
        displayPhoneNumber: "+92 321 555 0240",
        verifyTokenConfigured: Boolean(process.env.WHATSAPP_VERIFY_TOKEN),
        status: process.env.WHATSAPP_ACCESS_TOKEN ? "connected" : "sandbox_mode",
        approvedTemplates: [
          "appointment_confirmation_v1",
          "appointment_reminder_1h_v1"
        ],
        lastWebhookAt: isoOffsetMinutes(-40),
        updatedAt: now
      }
    ],
    notification_logs: [
      {
        id: "nlog_01",
        clinicId: "clinic_crescent",
        channel: "whatsapp",
        eventType: "booking_confirmation",
        recipient: "+923002221102",
        payloadSummary: "Booking confirmed: CMC-4102B with Dr. Sara Malik",
        idempotencyKey: "apt_02:booking_confirmation",
        status: "sandbox_logged",
        attempts: 1,
        createdAt: isoOffsetMinutes(-25)
      },
      {
        id: "nlog_02",
        clinicId: "clinic_crescent",
        channel: "whatsapp",
        eventType: "waitlist_accepted",
        recipient: "+923002221105",
        payloadSummary: "Waitlist slot claimed: CMC-4105E with Dr. Ahmed Khan at 14:30",
        idempotencyKey: "wlo_01:accepted",
        status: "sandbox_logged",
        attempts: 1,
        createdAt: isoOffsetMinutes(-120)
      },
      {
        id: "nlog_03",
        clinicId: "clinic_crescent",
        channel: "google_calendar",
        eventType: "calendar_event_create",
        recipient: "ali.raza@crescentmed.example",
        payloadSummary: "Failed to sync CMC-4103C \u2014 OAuth token expired",
        idempotencyKey: "apt_03:gcal_create",
        status: "failed",
        error: "OAuth refresh token expired (needs reconnection)",
        attempts: 3,
        createdAt: isoOffsetMinutes(-60 * 5)
      }
    ],
    audit_logs: [
      {
        id: "aud_01",
        clinicId: "clinic_crescent",
        actorUserId: "usr_cmc_reception",
        actorName: "Hina Tariq",
        actorRole: "receptionist",
        action: "conversation.takeover",
        entityType: "conversation",
        entityId: "conv_02",
        details: "Receptionist took over conversation from AI for billing confirmation.",
        createdAt: isoOffsetMinutes(-15)
      },
      {
        id: "aud_02",
        clinicId: "clinic_crescent",
        actorUserId: "usr_cmc_owner",
        actorName: "Farhan Sheikh",
        actorRole: "clinic_owner",
        action: "appointment.waitlist_recovered",
        entityType: "appointment",
        entityId: "apt_05",
        details: "Recovered cancelled slot into CMC-4105E via waitlist offer wlo_01.",
        createdAt: isoOffsetMinutes(-120)
      }
    ],
    usage_records: [
      {
        id: "usg_cmc",
        clinicId: "clinic_crescent",
        period,
        whatsappMessagesSent: 1284,
        aiTurnsProcessed: 942,
        appointmentsBooked: 187,
        slotsRecovered: 24,
        updatedAt: now
      },
      {
        id: "usg_mhc",
        clinicId: "clinic_margalla",
        period,
        whatsappMessagesSent: 214,
        aiTurnsProcessed: 168,
        appointmentsBooked: 42,
        slotsRecovered: 5,
        updatedAt: now
      }
    ],
    support_access_grants: []
  };
}

// server/security.ts
import crypto from "node:crypto";
var SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString("hex");
var TOKEN_TTL_MS = 1e3 * 60 * 60 * 12;
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, "hex");
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}
function signSessionToken(payload) {
  const fullPayload = { ...payload, exp: Date.now() + TOKEN_TTL_MS };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifySessionToken(token) {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!decoded.exp || decoded.exp < Date.now() || !decoded.userId || !decoded.role) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}
function sanitizeUser(user) {
  const { passwordHash: _ph, resetTokenHash: _rt, ...safe } = user;
  return safe;
}
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  req.session = payload;
  next();
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (!roles.includes(req.session.role)) {
      res.status(403).json({ error: "You do not have permission to perform this action." });
      return;
    }
    next();
  };
}
function resolveEffectiveClinicId(req, requestedClinicId) {
  if (!req.session) return null;
  if (req.session.role === "super_admin") {
    return requestedClinicId || null;
  }
  return req.session.clinicId;
}
var rateBuckets = /* @__PURE__ */ new Map();
function rateLimit(maxRequests, windowMs) {
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    bucket.count += 1;
    if (bucket.count > maxRequests) {
      res.status(429).json({ error: "Too many requests. Please wait a moment and try again." });
      return;
    }
    next();
  };
}
function normalizePhone(raw) {
  const cleaned = raw.replace(/[^\d+]/g, "");
  if (cleaned.startsWith("00")) return `+${cleaned.slice(2)}`;
  if (cleaned.startsWith("+")) return cleaned;
  return cleaned ? `+${cleaned}` : "";
}
function makeId(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}
function makeBookingRef(clinicPrefix = "CLN") {
  const num = crypto.randomInt(1e3, 9999);
  const tag = crypto.randomBytes(1).toString("hex").toUpperCase();
  return `${clinicPrefix}-${num}${tag}`;
}

// server/db.ts
var DATA_DIR = path.resolve(process.cwd(), "data");
var DB_FILE = path.join(DATA_DIR, "clinic_db.json");
var dbCache = null;
var lockChain = Promise.resolve();
function ensureLoaded() {
  if (dbCache) return dbCache;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.clinics) && Array.isArray(parsed.appointments)) {
        dbCache = parsed;
        return dbCache;
      }
    } catch {
    }
  }
  dbCache = createSeedDatabase();
  persistSync(dbCache);
  return dbCache;
}
function persistSync(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}
async function withLock(fn, persist = true) {
  const prev = lockChain;
  let release;
  lockChain = new Promise((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    const db = ensureLoaded();
    const result = await fn(db);
    if (persist) {
      persistSync(db);
    }
    return result;
  } finally {
    release();
  }
}
function readDb() {
  return ensureLoaded();
}
function appendAuditLog(db, params) {
  const entry = {
    id: makeId("aud"),
    ...params,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.audit_logs.unshift(entry);
  if (db.audit_logs.length > 500) {
    db.audit_logs.length = 500;
  }
  return entry;
}
function currentUsagePeriod() {
  const d = /* @__PURE__ */ new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
function incrementUsage(db, clinicId, field, delta = 1) {
  const period = currentUsagePeriod();
  let rec = db.usage_records.find((u) => u.clinicId === clinicId && u.period === period);
  if (!rec) {
    rec = {
      id: makeId("usg"),
      clinicId,
      period,
      whatsappMessagesSent: 0,
      aiTurnsProcessed: 0,
      appointmentsBooked: 0,
      slotsRecovered: 0,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.usage_records.push(rec);
  }
  rec[field] += delta;
  rec.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
}

// server/scheduling.ts
function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}
function minutesToTime(total) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function getPeriod(startMin) {
  if (startMin < 12 * 60) return "morning";
  if (startMin < 17 * 60) return "afternoon";
  return "evening";
}
function overlaps(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}
function getClinicPrefix(clinicName) {
  const letters = clinicName.split(/\s+/).map((w) => w[0] || "").join("").toUpperCase().replace(/[^A-Z]/g, "");
  return (letters || "CLN").slice(0, 3).padEnd(3, "X");
}
function logNotification(db, params) {
  const existing = db.notification_logs.find(
    (n) => n.clinicId === params.clinicId && n.idempotencyKey === params.idempotencyKey
  );
  if (existing) return;
  db.notification_logs.unshift({
    id: makeId("nlog"),
    clinicId: params.clinicId,
    channel: params.channel,
    eventType: params.eventType,
    recipient: params.recipient,
    payloadSummary: params.payloadSummary,
    idempotencyKey: params.idempotencyKey,
    status: params.status,
    error: params.error || null,
    attempts: 1,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (db.notification_logs.length > 500) {
    db.notification_logs.length = 500;
  }
}
function getDayOfWeek(dateStr) {
  const [y, m, d] = dateStr.split("-").map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1).getDay();
}
function computeAvailableSlots(db, params) {
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  const doctor = db.doctors.find((d) => d.id === params.doctorId && d.clinicId === params.clinicId && d.isActive);
  if (!clinic || !doctor) {
    return { slots: [], unavailableReason: "Doctor not found or inactive in this clinic." };
  }
  const branch = params.branchId ? db.branches.find((b) => b.id === params.branchId && b.clinicId === params.clinicId && b.isActive) : db.branches.find((b) => doctor.branchIds.includes(b.id) && b.isActive);
  if (!branch) {
    return { slots: [], unavailableReason: "Selected branch is not available." };
  }
  if (!doctor.branchIds.includes(branch.id)) {
    return { slots: [], unavailableReason: `${doctor.name} is not assigned to ${branch.name}.` };
  }
  if (doctor.leaveDates.includes(params.date)) {
    return { slots: [], unavailableReason: `${doctor.name} is on leave on ${params.date}.` };
  }
  const dow = getDayOfWeek(params.date);
  if (!doctor.workingDays.includes(dow) || !branch.workingDays.includes(dow)) {
    return { slots: [], unavailableReason: `${doctor.name} does not hold clinic hours on this weekday.` };
  }
  const existingDayApts = db.appointments.filter(
    (a) => a.clinicId === params.clinicId && a.doctorId === doctor.id && a.date === params.date && a.status !== "cancelled" && a.status !== "no_show" && a.id !== params.excludeAppointmentId
  );
  const maxDaily = Math.min(
    doctor.maxDailyAppointments || 16,
    clinic.policies.maxDailyAppointmentsPerDoctor || 20
  );
  if (existingDayApts.length >= maxDaily) {
    return { slots: [], unavailableReason: `${doctor.name} has reached the daily appointment limit (${maxDaily}).` };
  }
  const duration = params.duration || doctor.appointmentDuration || clinic.policies.defaultAppointmentDuration || 30;
  const gap = clinic.policies.minGapMinutes || 0;
  const startBound = Math.max(timeToMinutes(doctor.workingHours.start), timeToMinutes(branch.workingHours.start));
  const endBound = Math.min(timeToMinutes(doctor.workingHours.end), timeToMinutes(branch.workingHours.end));
  const blocked = db.blocked_slots.filter(
    (b) => b.clinicId === params.clinicId && b.doctorId === doctor.id && b.date === params.date
  );
  const busyIntervals = [
    ...doctor.breaks.map((br) => ({
      start: timeToMinutes(br.start),
      end: timeToMinutes(br.end),
      kind: "break"
    })),
    ...blocked.map((b) => ({
      start: timeToMinutes(b.startTime),
      end: timeToMinutes(b.endTime),
      kind: b.source
    })),
    ...existingDayApts.map((a) => ({
      start: timeToMinutes(a.startTime) - gap,
      end: timeToMinutes(a.endTime) + gap,
      kind: "appointment"
    }))
  ];
  const step = Math.min(15, duration);
  const candidates = [];
  const preferred = params.preferredTimeRange || "any";
  for (let cursor = startBound; cursor + duration <= endBound; cursor += step) {
    const slotEnd = cursor + duration;
    const hasConflict = busyIntervals.some((iv) => overlaps(cursor, slotEnd, iv.start, iv.end));
    if (hasConflict) continue;
    let score = 100;
    const reasons = [];
    const period = getPeriod(cursor);
    if (preferred !== "any" && period === preferred) {
      score += 35;
      reasons.push(`Matches preferred ${preferred} window`);
    }
    const isAdjacent = existingDayApts.some(
      (a) => Math.abs(cursor - (timeToMinutes(a.endTime) + gap)) <= 5 || Math.abs(timeToMinutes(a.startTime) - gap - slotEnd) <= 5
    );
    if (isAdjacent) {
      score += 20;
      reasons.push("Minimizes schedule gap");
    }
    if (cursor % 30 === 0) {
      score += 10;
    }
    if (reasons.length === 0) {
      reasons.push("Open within configured clinic hours");
    }
    candidates.push({
      date: params.date,
      startTime: minutesToTime(cursor),
      endTime: minutesToTime(slotEnd),
      duration,
      score,
      reason: reasons.join(" \xB7 "),
      period
    });
  }
  const deduped = [];
  const sorted = [...candidates].sort((a, b) => b.score - a.score || a.startTime.localeCompare(b.startTime));
  for (const s of sorted) {
    const sStart = timeToMinutes(s.startTime);
    const tooClose = deduped.some((d) => Math.abs(timeToMinutes(d.startTime) - sStart) < duration);
    if (!tooClose) {
      deduped.push(s);
    }
  }
  if (preferred === "any") {
    deduped.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }
  return { slots: deduped };
}
function isSlotBookable(db, params) {
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  const doctor = db.doctors.find((d) => d.id === params.doctorId && d.clinicId === params.clinicId && d.isActive);
  if (!clinic || !doctor) return { ok: false, error: "Doctor not found or inactive." };
  const branch = db.branches.find((b) => b.id === params.branchId && b.clinicId === params.clinicId && b.isActive);
  if (!branch) return { ok: false, error: "Branch not found or inactive." };
  if (!doctor.branchIds.includes(branch.id)) {
    return { ok: false, error: `${doctor.name} does not practice at ${branch.name}.` };
  }
  if (doctor.leaveDates.includes(params.date)) {
    return { ok: false, error: `${doctor.name} is on leave on ${params.date}.` };
  }
  const dow = getDayOfWeek(params.date);
  if (!doctor.workingDays.includes(dow) || !branch.workingDays.includes(dow)) {
    return { ok: false, error: `${doctor.name} is not scheduled to work on ${params.date}.` };
  }
  const duration = params.duration || doctor.appointmentDuration || clinic.policies.defaultAppointmentDuration || 30;
  const startMin = timeToMinutes(params.startTime);
  const endMin = startMin + duration;
  const startBound = Math.max(timeToMinutes(doctor.workingHours.start), timeToMinutes(branch.workingHours.start));
  const endBound = Math.min(timeToMinutes(doctor.workingHours.end), timeToMinutes(branch.workingHours.end));
  if (startMin < startBound || endMin > endBound) {
    return {
      ok: false,
      error: `Requested time is outside ${doctor.name}'s working hours (${minutesToTime(startBound)}\u2013${minutesToTime(endBound)}).`
    };
  }
  const breakConflict = doctor.breaks.find(
    (br) => overlaps(startMin, endMin, timeToMinutes(br.start), timeToMinutes(br.end))
  );
  if (breakConflict) {
    return { ok: false, error: `Requested time overlaps with ${breakConflict.label} (${breakConflict.start}\u2013${breakConflict.end}).` };
  }
  const blockedConflict = db.blocked_slots.find(
    (b) => b.clinicId === params.clinicId && b.doctorId === doctor.id && b.date === params.date && overlaps(startMin, endMin, timeToMinutes(b.startTime), timeToMinutes(b.endTime))
  );
  if (blockedConflict) {
    return { ok: false, error: `Slot is blocked: ${blockedConflict.reason}.` };
  }
  const existingDayApts = db.appointments.filter(
    (a) => a.clinicId === params.clinicId && a.doctorId === doctor.id && a.date === params.date && a.status !== "cancelled" && a.status !== "no_show" && a.id !== params.excludeAppointmentId
  );
  const aptConflict = existingDayApts.find(
    (a) => overlaps(startMin, endMin, timeToMinutes(a.startTime), timeToMinutes(a.endTime))
  );
  if (aptConflict) {
    return { ok: false, error: `This slot (${params.startTime}\u2013${minutesToTime(endMin)}) is already booked.` };
  }
  const maxDaily = Math.min(
    doctor.maxDailyAppointments || 16,
    clinic.policies.maxDailyAppointmentsPerDoctor || 20
  );
  if (existingDayApts.length >= maxDaily) {
    return { ok: false, error: `${doctor.name} has reached the daily appointment limit (${maxDaily}).` };
  }
  return { ok: true, endTime: minutesToTime(endMin), duration };
}
function createAppointmentAtomic(db, params) {
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  const doctor = db.doctors.find((d) => d.id === params.doctorId && d.clinicId === params.clinicId);
  const patient = db.patients.find((p) => p.id === params.patientId && p.clinicId === params.clinicId);
  if (!clinic || !doctor || !patient) {
    return { error: "Clinic, doctor, or patient record not found in your workspace.", status: 404 };
  }
  const check = isSlotBookable(db, {
    clinicId: params.clinicId,
    doctorId: params.doctorId,
    branchId: params.branchId,
    date: params.date,
    startTime: params.startTime,
    duration: params.duration
  });
  if (!check.ok || !check.endTime || !check.duration) {
    return { error: check.error || "Selected slot is unavailable.", status: 409 };
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const bookingRef = makeBookingRef(getClinicPrefix(clinic.name));
  const calendarConnected = doctor.googleCalendarConnected;
  const appointment = {
    id: makeId("apt"),
    bookingRef,
    clinicId: params.clinicId,
    branchId: params.branchId,
    patientId: params.patientId,
    doctorId: params.doctorId,
    date: params.date,
    startTime: params.startTime,
    endTime: check.endTime,
    duration: check.duration,
    reasonForConsultation: params.reasonForConsultation.trim() || "General consultation",
    status: "confirmed",
    bookingSource: params.bookingSource,
    consultationFee: doctor.consultationFee,
    confirmationStatus: "confirmed",
    confirmationSentAt: now,
    followUpSentAt: null,
    reschedulingHistory: [],
    googleCalendarEventId: calendarConnected ? `gcal_${makeId("evt")}` : null,
    calendarSyncStatus: calendarConnected ? "pending" : "not_connected",
    calendarSyncError: calendarConnected ? null : null,
    reminder24hSent: false,
    reminder1hSent: false,
    createdAt: now,
    updatedAt: now
  };
  db.appointments.unshift(appointment);
  patient.isReturning = true;
  patient.updatedAt = now;
  const aptDateTime = /* @__PURE__ */ new Date(`${params.date}T${params.startTime}:00`);
  if (clinic.policies.remindersEnabled && patient.whatsappOptIn) {
    if (clinic.policies.reminder24hEnabled) {
      db.reminders.push({
        id: makeId("rem"),
        clinicId: params.clinicId,
        appointmentId: appointment.id,
        patientId: patient.id,
        type: "24h_reminder",
        scheduledFor: new Date(aptDateTime.getTime() - 24 * 60 * 6e4).toISOString(),
        status: "pending",
        idempotencyKey: `${appointment.id}:24h_reminder`,
        createdAt: now
      });
    }
    if (clinic.policies.reminder1hEnabled) {
      db.reminders.push({
        id: makeId("rem"),
        clinicId: params.clinicId,
        appointmentId: appointment.id,
        patientId: patient.id,
        type: "1h_reminder",
        scheduledFor: new Date(aptDateTime.getTime() - 60 * 6e4).toISOString(),
        status: "pending",
        idempotencyKey: `${appointment.id}:1h_reminder`,
        createdAt: now
      });
    }
  }
  logNotification(db, {
    clinicId: params.clinicId,
    channel: "whatsapp",
    eventType: "booking_confirmation",
    recipient: patient.phone,
    payloadSummary: `Booking confirmed: ${bookingRef} with ${doctor.name} on ${params.date} at ${params.startTime}`,
    idempotencyKey: `${appointment.id}:booking_confirmation`,
    status: process.env.WHATSAPP_ACCESS_TOKEN ? "sent" : "sandbox_logged"
  });
  if (calendarConnected) {
    appointment.calendarSyncStatus = process.env.GOOGLE_CLIENT_ID ? "pending" : "synced";
    logNotification(db, {
      clinicId: params.clinicId,
      channel: "google_calendar",
      eventType: "calendar_event_create",
      recipient: doctor.googleCalendarEmail || doctor.email,
      payloadSummary: `Synced ${bookingRef} (${params.date} ${params.startTime}\u2013${check.endTime})`,
      idempotencyKey: `${appointment.id}:gcal_create`,
      status: process.env.GOOGLE_CLIENT_ID ? "sent" : "sandbox_logged"
    });
  }
  incrementUsage(db, params.clinicId, "appointmentsBooked", 1);
  if (patient.whatsappOptIn) {
    incrementUsage(db, params.clinicId, "whatsappMessagesSent", 1);
  }
  appendAuditLog(db, {
    clinicId: params.clinicId,
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: "appointment.create",
    entityType: "appointment",
    entityId: appointment.id,
    details: `Booked ${bookingRef} for ${patient.fullName} with ${doctor.name} on ${params.date} at ${params.startTime} (${params.bookingSource}).`
  });
  return { appointment };
}
function triggerNextWaitlistOffer(db, params) {
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  if (!clinic) return null;
  const slotKey = `${params.doctorId}|${params.date}|${params.startTime}`;
  const slotPeriod = getPeriod(timeToMinutes(params.startTime));
  const activeOffer = db.waiting_list_offers.find(
    (o) => o.clinicId === params.clinicId && o.slotKey === slotKey && (o.status === "pending" || o.status === "accepted")
  );
  if (activeOffer) return null;
  const alreadyOfferedEntryIds = new Set(
    db.waiting_list_offers.filter((o) => o.clinicId === params.clinicId && o.slotKey === slotKey).map((o) => o.waitlistEntryId)
  );
  const eligible = db.waiting_lists.filter((w) => {
    if (w.clinicId !== params.clinicId) return false;
    if (w.status !== "waiting") return false;
    if (alreadyOfferedEntryIds.has(w.id)) return false;
    if (w.doctorId !== params.doctorId) return false;
    if (w.branchId && params.branchId && w.branchId !== params.branchId) return false;
    if (w.preferredDates.length > 0 && !w.preferredDates.includes(params.date)) return false;
    if (w.preferredTimeRange !== "any" && w.preferredTimeRange !== slotPeriod) return false;
    if (w.duration > params.duration) return false;
    return true;
  });
  if (eligible.length === 0) return null;
  const rule = clinic.policies.waitlistPriorityRule;
  eligible.sort((a, b) => {
    if (rule === "urgent_first") {
      if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
    } else if (rule === "returning_first") {
      const pa = db.patients.find((p) => p.id === a.patientId);
      const pb = db.patients.find((p) => p.id === b.patientId);
      if (Boolean(pa?.isReturning) !== Boolean(pb?.isReturning)) {
        return pa?.isReturning ? -1 : 1;
      }
    }
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    return a.createdAt.localeCompare(b.createdAt);
  });
  const winner = eligible[0];
  const patient = db.patients.find((p) => p.id === winner.patientId);
  const doctor = db.doctors.find((d) => d.id === params.doctorId);
  if (!patient || !doctor) return null;
  const expiryMins = clinic.policies.waitlistOfferExpiryMinutes || 45;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const offer = {
    id: makeId("wlo"),
    clinicId: params.clinicId,
    waitlistEntryId: winner.id,
    patientId: winner.patientId,
    doctorId: params.doctorId,
    branchId: params.branchId,
    sourceCancelledAppointmentId: params.sourceCancelledAppointmentId,
    slotKey,
    date: params.date,
    startTime: params.startTime,
    endTime: params.endTime,
    duration: params.duration,
    status: "pending",
    expiresAt: new Date(Date.now() + expiryMins * 6e4).toISOString(),
    respondedAt: null,
    createdAt: now
  };
  db.waiting_list_offers.unshift(offer);
  winner.status = "offered";
  winner.updatedAt = now;
  logNotification(db, {
    clinicId: params.clinicId,
    channel: "whatsapp",
    eventType: "waitlist_offer",
    recipient: patient.phone,
    payloadSummary: `Good news! An appointment with ${doctor.name} opened on ${params.date} at ${params.startTime}. Reply YES to accept or NO to decline (expires in ${expiryMins} min).`,
    idempotencyKey: `${offer.id}:waitlist_offer`,
    status: process.env.WHATSAPP_ACCESS_TOKEN ? "sent" : "sandbox_logged"
  });
  incrementUsage(db, params.clinicId, "whatsappMessagesSent", 1);
  return offer;
}
function cancelAppointmentAtomic(db, params) {
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  const apt = db.appointments.find((a) => a.id === params.appointmentId && a.clinicId === params.clinicId);
  if (!clinic || !apt) return { error: "Appointment not found.", status: 404 };
  if (apt.status === "cancelled") return { error: "Appointment is already cancelled.", status: 409 };
  if (apt.status === "completed") return { error: "Completed appointments cannot be cancelled.", status: 409 };
  if (params.enforcePolicyWindow) {
    const aptTime = (/* @__PURE__ */ new Date(`${apt.date}T${apt.startTime}:00`)).getTime();
    const hoursUntil = (aptTime - Date.now()) / (1e3 * 60 * 60);
    if (hoursUntil > 0 && hoursUntil < clinic.policies.cancellationWindowHours) {
      return {
        error: `Cancellation policy requires at least ${clinic.policies.cancellationWindowHours} hours notice. Receptionist handover required for late cancellations.`,
        status: 400
      };
    }
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  apt.status = "cancelled";
  apt.cancellationReason = params.reason.trim() || "Cancelled by request";
  apt.updatedAt = now;
  if (apt.googleCalendarEventId) {
    apt.calendarSyncStatus = "pending";
  }
  for (const r of db.reminders) {
    if (r.appointmentId === apt.id && r.status === "pending") {
      r.status = "skipped";
    }
  }
  const patient = db.patients.find((p) => p.id === apt.patientId);
  const doctor = db.doctors.find((d) => d.id === apt.doctorId);
  if (patient && doctor) {
    logNotification(db, {
      clinicId: params.clinicId,
      channel: "whatsapp",
      eventType: "cancellation_confirmation",
      recipient: patient.phone,
      payloadSummary: `Cancelled: ${apt.bookingRef} with ${doctor.name} on ${apt.date} at ${apt.startTime}.`,
      idempotencyKey: `${apt.id}:cancelled`,
      status: process.env.WHATSAPP_ACCESS_TOKEN ? "sent" : "sandbox_logged"
    });
  }
  const waitlistOffer = triggerNextWaitlistOffer(db, {
    clinicId: params.clinicId,
    doctorId: apt.doctorId,
    branchId: apt.branchId,
    date: apt.date,
    startTime: apt.startTime,
    endTime: apt.endTime,
    duration: apt.duration,
    sourceCancelledAppointmentId: apt.id
  });
  appendAuditLog(db, {
    clinicId: params.clinicId,
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: "appointment.cancel",
    entityType: "appointment",
    entityId: apt.id,
    details: `Cancelled ${apt.bookingRef} (${params.reason}). ${waitlistOffer ? `Waitlist offer ${waitlistOffer.id} sent.` : "No eligible waitlist match."}`
  });
  return { appointment: apt, waitlistOffer };
}
function rescheduleAppointmentAtomic(db, params) {
  const apt = db.appointments.find((a) => a.id === params.appointmentId && a.clinicId === params.clinicId);
  if (!apt) return { error: "Appointment not found.", status: 404 };
  if (apt.status === "cancelled" || apt.status === "completed") {
    return { error: `Cannot reschedule a ${apt.status} appointment.`, status: 409 };
  }
  const check = isSlotBookable(db, {
    clinicId: params.clinicId,
    doctorId: apt.doctorId,
    branchId: apt.branchId,
    date: params.newDate,
    startTime: params.newStartTime,
    duration: apt.duration,
    excludeAppointmentId: apt.id
  });
  if (!check.ok || !check.endTime) {
    return { error: check.error || "Selected new slot is unavailable.", status: 409 };
  }
  const oldSlot = { date: apt.date, startTime: apt.startTime, endTime: apt.endTime };
  const now = (/* @__PURE__ */ new Date()).toISOString();
  apt.reschedulingHistory.push({
    previousDate: oldSlot.date,
    previousStartTime: oldSlot.startTime,
    previousEndTime: oldSlot.endTime,
    newDate: params.newDate,
    newStartTime: params.newStartTime,
    newEndTime: check.endTime,
    reason: params.reason.trim() || "Rescheduled",
    changedBy: params.actorName,
    changedAt: now
  });
  apt.date = params.newDate;
  apt.startTime = params.newStartTime;
  apt.endTime = check.endTime;
  apt.status = "rescheduled";
  apt.reminder24hSent = false;
  apt.reminder1hSent = false;
  apt.updatedAt = now;
  const patient = db.patients.find((p) => p.id === apt.patientId);
  const doctor = db.doctors.find((d) => d.id === apt.doctorId);
  if (patient && doctor) {
    logNotification(db, {
      clinicId: params.clinicId,
      channel: "whatsapp",
      eventType: "reschedule_confirmation",
      recipient: patient.phone,
      payloadSummary: `Rescheduled ${apt.bookingRef}: now ${params.newDate} at ${params.newStartTime} with ${doctor.name}.`,
      idempotencyKey: `${apt.id}:rescheduled:${now}`,
      status: process.env.WHATSAPP_ACCESS_TOKEN ? "sent" : "sandbox_logged"
    });
  }
  triggerNextWaitlistOffer(db, {
    clinicId: params.clinicId,
    doctorId: apt.doctorId,
    branchId: apt.branchId,
    date: oldSlot.date,
    startTime: oldSlot.startTime,
    endTime: oldSlot.endTime,
    duration: apt.duration,
    sourceCancelledAppointmentId: apt.id
  });
  appendAuditLog(db, {
    clinicId: params.clinicId,
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: "appointment.reschedule",
    entityType: "appointment",
    entityId: apt.id,
    details: `Moved ${apt.bookingRef} from ${oldSlot.date} ${oldSlot.startTime} to ${params.newDate} ${params.newStartTime}.`
  });
  return { appointment: apt };
}
function respondToWaitlistOfferAtomic(db, params) {
  const offer = db.waiting_list_offers.find((o) => o.id === params.offerId && o.clinicId === params.clinicId);
  if (!offer) return { error: "Waitlist offer not found.", status: 404 };
  if (offer.status !== "pending") {
    return { error: `This offer is no longer active (status: ${offer.status}).`, status: 409 };
  }
  const entry = db.waiting_lists.find((w) => w.id === offer.waitlistEntryId);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (new Date(offer.expiresAt).getTime() < Date.now()) {
    offer.status = "expired";
    offer.respondedAt = now;
    if (entry) {
      entry.status = "expired";
      entry.updatedAt = now;
    }
    const nextOffer = triggerNextWaitlistOffer(db, {
      clinicId: offer.clinicId,
      doctorId: offer.doctorId,
      branchId: offer.branchId,
      date: offer.date,
      startTime: offer.startTime,
      endTime: offer.endTime,
      duration: offer.duration,
      sourceCancelledAppointmentId: offer.sourceCancelledAppointmentId
    });
    return { offer, nextOffer, error: "Offer had expired and was passed to the next eligible patient.", status: 410 };
  }
  if (params.decision === "decline") {
    offer.status = "declined";
    offer.respondedAt = now;
    if (entry) {
      entry.status = "declined";
      entry.updatedAt = now;
    }
    const nextOffer = triggerNextWaitlistOffer(db, {
      clinicId: offer.clinicId,
      doctorId: offer.doctorId,
      branchId: offer.branchId,
      date: offer.date,
      startTime: offer.startTime,
      endTime: offer.endTime,
      duration: offer.duration,
      sourceCancelledAppointmentId: offer.sourceCancelledAppointmentId
    });
    appendAuditLog(db, {
      clinicId: offer.clinicId,
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: "waitlist.decline",
      entityType: "waitlist_offer",
      entityId: offer.id,
      details: `Waitlist offer declined; ${nextOffer ? `offered next to ${nextOffer.patientId}.` : "no further eligible entries."}`
    });
    return { offer, nextOffer };
  }
  const alreadyClaimed = db.waiting_list_offers.find(
    (o) => o.clinicId === offer.clinicId && o.slotKey === offer.slotKey && o.status === "accepted" && o.id !== offer.id
  );
  if (alreadyClaimed) {
    offer.status = "slot_taken";
    offer.respondedAt = now;
    return { offer, error: "Another patient has already claimed this appointment slot.", status: 409 };
  }
  const booking = createAppointmentAtomic(db, {
    clinicId: offer.clinicId,
    branchId: offer.branchId,
    patientId: offer.patientId,
    doctorId: offer.doctorId,
    date: offer.date,
    startTime: offer.startTime,
    duration: offer.duration,
    reasonForConsultation: "Recovered appointment from waiting list",
    bookingSource: "waitlist_recovery",
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole
  });
  if (!booking.appointment) {
    offer.status = "slot_taken";
    offer.respondedAt = now;
    return { offer, error: booking.error || "Slot is no longer available.", status: 409 };
  }
  offer.status = "accepted";
  offer.respondedAt = now;
  if (entry) {
    entry.status = "accepted";
    entry.updatedAt = now;
  }
  for (const other of db.waiting_list_offers) {
    if (other.id !== offer.id && other.slotKey === offer.slotKey && other.status === "pending") {
      other.status = "slot_taken";
      other.respondedAt = now;
    }
  }
  incrementUsage(db, offer.clinicId, "slotsRecovered", 1);
  return { offer, appointment: booking.appointment };
}
function runAutomationSweep(db, targetClinicId) {
  let remindersSent = 0;
  let offersExpired = 0;
  let followUpsSent = 0;
  let unconfirmedReleased = 0;
  const nowMs = Date.now();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const clinics = targetClinicId ? db.clinics.filter((c) => c.id === targetClinicId) : db.clinics;
  for (const clinic of clinics) {
    if (clinic.status !== "active") continue;
    for (const apt of db.appointments) {
      if (apt.clinicId !== clinic.id) continue;
      if (!["confirmed", "pending", "rescheduled"].includes(apt.status)) continue;
      const patient = db.patients.find((p) => p.id === apt.patientId);
      const doctor = db.doctors.find((d) => d.id === apt.doctorId);
      if (!patient || !doctor || !patient.whatsappOptIn || !clinic.policies.remindersEnabled) continue;
      const aptMs = (/* @__PURE__ */ new Date(`${apt.date}T${apt.startTime}:00`)).getTime();
      const hoursAway = (aptMs - nowMs) / (1e3 * 60 * 60);
      if (clinic.policies.reminder24hEnabled && !apt.reminder24hSent && hoursAway <= 24 && hoursAway > 1) {
        apt.reminder24hSent = true;
        apt.updatedAt = nowIso;
        remindersSent += 1;
        logNotification(db, {
          clinicId: clinic.id,
          channel: "whatsapp",
          eventType: "appointment_reminder_24h",
          recipient: patient.phone,
          payloadSummary: `24h reminder: ${patient.fullName}, appointment with ${doctor.name} on ${apt.date} at ${apt.startTime}.`,
          idempotencyKey: `${apt.id}:24h_reminder`,
          status: process.env.WHATSAPP_ACCESS_TOKEN ? "sent" : "sandbox_logged"
        });
        incrementUsage(db, clinic.id, "whatsappMessagesSent", 1);
      }
      if (clinic.policies.reminder1hEnabled && !apt.reminder1hSent && hoursAway <= 1.25 && hoursAway > 0) {
        apt.reminder1hSent = true;
        apt.updatedAt = nowIso;
        remindersSent += 1;
        logNotification(db, {
          clinicId: clinic.id,
          channel: "whatsapp",
          eventType: "appointment_reminder_1h",
          recipient: patient.phone,
          payloadSummary: `1h reminder: Your appointment with ${doctor.name} starts at ${apt.startTime}. Ref: ${apt.bookingRef}.`,
          idempotencyKey: `${apt.id}:1h_reminder`,
          status: process.env.WHATSAPP_ACCESS_TOKEN ? "sent" : "sandbox_logged"
        });
        incrementUsage(db, clinic.id, "whatsappMessagesSent", 1);
      }
      if (apt.confirmationStatus === "unconfirmed" && hoursAway <= clinic.policies.noShowConfirmationLeadHours && hoursAway > 0) {
        apt.confirmationStatus = "follow_up_sent";
        apt.followUpSentAt = nowIso;
        apt.updatedAt = nowIso;
        followUpsSent += 1;
        logNotification(db, {
          clinicId: clinic.id,
          channel: "whatsapp",
          eventType: "no_show_followup",
          recipient: patient.phone,
          payloadSummary: `We haven't received your confirmation yet for ${apt.bookingRef} (${apt.date} ${apt.startTime}). Reply YES to confirm.`,
          idempotencyKey: `${apt.id}:no_show_followup`,
          status: process.env.WHATSAPP_ACCESS_TOKEN ? "sent" : "sandbox_logged"
        });
      }
      const doctorOverride = doctor.autoReleaseUnconfirmedOverride;
      const allowAutoRelease = doctorOverride !== null && doctorOverride !== void 0 ? doctorOverride : clinic.policies.autoReleaseUnconfirmed;
      if (allowAutoRelease && apt.status === "pending" && apt.confirmationStatus === "follow_up_sent" && hoursAway <= 1 && hoursAway > 0) {
        cancelAppointmentAtomic(db, {
          clinicId: clinic.id,
          appointmentId: apt.id,
          reason: "Auto-released: unconfirmed per clinic policy",
          actorUserId: "system_worker",
          actorName: "Automation Worker",
          actorRole: "clinic_owner"
        });
        unconfirmedReleased += 1;
      }
    }
    for (const offer of db.waiting_list_offers) {
      if (offer.clinicId !== clinic.id || offer.status !== "pending") continue;
      if (new Date(offer.expiresAt).getTime() <= nowMs) {
        offer.status = "expired";
        offer.respondedAt = nowIso;
        const entry = db.waiting_lists.find((w) => w.id === offer.waitlistEntryId);
        if (entry) {
          entry.status = "expired";
          entry.updatedAt = nowIso;
        }
        offersExpired += 1;
        triggerNextWaitlistOffer(db, {
          clinicId: offer.clinicId,
          doctorId: offer.doctorId,
          branchId: offer.branchId,
          date: offer.date,
          startTime: offer.startTime,
          endTime: offer.endTime,
          duration: offer.duration,
          sourceCancelledAppointmentId: offer.sourceCancelledAppointmentId
        });
      }
    }
  }
  return { remindersSent, offersExpired, followUpsSent, unconfirmedReleased };
}

// server/gemini.ts
import { GoogleGenAI } from "@google/genai";
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in server secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
}
var RECEPTIONIST_TOOLS = [
  {
    type: "function",
    name: "get_clinic_information",
    description: "Returns clinic details, branches, working hours, timezone, and cancellation policies.",
    parameters: { type: "object", properties: {} }
  },
  {
    type: "function",
    name: "get_doctors",
    description: "Lists active doctors in this clinic, their specializations, fees, durations, and branches.",
    parameters: {
      type: "object",
      properties: {
        specialization: { type: "string", description: "Optional specialty keyword filter." }
      }
    }
  },
  {
    type: "function",
    name: "get_doctor_availability",
    description: "Checks real-time available appointment slots for a specific doctor and date (YYYY-MM-DD).",
    parameters: {
      type: "object",
      properties: {
        doctorId: { type: "string", description: "Doctor ID from get_doctors." },
        date: { type: "string", description: "Date in YYYY-MM-DD format." },
        branchId: { type: "string", description: "Optional branch ID." },
        preferredTimeRange: {
          type: "string",
          description: "morning, afternoon, evening, or any"
        }
      },
      required: ["doctorId", "date"]
    }
  },
  {
    type: "function",
    name: "create_appointment",
    description: "Atomically books a confirmed appointment after revalidating availability. Never claim booked unless this returns success.",
    parameters: {
      type: "object",
      properties: {
        doctorId: { type: "string", description: "Doctor ID" },
        branchId: { type: "string", description: "Branch ID (optional, defaults to doctor primary branch)" },
        date: { type: "string", description: "YYYY-MM-DD" },
        startTime: { type: "string", description: "HH:mm 24-hour format" },
        reasonForConsultation: { type: "string", description: "Patient reason in their own words" },
        patientName: { type: "string", description: "Patient full name if provided" }
      },
      required: ["doctorId", "date", "startTime"]
    }
  },
  {
    type: "function",
    name: "get_patient_appointments",
    description: "Returns upcoming and recent appointments belonging strictly to the current patient.",
    parameters: { type: "object", properties: {} }
  },
  {
    type: "function",
    name: "cancel_appointment",
    description: "Cancels one of the current patient appointments and triggers waitlist recovery.",
    parameters: {
      type: "object",
      properties: {
        appointmentId: { type: "string", description: "Appointment ID or bookingRef" },
        reason: { type: "string", description: "Reason for cancellation" }
      },
      required: ["appointmentId"]
    }
  },
  {
    type: "function",
    name: "reschedule_appointment",
    description: "Reschedules an existing appointment of the current patient to a new available date and startTime.",
    parameters: {
      type: "object",
      properties: {
        appointmentId: { type: "string", description: "Appointment ID or bookingRef" },
        newDate: { type: "string", description: "YYYY-MM-DD" },
        newStartTime: { type: "string", description: "HH:mm 24-hour format" },
        reason: { type: "string", description: "Reason for rescheduling" }
      },
      required: ["appointmentId", "newDate", "newStartTime"]
    }
  },
  {
    type: "function",
    name: "join_waitlist",
    description: "Registers the current patient on the waiting list for a doctor when their preferred slot is full.",
    parameters: {
      type: "object",
      properties: {
        doctorId: { type: "string", description: "Doctor ID" },
        preferredDate: { type: "string", description: "Preferred date YYYY-MM-DD" },
        preferredTimeRange: { type: "string", description: "morning, afternoon, evening, or any" },
        notes: { type: "string", description: "Additional preference notes" }
      },
      required: ["doctorId", "preferredDate"]
    }
  },
  {
    type: "function",
    name: "check_booking_status",
    description: "Checks status of an appointment belonging to the current patient by booking reference.",
    parameters: {
      type: "object",
      properties: {
        bookingRef: { type: "string", description: "Booking reference like CMC-4102B" }
      },
      required: ["bookingRef"]
    }
  },
  {
    type: "function",
    name: "transfer_to_receptionist",
    description: "Transfers the conversation to a human receptionist and pauses AI replies (use for emergencies, billing/insurance, complaints, or ambiguous requests).",
    parameters: {
      type: "object",
      properties: {
        reason: { type: "string", description: "Why the conversation is being handed over" }
      },
      required: ["reason"]
    }
  }
];
async function executeControlledTool(clinicId, patientId, conversationId, toolName, rawArgs) {
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  return withLock((db) => {
    const clinic = db.clinics.find((c) => c.id === clinicId);
    const patient = db.patients.find((p) => p.id === patientId && p.clinicId === clinicId);
    const conv = db.conversations.find((c) => c.id === conversationId && c.clinicId === clinicId);
    if (!clinic || !patient || !conv) {
      return {
        output: { error: "Unauthorized or missing clinic/patient context." },
        trace: { toolName, args: rawArgs, resultSummary: "Blocked: invalid context", status: "blocked", timestamp: ts }
      };
    }
    if (toolName === "get_clinic_information") {
      const branches = db.branches.filter((b) => b.clinicId === clinicId && b.isActive).map((b) => ({ id: b.id, name: b.name, address: b.address, phone: b.phone, workingHours: b.workingHours }));
      const output = {
        name: clinic.name,
        description: clinic.description,
        city: clinic.city,
        timezone: clinic.timezone,
        workingHours: clinic.workingHours,
        cancellationWindowHours: clinic.policies.cancellationWindowHours,
        defaultAppointmentDuration: clinic.policies.defaultAppointmentDuration,
        branches
      };
      return {
        output,
        trace: { toolName, args: rawArgs, resultSummary: `Returned clinic info (${branches.length} branches)`, status: "ok", timestamp: ts }
      };
    }
    if (toolName === "get_doctors") {
      const spec = String(rawArgs.specialization || "").toLowerCase().trim();
      const doctors = db.doctors.filter((d) => d.clinicId === clinicId && d.isActive).filter((d) => !spec || d.specialization.toLowerCase().includes(spec) || d.description.toLowerCase().includes(spec)).map((d) => ({
        id: d.id,
        name: d.name,
        specialization: d.specialization,
        consultationFee: d.consultationFee,
        currency: d.currency,
        appointmentDuration: d.appointmentDuration,
        branchIds: d.branchIds,
        workingHours: d.workingHours,
        leaveDates: d.leaveDates
      }));
      return {
        output: { doctors },
        trace: { toolName, args: rawArgs, resultSummary: `Found ${doctors.length} matching doctor(s)`, status: "ok", timestamp: ts }
      };
    }
    if (toolName === "get_doctor_availability") {
      const doctorId = String(rawArgs.doctorId || "");
      const date = String(rawArgs.date || "");
      const branchId = rawArgs.branchId ? String(rawArgs.branchId) : void 0;
      const prefRaw = String(rawArgs.preferredTimeRange || "any");
      const preferredTimeRange = ["morning", "afternoon", "evening", "any"].includes(prefRaw) ? prefRaw : "any";
      const result = computeAvailableSlots(db, {
        clinicId,
        doctorId,
        branchId,
        date,
        preferredTimeRange
      });
      const topSlots = result.slots.slice(0, 6);
      return {
        output: {
          date,
          availableCount: result.slots.length,
          slots: topSlots,
          unavailableReason: result.unavailableReason || null
        },
        trace: {
          toolName,
          args: rawArgs,
          resultSummary: result.unavailableReason ? result.unavailableReason : `${topSlots.length} of ${result.slots.length} available slots returned`,
          status: "ok",
          timestamp: ts
        }
      };
    }
    if (toolName === "create_appointment") {
      const doctorId = String(rawArgs.doctorId || "");
      const doctor = db.doctors.find((d) => d.id === doctorId && d.clinicId === clinicId);
      const branchId = String(rawArgs.branchId || doctor?.branchIds[0] || "");
      const date = String(rawArgs.date || "");
      const startTime = String(rawArgs.startTime || "");
      const reason = String(rawArgs.reasonForConsultation || "Consultation booked via WhatsApp AI");
      if (rawArgs.patientName && String(rawArgs.patientName).trim().length >= 2) {
        const cleanName = String(rawArgs.patientName).trim().slice(0, 80);
        patient.fullName = cleanName;
        conv.patientName = cleanName;
      }
      const created = createAppointmentAtomic(db, {
        clinicId,
        branchId,
        patientId,
        doctorId,
        date,
        startTime,
        reasonForConsultation: reason,
        bookingSource: "whatsapp_ai",
        actorUserId: "ai_receptionist",
        actorName: "AI Receptionist",
        actorRole: "receptionist"
      });
      if (!created.appointment) {
        return {
          output: { success: false, error: created.error },
          trace: { toolName, args: rawArgs, resultSummary: `Booking rejected: ${created.error}`, status: "error", timestamp: ts }
        };
      }
      conv.relatedAppointmentId = created.appointment.id;
      return {
        output: {
          success: true,
          appointmentId: created.appointment.id,
          bookingRef: created.appointment.bookingRef,
          date: created.appointment.date,
          startTime: created.appointment.startTime,
          endTime: created.appointment.endTime,
          doctorName: doctor?.name || ""
        },
        trace: {
          toolName,
          args: rawArgs,
          resultSummary: `Booked atomically: ${created.appointment.bookingRef} (${date} ${startTime})`,
          status: "ok",
          timestamp: ts
        }
      };
    }
    if (toolName === "get_patient_appointments") {
      const list = db.appointments.filter((a) => a.clinicId === clinicId && a.patientId === patientId).slice(0, 10).map((a) => ({
        appointmentId: a.id,
        bookingRef: a.bookingRef,
        doctorName: db.doctors.find((d) => d.id === a.doctorId)?.name || "Doctor",
        date: a.date,
        startTime: a.startTime,
        status: a.status,
        reason: a.reasonForConsultation
      }));
      return {
        output: { appointments: list },
        trace: { toolName, args: rawArgs, resultSummary: `Returned ${list.length} patient appointment(s)`, status: "ok", timestamp: ts }
      };
    }
    if (toolName === "cancel_appointment") {
      const refOrId = String(rawArgs.appointmentId || "");
      const apt = db.appointments.find(
        (a) => a.clinicId === clinicId && a.patientId === patientId && (a.id === refOrId || a.bookingRef.toLowerCase() === refOrId.toLowerCase())
      );
      if (!apt) {
        return {
          output: { success: false, error: "Appointment not found for this patient." },
          trace: { toolName, args: rawArgs, resultSummary: "Blocked: appointment not found for patient", status: "blocked", timestamp: ts }
        };
      }
      const res = cancelAppointmentAtomic(db, {
        clinicId,
        appointmentId: apt.id,
        reason: String(rawArgs.reason || "Cancelled via WhatsApp AI"),
        actorUserId: "ai_receptionist",
        actorName: "AI Receptionist",
        actorRole: "receptionist",
        enforcePolicyWindow: true
      });
      if (!res.appointment) {
        return {
          output: { success: false, error: res.error },
          trace: { toolName, args: rawArgs, resultSummary: `Rejected: ${res.error}`, status: "error", timestamp: ts }
        };
      }
      return {
        output: {
          success: true,
          bookingRef: res.appointment.bookingRef,
          waitlistRecoveryTriggered: Boolean(res.waitlistOffer)
        },
        trace: {
          toolName,
          args: rawArgs,
          resultSummary: `Cancelled ${res.appointment.bookingRef}${res.waitlistOffer ? " \xB7 waitlist offer sent" : ""}`,
          status: "ok",
          timestamp: ts
        }
      };
    }
    if (toolName === "reschedule_appointment") {
      const refOrId = String(rawArgs.appointmentId || "");
      const apt = db.appointments.find(
        (a) => a.clinicId === clinicId && a.patientId === patientId && (a.id === refOrId || a.bookingRef.toLowerCase() === refOrId.toLowerCase())
      );
      if (!apt) {
        return {
          output: { success: false, error: "Appointment not found for this patient." },
          trace: { toolName, args: rawArgs, resultSummary: "Blocked: appointment not found for patient", status: "blocked", timestamp: ts }
        };
      }
      const res = rescheduleAppointmentAtomic(db, {
        clinicId,
        appointmentId: apt.id,
        newDate: String(rawArgs.newDate || ""),
        newStartTime: String(rawArgs.newStartTime || ""),
        reason: String(rawArgs.reason || "Rescheduled via WhatsApp AI"),
        actorUserId: "ai_receptionist",
        actorName: "AI Receptionist",
        actorRole: "receptionist"
      });
      if (!res.appointment) {
        return {
          output: { success: false, error: res.error },
          trace: { toolName, args: rawArgs, resultSummary: `Rejected: ${res.error}`, status: "error", timestamp: ts }
        };
      }
      return {
        output: {
          success: true,
          bookingRef: res.appointment.bookingRef,
          newDate: res.appointment.date,
          newStartTime: res.appointment.startTime
        },
        trace: {
          toolName,
          args: rawArgs,
          resultSummary: `Rescheduled ${res.appointment.bookingRef} to ${res.appointment.date} ${res.appointment.startTime}`,
          status: "ok",
          timestamp: ts
        }
      };
    }
    if (toolName === "join_waitlist") {
      const doctorId = String(rawArgs.doctorId || "");
      const doctor = db.doctors.find((d) => d.id === doctorId && d.clinicId === clinicId);
      if (!doctor) {
        return {
          output: { success: false, error: "Doctor not found." },
          trace: { toolName, args: rawArgs, resultSummary: "Doctor not found", status: "error", timestamp: ts }
        };
      }
      const prefRaw = String(rawArgs.preferredTimeRange || "any");
      const preferredTimeRange = ["morning", "afternoon", "evening", "any"].includes(prefRaw) ? prefRaw : "any";
      const entry = {
        id: makeId("wl"),
        clinicId,
        branchId: doctor.branchIds[0] || "",
        patientId,
        doctorId,
        preferredDates: [String(rawArgs.preferredDate || "")],
        preferredTimeRange,
        duration: doctor.appointmentDuration,
        isUrgent: false,
        priorityScore: patient.isReturning ? 110 : 100,
        status: "waiting",
        notes: String(rawArgs.notes || "Added via WhatsApp AI"),
        createdAt: ts,
        updatedAt: ts
      };
      db.waiting_lists.unshift(entry);
      return {
        output: { success: true, waitlistId: entry.id, doctorName: doctor.name },
        trace: { toolName, args: rawArgs, resultSummary: `Added to waitlist for ${doctor.name}`, status: "ok", timestamp: ts }
      };
    }
    if (toolName === "check_booking_status") {
      const ref = String(rawArgs.bookingRef || "").toLowerCase();
      const apt = db.appointments.find(
        (a) => a.clinicId === clinicId && a.patientId === patientId && a.bookingRef.toLowerCase() === ref
      );
      if (!apt) {
        return {
          output: { found: false, message: "No booking found with that reference for your phone number." },
          trace: { toolName, args: rawArgs, resultSummary: "No matching booking for patient", status: "ok", timestamp: ts }
        };
      }
      return {
        output: {
          found: true,
          bookingRef: apt.bookingRef,
          status: apt.status,
          date: apt.date,
          startTime: apt.startTime,
          doctorName: db.doctors.find((d) => d.id === apt.doctorId)?.name || "Doctor"
        },
        trace: { toolName, args: rawArgs, resultSummary: `${apt.bookingRef} is ${apt.status}`, status: "ok", timestamp: ts }
      };
    }
    if (toolName === "transfer_to_receptionist") {
      const reason = String(rawArgs.reason || "Requested human assistance");
      conv.mode = "human_takeover";
      conv.handoverReason = reason;
      conv.unreadCount += 1;
      conv.updatedAt = ts;
      appendAuditLog(db, {
        clinicId,
        actorUserId: "ai_receptionist",
        actorName: "AI Receptionist",
        actorRole: "receptionist",
        action: "conversation.ai_handover",
        entityType: "conversation",
        entityId: conv.id,
        details: `AI transferred ${patient.fullName} to reception: ${reason}`
      });
      return {
        output: { transferred: true, mode: "human_takeover", reason },
        trace: { toolName, args: rawArgs, resultSummary: `Handed over to reception: ${reason}`, status: "ok", timestamp: ts }
      };
    }
    return {
      output: { error: `Unknown tool: ${toolName}` },
      trace: { toolName, args: rawArgs, resultSummary: "Unknown tool blocked", status: "blocked", timestamp: ts }
    };
  });
}
async function runAiReceptionistTurn(params) {
  const context = await withLock((db) => {
    const clinic = db.clinics.find((c) => c.id === params.clinicId);
    const patient = db.patients.find((p) => p.id === params.patientId && p.clinicId === params.clinicId);
    const conv = db.conversations.find((c) => c.id === params.conversationId && c.clinicId === params.clinicId);
    if (!clinic || !patient || !conv) {
      throw new Error("Conversation context not found.");
    }
    const recentMsgs = db.messages.filter((m) => m.conversationId === conv.id && m.clinicId === params.clinicId).slice(-12);
    return {
      clinicName: clinic.name,
      timezone: clinic.timezone,
      cancellationWindowHours: clinic.policies.cancellationWindowHours,
      patientName: patient.fullName,
      patientLanguage: patient.preferredLanguage,
      mode: conv.mode,
      recentMsgs
    };
  }, false);
  if (context.mode === "human_takeover") {
    return {
      replyText: "",
      toolCalls: [],
      modeAfter: "human_takeover",
      pausedForHuman: true
    };
  }
  const ai = getGeminiClient();
  const todayIso = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const systemInstruction = [
    `You are the polite, professional AI WhatsApp receptionist for ${context.clinicName}.`,
    `Today's date is ${todayIso}. Timezone: ${context.timezone}.`,
    `Current patient name on file: ${context.patientName}.`,
    `Cancellation notice policy: ${context.cancellationWindowHours} hours.`,
    `Language support: Mirror the patient's language naturally (English, Urdu, or Roman Urdu).`,
    `STRICT RULES:`,
    `1. Never invent doctors, fees, working hours, policies, or available slots. Always call get_doctors and get_doctor_availability.`,
    `2. Never confirm a booking, cancellation, or reschedule unless the corresponding tool returned success: true.`,
    `3. Never diagnose medical conditions or recommend prescriptions.`,
    `4. EMERGENCY SAFETY: If the patient describes severe/emergency symptoms (chest pain, difficulty breathing, severe bleeding, stroke signs, unconsciousness, suicidal thoughts), immediately stop routine booking, advise urgent emergency medical care, and call transfer_to_receptionist.`,
    `5. If the patient asks about insurance panel billing, refunds, complaints, or requests a human, call transfer_to_receptionist.`,
    `6. Keep WhatsApp replies concise, warm, clear, and well-formatted. Avoid asking for info already provided.`,
    `7. When listing doctors or slots, present clean short lines so patients can reply easily.`
  ].join("\n");
  const priorTranscript = context.recentMsgs.filter((m) => m.sender === "patient" || m.sender === "ai" || m.sender === "receptionist").map((m) => ({
    type: m.sender === "patient" ? "user_input" : "model_output",
    content: [{ type: "text", text: m.text }]
  }));
  const conversationInput = [
    ...priorTranscript,
    { type: "user_input", content: [{ type: "text", text: params.userMessage }] }
  ];
  const allTraces = [];
  let currentInput = conversationInput;
  let finalReply = "";
  const maxToolRounds = 4;
  for (let round = 0; round < maxToolRounds; round++) {
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: currentInput,
      system_instruction: systemInstruction,
      tools: RECEPTIONIST_TOOLS,
      store: false
    });
    const pendingCalls = (interaction.steps ?? []).filter(
      (step) => step.type === "function_call"
    );
    if (pendingCalls.length === 0) {
      finalReply = (interaction.output_text ?? "").trim();
      break;
    }
    const resultSteps = [];
    for (const call of pendingCalls) {
      const argsObj = call.arguments && typeof call.arguments === "object" ? call.arguments : {};
      const exec = await executeControlledTool(
        params.clinicId,
        params.patientId,
        params.conversationId,
        call.name,
        argsObj
      );
      allTraces.push(exec.trace);
      resultSteps.push({
        type: "function_result",
        call_id: call.id,
        name: call.name,
        result: JSON.stringify(exec.output)
      });
    }
    currentInput = [
      ...currentInput,
      ...interaction.steps ?? [],
      ...resultSteps
    ];
    finalReply = (interaction.output_text ?? "").trim();
  }
  const updatedMode = await withLock((db) => {
    incrementUsage(db, params.clinicId, "aiTurnsProcessed", 1);
    const conv = db.conversations.find((c) => c.id === params.conversationId && c.clinicId === params.clinicId);
    return conv?.mode || "ai_active";
  });
  if (!finalReply) {
    finalReply = allTraces.some((t) => t.toolName === "transfer_to_receptionist") ? "I have transferred your conversation to our reception desk so a team member can assist you right away." : "Could you please clarify your preferred doctor, date, or time so I can check live availability for you?";
  }
  return {
    replyText: finalReply,
    toolCalls: allTraces,
    modeAfter: updatedMode
  };
}

// server/integrations.ts
function buildN8nWorkflows(baseUrl) {
  const safeBase = baseUrl.replace(/\/+$/, "") || "https://your-clinic-app.example";
  return [
    {
      id: "n8n_reminders",
      name: "Appointment Reminders (24h & 1h)",
      description: "Runs every 15 minutes and invokes the idempotent reminder sweep endpoint to dispatch 24h and 1h WhatsApp reminders without duplicates.",
      triggerSchedule: "Every 15 minutes",
      workflowJson: {
        name: "AI Clinic - 24h & 1h Appointment Reminders",
        nodes: [
          {
            name: "Schedule Trigger",
            type: "n8n-nodes-base.scheduleTrigger",
            parameters: { rule: { interval: [{ field: "minutes", minutesInterval: 15 }] } }
          },
          {
            name: "Trigger Idempotent Reminder Sweep",
            type: "n8n-nodes-base.httpRequest",
            parameters: {
              method: "POST",
              url: `${safeBase}/api/automations/n8n/sweep`,
              authentication: "genericCredentialType",
              headerParameters: {
                parameters: [{ name: "X-N8N-Webhook-Secret", value: "={{$env.N8N_WEBHOOK_SECRET}}" }]
              },
              jsonParameters: true,
              bodyParametersJson: '{"job":"reminders"}'
            }
          }
        ],
        connections: {
          "Schedule Trigger": { main: [[{ node: "Trigger Idempotent Reminder Sweep", type: "main", index: 0 }]] }
        }
      }
    },
    {
      id: "n8n_waitlist_expiry",
      name: "Waitlist Recovery & Offer Expiry",
      description: "Checks expired waiting-list slot offers every 10 minutes and cascades the slot to the next eligible patient atomically.",
      triggerSchedule: "Every 10 minutes",
      workflowJson: {
        name: "AI Clinic - Waitlist Offer Expiry",
        nodes: [
          {
            name: "Schedule Trigger",
            type: "n8n-nodes-base.scheduleTrigger",
            parameters: { rule: { interval: [{ field: "minutes", minutesInterval: 10 }] } }
          },
          {
            name: "Cascade Expired Offers",
            type: "n8n-nodes-base.httpRequest",
            parameters: {
              method: "POST",
              url: `${safeBase}/api/automations/n8n/sweep`,
              headerParameters: {
                parameters: [{ name: "X-N8N-Webhook-Secret", value: "={{$env.N8N_WEBHOOK_SECRET}}" }]
              },
              jsonParameters: true,
              bodyParametersJson: '{"job":"waitlist_expiry"}'
            }
          }
        ],
        connections: {
          "Schedule Trigger": { main: [[{ node: "Cascade Expired Offers", type: "main", index: 0 }]] }
        }
      }
    },
    {
      id: "n8n_noshow_followup",
      name: "No-Show Confirmation & Follow-up",
      description: "Identifies unconfirmed upcoming appointments, sends WhatsApp follow-ups, and respects clinic-level auto-release policies.",
      triggerSchedule: "Every 30 minutes",
      workflowJson: {
        name: "AI Clinic - No-Show Follow-Up",
        nodes: [
          {
            name: "Schedule Trigger",
            type: "n8n-nodes-base.scheduleTrigger",
            parameters: { rule: { interval: [{ field: "minutes", minutesInterval: 30 }] } }
          },
          {
            name: "Run No-Show Sweep",
            type: "n8n-nodes-base.httpRequest",
            parameters: {
              method: "POST",
              url: `${safeBase}/api/automations/n8n/sweep`,
              headerParameters: {
                parameters: [{ name: "X-N8N-Webhook-Secret", value: "={{$env.N8N_WEBHOOK_SECRET}}" }]
              },
              jsonParameters: true,
              bodyParametersJson: '{"job":"no_show"}'
            }
          }
        ],
        connections: {
          "Schedule Trigger": { main: [[{ node: "Run No-Show Sweep", type: "main", index: 0 }]] }
        }
      }
    },
    {
      id: "n8n_calendar_sync",
      name: "Google Calendar Retry Queue",
      description: "Retries failed or pending Google Calendar event synchronizations safely with idempotency keys.",
      triggerSchedule: "Every 20 minutes",
      workflowJson: {
        name: "AI Clinic - Calendar Sync Repair",
        nodes: [
          {
            name: "Schedule Trigger",
            type: "n8n-nodes-base.scheduleTrigger",
            parameters: { rule: { interval: [{ field: "minutes", minutesInterval: 20 }] } }
          },
          {
            name: "Retry Calendar Queue",
            type: "n8n-nodes-base.httpRequest",
            parameters: {
              method: "POST",
              url: `${safeBase}/api/automations/n8n/calendar-retry`,
              headerParameters: {
                parameters: [{ name: "X-N8N-Webhook-Secret", value: "={{$env.N8N_WEBHOOK_SECRET}}" }]
              },
              jsonParameters: true,
              bodyParametersJson: "{}"
            }
          }
        ],
        connections: {
          "Schedule Trigger": { main: [[{ node: "Retry Calendar Queue", type: "main", index: 0 }]] }
        }
      }
    }
  ];
}
async function dispatchWhatsAppCloudMessage(params) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneId) {
    return { ok: true, mode: "sandbox", externalId: `sbx_${Date.now()}` };
  }
  try {
    const cleanTo = params.to.replace(/[^\d]/g, "");
    const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: cleanTo,
        type: "text",
        text: { body: params.bodyText }
      })
    });
    if (!resp.ok) {
      const errText = await resp.text();
      return { ok: false, mode: "live", error: `WhatsApp Graph API error (${resp.status}): ${errText.slice(0, 200)}` };
    }
    const json = await resp.json();
    return { ok: true, mode: "live", externalId: json.messages?.[0]?.id };
  } catch (err) {
    return { ok: false, mode: "live", error: err instanceof Error ? err.message : "WhatsApp network failure" };
  }
}

// server.ts
var app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
app.get("/api/health", (_req, res) => {
  const db = readDb();
  res.json({
    status: "ok",
    service: "AI Clinic Management System",
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    clinics: db.clinics.length,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    whatsappMode: process.env.WHATSAPP_ACCESS_TOKEN ? "live" : "sandbox_mode",
    googleOAuthMode: process.env.GOOGLE_CLIENT_ID ? "live" : "sandbox_mode",
    databaseMode: process.env.MONGODB_URI ? "mongodb_uri_configured" : "persistent_document_store"
  });
});
var registerSchema = z.object({
  clinicName: z.string().min(2).max(120),
  ownerName: z.string().min(2).max(100),
  email: z.string().email().max(150),
  password: z.string().min(8).max(128),
  phone: z.string().min(6).max(30).optional(),
  city: z.string().max(80).optional(),
  country: z.string().max(80).optional()
});
app.post("/api/auth/register", rateLimit(20, 6e4), async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid registration data." });
    return;
  }
  const { clinicName, ownerName, email, password, phone, city, country } = parsed.data;
  const emailLower = email.trim().toLowerCase();
  const result = await withLock((db) => {
    if (!db.platform_settings.allowPublicRegistration) {
      return { status: 403, error: "Public clinic registration is currently paused." };
    }
    if (db.users.some((u) => u.email.toLowerCase() === emailLower)) {
      return { status: 409, error: "An account with this email already exists." };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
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
      status: "active",
      onboardingCompleted: false,
      onboardingStep: 1,
      subscriptionPlanId: db.platform_settings.defaultPlanId || "plan_starter",
      isDemo: false,
      policies: {
        cancellationWindowHours: 4,
        defaultAppointmentDuration: 30,
        minGapMinutes: 5,
        bookingBufferMinutes: 10,
        maxDailyAppointmentsPerDoctor: 16,
        waitlistPriorityRule: "fcfs",
        waitlistOfferExpiryMinutes: 45,
        remindersEnabled: true,
        reminder24hEnabled: true,
        reminder1hEnabled: true,
        customReminderMinutes: null,
        noShowConfirmationLeadHours: 6,
        noShowFollowUpHours: 2,
        autoReleaseUnconfirmed: false,
        supportedLanguages: ["en", "ur", "roman_ur"],
        allowEmergencyHandover: true
      },
      createdAt: now,
      updatedAt: now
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
      updatedAt: now
    };
    const user = {
      id: userId,
      clinicId,
      name: ownerName.trim(),
      email: emailLower,
      passwordHash: hashPassword(password),
      role: "clinic_owner",
      permissions: ["clinic:all"],
      isActive: true,
      isDemo: false,
      emailVerified: true,
      createdAt: now,
      updatedAt: now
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
      details: `Registered new clinic tenant: ${clinic.name}.`
    });
    const token = signSessionToken({ userId, clinicId, role: user.role, isDemo: false });
    return { status: 201, token, user: sanitizeUser(user), clinic };
  });
  if ("error" in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
});
app.post("/api/auth/login", rateLimit(30, 6e4), async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }
  const db = readDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email && u.isActive);
  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  const clinic = user.clinicId ? db.clinics.find((c) => c.id === user.clinicId) || null : null;
  if (clinic && clinic.status === "suspended") {
    res.status(403).json({ error: "This clinic workspace is suspended. Contact platform support." });
    return;
  }
  const token = signSessionToken({
    userId: user.id,
    clinicId: user.clinicId,
    role: user.role,
    doctorId: user.doctorId,
    isDemo: Boolean(user.isDemo)
  });
  res.json({ token, user: sanitizeUser(user), clinic });
});
app.get("/api/auth/demo-accounts", (_req, res) => {
  const db = readDb();
  const accounts = db.users.filter((u) => u.isDemo && u.isActive).map((u) => ({
    id: u.id,
    name: u.name,
    role: u.role,
    email: u.email,
    clinicName: u.clinicId ? db.clinics.find((c) => c.id === u.clinicId)?.name || "" : "All Clinics (Platform)",
    clinicId: u.clinicId
  }));
  res.json({ accounts });
});
app.post("/api/auth/demo-session", rateLimit(40, 6e4), (req, res) => {
  const demoUserId = String(req.body?.userId || "");
  const db = readDb();
  const user = db.users.find((u) => u.id === demoUserId && u.isDemo && u.isActive);
  if (!user) {
    res.status(404).json({ error: "Demo identity not available." });
    return;
  }
  const clinic = user.clinicId ? db.clinics.find((c) => c.id === user.clinicId && c.isDemo) || null : null;
  const token = signSessionToken({
    userId: user.id,
    clinicId: user.clinicId,
    role: user.role,
    doctorId: user.doctorId,
    isDemo: true
  });
  res.json({ token, user: sanitizeUser(user), clinic });
});
app.post("/api/auth/forgot-password", rateLimit(10, 6e4), async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (!email) {
    res.status(400).json({ error: "Please provide your registered email address." });
    return;
  }
  await withLock((db) => {
    const user = db.users.find((u) => u.email.toLowerCase() === email && !u.isDemo);
    if (user) {
      const resetToken = crypto2.randomBytes(24).toString("hex");
      user.resetTokenHash = crypto2.createHash("sha256").update(resetToken).digest("hex");
      user.resetTokenExpiresAt = new Date(Date.now() + 60 * 6e4).toISOString();
    }
  });
  res.json({ message: "If an account matches that email, password reset instructions have been queued." });
});
app.post("/api/auth/reset-password", rateLimit(10, 6e4), async (req, res) => {
  const token = String(req.body?.token || "");
  const newPassword = String(req.body?.newPassword || "");
  if (!token || newPassword.length < 8) {
    res.status(400).json({ error: "Valid reset token and password (8+ chars) are required." });
    return;
  }
  const hashed = crypto2.createHash("sha256").update(token).digest("hex");
  const ok = await withLock((db) => {
    const user = db.users.find(
      (u) => u.resetTokenHash === hashed && u.resetTokenExpiresAt && new Date(u.resetTokenExpiresAt).getTime() > Date.now()
    );
    if (!user) return false;
    user.passwordHash = hashPassword(newPassword);
    user.resetTokenHash = null;
    user.resetTokenExpiresAt = null;
    user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    return true;
  });
  if (!ok) {
    res.status(400).json({ error: "Reset token is invalid or expired." });
    return;
  }
  res.json({ message: "Password updated successfully." });
});
app.post("/api/auth/logout", (_req, res) => {
  res.json({ ok: true });
});
app.get("/api/auth/me", requireAuth, (req, res) => {
  const db = readDb();
  const user = db.users.find((u) => u.id === req.session.userId && u.isActive);
  if (!user) {
    res.status(401).json({ error: "Session user not found." });
    return;
  }
  const clinic = user.clinicId ? db.clinics.find((c) => c.id === user.clinicId) || null : null;
  res.json({ user: sanitizeUser(user), clinic });
});
app.get("/api/clinics/current", requireAuth, (req, res) => {
  const clinicId = resolveEffectiveClinicId(req, typeof req.query.clinicId === "string" ? req.query.clinicId : null);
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
});
app.put("/api/clinics/current", requireAuth, requireRole("clinic_owner", "super_admin"), async (req, res) => {
  const clinicId = resolveEffectiveClinicId(req, typeof req.body?.clinicId === "string" ? req.body.clinicId : null);
  if (!clinicId) {
    res.status(400).json({ error: "No clinic context." });
    return;
  }
  const updated = await withLock((db) => {
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) return null;
    const b = req.body || {};
    if (typeof b.name === "string" && b.name.trim()) clinic.name = b.name.trim().slice(0, 120);
    if (typeof b.description === "string") clinic.description = b.description.trim().slice(0, 500);
    if (typeof b.address === "string") clinic.address = b.address.trim().slice(0, 200);
    if (typeof b.city === "string") clinic.city = b.city.trim().slice(0, 80);
    if (typeof b.country === "string") clinic.country = b.country.trim().slice(0, 80);
    if (typeof b.phone === "string") clinic.phone = b.phone.trim().slice(0, 40);
    if (typeof b.timezone === "string" && b.timezone.trim()) clinic.timezone = b.timezone.trim().slice(0, 60);
    if (Array.isArray(b.workingDays)) {
      clinic.workingDays = b.workingDays.filter((n) => typeof n === "number" && n >= 0 && n <= 6);
    }
    if (b.workingHours && typeof b.workingHours.start === "string" && typeof b.workingHours.end === "string") {
      clinic.workingHours = { start: b.workingHours.start, end: b.workingHours.end };
    }
    if (typeof b.onboardingStep === "number") clinic.onboardingStep = b.onboardingStep;
    if (typeof b.onboardingCompleted === "boolean") clinic.onboardingCompleted = b.onboardingCompleted;
    if (b.policies && typeof b.policies === "object") {
      const p = b.policies;
      clinic.policies = {
        ...clinic.policies,
        cancellationWindowHours: typeof p.cancellationWindowHours === "number" ? p.cancellationWindowHours : clinic.policies.cancellationWindowHours,
        defaultAppointmentDuration: typeof p.defaultAppointmentDuration === "number" ? p.defaultAppointmentDuration : clinic.policies.defaultAppointmentDuration,
        minGapMinutes: typeof p.minGapMinutes === "number" ? p.minGapMinutes : clinic.policies.minGapMinutes,
        bookingBufferMinutes: typeof p.bookingBufferMinutes === "number" ? p.bookingBufferMinutes : clinic.policies.bookingBufferMinutes,
        maxDailyAppointmentsPerDoctor: typeof p.maxDailyAppointmentsPerDoctor === "number" ? p.maxDailyAppointmentsPerDoctor : clinic.policies.maxDailyAppointmentsPerDoctor,
        waitlistPriorityRule: ["fcfs", "urgent_first", "returning_first"].includes(p.waitlistPriorityRule) ? p.waitlistPriorityRule : clinic.policies.waitlistPriorityRule,
        waitlistOfferExpiryMinutes: typeof p.waitlistOfferExpiryMinutes === "number" ? p.waitlistOfferExpiryMinutes : clinic.policies.waitlistOfferExpiryMinutes,
        remindersEnabled: typeof p.remindersEnabled === "boolean" ? p.remindersEnabled : clinic.policies.remindersEnabled,
        reminder24hEnabled: typeof p.reminder24hEnabled === "boolean" ? p.reminder24hEnabled : clinic.policies.reminder24hEnabled,
        reminder1hEnabled: typeof p.reminder1hEnabled === "boolean" ? p.reminder1hEnabled : clinic.policies.reminder1hEnabled,
        noShowConfirmationLeadHours: typeof p.noShowConfirmationLeadHours === "number" ? p.noShowConfirmationLeadHours : clinic.policies.noShowConfirmationLeadHours,
        noShowFollowUpHours: typeof p.noShowFollowUpHours === "number" ? p.noShowFollowUpHours : clinic.policies.noShowFollowUpHours,
        autoReleaseUnconfirmed: typeof p.autoReleaseUnconfirmed === "boolean" ? p.autoReleaseUnconfirmed : clinic.policies.autoReleaseUnconfirmed,
        allowEmergencyHandover: typeof p.allowEmergencyHandover === "boolean" ? p.allowEmergencyHandover : clinic.policies.allowEmergencyHandover
      };
    }
    clinic.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const actor = db.users.find((u) => u.id === req.session.userId);
    appendAuditLog(db, {
      clinicId,
      actorUserId: req.session.userId,
      actorName: actor?.name || "User",
      actorRole: req.session.role,
      action: "clinic.update",
      entityType: "clinic",
      entityId: clinicId,
      details: `Updated settings and policies for ${clinic.name}.`
    });
    return clinic;
  });
  if (!updated) {
    res.status(404).json({ error: "Clinic not found." });
    return;
  }
  res.json({ clinic: updated });
});
app.get("/api/branches", requireAuth, (req, res) => {
  const clinicId = resolveEffectiveClinicId(req, typeof req.query.clinicId === "string" ? req.query.clinicId : null);
  if (!clinicId) {
    res.json({ branches: [] });
    return;
  }
  const db = readDb();
  const branches = db.branches.filter((b) => b.clinicId === clinicId);
  res.json({ branches });
});
app.post("/api/branches", requireAuth, requireRole("clinic_owner"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const name = String(req.body?.name || "").trim();
  if (!name) {
    res.status(400).json({ error: "Branch name is required." });
    return;
  }
  const result = await withLock((db) => {
    const clinic = db.clinics.find((c) => c.id === clinicId);
    const plan = db.subscriptions.find((p) => p.id === clinic?.subscriptionPlanId);
    const existingCount = db.branches.filter((b) => b.clinicId === clinicId && b.isActive).length;
    if (plan && existingCount >= plan.maxBranches) {
      return { error: `Branch limit reached (${plan.maxBranches}) for your ${plan.name} plan.`, status: 403 };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const branch = {
      id: makeId("br"),
      clinicId,
      name: name.slice(0, 100),
      address: String(req.body?.address || "").trim().slice(0, 220),
      phone: String(req.body?.phone || "").trim().slice(0, 40),
      timezone: String(req.body?.timezone || clinic?.timezone || "Asia/Karachi"),
      workingDays: Array.isArray(req.body?.workingDays) ? req.body.workingDays : [1, 2, 3, 4, 5, 6],
      workingHours: req.body?.workingHours || { start: "09:00", end: "18:00" },
      whatsappNumber: String(req.body?.whatsappNumber || "").trim() || void 0,
      isActive: true,
      createdAt: now,
      updatedAt: now
    };
    db.branches.push(branch);
    return { branch };
  });
  if ("error" in result) {
    res.status(result.status || 400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
});
app.put("/api/branches/:id", requireAuth, requireRole("clinic_owner"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const updated = await withLock((db) => {
    const branch = db.branches.find((b) => b.id === req.params.id && b.clinicId === clinicId);
    if (!branch) return null;
    if (typeof req.body?.name === "string" && req.body.name.trim()) branch.name = req.body.name.trim();
    if (typeof req.body?.address === "string") branch.address = req.body.address.trim();
    if (typeof req.body?.phone === "string") branch.phone = req.body.phone.trim();
    if (typeof req.body?.timezone === "string") branch.timezone = req.body.timezone.trim();
    if (typeof req.body?.whatsappNumber === "string") branch.whatsappNumber = req.body.whatsappNumber.trim();
    if (req.body?.workingHours) branch.workingHours = req.body.workingHours;
    if (typeof req.body?.isActive === "boolean") branch.isActive = req.body.isActive;
    branch.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    return branch;
  });
  if (!updated) {
    res.status(404).json({ error: "Branch not found." });
    return;
  }
  res.json({ branch: updated });
});
app.get("/api/doctors", requireAuth, (req, res) => {
  const clinicId = resolveEffectiveClinicId(req, typeof req.query.clinicId === "string" ? req.query.clinicId : null);
  if (!clinicId) {
    res.json({ doctors: [] });
    return;
  }
  const db = readDb();
  let doctors = db.doctors.filter((d) => d.clinicId === clinicId);
  if (req.session.role === "doctor" && req.session.doctorId) {
    doctors = doctors.filter((d) => d.id === req.session.doctorId);
  }
  res.json({ doctors });
});
app.post("/api/doctors", requireAuth, requireRole("clinic_owner"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const name = String(req.body?.name || "").trim();
  const specialization = String(req.body?.specialization || "").trim();
  if (!name || !specialization) {
    res.status(400).json({ error: "Doctor name and specialization are required." });
    return;
  }
  const result = await withLock((db) => {
    const clinic = db.clinics.find((c) => c.id === clinicId);
    const plan = db.subscriptions.find((p) => p.id === clinic?.subscriptionPlanId);
    const count = db.doctors.filter((d) => d.clinicId === clinicId && d.isActive).length;
    if (plan && count >= plan.maxDoctors) {
      return { error: `Doctor limit reached (${plan.maxDoctors}) for your ${plan.name} plan.`, status: 403 };
    }
    const defaultBranch = db.branches.find((b) => b.clinicId === clinicId && b.isActive);
    const branchIds = Array.isArray(req.body?.branchIds) && req.body.branchIds.length > 0 ? req.body.branchIds.filter((id) => db.branches.some((b) => b.id === id && b.clinicId === clinicId)) : defaultBranch ? [defaultBranch.id] : [];
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const doctor = {
      id: makeId("doc"),
      clinicId,
      branchIds,
      name: name.slice(0, 100),
      specialization: specialization.slice(0, 80),
      description: String(req.body?.description || "").trim().slice(0, 400),
      email: String(req.body?.email || "").trim(),
      phone: String(req.body?.phone || "").trim(),
      consultationFee: Number(req.body?.consultationFee) || 2500,
      currency: String(req.body?.currency || "PKR"),
      appointmentDuration: Number(req.body?.appointmentDuration) || clinic?.policies.defaultAppointmentDuration || 30,
      maxDailyAppointments: Number(req.body?.maxDailyAppointments) || 14,
      workingDays: Array.isArray(req.body?.workingDays) ? req.body.workingDays : [1, 2, 3, 4, 5, 6],
      workingHours: req.body?.workingHours || { start: "09:00", end: "17:00" },
      breaks: Array.isArray(req.body?.breaks) ? req.body.breaks : [{ start: "13:00", end: "14:00", label: "Lunch break" }],
      leaveDates: Array.isArray(req.body?.leaveDates) ? req.body.leaveDates : [],
      autoReleaseUnconfirmedOverride: null,
      googleCalendarConnected: false,
      isActive: true,
      createdAt: now,
      updatedAt: now
    };
    db.doctors.push(doctor);
    return { doctor };
  });
  if ("error" in result) {
    res.status(result.status || 400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
});
app.put("/api/doctors/:id", requireAuth, requireRole("clinic_owner", "doctor"), async (req, res) => {
  const clinicId = req.session.clinicId;
  if (req.session.role === "doctor" && req.session.doctorId !== req.params.id) {
    res.status(403).json({ error: "Doctors may only update their own schedule and profile." });
    return;
  }
  const updated = await withLock((db) => {
    const doc = db.doctors.find((d) => d.id === req.params.id && d.clinicId === clinicId);
    if (!doc) return null;
    const b = req.body || {};
    if (req.session.role === "clinic_owner") {
      if (typeof b.name === "string" && b.name.trim()) doc.name = b.name.trim();
      if (typeof b.specialization === "string" && b.specialization.trim()) doc.specialization = b.specialization.trim();
      if (typeof b.description === "string") doc.description = b.description.trim();
      if (typeof b.email === "string") doc.email = b.email.trim();
      if (typeof b.phone === "string") doc.phone = b.phone.trim();
      if (typeof b.consultationFee === "number") doc.consultationFee = b.consultationFee;
      if (typeof b.appointmentDuration === "number") doc.appointmentDuration = b.appointmentDuration;
      if (typeof b.maxDailyAppointments === "number") doc.maxDailyAppointments = b.maxDailyAppointments;
      if (Array.isArray(b.branchIds)) {
        doc.branchIds = b.branchIds.filter((id) => db.branches.some((br) => br.id === id && br.clinicId === clinicId));
      }
      if (typeof b.isActive === "boolean") doc.isActive = b.isActive;
    }
    if (Array.isArray(b.workingDays)) doc.workingDays = b.workingDays;
    if (b.workingHours?.start && b.workingHours?.end) doc.workingHours = b.workingHours;
    if (Array.isArray(b.breaks)) doc.breaks = b.breaks;
    if (Array.isArray(b.leaveDates)) doc.leaveDates = b.leaveDates;
    doc.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    return doc;
  });
  if (!updated) {
    res.status(404).json({ error: "Doctor not found." });
    return;
  }
  res.json({ doctor: updated });
});
app.get("/api/patients", requireAuth, requireRole("clinic_owner", "receptionist", "doctor"), (req, res) => {
  const clinicId = req.session.clinicId;
  const q = String(req.query.q || "").trim().toLowerCase();
  const db = readDb();
  let patients = db.patients.filter((p) => p.clinicId === clinicId);
  if (req.session.role === "doctor" && req.session.doctorId) {
    const myPatientIds = new Set(
      db.appointments.filter((a) => a.clinicId === clinicId && a.doctorId === req.session.doctorId).map((a) => a.patientId)
    );
    patients = patients.filter((p) => myPatientIds.has(p.id));
  }
  if (q) {
    patients = patients.filter(
      (p) => p.fullName.toLowerCase().includes(q) || p.phone.toLowerCase().includes(q) || p.patientCode.toLowerCase().includes(q) || (p.email || "").toLowerCase().includes(q)
    );
  }
  const enriched = patients.map((p) => ({
    ...p,
    appointmentCount: db.appointments.filter((a) => a.clinicId === clinicId && a.patientId === p.id).length,
    appointments: db.appointments.filter((a) => a.clinicId === clinicId && a.patientId === p.id).slice(0, 10)
  }));
  res.json({ patients: enriched });
});
app.post("/api/patients", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const fullName = String(req.body?.fullName || "").trim();
  const rawPhone = String(req.body?.phone || "").trim();
  const phone = normalizePhone(rawPhone);
  if (!fullName || phone.length < 7) {
    res.status(400).json({ error: "Patient full name and valid WhatsApp phone number are required." });
    return;
  }
  const result = await withLock((db) => {
    const duplicate = db.patients.find((p) => p.clinicId === clinicId && p.phone === phone);
    if (duplicate && !req.body?.allowDuplicate) {
      return {
        status: 409,
        error: `A patient with phone ${phone} already exists (${duplicate.fullName}, ${duplicate.patientCode}).`,
        duplicate
      };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const count = db.patients.filter((p) => p.clinicId === clinicId).length + 1001;
    const patient = {
      id: makeId("pat"),
      clinicId,
      patientCode: `PT-${count}`,
      fullName: fullName.slice(0, 100),
      phone,
      email: String(req.body?.email || "").trim() || void 0,
      dateOfBirth: String(req.body?.dateOfBirth || "").trim() || void 0,
      preferredLanguage: ["en", "ur", "roman_ur"].includes(req.body?.preferredLanguage) ? req.body.preferredLanguage : "en",
      whatsappOptIn: req.body?.whatsappOptIn !== false,
      isReturning: false,
      notes: String(req.body?.notes || "").trim().slice(0, 400) || void 0,
      createdAt: now,
      updatedAt: now
    };
    db.patients.unshift(patient);
    return { status: 201, patient };
  });
  if ("error" in result) {
    res.status(result.status).json(result);
    return;
  }
  res.status(201).json({ patient: result.patient });
});
app.put("/api/patients/:id", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const updated = await withLock((db) => {
    const pat = db.patients.find((p) => p.id === req.params.id && p.clinicId === clinicId);
    if (!pat) return null;
    if (typeof req.body?.fullName === "string" && req.body.fullName.trim()) pat.fullName = req.body.fullName.trim();
    if (typeof req.body?.phone === "string" && req.body.phone.trim()) pat.phone = normalizePhone(req.body.phone);
    if (typeof req.body?.email === "string") pat.email = req.body.email.trim() || void 0;
    if (["en", "ur", "roman_ur"].includes(req.body?.preferredLanguage)) {
      pat.preferredLanguage = req.body.preferredLanguage;
    }
    if (typeof req.body?.whatsappOptIn === "boolean") pat.whatsappOptIn = req.body.whatsappOptIn;
    if (typeof req.body?.notes === "string") pat.notes = req.body.notes.trim();
    pat.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    return pat;
  });
  if (!updated) {
    res.status(404).json({ error: "Patient not found." });
    return;
  }
  res.json({ patient: updated });
});
app.get("/api/availability", requireAuth, (req, res) => {
  const clinicId = req.session.clinicId;
  const doctorId = String(req.query.doctorId || "");
  const date = String(req.query.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
  const branchId = typeof req.query.branchId === "string" && req.query.branchId ? req.query.branchId : void 0;
  const duration = req.query.duration ? Number(req.query.duration) : void 0;
  const pref = typeof req.query.preferredTimeRange === "string" ? req.query.preferredTimeRange : "any";
  const preferredTimeRange = ["morning", "afternoon", "evening", "any"].includes(pref) ? pref : "any";
  const db = readDb();
  const result = computeAvailableSlots(db, {
    clinicId,
    doctorId,
    branchId,
    date,
    duration,
    preferredTimeRange
  });
  res.json(result);
});
app.get("/api/availability/blocks", requireAuth, (req, res) => {
  const clinicId = req.session.clinicId;
  const db = readDb();
  let blocks = db.blocked_slots.filter((b) => b.clinicId === clinicId);
  if (req.session.role === "doctor" && req.session.doctorId) {
    blocks = blocks.filter((b) => b.doctorId === req.session.doctorId);
  } else if (typeof req.query.doctorId === "string" && req.query.doctorId) {
    blocks = blocks.filter((b) => b.doctorId === req.query.doctorId);
  }
  res.json({ blocks });
});
app.post("/api/availability/block", requireAuth, requireRole("clinic_owner", "doctor", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const doctorId = req.session.role === "doctor" ? req.session.doctorId || "" : String(req.body?.doctorId || "");
  const date = String(req.body?.date || "");
  const startTime = String(req.body?.startTime || "");
  const endTime = String(req.body?.endTime || "");
  const reason = String(req.body?.reason || "Blocked unavailable time").trim();
  if (!doctorId || !date || !startTime || !endTime) {
    res.status(400).json({ error: "doctorId, date, startTime, and endTime are required." });
    return;
  }
  const block = await withLock((db) => {
    const doc = db.doctors.find((d) => d.id === doctorId && d.clinicId === clinicId);
    if (!doc) return null;
    const rec = {
      id: makeId("blk"),
      clinicId,
      doctorId,
      date,
      startTime,
      endTime,
      reason: reason.slice(0, 200),
      source: "manual",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.blocked_slots.unshift(rec);
    return rec;
  });
  if (!block) {
    res.status(404).json({ error: "Doctor not found." });
    return;
  }
  res.status(201).json({ block });
});
app.delete("/api/availability/block/:blockId", requireAuth, requireRole("clinic_owner", "doctor", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const removed = await withLock((db) => {
    const idx = db.blocked_slots.findIndex((b) => {
      if (b.id !== req.params.blockId || b.clinicId !== clinicId) return false;
      if (req.session.role === "doctor" && b.doctorId !== req.session.doctorId) return false;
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
});
app.get("/api/appointments", requireAuth, requireRole("clinic_owner", "receptionist", "doctor"), (req, res) => {
  const clinicId = req.session.clinicId;
  const db = readDb();
  let list = db.appointments.filter((a) => a.clinicId === clinicId);
  if (req.session.role === "doctor" && req.session.doctorId) {
    list = list.filter((a) => a.doctorId === req.session.doctorId);
  } else if (typeof req.query.doctorId === "string" && req.query.doctorId && req.query.doctorId !== "all") {
    list = list.filter((a) => a.doctorId === req.query.doctorId);
  }
  if (typeof req.query.branchId === "string" && req.query.branchId && req.query.branchId !== "all") {
    list = list.filter((a) => a.branchId === req.query.branchId);
  }
  if (typeof req.query.status === "string" && req.query.status && req.query.status !== "all") {
    list = list.filter((a) => a.status === req.query.status);
  }
  if (typeof req.query.date === "string" && req.query.date) {
    list = list.filter((a) => a.date === req.query.date);
  }
  const q = String(req.query.q || "").trim().toLowerCase();
  if (q) {
    list = list.filter((a) => {
      const pat = db.patients.find((p) => p.id === a.patientId);
      const doc = db.doctors.find((d) => d.id === a.doctorId);
      return a.bookingRef.toLowerCase().includes(q) || (pat?.fullName || "").toLowerCase().includes(q) || (pat?.phone || "").toLowerCase().includes(q) || (doc?.name || "").toLowerCase().includes(q) || a.reasonForConsultation.toLowerCase().includes(q);
    });
  }
  list.sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));
  const enriched = list.map((a) => ({
    ...a,
    patientName: db.patients.find((p) => p.id === a.patientId)?.fullName || "Unknown patient",
    patientPhone: db.patients.find((p) => p.id === a.patientId)?.phone || "",
    doctorName: db.doctors.find((d) => d.id === a.doctorId)?.name || "Doctor",
    doctorSpecialization: db.doctors.find((d) => d.id === a.doctorId)?.specialization || "",
    branchName: db.branches.find((b) => b.id === a.branchId)?.name || "Branch"
  }));
  res.json({ appointments: enriched, total: enriched.length });
});
app.post("/api/appointments", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const result = await withLock((db) => {
    const actor = db.users.find((u) => u.id === req.session.userId);
    const doctorId = String(req.body?.doctorId || "");
    const doctor = db.doctors.find((d) => d.id === doctorId && d.clinicId === clinicId);
    const branchId = String(req.body?.branchId || doctor?.branchIds[0] || "");
    return createAppointmentAtomic(db, {
      clinicId,
      branchId,
      patientId: String(req.body?.patientId || ""),
      doctorId,
      date: String(req.body?.date || ""),
      startTime: String(req.body?.startTime || ""),
      duration: req.body?.duration ? Number(req.body.duration) : void 0,
      reasonForConsultation: String(req.body?.reasonForConsultation || ""),
      bookingSource: ["receptionist", "admin", "walk_in"].includes(req.body?.bookingSource) ? req.body.bookingSource : req.session.role === "clinic_owner" ? "admin" : "receptionist",
      actorUserId: req.session.userId,
      actorName: actor?.name || "Staff",
      actorRole: req.session.role
    });
  });
  if (!result.appointment) {
    res.status(result.status || 400).json({ error: result.error });
    return;
  }
  res.status(201).json({ appointment: result.appointment });
});
app.put("/api/appointments/:id", requireAuth, requireRole("clinic_owner", "receptionist", "doctor"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const allowedStatuses = [
    "pending",
    "confirmed",
    "rescheduled",
    "checked_in",
    "in_consultation",
    "completed",
    "no_show"
  ];
  const newStatus = req.body?.status;
  const updated = await withLock((db) => {
    const apt = db.appointments.find((a) => a.id === req.params.id && a.clinicId === clinicId);
    if (!apt) return { error: "Appointment not found.", status: 404 };
    if (req.session.role === "doctor" && apt.doctorId !== req.session.doctorId) {
      return { error: "Doctors may only update their own appointments.", status: 403 };
    }
    if (newStatus && allowedStatuses.includes(newStatus)) {
      apt.status = newStatus;
      if (newStatus === "confirmed") apt.confirmationStatus = "confirmed";
    }
    apt.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const actor = db.users.find((u) => u.id === req.session.userId);
    appendAuditLog(db, {
      clinicId,
      actorUserId: req.session.userId,
      actorName: actor?.name || "Staff",
      actorRole: req.session.role,
      action: "appointment.status_update",
      entityType: "appointment",
      entityId: apt.id,
      details: `Updated ${apt.bookingRef} status to ${apt.status}.`
    });
    return { appointment: apt };
  });
  if ("error" in updated) {
    res.status(updated.status || 400).json({ error: updated.error });
    return;
  }
  res.json(updated);
});
app.post("/api/appointments/:id/cancel", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const result = await withLock((db) => {
    const actor = db.users.find((u) => u.id === req.session.userId);
    return cancelAppointmentAtomic(db, {
      clinicId,
      appointmentId: req.params.id,
      reason: String(req.body?.reason || "Cancelled by clinic staff"),
      actorUserId: req.session.userId,
      actorName: actor?.name || "Staff",
      actorRole: req.session.role,
      enforcePolicyWindow: false
    });
  });
  if (!result.appointment) {
    res.status(result.status || 400).json({ error: result.error });
    return;
  }
  res.json(result);
});
app.post("/api/appointments/:id/reschedule", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const result = await withLock((db) => {
    const actor = db.users.find((u) => u.id === req.session.userId);
    return rescheduleAppointmentAtomic(db, {
      clinicId,
      appointmentId: req.params.id,
      newDate: String(req.body?.newDate || ""),
      newStartTime: String(req.body?.newStartTime || ""),
      reason: String(req.body?.reason || "Rescheduled by clinic staff"),
      actorUserId: req.session.userId,
      actorName: actor?.name || "Staff",
      actorRole: req.session.role
    });
  });
  if (!result.appointment) {
    res.status(result.status || 400).json({ error: result.error });
    return;
  }
  res.json(result);
});
app.get("/api/waitlist", requireAuth, requireRole("clinic_owner", "receptionist"), (req, res) => {
  const clinicId = req.session.clinicId;
  const db = readDb();
  const entries = db.waiting_lists.filter((w) => w.clinicId === clinicId).map((w) => ({
    ...w,
    patientName: db.patients.find((p) => p.id === w.patientId)?.fullName || "Unknown",
    patientPhone: db.patients.find((p) => p.id === w.patientId)?.phone || "",
    doctorName: db.doctors.find((d) => d.id === w.doctorId)?.name || "Doctor",
    branchName: db.branches.find((b) => b.id === w.branchId)?.name || "Branch"
  }));
  const offers = db.waiting_list_offers.filter((o) => o.clinicId === clinicId).map((o) => ({
    ...o,
    patientName: db.patients.find((p) => p.id === o.patientId)?.fullName || "Unknown",
    patientPhone: db.patients.find((p) => p.id === o.patientId)?.phone || "",
    doctorName: db.doctors.find((d) => d.id === o.doctorId)?.name || "Doctor"
  }));
  res.json({ entries, offers });
});
app.post("/api/waitlist", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const entry = await withLock((db) => {
    const patient = db.patients.find((p) => p.id === req.body?.patientId && p.clinicId === clinicId);
    const doctor = db.doctors.find((d) => d.id === req.body?.doctorId && d.clinicId === clinicId);
    if (!patient || !doctor) return null;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const isUrgent = Boolean(req.body?.isUrgent);
    const rec = {
      id: makeId("wl"),
      clinicId,
      branchId: String(req.body?.branchId || doctor.branchIds[0] || ""),
      patientId: patient.id,
      doctorId: doctor.id,
      preferredDates: Array.isArray(req.body?.preferredDates) && req.body.preferredDates.length > 0 ? req.body.preferredDates : [(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)],
      preferredTimeRange: ["morning", "afternoon", "evening", "any"].includes(req.body?.preferredTimeRange) ? req.body.preferredTimeRange : "any",
      duration: Number(req.body?.duration) || doctor.appointmentDuration,
      isUrgent,
      priorityScore: (isUrgent ? 150 : 100) + (patient.isReturning ? 10 : 0),
      status: "waiting",
      notes: String(req.body?.notes || "").trim(),
      createdAt: now,
      updatedAt: now
    };
    db.waiting_lists.unshift(rec);
    return rec;
  });
  if (!entry) {
    res.status(404).json({ error: "Valid patient and doctor are required." });
    return;
  }
  res.status(201).json({ entry });
});
app.post("/api/waitlist/:offerId/accept", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const result = await withLock((db) => {
    const actor = db.users.find((u) => u.id === req.session.userId);
    return respondToWaitlistOfferAtomic(db, {
      clinicId,
      offerId: req.params.offerId,
      decision: "accept",
      actorUserId: req.session.userId,
      actorName: actor?.name || "Staff",
      actorRole: req.session.role
    });
  });
  if (result.error) {
    res.status(result.status || 409).json(result);
    return;
  }
  res.json(result);
});
app.post("/api/waitlist/:offerId/decline", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const result = await withLock((db) => {
    const actor = db.users.find((u) => u.id === req.session.userId);
    return respondToWaitlistOfferAtomic(db, {
      clinicId,
      offerId: req.params.offerId,
      decision: "decline",
      actorUserId: req.session.userId,
      actorName: actor?.name || "Staff",
      actorRole: req.session.role
    });
  });
  if (result.error) {
    res.status(result.status || 400).json(result);
    return;
  }
  res.json(result);
});
app.get("/api/conversations", requireAuth, requireRole("clinic_owner", "receptionist"), (req, res) => {
  const clinicId = req.session.clinicId;
  const db = readDb();
  const conversations = db.conversations.filter((c) => c.clinicId === clinicId).sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)).map((c) => {
    const msgs = db.messages.filter((m) => m.conversationId === c.id && m.clinicId === clinicId);
    const lastMsg = msgs[msgs.length - 1];
    const apt = c.relatedAppointmentId ? db.appointments.find((a) => a.id === c.relatedAppointmentId) || null : null;
    return {
      ...c,
      lastMessageText: lastMsg?.text || "",
      messageCount: msgs.length,
      relatedAppointment: apt
    };
  });
  res.json({ conversations });
});
app.get("/api/conversations/:id/messages", requireAuth, requireRole("clinic_owner", "receptionist"), (req, res) => {
  const clinicId = req.session.clinicId;
  const db = readDb();
  const conv = db.conversations.find((c) => c.id === req.params.id && c.clinicId === clinicId);
  if (!conv) {
    res.status(404).json({ error: "Conversation not found." });
    return;
  }
  const messages = db.messages.filter((m) => m.conversationId === conv.id && m.clinicId === clinicId);
  res.json({ conversation: conv, messages });
});
app.post("/api/conversations/:id/mode", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const mode = String(req.body?.mode || "");
  if (!["ai_active", "human_takeover", "human_resolved", "returned_to_ai"].includes(mode)) {
    res.status(400).json({ error: "Invalid conversation mode." });
    return;
  }
  const conv = await withLock((db) => {
    const c = db.conversations.find((item) => item.id === req.params.id && item.clinicId === clinicId);
    if (!c) return null;
    const actor = db.users.find((u) => u.id === req.session.userId);
    c.mode = mode;
    c.unreadCount = 0;
    if (mode === "human_takeover") {
      c.assignedStaffId = req.session.userId;
      c.assignedStaffName = actor?.name || "Receptionist";
    } else if (mode === "ai_active" || mode === "returned_to_ai") {
      c.assignedStaffId = null;
      c.assignedStaffName = null;
    }
    c.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    appendAuditLog(db, {
      clinicId,
      actorUserId: req.session.userId,
      actorName: actor?.name || "Staff",
      actorRole: req.session.role,
      action: `conversation.${mode}`,
      entityType: "conversation",
      entityId: c.id,
      details: `Conversation with ${c.patientName} switched to ${mode}.`
    });
    return c;
  });
  if (!conv) {
    res.status(404).json({ error: "Conversation not found." });
    return;
  }
  res.json({ conversation: conv });
});
app.post("/api/conversations/:id/reply", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const text = String(req.body?.text || "").trim();
  if (!text) {
    res.status(400).json({ error: "Message text is required." });
    return;
  }
  const result = await withLock(async (db) => {
    const conv = db.conversations.find((c) => c.id === req.params.id && c.clinicId === clinicId);
    if (!conv) return null;
    const actor = db.users.find((u) => u.id === req.session.userId);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const sent = await dispatchWhatsAppCloudMessage({ to: conv.whatsappPhone, bodyText: text });
    const msg = {
      id: makeId("msg"),
      clinicId,
      conversationId: conv.id,
      sender: "receptionist",
      senderName: actor?.name || "Receptionist",
      text,
      channel: "whatsapp",
      externalMessageId: sent.externalId || null,
      deliveryStatus: sent.ok ? "delivered" : "failed",
      createdAt: now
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
});
app.post("/api/ai-receptionist/chat", requireAuth, requireRole("clinic_owner", "receptionist"), rateLimit(30, 6e4), async (req, res) => {
  const clinicId = req.session.clinicId;
  const text = String(req.body?.message || "").trim();
  const phoneRaw = String(req.body?.phone || "+923009990001").trim();
  const phone = normalizePhone(phoneRaw);
  const patientName = String(req.body?.patientName || "Guest Patient").trim().slice(0, 80);
  if (!text) {
    res.status(400).json({ error: "Please type a message to send." });
    return;
  }
  try {
    const setup = await withLock((db) => {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      let patient = db.patients.find((p) => p.clinicId === clinicId && p.phone === phone);
      if (!patient) {
        const count = db.patients.filter((p) => p.clinicId === clinicId).length + 1001;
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
          updatedAt: now
        };
        db.patients.push(patient);
      }
      let conv = req.body?.conversationId ? db.conversations.find((c) => c.id === req.body.conversationId && c.clinicId === clinicId) : db.conversations.find((c) => c.clinicId === clinicId && c.patientId === patient.id);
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
          updatedAt: now
        };
        db.conversations.unshift(conv);
      }
      const patientMsg = {
        id: makeId("msg"),
        clinicId,
        conversationId: conv.id,
        sender: "patient",
        senderName: patient.fullName,
        text,
        channel: "simulator",
        deliveryStatus: "delivered",
        createdAt: now
      };
      db.messages.push(patientMsg);
      conv.lastMessageAt = now;
      conv.updatedAt = now;
      return { conversationId: conv.id, patientId: patient.id, mode: conv.mode, patientMsg };
    });
    if (setup.mode === "human_takeover") {
      res.json({
        conversationId: setup.conversationId,
        pausedForHuman: true,
        replyText: null,
        toolCalls: [],
        modeAfter: "human_takeover",
        notice: "Automated AI replies are paused because a receptionist has taken over this conversation."
      });
      return;
    }
    const aiRes = await runAiReceptionistTurn({
      clinicId,
      conversationId: setup.conversationId,
      patientId: setup.patientId,
      userMessage: text
    });
    const saved = await withLock((db) => {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const conv = db.conversations.find((c) => c.id === setup.conversationId && c.clinicId === clinicId);
      const aiMsg = {
        id: makeId("msg"),
        clinicId,
        conversationId: setup.conversationId,
        sender: "ai",
        senderName: "AI Receptionist",
        text: aiRes.replyText,
        channel: "simulator",
        deliveryStatus: "delivered",
        toolCalls: aiRes.toolCalls,
        createdAt: now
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
      aiMessage: saved
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI receptionist request failed.";
    res.status(502).json({ error: msg });
  }
});
app.get("/api/whatsapp/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  const configuredToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim();
  if (mode === "subscribe" && configuredToken && token === configuredToken) {
    res.status(200).send(String(challenge || ""));
    return;
  }
  res.status(403).json({ error: "Webhook verification failed." });
});
app.post("/api/whatsapp/webhook", rateLimit(120, 6e4), async (req, res) => {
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
          if (extId && dbCheck.messages.some((m) => m.externalMessageId === extId)) {
            continue;
          }
          const integration = dbCheck.whatsapp_integrations.find((w) => w.phoneNumberId === phoneNumberId) || dbCheck.whatsapp_integrations[0];
          if (!integration) continue;
          const clinicId = integration.clinicId;
          const setup = await withLock((db) => {
            const now = (/* @__PURE__ */ new Date()).toISOString();
            let patient = db.patients.find((p) => p.clinicId === clinicId && p.phone === from);
            if (!patient) {
              const count = db.patients.filter((p) => p.clinicId === clinicId).length + 1001;
              patient = {
                id: makeId("pat"),
                clinicId,
                patientCode: `PT-${count}`,
                fullName: value?.contacts?.[0]?.profile?.name || "WhatsApp Patient",
                phone: from,
                preferredLanguage: "en",
                whatsappOptIn: true,
                isReturning: false,
                createdAt: now,
                updatedAt: now
              };
              db.patients.push(patient);
            }
            let conv = db.conversations.find((c) => c.clinicId === clinicId && c.patientId === patient.id);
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
                updatedAt: now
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
              createdAt: now
            });
            integration.lastWebhookAt = now;
            return { conversationId: conv.id, patientId: patient.id, mode: conv.mode };
          });
          if (setup.mode !== "human_takeover" && process.env.GEMINI_API_KEY?.trim()) {
            const aiRes = await runAiReceptionistTurn({
              clinicId,
              conversationId: setup.conversationId,
              patientId: setup.patientId,
              userMessage: text
            });
            if (aiRes.replyText) {
              await dispatchWhatsAppCloudMessage({ to: from, bodyText: aiRes.replyText });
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
                  createdAt: (/* @__PURE__ */ new Date()).toISOString()
                });
              });
            }
          }
        }
      }
    }
    res.status(200).json({ received: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Webhook processing failed" });
  }
});
app.get("/api/integrations", requireAuth, requireRole("clinic_owner"), (req, res) => {
  const clinicId = req.session.clinicId;
  const db = readDb();
  const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
  res.json({
    whatsapp: db.whatsapp_integrations.filter((w) => w.clinicId === clinicId),
    calendar: db.calendar_integrations.filter((c) => c.clinicId === clinicId).map((c) => ({
      ...c,
      doctorName: db.doctors.find((d) => d.id === c.doctorId)?.name || "Doctor"
    })),
    notificationLogs: db.notification_logs.filter((n) => n.clinicId === clinicId).slice(0, 40),
    reminders: db.reminders.filter((r) => r.clinicId === clinicId).slice(0, 30),
    n8nWorkflows: buildN8nWorkflows(baseUrl),
    envStatus: {
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      whatsappLive: Boolean(process.env.WHATSAPP_ACCESS_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()),
      googleOAuthLive: Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()),
      n8nSecretConfigured: Boolean(process.env.N8N_WEBHOOK_SECRET?.trim())
    },
    webhookUrl: `${baseUrl.replace(/\/+$/, "")}/api/whatsapp/webhook`
  });
});
app.post("/api/integrations/google/reconnect/:doctorId", requireAuth, requireRole("clinic_owner", "doctor"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const result = await withLock((db) => {
    const doc = db.doctors.find((d) => d.id === req.params.doctorId && d.clinicId === clinicId);
    if (!doc) return null;
    doc.googleCalendarConnected = true;
    if (!doc.googleCalendarEmail) doc.googleCalendarEmail = doc.email;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    let cal = db.calendar_integrations.find((c) => c.clinicId === clinicId && c.doctorId === doc.id);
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
        updatedAt: now
      };
      db.calendar_integrations.push(cal);
    } else {
      cal.status = "connected";
      cal.lastError = null;
      cal.lastSyncedAt = now;
      cal.updatedAt = now;
    }
    let repaired = 0;
    for (const apt of db.appointments) {
      if (apt.clinicId === clinicId && apt.doctorId === doc.id && apt.calendarSyncStatus === "needs_repair") {
        apt.calendarSyncStatus = "synced";
        apt.calendarSyncError = null;
        apt.googleCalendarEventId = apt.googleCalendarEventId || `gcal_${makeId("evt")}`;
        apt.updatedAt = now;
        repaired += 1;
      }
    }
    return { integration: cal, repaired, mode: process.env.GOOGLE_CLIENT_ID ? "oauth_live" : "sandbox_reconnected" };
  });
  if (!result) {
    res.status(404).json({ error: "Doctor not found." });
    return;
  }
  res.json(result);
});
app.post("/api/integrations/google/disconnect/:doctorId", requireAuth, requireRole("clinic_owner", "doctor"), async (req, res) => {
  const clinicId = req.session.clinicId;
  await withLock((db) => {
    const doc = db.doctors.find((d) => d.id === req.params.doctorId && d.clinicId === clinicId);
    if (doc) doc.googleCalendarConnected = false;
    const cal = db.calendar_integrations.find((c) => c.clinicId === clinicId && c.doctorId === req.params.doctorId);
    if (cal) {
      cal.status = "disconnected";
      cal.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
  });
  res.json({ ok: true });
});
app.post("/api/automations/run-sweep", requireAuth, requireRole("clinic_owner", "receptionist"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const stats = await withLock((db) => runAutomationSweep(db, clinicId));
  res.json({ ok: true, ...stats });
});
app.post("/api/automations/n8n/sweep", rateLimit(30, 6e4), async (req, res) => {
  const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
  const provided = String(req.headers["x-n8n-webhook-secret"] || "");
  if (!secret || provided !== secret) {
    res.status(401).json({ error: "Unauthorized n8n webhook request." });
    return;
  }
  const stats = await withLock((db) => runAutomationSweep(db, null));
  res.json({ ok: true, ...stats });
});
app.post("/api/automations/n8n/calendar-retry", rateLimit(30, 6e4), async (req, res) => {
  const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
  const provided = String(req.headers["x-n8n-webhook-secret"] || "");
  if (!secret || provided !== secret) {
    res.status(401).json({ error: "Unauthorized n8n webhook request." });
    return;
  }
  const retried = await withLock((db) => {
    let count = 0;
    for (const apt of db.appointments) {
      if (apt.calendarSyncStatus === "pending" || apt.calendarSyncStatus === "failed") {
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
});
app.get("/api/analytics/overview", requireAuth, requireRole("clinic_owner", "receptionist", "doctor"), (req, res) => {
  const clinicId = req.session.clinicId;
  const branchId = typeof req.query.branchId === "string" && req.query.branchId !== "all" ? req.query.branchId : null;
  const doctorFilter = req.session.role === "doctor" ? req.session.doctorId || null : typeof req.query.doctorId === "string" && req.query.doctorId !== "all" ? req.query.doctorId : null;
  const db = readDb();
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  let apts = db.appointments.filter((a) => a.clinicId === clinicId);
  if (branchId) apts = apts.filter((a) => a.branchId === branchId);
  if (doctorFilter) apts = apts.filter((a) => a.doctorId === doctorFilter);
  const todayApts = apts.filter((a) => a.date === today);
  const completedCount = apts.filter((a) => a.status === "completed").length;
  const cancelledCount = apts.filter((a) => a.status === "cancelled").length;
  const noShowCount = apts.filter((a) => a.status === "no_show").length;
  const totalCount = apts.length || 1;
  const recoveredApts = apts.filter((a) => a.bookingSource === "waitlist_recovery");
  const recoveredValue = recoveredApts.reduce((sum, a) => sum + (a.consultationFee || 0), 0);
  const convs = db.conversations.filter((c) => c.clinicId === clinicId);
  const aiHandled = convs.filter((c) => c.mode === "ai_active" || c.mode === "returned_to_ai").length;
  const humanHandled = convs.filter((c) => c.mode === "human_takeover" || c.mode === "human_resolved").length;
  const dailySeries = [];
  for (let i = 5; i >= -1; i--) {
    const d = /* @__PURE__ */ new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const dayList = apts.filter((a) => a.date === key);
    dailySeries.push({
      date: key,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      total: dayList.length,
      completed: dayList.filter((a) => a.status === "completed").length,
      cancelled: dayList.filter((a) => a.status === "cancelled").length,
      recovered: dayList.filter((a) => a.bookingSource === "waitlist_recovery").length
    });
  }
  const doctors = db.doctors.filter((d) => d.clinicId === clinicId && d.isActive).filter((d) => !doctorFilter || d.id === doctorFilter).map((d) => {
    const docApts = apts.filter((a) => a.doctorId === d.id && a.status !== "cancelled");
    const hoursBooked = docApts.reduce((s, a) => s + a.duration, 0) / 60;
    const weeklyAvailableHours = Math.max(1, d.workingDays.length * 6);
    return {
      id: d.id,
      name: d.name,
      specialization: d.specialization,
      appointments: docApts.length,
      hoursBooked: Number(hoursBooked.toFixed(1)),
      utilizationPct: Math.min(100, Math.round(hoursBooked / (weeklyAvailableHours * 0.45) * 100)),
      completed: docApts.filter((a) => a.status === "completed").length
    };
  });
  const statusBreakdown = [
    { name: "Confirmed", value: apts.filter((a) => a.status === "confirmed").length },
    { name: "Completed", value: completedCount },
    { name: "Pending", value: apts.filter((a) => a.status === "pending").length },
    { name: "Rescheduled", value: apts.filter((a) => a.status === "rescheduled").length },
    { name: "Cancelled", value: cancelledCount },
    { name: "No-show", value: noShowCount }
  ].filter((x) => x.value > 0);
  const waitlistActive = db.waiting_lists.filter((w) => w.clinicId === clinicId && (w.status === "waiting" || w.status === "offered")).length;
  const offersTotal = db.waiting_list_offers.filter((o) => o.clinicId === clinicId).length;
  const offersAccepted = db.waiting_list_offers.filter((o) => o.clinicId === clinicId && o.status === "accepted").length;
  res.json({
    kpis: {
      totalToday: todayApts.length,
      confirmedToday: todayApts.filter((a) => a.status === "confirmed" || a.status === "checked_in" || a.status === "completed").length,
      pendingConfirmations: apts.filter((a) => a.status === "pending" || a.confirmationStatus === "follow_up_sent").length,
      cancelledTotal: cancelledCount,
      completedTotal: completedCount,
      noShowTotal: noShowCount,
      activeDoctors: db.doctors.filter((d) => d.clinicId === clinicId && d.isActive).length,
      waitlistPatients: waitlistActive,
      recoveredSlots: recoveredApts.length,
      recoveredValue,
      completionRate: Math.round(completedCount / totalCount * 100),
      cancellationRate: Math.round(cancelledCount / totalCount * 100),
      noShowRate: Math.round(noShowCount / totalCount * 100),
      waitlistConversionRate: offersTotal > 0 ? Math.round(offersAccepted / offersTotal * 100) : 0,
      aiHandledConversations: aiHandled,
      humanHandledConversations: humanHandled,
      aiBookings: apts.filter((a) => a.bookingSource === "whatsapp_ai").length,
      pendingHandovers: convs.filter((c) => c.mode === "human_takeover").length
    },
    dailySeries,
    doctors,
    statusBreakdown
  });
});
app.get("/api/staff", requireAuth, requireRole("clinic_owner"), (req, res) => {
  const clinicId = req.session.clinicId;
  const db = readDb();
  const staff = db.users.filter((u) => u.clinicId === clinicId).map(sanitizeUser);
  res.json({ staff });
});
app.post("/api/staff", requireAuth, requireRole("clinic_owner"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const role = String(req.body?.role || "receptionist");
  if (!name || !email || password.length < 8 || !["receptionist", "doctor"].includes(role)) {
    res.status(400).json({ error: "Name, email, password (8+ chars), and valid role (receptionist/doctor) are required." });
    return;
  }
  const result = await withLock((db) => {
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return { error: "A user with this email already exists.", status: 409 };
    }
    const clinic = db.clinics.find((c) => c.id === clinicId);
    const plan = db.subscriptions.find((p) => p.id === clinic?.subscriptionPlanId);
    const count = db.users.filter((u) => u.clinicId === clinicId && u.isActive).length;
    if (plan && count >= plan.maxStaff) {
      return { error: `Staff account limit reached (${plan.maxStaff}) for your ${plan.name} plan.`, status: 403 };
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const user = {
      id: makeId("usr"),
      clinicId,
      doctorId: role === "doctor" ? String(req.body?.doctorId || "") || null : null,
      name,
      email,
      passwordHash: hashPassword(password),
      role,
      permissions: role === "receptionist" ? ["appointments:manage", "patients:manage", "waitlist:manage", "conversations:manage"] : ["schedule:self", "appointments:self", "availability:self"],
      isActive: true,
      isDemo: false,
      emailVerified: true,
      createdAt: now,
      updatedAt: now
    };
    db.users.push(user);
    return { user: sanitizeUser(user) };
  });
  if ("error" in result) {
    res.status(result.status || 400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
});
app.put("/api/staff/:id", requireAuth, requireRole("clinic_owner"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const updated = await withLock((db) => {
    const u = db.users.find((x) => x.id === req.params.id && x.clinicId === clinicId);
    if (!u || u.id === req.session.userId) return null;
    if (typeof req.body?.isActive === "boolean") u.isActive = req.body.isActive;
    if (Array.isArray(req.body?.permissions)) u.permissions = req.body.permissions;
    u.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    return sanitizeUser(u);
  });
  if (!updated) {
    res.status(404).json({ error: "Staff member not found." });
    return;
  }
  res.json({ user: updated });
});
app.get("/api/billing", requireAuth, requireRole("clinic_owner"), (req, res) => {
  const clinicId = req.session.clinicId;
  const db = readDb();
  const clinic = db.clinics.find((c) => c.id === clinicId);
  const currentPlan = db.subscriptions.find((p) => p.id === clinic?.subscriptionPlanId) || db.subscriptions[0];
  const period = currentUsagePeriod();
  const usage = db.usage_records.find((u) => u.clinicId === clinicId && u.period === period) || {
    clinicId,
    period,
    whatsappMessagesSent: 0,
    aiTurnsProcessed: 0,
    appointmentsBooked: 0,
    slotsRecovered: 0
  };
  res.json({
    plans: db.subscriptions,
    currentPlan,
    usage,
    counts: {
      branches: db.branches.filter((b) => b.clinicId === clinicId && b.isActive).length,
      doctors: db.doctors.filter((d) => d.clinicId === clinicId && d.isActive).length,
      staff: db.users.filter((u) => u.clinicId === clinicId && u.isActive).length
    }
  });
});
app.post("/api/billing/plan", requireAuth, requireRole("clinic_owner"), async (req, res) => {
  const clinicId = req.session.clinicId;
  const planId = String(req.body?.planId || "");
  const updated = await withLock((db) => {
    const clinic = db.clinics.find((c) => c.id === clinicId);
    const plan = db.subscriptions.find((p) => p.id === planId);
    if (!clinic || !plan) return null;
    clinic.subscriptionPlanId = plan.id;
    clinic.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    return { clinic, plan };
  });
  if (!updated) {
    res.status(404).json({ error: "Plan not found." });
    return;
  }
  res.json(updated);
});
app.get("/api/audit-logs", requireAuth, requireRole("clinic_owner", "super_admin"), (req, res) => {
  const db = readDb();
  if (req.session.role === "super_admin") {
    res.json({ logs: db.audit_logs.slice(0, 100) });
    return;
  }
  const clinicId = req.session.clinicId;
  res.json({ logs: db.audit_logs.filter((l) => l.clinicId === clinicId).slice(0, 100) });
});
app.get("/api/superadmin/overview", requireAuth, requireRole("super_admin"), (_req, res) => {
  const db = readDb();
  const clinics = db.clinics.map((c) => ({
    id: c.id,
    name: c.name,
    city: c.city,
    country: c.country,
    status: c.status,
    isDemo: c.isDemo,
    subscriptionPlanId: c.subscriptionPlanId,
    planName: db.subscriptions.find((p) => p.id === c.subscriptionPlanId)?.name || "Starter",
    branchCount: db.branches.filter((b) => b.clinicId === c.id && b.isActive).length,
    doctorCount: db.doctors.filter((d) => d.clinicId === c.id && d.isActive).length,
    appointmentCount: db.appointments.filter((a) => a.clinicId === c.id).length,
    createdAt: c.createdAt
  }));
  const integrationErrors = db.notification_logs.filter((n) => n.status === "failed").slice(0, 30);
  const totalUsage = db.usage_records.reduce(
    (acc, u) => ({
      whatsappMessagesSent: acc.whatsappMessagesSent + u.whatsappMessagesSent,
      aiTurnsProcessed: acc.aiTurnsProcessed + u.aiTurnsProcessed,
      appointmentsBooked: acc.appointmentsBooked + u.appointmentsBooked,
      slotsRecovered: acc.slotsRecovered + u.slotsRecovered
    }),
    { whatsappMessagesSent: 0, aiTurnsProcessed: 0, appointmentsBooked: 0, slotsRecovered: 0 }
  );
  res.json({
    clinics,
    plans: db.subscriptions,
    totalUsage,
    integrationErrors,
    platformSettings: db.platform_settings,
    supportGrants: db.support_access_grants.slice(0, 20),
    auditLogs: db.audit_logs.slice(0, 40)
  });
});
app.put("/api/superadmin/clinics/:clinicId/status", requireAuth, requireRole("super_admin"), async (req, res) => {
  const status = String(req.body?.status || "");
  if (!["active", "pending_approval", "suspended", "deactivated"].includes(status)) {
    res.status(400).json({ error: "Invalid status." });
    return;
  }
  const updated = await withLock((db) => {
    const clinic = db.clinics.find((c) => c.id === req.params.clinicId);
    if (!clinic) return null;
    clinic.status = status;
    clinic.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    appendAuditLog(db, {
      clinicId: clinic.id,
      actorUserId: req.session.userId,
      actorName: "Platform Admin",
      actorRole: "super_admin",
      action: `clinic.${status}`,
      entityType: "clinic",
      entityId: clinic.id,
      details: `Platform admin changed clinic status to ${status}.`
    });
    return clinic;
  });
  if (!updated) {
    res.status(404).json({ error: "Clinic not found." });
    return;
  }
  res.json({ clinic: updated });
});
app.post("/api/superadmin/support-access", requireAuth, requireRole("super_admin"), async (req, res) => {
  const clinicId = String(req.body?.clinicId || "");
  const reason = String(req.body?.reason || "").trim();
  if (!clinicId || reason.length < 10) {
    res.status(400).json({ error: "Clinic ID and a clear reason (10+ characters) are required for audited support access." });
    return;
  }
  const grant = await withLock((db) => {
    const clinic = db.clinics.find((c) => c.id === clinicId);
    if (!clinic) return null;
    const rec = {
      id: makeId("sup"),
      clinicId,
      superAdminUserId: req.session.userId,
      reason,
      approvedByOwner: false,
      expiresAt: new Date(Date.now() + 2 * 60 * 6e4).toISOString(),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.support_access_grants.unshift(rec);
    appendAuditLog(db, {
      clinicId,
      actorUserId: req.session.userId,
      actorName: "Platform Admin",
      actorRole: "super_admin",
      action: "support_access.requested",
      entityType: "support_access",
      entityId: rec.id,
      details: `Requested audited support access: ${reason}`
    });
    return rec;
  });
  if (!grant) {
    res.status(404).json({ error: "Clinic not found." });
    return;
  }
  res.status(201).json({ grant });
});
setInterval(() => {
  void withLock((db) => {
    runAutomationSweep(db, null);
  }).catch(() => {
  });
}, 5 * 6e4);
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path2.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path2.join(distPath, "index.html"));
    });
  }
  const PORT = Number(process.env.PORT) || 3e3;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Clinic Management System running on http://localhost:${PORT}`);
  });
}
void startServer();
