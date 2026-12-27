import type {
  AppointmentRecord,
  BookingSource,
  ClinicDatabase,
  SlotRecommendation,
  UserRole,
  WaitlistOfferRecord,
} from './types.ts';
import { appendAuditLog, incrementUsage } from './db.ts';
import { makeBookingRef, makeId } from './security.ts';

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getPeriod(startMin: number): 'morning' | 'afternoon' | 'evening' {
  if (startMin < 12 * 60) return 'morning';
  if (startMin < 17 * 60) return 'afternoon';
  return 'evening';
}

export function overlaps(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && startB < endA;
}

export function getClinicPrefix(clinicName: string): string {
  const letters = clinicName
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  return (letters || 'CLN').slice(0, 3).padEnd(3, 'X');
}

export function logNotification(
  db: ClinicDatabase,
  params: {
    clinicId: string;
    channel: 'whatsapp' | 'google_calendar' | 'n8n';
    eventType: string;
    recipient: string;
    payloadSummary: string;
    idempotencyKey: string;
    status: 'sent' | 'sandbox_logged' | 'failed' | 'retried';
    error?: string | null;
  }
): void {
  // Enforce idempotency — never duplicate identical notification keys
  const existing = db.notification_logs.find(
    (n) => n.clinicId === params.clinicId && n.idempotencyKey === params.idempotencyKey
  );
  if (existing) return;

  db.notification_logs.unshift({
    id: makeId('nlog'),
    clinicId: params.clinicId,
    channel: params.channel,
    eventType: params.eventType,
    recipient: params.recipient,
    payloadSummary: params.payloadSummary,
    idempotencyKey: params.idempotencyKey,
    status: params.status,
    error: params.error || null,
    attempts: 1,
    createdAt: new Date().toISOString(),
  });
  if (db.notification_logs.length > 500) {
    db.notification_logs.length = 500;
  }
}

function getDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1).getDay();
}

/**
 * Deterministic Intelligent Scheduling Engine.
 * Considers working hours, branch hours, doctor leave, breaks, blocked/calendar slots,
 * existing appointments + min gap, daily cap, preferred time period, and gap fragmentation.
 */
