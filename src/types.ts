export type UserRole = 'super_admin' | 'clinic_owner' | 'receptionist' | 'doctor';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'rescheduled'
  | 'cancelled'
  | 'checked_in'
  | 'in_consultation'
  | 'completed'
  | 'no_show';

export interface SafeUser {
  id: string;
  clinicId: string | null;
  doctorId?: string | null;
  name: string;
  email: string;
  role: UserRole;
  permissions: string[];
  isActive: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export interface ClinicPolicies {
  cancellationWindowHours: number;
  defaultAppointmentDuration: number;
  minGapMinutes: number;
  bookingBufferMinutes: number;
  maxDailyAppointmentsPerDoctor: number;
  waitlistPriorityRule: 'fcfs' | 'urgent_first' | 'returning_first';
  waitlistOfferExpiryMinutes: number;
  remindersEnabled: boolean;
  reminder24hEnabled: boolean;
  reminder1hEnabled: boolean;
  customReminderMinutes: number | null;
  noShowConfirmationLeadHours: number;
  noShowFollowUpHours: number;
  autoReleaseUnconfirmed: boolean;
  supportedLanguages: Array<'en' | 'ur' | 'roman_ur'>;
  allowEmergencyHandover: boolean;
}

export interface Clinic {
  id: string;
  name: string;
  description: string;
  address: string;
  city: string;
  country: string;
  phone: string;
  timezone: string;
  workingDays: number[];
  workingHours: { start: string; end: string };
  status: 'active' | 'pending_approval' | 'suspended' | 'deactivated';
  onboardingCompleted: boolean;
  onboardingStep: number;
  subscriptionPlanId: string;
  isDemo?: boolean;
  policies: ClinicPolicies;
}

export interface Branch {
  id: string;
  clinicId: string;
  name: string;
  address: string;
  phone: string;
  timezone: string;
  workingDays: number[];
  workingHours: { start: string; end: string };
  whatsappNumber?: string;
  isActive: boolean;
}

export interface Doctor {
  id: string;
  clinicId: string;
  branchIds: string[];
  name: string;
  avatarUrl?: string;
  specialization: string;
  description: string;
  email: string;
  phone: string;
  consultationFee: number;
  currency: string;
  appointmentDuration: number;
  maxDailyAppointments: number;
  workingDays: number[];
  workingHours: { start: string; end: string };
  breaks: Array<{ start: string; end: string; label: string }>;
  leaveDates: string[];
  googleCalendarConnected: boolean;
  googleCalendarEmail?: string;
  isActive: boolean;
}

export interface Patient {
  id: string;
  clinicId: string;
  patientCode: string;
  fullName: string;
  phone: string;
  email?: string;
  dateOfBirth?: string;
  preferredLanguage: 'en' | 'ur' | 'roman_ur';
  whatsappOptIn: boolean;
  isReturning: boolean;
  notes?: string;
  appointmentCount?: number;
  appointments?: Appointment[];
  createdAt: string;
}

export interface Appointment {
  id: string;
  bookingRef: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  reasonForConsultation: string;
  status: AppointmentStatus;
  bookingSource: 'whatsapp_ai' | 'receptionist' | 'admin' | 'walk_in' | 'waitlist_recovery';
  consultationFee: number;
  confirmationStatus: 'unconfirmed' | 'confirmed' | 'follow_up_sent' | 'declined';
  cancellationReason?: string | null;
  reschedulingHistory: Array<{
    previousDate: string;
    previousStartTime: string;
    newDate: string;
    newStartTime: string;
    reason: string;
    changedBy: string;
    changedAt: string;
  }>;
  calendarSyncStatus: 'synced' | 'pending' | 'failed' | 'needs_repair' | 'not_connected';
  calendarSyncError?: string | null;
  reminder24hSent: boolean;
  reminder1hSent: boolean;
  patientName?: string;
  patientPhone?: string;
  doctorName?: string;
  doctorSpecialization?: string;
  branchName?: string;
}

export interface SlotRecommendation {
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  score: number;
  reason: string;
  period: 'morning' | 'afternoon' | 'evening';
}

export interface WaitlistEntry {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  preferredDates: string[];
  preferredTimeRange: 'morning' | 'afternoon' | 'evening' | 'any';
  duration: number;
  isUrgent: boolean;
  priorityScore: number;
  status: 'waiting' | 'offered' | 'accepted' | 'declined' | 'expired' | 'cancelled';
  notes?: string;
  patientName?: string;
  patientPhone?: string;
  doctorName?: string;
  branchName?: string;
  createdAt: string;
}

export interface WaitlistOffer {
  id: string;
  clinicId: string;
  waitlistEntryId: string;
  patientId: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'slot_taken';
  expiresAt: string;
  respondedAt?: string | null;
  patientName?: string;
  patientPhone?: string;
  doctorName?: string;
  createdAt: string;
}

export interface ToolCallTrace {
  toolName: string;
  args: Record<string, unknown>;
  resultSummary: string;
  status: 'ok' | 'error' | 'blocked';
  timestamp: string;
}

export interface Conversation {
  id: string;
  clinicId: string;
  patientId: string;
  whatsappPhone: string;
  patientName: string;
  mode: 'ai_active' | 'human_takeover' | 'human_resolved' | 'returned_to_ai';
  assignedStaffName?: string | null;
  relatedAppointmentId?: string | null;
  handoverReason?: string | null;
  language: 'en' | 'ur' | 'roman_ur';
  lastMessageAt: string;
  lastMessageText?: string;
  messageCount?: number;
  unreadCount: number;
  relatedAppointment?: Appointment | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  sender: 'patient' | 'ai' | 'receptionist' | 'system';
  senderName: string;
  text: string;
  channel: 'whatsapp' | 'simulator' | 'internal';
  deliveryStatus: string;
  toolCalls?: ToolCallTrace[];
  createdAt: string;
}

export interface DemoAccount {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  clinicName: string;
  clinicId: string | null;
}

export interface AnalyticsOverview {
  kpis: {
    totalToday: number;
    confirmedToday: number;
    pendingConfirmations: number;
    cancelledTotal: number;
    completedTotal: number;
    noShowTotal: number;
    activeDoctors: number;
    waitlistPatients: number;
    recoveredSlots: number;
    recoveredValue: number;
    completionRate: number;
    cancellationRate: number;
    noShowRate: number;
    waitlistConversionRate: number;
    aiHandledConversations: number;
    humanHandledConversations: number;
    aiBookings: number;
    pendingHandovers: number;
  };
  dailySeries: Array<{
    date: string;
    label: string;
    total: number;
    completed: number;
    cancelled: number;
    recovered: number;
  }>;
  doctors: Array<{
    id: string;
    name: string;
    specialization: string;
    appointments: number;
    hoursBooked: number;
    utilizationPct: number;
    completed: number;
  }>;
  statusBreakdown: Array<{ name: string; value: number }>;
}
