import { GoogleGenAI } from '@google/genai';
import type { ClinicDatabase, ToolCallTrace } from './types.ts';
import {
  cancelAppointmentAtomic,
  computeAvailableSlots,
  createAppointmentAtomic,
  rescheduleAppointmentAtomic,
} from './scheduling.ts';
import { appendAuditLog, incrementUsage, withLock } from './db.ts';
import { makeId } from './security.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const RECEPTIONIST_TOOLS = [
  {
    type: 'function' as const,
    name: 'get_clinic_information',
    description: 'Returns clinic details, branches, working hours, timezone, and cancellation policies.',
    parameters: { type: 'object', properties: {} },
  },
  {
    type: 'function' as const,
    name: 'get_doctors',
    description: 'Lists active doctors in this clinic, their specializations, fees, durations, and branches.',
    parameters: {
      type: 'object',
      properties: {
        specialization: { type: 'string', description: 'Optional specialty keyword filter.' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'get_doctor_availability',
    description: 'Checks real-time available appointment slots for a specific doctor and date (YYYY-MM-DD).',
    parameters: {
      type: 'object',
      properties: {
        doctorId: { type: 'string', description: 'Doctor ID from get_doctors.' },
        date: { type: 'string', description: 'Date in YYYY-MM-DD format.' },
        branchId: { type: 'string', description: 'Optional branch ID.' },
        preferredTimeRange: {
          type: 'string',
          description: 'morning, afternoon, evening, or any',
        },
      },
      required: ['doctorId', 'date'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_appointment',
    description: 'Atomically books a confirmed appointment after revalidating availability. Never claim booked unless this returns success.',
    parameters: {
      type: 'object',
      properties: {
        doctorId: { type: 'string', description: 'Doctor ID' },
        branchId: { type: 'string', description: 'Branch ID (optional, defaults to doctor primary branch)' },
        date: { type: 'string', description: 'YYYY-MM-DD' },
        startTime: { type: 'string', description: 'HH:mm 24-hour format' },
        reasonForConsultation: { type: 'string', description: 'Patient reason in their own words' },
        patientName: { type: 'string', description: 'Patient full name if provided' },
      },
      required: ['doctorId', 'date', 'startTime'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_patient_appointments',
    description: 'Returns upcoming and recent appointments belonging strictly to the current patient.',
    parameters: { type: 'object', properties: {} },
  },
  {
    type: 'function' as const,
    name: 'cancel_appointment',
    description: 'Cancels one of the current patient appointments and triggers waitlist recovery.',
    parameters: {
      type: 'object',
      properties: {
        appointmentId: { type: 'string', description: 'Appointment ID or bookingRef' },
        reason: { type: 'string', description: 'Reason for cancellation' },
      },
      required: ['appointmentId'],
    },
  },
  {
    type: 'function' as const,
    name: 'reschedule_appointment',
    description: 'Reschedules an existing appointment of the current patient to a new available date and startTime.',
    parameters: {
      type: 'object',
      properties: {
        appointmentId: { type: 'string', description: 'Appointment ID or bookingRef' },
        newDate: { type: 'string', description: 'YYYY-MM-DD' },
        newStartTime: { type: 'string', description: 'HH:mm 24-hour format' },
        reason: { type: 'string', description: 'Reason for rescheduling' },
      },
      required: ['appointmentId', 'newDate', 'newStartTime'],
    },
  },
  {
    type: 'function' as const,
    name: 'join_waitlist',
    description: 'Registers the current patient on the waiting list for a doctor when their preferred slot is full.',
    parameters: {
      type: 'object',
      properties: {
        doctorId: { type: 'string', description: 'Doctor ID' },
        preferredDate: { type: 'string', description: 'Preferred date YYYY-MM-DD' },
        preferredTimeRange: { type: 'string', description: 'morning, afternoon, evening, or any' },
        notes: { type: 'string', description: 'Additional preference notes' },
      },
      required: ['doctorId', 'preferredDate'],
    },
  },
  {
    type: 'function' as const,
    name: 'check_booking_status',
    description: 'Checks status of an appointment belonging to the current patient by booking reference.',
    parameters: {
      type: 'object',
      properties: {
        bookingRef: { type: 'string', description: 'Booking reference like CMC-4102B' },
      },
      required: ['bookingRef'],
    },
  },
  {
    type: 'function' as const,
    name: 'transfer_to_receptionist',
    description: 'Transfers the conversation to a human receptionist and pauses AI replies (use for emergencies, billing/insurance, complaints, or ambiguous requests).',
    parameters: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Why the conversation is being handed over' },
      },
      required: ['reason'],
    },
  },
];

async function executeControlledTool(
  clinicId: string,
  patientId: string,
  conversationId: string,
  toolName: string,
  rawArgs: Record<string, unknown>
): Promise<{ output: Record<string, unknown>; trace: ToolCallTrace }> {
  const ts = new Date().toISOString();

  return withLock((db: ClinicDatabase) => {
    const clinic = db.clinics.find((c) => c.id === clinicId);
    const patient = db.patients.find((p) => p.id === patientId && p.clinicId === clinicId);
    const conv = db.conversations.find((c) => c.id === conversationId && c.clinicId === clinicId);
    if (!clinic || !patient || !conv) {
      return {
        output: { error: 'Unauthorized or missing clinic/patient context.' },
        trace: { toolName, args: rawArgs, resultSummary: 'Blocked: invalid context', status: 'blocked', timestamp: ts },
      };
    }

    if (toolName === 'get_clinic_information') {
      const branches = db.branches
        .filter((b) => b.clinicId === clinicId && b.isActive)
        .map((b) => ({ id: b.id, name: b.name, address: b.address, phone: b.phone, workingHours: b.workingHours }));
      const output = {
        name: clinic.name,
        description: clinic.description,
        city: clinic.city,
        timezone: clinic.timezone,
        workingHours: clinic.workingHours,
        cancellationWindowHours: clinic.policies.cancellationWindowHours,
        defaultAppointmentDuration: clinic.policies.defaultAppointmentDuration,
        branches,
      };
      return {
        output,
        trace: { toolName, args: rawArgs, resultSummary: `Returned clinic info (${branches.length} branches)`, status: 'ok', timestamp: ts },
      };
    }

    if (toolName === 'get_doctors') {
      const spec = String(rawArgs.specialization || '').toLowerCase().trim();
      const doctors = db.doctors
        .filter((d) => d.clinicId === clinicId && d.isActive)
        .filter((d) => !spec || d.specialization.toLowerCase().includes(spec) || d.description.toLowerCase().includes(spec))
        .map((d) => ({
          id: d.id,
          name: d.name,
          specialization: d.specialization,
          consultationFee: d.consultationFee,
          currency: d.currency,
          appointmentDuration: d.appointmentDuration,
          branchIds: d.branchIds,
          workingHours: d.workingHours,
          leaveDates: d.leaveDates,
        }));
      return {
        output: { doctors },
        trace: { toolName, args: rawArgs, resultSummary: `Found ${doctors.length} matching doctor(s)`, status: 'ok', timestamp: ts },
      };
    }

    if (toolName === 'get_doctor_availability') {
      const doctorId = String(rawArgs.doctorId || '');
      const date = String(rawArgs.date || '');
      const branchId = rawArgs.branchId ? String(rawArgs.branchId) : undefined;
      const prefRaw = String(rawArgs.preferredTimeRange || 'any');
      const preferredTimeRange = ['morning', 'afternoon', 'evening', 'any'].includes(prefRaw)
        ? (prefRaw as 'morning' | 'afternoon' | 'evening' | 'any')
        : 'any';
      const result = computeAvailableSlots(db, {
        clinicId,
        doctorId,
        branchId,
        date,
        preferredTimeRange,
      });
      const topSlots = result.slots.slice(0, 6);
      return {
        output: {
          date,
          availableCount: result.slots.length,
          slots: topSlots,
          unavailableReason: result.unavailableReason || null,
        },
        trace: {
          toolName,
          args: rawArgs,
          resultSummary: result.unavailableReason
            ? result.unavailableReason
            : `${topSlots.length} of ${result.slots.length} available slots returned`,
          status: 'ok',
          timestamp: ts,
        },
      };
    }

    if (toolName === 'create_appointment') {
      const doctorId = String(rawArgs.doctorId || '');
      const doctor = db.doctors.find((d) => d.id === doctorId && d.clinicId === clinicId);
      const branchId = String(rawArgs.branchId || doctor?.branchIds[0] || '');
      const date = String(rawArgs.date || '');
      const startTime = String(rawArgs.startTime || '');
      const reason = String(rawArgs.reasonForConsultation || 'Consultation booked via WhatsApp AI');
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
        bookingSource: 'whatsapp_ai',
        actorUserId: 'ai_receptionist',
        actorName: 'AI Receptionist',
        actorRole: 'receptionist',
      });
      if (!created.appointment) {
        return {
          output: { success: false, error: created.error },
          trace: { toolName, args: rawArgs, resultSummary: `Booking rejected: ${created.error}`, status: 'error', timestamp: ts },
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
          doctorName: doctor?.name || '',
        },
        trace: {
          toolName,
          args: rawArgs,
          resultSummary: `Booked atomically: ${created.appointment.bookingRef} (${date} ${startTime})`,
          status: 'ok',
          timestamp: ts,
        },
      };
    }

    if (toolName === 'get_patient_appointments') {
      const list = db.appointments
        .filter((a) => a.clinicId === clinicId && a.patientId === patientId)
        .slice(0, 10)
        .map((a) => ({
          appointmentId: a.id,
          bookingRef: a.bookingRef,
          doctorName: db.doctors.find((d) => d.id === a.doctorId)?.name || 'Doctor',
          date: a.date,
          startTime: a.startTime,
          status: a.status,
          reason: a.reasonForConsultation,
        }));
      return {
        output: { appointments: list },
        trace: { toolName, args: rawArgs, resultSummary: `Returned ${list.length} patient appointment(s)`, status: 'ok', timestamp: ts },
      };
    }

    if (toolName === 'cancel_appointment') {
      const refOrId = String(rawArgs.appointmentId || '');
      const apt = db.appointments.find(
        (a) =>
          a.clinicId === clinicId &&
          a.patientId === patientId &&
          (a.id === refOrId || a.bookingRef.toLowerCase() === refOrId.toLowerCase())
      );
      if (!apt) {
        return {
          output: { success: false, error: 'Appointment not found for this patient.' },
          trace: { toolName, args: rawArgs, resultSummary: 'Blocked: appointment not found for patient', status: 'blocked', timestamp: ts },
        };
      }
      const res = cancelAppointmentAtomic(db, {
        clinicId,
        appointmentId: apt.id,
        reason: String(rawArgs.reason || 'Cancelled via WhatsApp AI'),
        actorUserId: 'ai_receptionist',
        actorName: 'AI Receptionist',
        actorRole: 'receptionist',
        enforcePolicyWindow: true,
      });
      if (!res.appointment) {
        return {
          output: { success: false, error: res.error },
          trace: { toolName, args: rawArgs, resultSummary: `Rejected: ${res.error}`, status: 'error', timestamp: ts },
        };
      }
      return {
        output: {
          success: true,
          bookingRef: res.appointment.bookingRef,
          waitlistRecoveryTriggered: Boolean(res.waitlistOffer),
        },
        trace: {
          toolName,
          args: rawArgs,
          resultSummary: `Cancelled ${res.appointment.bookingRef}${res.waitlistOffer ? ' · waitlist offer sent' : ''}`,
          status: 'ok',
          timestamp: ts,
        },
      };
    }

    if (toolName === 'reschedule_appointment') {
      const refOrId = String(rawArgs.appointmentId || '');
      const apt = db.appointments.find(
        (a) =>
          a.clinicId === clinicId &&
          a.patientId === patientId &&
          (a.id === refOrId || a.bookingRef.toLowerCase() === refOrId.toLowerCase())
      );
      if (!apt) {
        return {
          output: { success: false, error: 'Appointment not found for this patient.' },
          trace: { toolName, args: rawArgs, resultSummary: 'Blocked: appointment not found for patient', status: 'blocked', timestamp: ts },
        };
      }
      const res = rescheduleAppointmentAtomic(db, {
        clinicId,
        appointmentId: apt.id,
        newDate: String(rawArgs.newDate || ''),
        newStartTime: String(rawArgs.newStartTime || ''),
        reason: String(rawArgs.reason || 'Rescheduled via WhatsApp AI'),
        actorUserId: 'ai_receptionist',
        actorName: 'AI Receptionist',
        actorRole: 'receptionist',
      });
      if (!res.appointment) {
        return {
          output: { success: false, error: res.error },
          trace: { toolName, args: rawArgs, resultSummary: `Rejected: ${res.error}`, status: 'error', timestamp: ts },
        };
      }
      return {
        output: {
          success: true,
          bookingRef: res.appointment.bookingRef,
          newDate: res.appointment.date,
          newStartTime: res.appointment.startTime,
        },
        trace: {
          toolName,
          args: rawArgs,
          resultSummary: `Rescheduled ${res.appointment.bookingRef} to ${res.appointment.date} ${res.appointment.startTime}`,
          status: 'ok',
          timestamp: ts,
        },
      };
    }

    if (toolName === 'join_waitlist') {
      const doctorId = String(rawArgs.doctorId || '');
      const doctor = db.doctors.find((d) => d.id === doctorId && d.clinicId === clinicId);
      if (!doctor) {
        return {
          output: { success: false, error: 'Doctor not found.' },
          trace: { toolName, args: rawArgs, resultSummary: 'Doctor not found', status: 'error', timestamp: ts },
        };
      }
      const prefRaw = String(rawArgs.preferredTimeRange || 'any');
      const preferredTimeRange = ['morning', 'afternoon', 'evening', 'any'].includes(prefRaw)
        ? (prefRaw as 'morning' | 'afternoon' | 'evening' | 'any')
        : 'any';
      const entry = {
        id: makeId('wl'),
        clinicId,
        branchId: doctor.branchIds[0] || '',
        patientId,
        doctorId,
        preferredDates: [String(rawArgs.preferredDate || '')],
        preferredTimeRange,
        duration: doctor.appointmentDuration,
        isUrgent: false,
        priorityScore: patient.isReturning ? 110 : 100,
        status: 'waiting' as const,
        notes: String(rawArgs.notes || 'Added via WhatsApp AI'),
        createdAt: ts,
        updatedAt: ts,
      };
      db.waiting_lists.unshift(entry);
      return {
        output: { success: true, waitlistId: entry.id, doctorName: doctor.name },
        trace: { toolName, args: rawArgs, resultSummary: `Added to waitlist for ${doctor.name}`, status: 'ok', timestamp: ts },
      };
    }

    if (toolName === 'check_booking_status') {
      const ref = String(rawArgs.bookingRef || '').toLowerCase();
      const apt = db.appointments.find(
        (a) => a.clinicId === clinicId && a.patientId === patientId && a.bookingRef.toLowerCase() === ref
      );
      if (!apt) {
        return {
          output: { found: false, message: 'No booking found with that reference for your phone number.' },
          trace: { toolName, args: rawArgs, resultSummary: 'No matching booking for patient', status: 'ok', timestamp: ts },
        };
      }
      return {
        output: {
          found: true,
          bookingRef: apt.bookingRef,
          status: apt.status,
          date: apt.date,
          startTime: apt.startTime,
          doctorName: db.doctors.find((d) => d.id === apt.doctorId)?.name || 'Doctor',
        },
        trace: { toolName, args: rawArgs, resultSummary: `${apt.bookingRef} is ${apt.status}`, status: 'ok', timestamp: ts },
      };
    }

    if (toolName === 'transfer_to_receptionist') {
      const reason = String(rawArgs.reason || 'Requested human assistance');
      conv.mode = 'human_takeover';
      conv.handoverReason = reason;
      conv.unreadCount += 1;
      conv.updatedAt = ts;
      appendAuditLog(db, {
        clinicId,
        actorUserId: 'ai_receptionist',
        actorName: 'AI Receptionist',
        actorRole: 'receptionist',
        action: 'conversation.ai_handover',
        entityType: 'conversation',
        entityId: conv.id,
        details: `AI transferred ${patient.fullName} to reception: ${reason}`,
      });
      return {
        output: { transferred: true, mode: 'human_takeover', reason },
        trace: { toolName, args: rawArgs, resultSummary: `Handed over to reception: ${reason}`, status: 'ok', timestamp: ts },
      };
    }

    return {
      output: { error: `Unknown tool: ${toolName}` },
      trace: { toolName, args: rawArgs, resultSummary: 'Unknown tool blocked', status: 'blocked', timestamp: ts },
    };
  });
}

export interface ReceptionistReplyResult {
  replyText: string;
  toolCalls: ToolCallTrace[];
  modeAfter: 'ai_active' | 'human_takeover' | 'human_resolved' | 'returned_to_ai';
  pausedForHuman?: boolean;
}

export async function runAiReceptionistTurn(params: {
  clinicId: string;
  conversationId: string;
  patientId: string;
  userMessage: string;
}): Promise<ReceptionistReplyResult> {
  // Check conversation handover status and gather clinic context
  const context = await withLock((db) => {
    const clinic = db.clinics.find((c) => c.id === params.clinicId);
    const patient = db.patients.find((p) => p.id === params.patientId && p.clinicId === params.clinicId);
    const conv = db.conversations.find((c) => c.id === params.conversationId && c.clinicId === params.clinicId);
    if (!clinic || !patient || !conv) {
      throw new Error('Conversation context not found.');
    }
    const recentMsgs = db.messages
      .filter((m) => m.conversationId === conv.id && m.clinicId === params.clinicId)
      .slice(-12);
    return {
      clinicName: clinic.name,
      timezone: clinic.timezone,
      cancellationWindowHours: clinic.policies.cancellationWindowHours,
      patientName: patient.fullName,
      patientLanguage: patient.preferredLanguage,
      mode: conv.mode,
      recentMsgs,
    };
  }, false);

  if (context.mode === 'human_takeover') {
    return {
      replyText: '',
      toolCalls: [],
      modeAfter: 'human_takeover',
      pausedForHuman: true,
    };
  }

  const ai = getGeminiClient();
  const todayIso = new Date().toISOString().slice(0, 10);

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
    `7. When listing doctors or slots, present clean short lines so patients can reply easily.`,
  ].join('\n');

  const priorTranscript: Array<Record<string, unknown>> = context.recentMsgs
    .filter((m) => m.sender === 'patient' || m.sender === 'ai' || m.sender === 'receptionist')
    .map((m) => ({
      type: m.sender === 'patient' ? 'user_input' : 'model_output',
      content: [{ type: 'text', text: m.text }],
    }));

  // Ensure the latest user message is appended cleanly
  const conversationInput: Array<Record<string, unknown>> = [
    ...priorTranscript,
    { type: 'user_input', content: [{ type: 'text', text: params.userMessage }] },
  ];

  const allTraces: ToolCallTrace[] = [];
  let currentInput: Array<Record<string, unknown>> = conversationInput;
  let finalReply = '';
  const maxToolRounds = 4;

  for (let round = 0; round < maxToolRounds; round++) {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: currentInput as never,
      system_instruction: systemInstruction,
      tools: RECEPTIONIST_TOOLS as never,
      store: false,
    });

    const pendingCalls = (interaction.steps ?? []).filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> => step.type === 'function_call'
    );

    if (pendingCalls.length === 0) {
      finalReply = (interaction.output_text ?? '').trim();
      break;
    }

    const resultSteps: Array<Record<string, unknown>> = [];
    for (const call of pendingCalls) {
      const argsObj =
        call.arguments && typeof call.arguments === 'object'
          ? (call.arguments as Record<string, unknown>)
          : {};
      const exec = await executeControlledTool(
        params.clinicId,
        params.patientId,
        params.conversationId,
        call.name,
        argsObj
      );
      allTraces.push(exec.trace);
      resultSteps.push({
        type: 'function_result',
        call_id: call.id,
        name: call.name,
        result: JSON.stringify(exec.output),
      });
    }

    currentInput = [
      ...currentInput,
      ...((interaction.steps ?? []) as unknown as Array<Record<string, unknown>>),
      ...resultSteps,
    ];
    finalReply = (interaction.output_text ?? '').trim();
  }

  const updatedMode = await withLock((db) => {
    incrementUsage(db, params.clinicId, 'aiTurnsProcessed', 1);
    const conv = db.conversations.find((c) => c.id === params.conversationId && c.clinicId === params.clinicId);
    return conv?.mode || 'ai_active';
  });

  if (!finalReply) {
    finalReply =
      allTraces.some((t) => t.toolName === 'transfer_to_receptionist')
        ? 'I have transferred your conversation to our reception desk so a team member can assist you right away.'
        : 'Could you please clarify your preferred doctor, date, or time so I can check live availability for you?';
  }

  return {
    replyText: finalReply,
    toolCalls: allTraces,
    modeAfter: updatedMode,
  };
}
