import assert from 'node:assert/strict';
import { createSeedDatabase } from './seed.ts';
import {
  cancelAppointmentAtomic,
  computeAvailableSlots,
  createAppointmentAtomic,
  respondToWaitlistOfferAtomic,
  runAutomationSweep,
} from './scheduling.ts';
import { hashPassword, verifyPassword } from './security.ts';

function runTests() {
  const db = createSeedDatabase();
  const nextWeekday = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  })();

  // 1. Password hashing (scrypt)
  const hash = hashPassword('ClinicPass!2026');
  assert.equal(verifyPassword('ClinicPass!2026', hash), true, 'Valid password must verify');
  assert.equal(verifyPassword('WrongPassword', hash), false, 'Invalid password must fail');

  // 2. Multi-tenant isolation in scheduling
  const crossTenant = createAppointmentAtomic(db, {
    clinicId: 'clinic_margalla',
    branchId: 'branch_mhc_main',
    patientId: 'pat_m01',
    doctorId: 'doc_ahmed', // belongs to Crescent, NOT Margalla!
    date: nextWeekday,
    startTime: '10:00',
    reasonForConsultation: 'Cross-tenant test',
    bookingSource: 'receptionist',
    actorUserId: 'usr_mhc_owner',
    actorName: 'Owner',
    actorRole: 'clinic_owner',
  });
  assert.equal(crossTenant.appointment, undefined, 'Must block cross-tenant doctor booking');

  // 3. Double-booking prevention
  const slots = computeAvailableSlots(db, {
    clinicId: 'clinic_crescent',
    doctorId: 'doc_sara',
    branchId: 'branch_cmc_main',
    date: nextWeekday,
  });
  assert.ok(slots.slots.length > 0, 'Doctor should have available slots on a weekday');
  const chosenSlot = slots.slots[0].startTime;

  const first = createAppointmentAtomic(db, {
    clinicId: 'clinic_crescent',
    branchId: 'branch_cmc_main',
    patientId: 'pat_01',
    doctorId: 'doc_sara',
    date: nextWeekday,
    startTime: chosenSlot,
    reasonForConsultation: 'First booking',
    bookingSource: 'whatsapp_ai',
    actorUserId: 'ai',
    actorName: 'AI',
    actorRole: 'receptionist',
  });
  assert.ok(first.appointment, 'First booking should succeed');

  const second = createAppointmentAtomic(db, {
    clinicId: 'clinic_crescent',
    branchId: 'branch_cmc_main',
    patientId: 'pat_02',
    doctorId: 'doc_sara',
    date: nextWeekday,
    startTime: chosenSlot,
    reasonForConsultation: 'Duplicate booking attempt',
    bookingSource: 'receptionist',
    actorUserId: 'usr_cmc_reception',
    actorName: 'Hina',
    actorRole: 'receptionist',
  });
  assert.equal(second.appointment, undefined, 'Double booking must be rejected');
  assert.equal(second.status, 409, 'Double booking must return 409 conflict');

  // 4. Break-time & leave-date enforcement
  const docAhmed = db.doctors.find((d) => d.id === 'doc_ahmed')!;
  const leaveAttempt = createAppointmentAtomic(db, {
    clinicId: 'clinic_crescent',
    branchId: 'branch_cmc_main',
    patientId: 'pat_01',
    doctorId: 'doc_ahmed',
    date: docAhmed.leaveDates[0],
    startTime: '10:00',
    reasonForConsultation: 'Leave test',
    bookingSource: 'receptionist',
    actorUserId: 'usr_cmc_reception',
    actorName: 'Hina',
    actorRole: 'receptionist',
  });
  assert.equal(leaveAttempt.appointment, undefined, 'Booking on doctor leave date must fail');

  const breakAttempt = createAppointmentAtomic(db, {
    clinicId: 'clinic_crescent',
    branchId: 'branch_cmc_main',
    patientId: 'pat_01',
    doctorId: 'doc_ahmed',
    date: nextWeekday,
    startTime: '13:15',
    reasonForConsultation: 'Break test',
    bookingSource: 'receptionist',
    actorUserId: 'usr_cmc_reception',
    actorName: 'Hina',
    actorRole: 'receptionist',
  });
  assert.equal(breakAttempt.appointment, undefined, 'Booking during lunch break must fail');

  // 5. Cancellation triggers waitlist offer + atomic claim
  db.waiting_lists.push({
    id: 'wl_test_1',
    clinicId: 'clinic_crescent',
    branchId: 'branch_cmc_main',
    patientId: 'pat_03',
    doctorId: 'doc_sara',
    preferredDates: [nextWeekday],
    preferredTimeRange: 'any',
    duration: 30,
    isUrgent: false,
    priorityScore: 100,
    status: 'waiting',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  const cancelled = cancelAppointmentAtomic(db, {
    clinicId: 'clinic_crescent',
    appointmentId: first.appointment!.id,
    reason: 'Travel',
    actorUserId: 'usr_cmc_reception',
    actorName: 'Hina',
    actorRole: 'receptionist',
  });
  assert.equal(cancelled.appointment?.status, 'cancelled');
  assert.ok(cancelled.waitlistOffer, 'Cancelling should dispatch a waitlist offer');

  const claim1 = respondToWaitlistOfferAtomic(db, {
    clinicId: 'clinic_crescent',
    offerId: cancelled.waitlistOffer!.id,
    decision: 'accept',
    actorUserId: 'pat_03',
    actorName: 'Usman',
    actorRole: 'receptionist',
  });
  assert.ok(claim1.appointment, 'First patient to accept should claim the slot');

  const claim2 = respondToWaitlistOfferAtomic(db, {
    clinicId: 'clinic_crescent',
    offerId: cancelled.waitlistOffer!.id,
    decision: 'accept',
    actorUserId: 'pat_04',
    actorName: 'Sana',
    actorRole: 'receptionist',
  });
  assert.equal(claim2.appointment, undefined, 'Second claim on same offer must be rejected');

  // 6. Idempotent reminder sweep
  const s1 = runAutomationSweep(db, 'clinic_crescent');
  const s2 = runAutomationSweep(db, 'clinic_crescent');
  assert.equal(s2.remindersSent, 0, 'Running sweep twice must not duplicate reminders');
  assert.ok(s1.remindersSent >= 0);

  console.log('ALL CORE CLINIC BUSINESS-LOGIC TESTS PASSED (6/6)');
}

runTests();