export function computeAvailableSlots(
  db: ClinicDatabase,
  params: {
    clinicId: string;
    doctorId: string;
    branchId?: string;
    date: string;
    duration?: number;
    preferredTimeRange?: 'morning' | 'afternoon' | 'evening' | 'any';
    excludeAppointmentId?: string;
  }
): { slots: SlotRecommendation[]; unavailableReason?: string } {
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  const doctor = db.doctors.find((d) => d.id === params.doctorId && d.clinicId === params.clinicId && d.isActive);
  if (!clinic || !doctor) {
    return { slots: [], unavailableReason: 'Doctor not found or inactive in this clinic.' };
  }

  const branch = params.branchId
    ? db.branches.find((b) => b.id === params.branchId && b.clinicId === params.clinicId && b.isActive)
    : db.branches.find((b) => doctor.branchIds.includes(b.id) && b.isActive);

  if (!branch) {
    return { slots: [], unavailableReason: 'Selected branch is not available.' };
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
    (a) =>
      a.clinicId === params.clinicId &&
      a.doctorId === doctor.id &&
      a.date === params.date &&
      a.status !== 'cancelled' &&
      a.status !== 'no_show' &&
      a.id !== params.excludeAppointmentId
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

  const busyIntervals: Array<{ start: number; end: number; kind: string }> = [
    ...doctor.breaks.map((br) => ({
      start: timeToMinutes(br.start),
      end: timeToMinutes(br.end),
      kind: 'break',
    })),
    ...blocked.map((b) => ({
      start: timeToMinutes(b.startTime),
      end: timeToMinutes(b.endTime),
      kind: b.source,
    })),
    ...existingDayApts.map((a) => ({
      start: timeToMinutes(a.startTime) - gap,
      end: timeToMinutes(a.endTime) + gap,
      kind: 'appointment',
    })),
  ];

  // Candidate grid uses 15-minute step to catch tight openings cleanly without fragmentation
  const step = Math.min(15, duration);
  const candidates: SlotRecommendation[] = [];
  const preferred = params.preferredTimeRange || 'any';

  for (let cursor = startBound; cursor + duration <= endBound; cursor += step) {
    const slotEnd = cursor + duration;
    const hasConflict = busyIntervals.some((iv) => overlaps(cursor, slotEnd, iv.start, iv.end));
    if (hasConflict) continue;

    // Score deterministically for scheduling optimization
    let score = 100;
    const reasons: string[] = [];
    const period = getPeriod(cursor);

    if (preferred !== 'any' && period === preferred) {
      score += 35;
      reasons.push(`Matches preferred ${preferred} window`);
    }

    // Fragmentation reduction: prefer slots tightly adjacent to an existing appointment or break
    const isAdjacent = existingDayApts.some(
      (a) =>
        Math.abs(cursor - (timeToMinutes(a.endTime) + gap)) <= 5 ||
        Math.abs(timeToMinutes(a.startTime) - gap - slotEnd) <= 5
    );
    if (isAdjacent) {
      score += 20;
      reasons.push('Minimizes schedule gap');
    }

    // Prefer slots cleanly aligned to appointment duration or half-hours
    if (cursor % 30 === 0) {
      score += 10;
    }

    if (reasons.length === 0) {
      reasons.push('Open within configured clinic hours');
    }

    candidates.push({
      date: params.date,
      startTime: minutesToTime(cursor),
      endTime: minutesToTime(slotEnd),
      duration,
      score,
      reason: reasons.join(' · '),
      period,
    });
  }

  // Filter overly dense duplicate offsets while preserving top non-cluttered recommendations
  const deduped: SlotRecommendation[] = [];
  const sorted = [...candidates].sort((a, b) => b.score - a.score || a.startTime.localeCompare(b.startTime));
  for (const s of sorted) {
    const sStart = timeToMinutes(s.startTime);
    const tooClose = deduped.some((d) => Math.abs(timeToMinutes(d.startTime) - sStart) < duration);
    if (!tooClose) {
      deduped.push(s);
    }
  }

  // If preferred was specified, keep best-scored first; otherwise return chronological
  if (preferred === 'any') {
    deduped.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  return { slots: deduped };
}

export function isSlotBookable(
  db: ClinicDatabase,
  params: {
    clinicId: string;
    doctorId: string;
    branchId: string;
    date: string;
    startTime: string;
    duration?: number;
    excludeAppointmentId?: string;
  }
): { ok: boolean; endTime?: string; duration?: number; error?: string } {
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  const doctor = db.doctors.find((d) => d.id === params.doctorId && d.clinicId === params.clinicId && d.isActive);
  if (!clinic || !doctor) return { ok: false, error: 'Doctor not found or inactive.' };

  const branch = db.branches.find((b) => b.id === params.branchId && b.clinicId === params.clinicId && b.isActive);
  if (!branch) return { ok: false, error: 'Branch not found or inactive.' };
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
      error: `Requested time is outside ${doctor.name}'s working hours (${minutesToTime(startBound)}–${minutesToTime(endBound)}).`,
    };
  }

  const breakConflict = doctor.breaks.find((br) =>
    overlaps(startMin, endMin, timeToMinutes(br.start), timeToMinutes(br.end))
  );
  if (breakConflict) {
    return { ok: false, error: `Requested time overlaps with ${breakConflict.label} (${breakConflict.start}–${breakConflict.end}).` };
  }

  const blockedConflict = db.blocked_slots.find(
    (b) =>
      b.clinicId === params.clinicId &&
      b.doctorId === doctor.id &&
      b.date === params.date &&
      overlaps(startMin, endMin, timeToMinutes(b.startTime), timeToMinutes(b.endTime))
  );
  if (blockedConflict) {
    return { ok: false, error: `Slot is blocked: ${blockedConflict.reason}.` };
  }

  const existingDayApts = db.appointments.filter(
    (a) =>
      a.clinicId === params.clinicId &&
      a.doctorId === doctor.id &&
      a.date === params.date &&
      a.status !== 'cancelled' &&
      a.status !== 'no_show' &&
      a.id !== params.excludeAppointmentId
  );

  const aptConflict = existingDayApts.find((a) =>
    overlaps(startMin, endMin, timeToMinutes(a.startTime), timeToMinutes(a.endTime))
  );
  if (aptConflict) {
    return { ok: false, error: `This slot (${params.startTime}–${minutesToTime(endMin)}) is already booked.` };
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

export function createAppointmentAtomic(
  db: ClinicDatabase,
  params: {
    clinicId: string;
    branchId: string;
    patientId: string;
    doctorId: string;
    date: string;
    startTime: string;
    duration?: number;
    reasonForConsultation: string;
    bookingSource: BookingSource;
    actorUserId: string;
    actorName: string;
    actorRole: UserRole;
  }
): { appointment?: AppointmentRecord; error?: string; status?: number } {
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  const doctor = db.doctors.find((d) => d.id === params.doctorId && d.clinicId === params.clinicId);
  const patient = db.patients.find((p) => p.id === params.patientId && p.clinicId === params.clinicId);

  if (!clinic || !doctor || !patient) {
    return { error: 'Clinic, doctor, or patient record not found in your workspace.', status: 404 };
  }

  const check = isSlotBookable(db, {
    clinicId: params.clinicId,
    doctorId: params.doctorId,
    branchId: params.branchId,
    date: params.date,
    startTime: params.startTime,
    duration: params.duration,
  });

  if (!check.ok || !check.endTime || !check.duration) {
    return { error: check.error || 'Selected slot is unavailable.', status: 409 };
  }

  const now = new Date().toISOString();
  const bookingRef = makeBookingRef(getClinicPrefix(clinic.name));
  const calendarConnected = doctor.googleCalendarConnected;

  const appointment: AppointmentRecord = {
    id: makeId('apt'),
    bookingRef,
    clinicId: params.clinicId,
    branchId: params.branchId,
    patientId: params.patientId,
    doctorId: params.doctorId,
    date: params.date,
    startTime: params.startTime,
    endTime: check.endTime,
    duration: check.duration,
    reasonForConsultation: params.reasonForConsultation.trim() || 'General consultation',
    status: 'confirmed',
    bookingSource: params.bookingSource,
    consultationFee: doctor.consultationFee,
    confirmationStatus: 'confirmed',
    confirmationSentAt: now,
    followUpSentAt: null,
    reschedulingHistory: [],
    googleCalendarEventId: calendarConnected ? `gcal_${makeId('evt')}` : null,
    calendarSyncStatus: calendarConnected ? 'pending' : 'not_connected',
    calendarSyncError: calendarConnected ? null : null,
    reminder24hSent: false,
    reminder1hSent: false,
    createdAt: now,
    updatedAt: now,
  };

  db.appointments.unshift(appointment);
  patient.isReturning = true;
  patient.updatedAt = now;

  // Create idempotent reminder entries (24h and required 1h reminder)
  const aptDateTime = new Date(`${params.date}T${params.startTime}:00`);
  if (clinic.policies.remindersEnabled && patient.whatsappOptIn) {
    if (clinic.policies.reminder24hEnabled) {
      db.reminders.push({
        id: makeId('rem'),
        clinicId: params.clinicId,
        appointmentId: appointment.id,
        patientId: patient.id,
        type: '24h_reminder',
        scheduledFor: new Date(aptDateTime.getTime() - 24 * 60 * 60_000).toISOString(),
        status: 'pending',
        idempotencyKey: `${appointment.id}:24h_reminder`,
        createdAt: now,
      });
    }
    if (clinic.policies.reminder1hEnabled) {
      db.reminders.push({
        id: makeId('rem'),
        clinicId: params.clinicId,
        appointmentId: appointment.id,
        patientId: patient.id,
        type: '1h_reminder',
        scheduledFor: new Date(aptDateTime.getTime() - 60 * 60_000).toISOString(),
        status: 'pending',
        idempotencyKey: `${appointment.id}:1h_reminder`,
        createdAt: now,
      });
    }
  }

  logNotification(db, {
    clinicId: params.clinicId,
    channel: 'whatsapp',
    eventType: 'booking_confirmation',
    recipient: patient.phone,
    payloadSummary: `Booking confirmed: ${bookingRef} with ${doctor.name} on ${params.date} at ${params.startTime}`,
    idempotencyKey: `${appointment.id}:booking_confirmation`,
    status: process.env.WHATSAPP_ACCESS_TOKEN ? 'sent' : 'sandbox_logged',
  });

  if (calendarConnected) {
    appointment.calendarSyncStatus = process.env.GOOGLE_CLIENT_ID ? 'pending' : 'synced';
    logNotification(db, {
      clinicId: params.clinicId,
      channel: 'google_calendar',
      eventType: 'calendar_event_create',
      recipient: doctor.googleCalendarEmail || doctor.email,
      payloadSummary: `Synced ${bookingRef} (${params.date} ${params.startTime}–${check.endTime})`,
      idempotencyKey: `${appointment.id}:gcal_create`,
      status: process.env.GOOGLE_CLIENT_ID ? 'sent' : 'sandbox_logged',
    });
  }

  incrementUsage(db, params.clinicId, 'appointmentsBooked', 1);
  if (patient.whatsappOptIn) {
    incrementUsage(db, params.clinicId, 'whatsappMessagesSent', 1);
  }

  appendAuditLog(db, {
    clinicId: params.clinicId,
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: 'appointment.create',
    entityType: 'appointment',
    entityId: appointment.id,
    details: `Booked ${bookingRef} for ${patient.fullName} with ${doctor.name} on ${params.date} at ${params.startTime} (${params.bookingSource}).`,
  });

  return { appointment };
}

/**
 * Finds the next eligible waiting-list patient and dispatches a single time-limited offer.
 */
export function triggerNextWaitlistOffer(
  db: ClinicDatabase,
  params: {
    clinicId: string;
    doctorId: string;
    branchId: string;
    date: string;
    startTime: string;
    endTime: string;
    duration: number;
    sourceCancelledAppointmentId: string;
  }
): WaitlistOfferRecord | null {
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  if (!clinic) return null;

  const slotKey = `${params.doctorId}|${params.date}|${params.startTime}`;
  const slotPeriod = getPeriod(timeToMinutes(params.startTime));

  // Do not double-offer an active pending offer for the same slot
  const activeOffer = db.waiting_list_offers.find(
    (o) =>
      o.clinicId === params.clinicId &&
      o.slotKey === slotKey &&
      (o.status === 'pending' || o.status === 'accepted')
  );
  if (activeOffer) return null;

  const alreadyOfferedEntryIds = new Set(
    db.waiting_list_offers
      .filter((o) => o.clinicId === params.clinicId && o.slotKey === slotKey)
      .map((o) => o.waitlistEntryId)
  );

  const eligible = db.waiting_lists.filter((w) => {
    if (w.clinicId !== params.clinicId) return false;
    if (w.status !== 'waiting') return false;
    if (alreadyOfferedEntryIds.has(w.id)) return false;
    if (w.doctorId !== params.doctorId) return false;
    if (w.branchId && params.branchId && w.branchId !== params.branchId) return false;
    if (w.preferredDates.length > 0 && !w.preferredDates.includes(params.date)) return false;
    if (w.preferredTimeRange !== 'any' && w.preferredTimeRange !== slotPeriod) return false;
    if (w.duration > params.duration) return false;
    return true;
  });

  if (eligible.length === 0) return null;

  const rule = clinic.policies.waitlistPriorityRule;
  eligible.sort((a, b) => {
    if (rule === 'urgent_first') {
      if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
    } else if (rule === 'returning_first') {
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
  const now = new Date().toISOString();
  const offer: WaitlistOfferRecord = {
    id: makeId('wlo'),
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
    status: 'pending',
    expiresAt: new Date(Date.now() + expiryMins * 60_000).toISOString(),
    respondedAt: null,
    createdAt: now,
  };

  db.waiting_list_offers.unshift(offer);
  winner.status = 'offered';
  winner.updatedAt = now;

  logNotification(db, {
    clinicId: params.clinicId,
    channel: 'whatsapp',
    eventType: 'waitlist_offer',
    recipient: patient.phone,
    payloadSummary: `Good news! An appointment with ${doctor.name} opened on ${params.date} at ${params.startTime}. Reply YES to accept or NO to decline (expires in ${expiryMins} min).`,
    idempotencyKey: `${offer.id}:waitlist_offer`,
    status: process.env.WHATSAPP_ACCESS_TOKEN ? 'sent' : 'sandbox_logged',
  });
  incrementUsage(db, params.clinicId, 'whatsappMessagesSent', 1);

  return offer;
}

export function cancelAppointmentAtomic(
  db: ClinicDatabase,
  params: {
    clinicId: string;
    appointmentId: string;
    reason: string;
    actorUserId: string;
    actorName: string;
    actorRole: UserRole;
    enforcePolicyWindow?: boolean;
  }
): { appointment?: AppointmentRecord; waitlistOffer?: WaitlistOfferRecord | null; error?: string; status?: number } {
  const clinic = db.clinics.find((c) => c.id === params.clinicId);
  const apt = db.appointments.find((a) => a.id === params.appointmentId && a.clinicId === params.clinicId);
  if (!clinic || !apt) return { error: 'Appointment not found.', status: 404 };
  if (apt.status === 'cancelled') return { error: 'Appointment is already cancelled.', status: 409 };
  if (apt.status === 'completed') return { error: 'Completed appointments cannot be cancelled.', status: 409 };

  if (params.enforcePolicyWindow) {
    const aptTime = new Date(`${apt.date}T${apt.startTime}:00`).getTime();
    const hoursUntil = (aptTime - Date.now()) / (1000 * 60 * 60);
    if (hoursUntil > 0 && hoursUntil < clinic.policies.cancellationWindowHours) {
      return {
        error: `Cancellation policy requires at least ${clinic.policies.cancellationWindowHours} hours notice. Receptionist handover required for late cancellations.`,
        status: 400,
      };
    }
  }

  const now = new Date().toISOString();
  apt.status = 'cancelled';
  apt.cancellationReason = params.reason.trim() || 'Cancelled by request';
  apt.updatedAt = now;
  if (apt.googleCalendarEventId) {
    apt.calendarSyncStatus = 'pending';
  }

  // Cancel any pending reminders for this appointment
  for (const r of db.reminders) {
    if (r.appointmentId === apt.id && r.status === 'pending') {
      r.status = 'skipped';
    }
  }

  const patient = db.patients.find((p) => p.id === apt.patientId);
  const doctor = db.doctors.find((d) => d.id === apt.doctorId);

  if (patient && doctor) {
    logNotification(db, {
      clinicId: params.clinicId,
      channel: 'whatsapp',
      eventType: 'cancellation_confirmation',
      recipient: patient.phone,
      payloadSummary: `Cancelled: ${apt.bookingRef} with ${doctor.name} on ${apt.date} at ${apt.startTime}.`,
      idempotencyKey: `${apt.id}:cancelled`,
      status: process.env.WHATSAPP_ACCESS_TOKEN ? 'sent' : 'sandbox_logged',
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
    sourceCancelledAppointmentId: apt.id,
  });

  appendAuditLog(db, {
    clinicId: params.clinicId,
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: 'appointment.cancel',
    entityType: 'appointment',
    entityId: apt.id,
    details: `Cancelled ${apt.bookingRef} (${params.reason}). ${waitlistOffer ? `Waitlist offer ${waitlistOffer.id} sent.` : 'No eligible waitlist match.'}`,
  });

  return { appointment: apt, waitlistOffer };
}

export function rescheduleAppointmentAtomic(
  db: ClinicDatabase,
  params: {
    clinicId: string;
    appointmentId: string;
    newDate: string;
    newStartTime: string;
    reason: string;
    actorUserId: string;
    actorName: string;
    actorRole: UserRole;
  }
): { appointment?: AppointmentRecord; error?: string; status?: number } {
  const apt = db.appointments.find((a) => a.id === params.appointmentId && a.clinicId === params.clinicId);
  if (!apt) return { error: 'Appointment not found.', status: 404 };
  if (apt.status === 'cancelled' || apt.status === 'completed') {
    return { error: `Cannot reschedule a ${apt.status} appointment.`, status: 409 };
  }

  const check = isSlotBookable(db, {
    clinicId: params.clinicId,
    doctorId: apt.doctorId,
    branchId: apt.branchId,
    date: params.newDate,
    startTime: params.newStartTime,
    duration: apt.duration,
    excludeAppointmentId: apt.id,
  });
  if (!check.ok || !check.endTime) {
    return { error: check.error || 'Selected new slot is unavailable.', status: 409 };
  }

  const oldSlot = { date: apt.date, startTime: apt.startTime, endTime: apt.endTime };
  const now = new Date().toISOString();
  apt.reschedulingHistory.push({
    previousDate: oldSlot.date,
    previousStartTime: oldSlot.startTime,
    previousEndTime: oldSlot.endTime,
    newDate: params.newDate,
    newStartTime: params.newStartTime,
    newEndTime: check.endTime,
    reason: params.reason.trim() || 'Rescheduled',
    changedBy: params.actorName,
    changedAt: now,
  });
  apt.date = params.newDate;
  apt.startTime = params.newStartTime;
  apt.endTime = check.endTime;
  apt.status = 'rescheduled';
  apt.reminder24hSent = false;
  apt.reminder1hSent = false;
  apt.updatedAt = now;

  const patient = db.patients.find((p) => p.id === apt.patientId);
  const doctor = db.doctors.find((d) => d.id === apt.doctorId);
  if (patient && doctor) {
    logNotification(db, {
      clinicId: params.clinicId,
      channel: 'whatsapp',
      eventType: 'reschedule_confirmation',
      recipient: patient.phone,
      payloadSummary: `Rescheduled ${apt.bookingRef}: now ${params.newDate} at ${params.newStartTime} with ${doctor.name}.`,
      idempotencyKey: `${apt.id}:rescheduled:${now}`,
      status: process.env.WHATSAPP_ACCESS_TOKEN ? 'sent' : 'sandbox_logged',
    });
  }

  // Trigger recovery on the old freed slot!
  triggerNextWaitlistOffer(db, {
    clinicId: params.clinicId,
    doctorId: apt.doctorId,
    branchId: apt.branchId,
    date: oldSlot.date,
    startTime: oldSlot.startTime,
    endTime: oldSlot.endTime,
    duration: apt.duration,
    sourceCancelledAppointmentId: apt.id,
  });

  appendAuditLog(db, {
    clinicId: params.clinicId,
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: 'appointment.reschedule',
    entityType: 'appointment',
    entityId: apt.id,
    details: `Moved ${apt.bookingRef} from ${oldSlot.date} ${oldSlot.startTime} to ${params.newDate} ${params.newStartTime}.`,
  });

  return { appointment: apt };
}

export function respondToWaitlistOfferAtomic(
  db: ClinicDatabase,
  params: {
    clinicId: string;
    offerId: string;
    decision: 'accept' | 'decline';
    actorUserId: string;
    actorName: string;
    actorRole: UserRole;
  }
): { offer?: WaitlistOfferRecord; appointment?: AppointmentRecord; nextOffer?: WaitlistOfferRecord | null; error?: string; status?: number } {
  const offer = db.waiting_list_offers.find((o) => o.id === params.offerId && o.clinicId === params.clinicId);
  if (!offer) return { error: 'Waitlist offer not found.', status: 404 };
  if (offer.status !== 'pending') {
    return { error: `This offer is no longer active (status: ${offer.status}).`, status: 409 };
  }

  const entry = db.waiting_lists.find((w) => w.id === offer.waitlistEntryId);
  const now = new Date().toISOString();

  if (new Date(offer.expiresAt).getTime() < Date.now()) {
    offer.status = 'expired';
    offer.respondedAt = now;
    if (entry) {
      entry.status = 'expired';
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
      sourceCancelledAppointmentId: offer.sourceCancelledAppointmentId,
    });
    return { offer, nextOffer, error: 'Offer had expired and was passed to the next eligible patient.', status: 410 };
  }

  if (params.decision === 'decline') {
    offer.status = 'declined';
    offer.respondedAt = now;
    if (entry) {
      entry.status = 'declined';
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
      sourceCancelledAppointmentId: offer.sourceCancelledAppointmentId,
    });
    appendAuditLog(db, {
      clinicId: offer.clinicId,
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'waitlist.decline',
      entityType: 'waitlist_offer',
      entityId: offer.id,
      details: `Waitlist offer declined; ${nextOffer ? `offered next to ${nextOffer.patientId}.` : 'no further eligible entries.'}`,
    });
    return { offer, nextOffer };
  }

  // ACCEPT — revalidate and atomically claim slot!
  const alreadyClaimed = db.waiting_list_offers.find(
    (o) => o.clinicId === offer.clinicId && o.slotKey === offer.slotKey && o.status === 'accepted' && o.id !== offer.id
  );
  if (alreadyClaimed) {
    offer.status = 'slot_taken';
    offer.respondedAt = now;
    return { offer, error: 'Another patient has already claimed this appointment slot.', status: 409 };
  }

  const booking = createAppointmentAtomic(db, {
    clinicId: offer.clinicId,
    branchId: offer.branchId,
    patientId: offer.patientId,
    doctorId: offer.doctorId,
    date: offer.date,
    startTime: offer.startTime,
    duration: offer.duration,
    reasonForConsultation: 'Recovered appointment from waiting list',
    bookingSource: 'waitlist_recovery',
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole,
  });

  if (!booking.appointment) {
    offer.status = 'slot_taken';
    offer.respondedAt = now;
    return { offer, error: booking.error || 'Slot is no longer available.', status: 409 };
  }

  offer.status = 'accepted';
  offer.respondedAt = now;
  if (entry) {
    entry.status = 'accepted';
    entry.updatedAt = now;
  }

  // Mark any other pending offers for the same slot as slot_taken
  for (const other of db.waiting_list_offers) {
    if (other.id !== offer.id && other.slotKey === offer.slotKey && other.status === 'pending') {
      other.status = 'slot_taken';
      other.respondedAt = now;
    }
  }

  incrementUsage(db, offer.clinicId, 'slotsRecovered', 1);
  return { offer, appointment: booking.appointment };
}

/**
 * Idempotent automation sweep:
 * 1) Dispatches due 24h & 1h reminders without duplicates
 * 2) Expires stale waitlist offers and notifies next eligible patient
 * 3) Handles unconfirmed appointment follow-ups (and ONLY auto-releases if policy explicitly allows)
 */
export function runAutomationSweep(db: ClinicDatabase, targetClinicId?: string | null): {
  remindersSent: number;
  offersExpired: number;
  followUpsSent: number;
  unconfirmedReleased: number;
} {
  let remindersSent = 0;
  let offersExpired = 0;
  let followUpsSent = 0;
  let unconfirmedReleased = 0;
  const nowMs = Date.now();
  const nowIso = new Date().toISOString();

  const clinics = targetClinicId ? db.clinics.filter((c) => c.id === targetClinicId) : db.clinics;

  for (const clinic of clinics) {
    if (clinic.status !== 'active') continue;

    // 1. Due reminders
    for (const apt of db.appointments) {
      if (apt.clinicId !== clinic.id) continue;
      if (!['confirmed', 'pending', 'rescheduled'].includes(apt.status)) continue;
      const patient = db.patients.find((p) => p.id === apt.patientId);
      const doctor = db.doctors.find((d) => d.id === apt.doctorId);
      if (!patient || !doctor || !patient.whatsappOptIn || !clinic.policies.remindersEnabled) continue;

      const aptMs = new Date(`${apt.date}T${apt.startTime}:00`).getTime();
      const hoursAway = (aptMs - nowMs) / (1000 * 60 * 60);

      if (clinic.policies.reminder24hEnabled && !apt.reminder24hSent && hoursAway <= 24 && hoursAway > 1) {
        apt.reminder24hSent = true;
        apt.updatedAt = nowIso;
        remindersSent += 1;
        logNotification(db, {
          clinicId: clinic.id,
          channel: 'whatsapp',
          eventType: 'appointment_reminder_24h',
          recipient: patient.phone,
          payloadSummary: `24h reminder: ${patient.fullName}, appointment with ${doctor.name} on ${apt.date} at ${apt.startTime}.`,
          idempotencyKey: `${apt.id}:24h_reminder`,
          status: process.env.WHATSAPP_ACCESS_TOKEN ? 'sent' : 'sandbox_logged',
        });
        incrementUsage(db, clinic.id, 'whatsappMessagesSent', 1);
      }

      if (clinic.policies.reminder1hEnabled && !apt.reminder1hSent && hoursAway <= 1.25 && hoursAway > 0) {
        apt.reminder1hSent = true;
        apt.updatedAt = nowIso;
        remindersSent += 1;
        logNotification(db, {
          clinicId: clinic.id,
          channel: 'whatsapp',
          eventType: 'appointment_reminder_1h',
          recipient: patient.phone,
          payloadSummary: `1h reminder: Your appointment with ${doctor.name} starts at ${apt.startTime}. Ref: ${apt.bookingRef}.`,
          idempotencyKey: `${apt.id}:1h_reminder`,
          status: process.env.WHATSAPP_ACCESS_TOKEN ? 'sent' : 'sandbox_logged',
        });
        incrementUsage(db, clinic.id, 'whatsappMessagesSent', 1);
      }

      // No-show confirmation follow-up
      if (
        apt.confirmationStatus === 'unconfirmed' &&
        hoursAway <= clinic.policies.noShowConfirmationLeadHours &&
        hoursAway > 0
      ) {
        apt.confirmationStatus = 'follow_up_sent';
        apt.followUpSentAt = nowIso;
        apt.updatedAt = nowIso;
        followUpsSent += 1;
        logNotification(db, {
          clinicId: clinic.id,
          channel: 'whatsapp',
          eventType: 'no_show_followup',
          recipient: patient.phone,
          payloadSummary: `We haven't received your confirmation yet for ${apt.bookingRef} (${apt.date} ${apt.startTime}). Reply YES to confirm.`,
          idempotencyKey: `${apt.id}:no_show_followup`,
          status: process.env.WHATSAPP_ACCESS_TOKEN ? 'sent' : 'sandbox_logged',
        });
      }

      // Policy-gated release of unconfirmed appointments
      const doctorOverride = doctor.autoReleaseUnconfirmedOverride;
      const allowAutoRelease =
        doctorOverride !== null && doctorOverride !== undefined
          ? doctorOverride
          : clinic.policies.autoReleaseUnconfirmed;

      if (
        allowAutoRelease &&
        apt.status === 'pending' &&
        apt.confirmationStatus === 'follow_up_sent' &&
        hoursAway <= 1 &&
        hoursAway > 0
      ) {
        cancelAppointmentAtomic(db, {
          clinicId: clinic.id,
          appointmentId: apt.id,
          reason: 'Auto-released: unconfirmed per clinic policy',
          actorUserId: 'system_worker',
          actorName: 'Automation Worker',
          actorRole: 'clinic_owner',
        });
        unconfirmedReleased += 1;
      }
    }

    // 2. Expire stale waitlist offers
    for (const offer of db.waiting_list_offers) {
      if (offer.clinicId !== clinic.id || offer.status !== 'pending') continue;
      if (new Date(offer.expiresAt).getTime() <= nowMs) {
        offer.status = 'expired';
        offer.respondedAt = nowIso;
        const entry = db.waiting_lists.find((w) => w.id === offer.waitlistEntryId);
        if (entry) {
          entry.status = 'expired';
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
          sourceCancelledAppointmentId: offer.sourceCancelledAppointmentId,
        });
      }
    }
  }

  return { remindersSent, offersExpired, followUpsSent, unconfirmedReleased };
}
