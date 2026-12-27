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

export type BookingSource = 'whatsapp_ai' | 'receptionist' | 'admin' | 'walk_in' | 'waitlist_recovery';

export type ConversationMode = 'ai_active' | 'human_takeover' | 'human_resolved' | 'returned_to_ai';

export type WaitlistStatus = 'waiting' | 'offered' | 'accepted' | 'declined' | 'expired' | 'cancelled';

export type PriorityRule = 'fcfs' | 'urgent_first' | 'returning_first';

export interface UserRecord {
  id: string;
  clinicId: string | null; // null only for super_admin
  doctorId?: string | null;
  branchIds?: string[];
  name: string;
  email: string;
  passwordHash: string; // scrypt salt:hash (empty only for demo-only role identities)
  role: UserRole;
  permissions: string[];
  isActive: boolean;
  isDemo?: boolean;
  emailVerified: boolean;
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClinicPolicies {
  cancellationWindowHours: number;
  defaultAppointmentDuration: number;
  minGapMinutes: number;
  bookingBufferMinutes: number;
  maxDailyAppointmentsPerDoctor: number;
  waitlistPriorityRule: PriorityRule;
  waitlistOfferExpiryMinutes: number;
  remindersEnabled: boolean;
  reminder24hEnabled: boolean;
  reminder1hEnabled: boolean;
  customReminderMinutes: number | null;
  noShowConfirmationLeadHours: number;
  noShowFollowUpHours: number;
  autoReleaseUnconfirmed: boolean; // Must be explicitly enabled by clinic
  supportedLanguages: Array<'en' | 'ur' | 'roman_ur'>;
  allowEmergencyHandover: boolean;
}

export interface ClinicRecord {
  id: string;
  name: string;
  logoUrl?: string;
  description: string;
  address: string;
  city: string;
  country: string;
  phone: string;
  timezone: string;
  workingDays: number[]; // 0=Sun..6=Sat
  workingHours: { start: string; end: string };
  status: 'active' | 'pending_approval' | 'suspended' | 'deactivated';
  onboardingCompleted: boolean;
  onboardingStep: number;
  subscriptionPlanId: string;
  isDemo?: boolean;
  policies: ClinicPolicies;
  createdAt: string;
  updatedAt: string;
}

export interface BranchRecord {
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
  createdAt: string;
  updatedAt: string;
}

export interface BreakPeriod {
  start: string;
  end: string;
  label: string;
}

export interface DoctorRecord {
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
  workingDays: number[]; // 0-6
  workingHours: { start: string; end: string };
  breaks: BreakPeriod[];
  leaveDates: string[]; // YYYY-MM-DD
  autoReleaseUnconfirmedOverride?: boolean | null;
  googleCalendarConnected: boolean;
  googleCalendarEmail?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorAvailabilityRule {
  id: string;
  clinicId: string;
  doctorId: string;
  branchId: string;
  dayOfWeek: number; // 0-6
  startTime: string;
  endTime: string;
  breaks: BreakPeriod[];
  updatedAt: string;
}

export interface BlockedSlotRecord {
  id: string;
  clinicId: string;
  doctorId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  reason: string;
  source: 'manual' | 'google_calendar' | 'leave';
  externalEventId?: string;
  createdAt: string;
}

export interface PatientRecord {
  id: string;
  clinicId: string;
  patientCode: string;
  fullName: string;
  phone: string; // normalized E.164-like digits
  email?: string;
  dateOfBirth?: string;
  preferredLanguage: 'en' | 'ur' | 'roman_ur';
  whatsappOptIn: boolean;
  isReturning: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RescheduleHistoryEntry {
  previousDate: string;
  previousStartTime: string;
  previousEndTime: string;
  newDate: string;
  newStartTime: string;
  newEndTime: string;
  reason: string;
  changedBy: string;
  changedAt: string;
}

export interface AppointmentRecord {
  id: string;
  bookingRef: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  duration: number;
  reasonForConsultation: string;
  status: AppointmentStatus;
  bookingSource: BookingSource;
  consultationFee: number;
  confirmationStatus: 'unconfirmed' | 'confirmed' | 'follow_up_sent' | 'declined';
  confirmationSentAt?: string | null;
  followUpSentAt?: string | null;
  cancellationReason?: string | null;
  reschedulingHistory: RescheduleHistoryEntry[];
  googleCalendarEventId?: string | null;
  calendarSyncStatus: 'synced' | 'pending' | 'failed' | 'needs_repair' | 'not_connected';
  calendarSyncError?: string | null;
  reminder24hSent: boolean;
  reminder1hSent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WaitlistEntryRecord {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  preferredDates: string[]; // YYYY-MM-DD
  preferredTimeRange: 'morning' | 'afternoon' | 'evening' | 'any';
  duration: number;
  isUrgent: boolean;
  priorityScore: number;
  status: WaitlistStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WaitlistOfferRecord {
  id: string;
  clinicId: string;
  waitlistEntryId: string;
  patientId: string;
  doctorId: string;
  branchId: string;
  sourceCancelledAppointmentId: string;
  slotKey: string; // doctorId|date|startTime
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'slot_taken';
  expiresAt: string;
  respondedAt?: string | null;
  createdAt: string;
}

export interface ToolCallTrace {
  toolName: string;
  args: Record<string, unknown>;
  resultSummary: string;
  status: 'ok' | 'error' | 'blocked';
  timestamp: string;
}

export interface ConversationRecord {
  id: string;
  clinicId: string;
  patientId: string;
  whatsappPhone: string;
  patientName: string;
  mode: ConversationMode;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  relatedAppointmentId?: string | null;
  handoverReason?: string | null;
  language: 'en' | 'ur' | 'roman_ur';
  lastMessageAt: string;
  unreadCount: number;
  geminiInteractionHistory?: Array<Record<string, unknown>>;
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: string;
  clinicId: string;
  conversationId: string;
  sender: 'patient' | 'ai' | 'receptionist' | 'system';
  senderName: string;
  text: string;
  channel: 'whatsapp' | 'simulator' | 'internal';
  externalMessageId?: string | null;
  deliveryStatus: 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
  toolCalls?: ToolCallTrace[];
  createdAt: string;
}

export interface ReminderRecord {
  id: string;
  clinicId: string;
  appointmentId: string;
  patientId: string;
  type: '24h_reminder' | '1h_reminder' | 'custom_reminder' | 'no_show_confirmation' | 'no_show_followup';
  scheduledFor: string;
  status: 'pending' | 'sent' | 'skipped' | 'failed';
  idempotencyKey: string;
  sentAt?: string | null;
  error?: string | null;
  createdAt: string;
}

export interface CalendarIntegrationRecord {
  id: string;
  clinicId: string;
  doctorId: string;
  provider: 'google_calendar';
  calendarId: string;
  connectedEmail: string;
  status: 'connected' | 'expired' | 'disconnected' | 'error';
  blockBusyEvents: boolean;
  lastSyncedAt?: string | null;
  lastError?: string | null;
  updatedAt: string;
}

export interface WhatsAppIntegrationRecord {
  id: string;
  clinicId: string;
  branchId?: string | null;
  phoneNumberId: string;
  businessAccountId: string;
  displayPhoneNumber: string;
  verifyTokenConfigured: boolean;
  status: 'connected' | 'sandbox_mode' | 'error' | 'disconnected';
  approvedTemplates: string[];
  lastWebhookAt?: string | null;
  lastError?: string | null;
  updatedAt: string;
}

export interface NotificationLogRecord {
  id: string;
  clinicId: string;
  channel: 'whatsapp' | 'google_calendar' | 'n8n';
  eventType: string;
  recipient: string;
  payloadSummary: string;
  idempotencyKey: string;
  status: 'sent' | 'sandbox_logged' | 'failed' | 'retried';
  error?: string | null;
  attempts: number;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  clinicId: string | null;
  actorUserId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface SubscriptionPlanRecord {
  id: string;
  name: string;
  targetAudience: string;
  billingCycle: 'monthly' | 'annual';
  priceDisplay: string;
  maxBranches: number;
  maxDoctors: number;
  maxStaff: number;
  monthlyWhatsAppMessages: number;
  monthlyAiTurns: number;
  features: string[];
}

export interface UsageRecord {
  id: string;
  clinicId: string;
  period: string; // YYYY-MM
  whatsappMessagesSent: number;
  aiTurnsProcessed: number;
  appointmentsBooked: number;
  slotsRecovered: number;
  updatedAt: string;
}

export interface SupportAccessGrant {
  id: string;
  clinicId: string;
  superAdminUserId: string;
  reason: string;
  approvedByOwner: boolean;
  expiresAt: string;
  createdAt: string;
}

export interface PlatformSettingsRecord {
  id: string;
  platformName: string;
  supportEmail: string;
  allowPublicRegistration: boolean;
  defaultPlanId: string;
  updatedAt: string;
}

export interface ClinicDatabase {
  users: UserRecord[];
  clinics: ClinicRecord[];
  branches: BranchRecord[];
  doctors: DoctorRecord[];
  patients: PatientRecord[];
  appointments: AppointmentRecord[];
  doctor_availability: DoctorAvailabilityRule[];
  blocked_slots: BlockedSlotRecord[];
  waiting_lists: WaitlistEntryRecord[];
  waiting_list_offers: WaitlistOfferRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  reminders: ReminderRecord[];
  calendar_integrations: CalendarIntegrationRecord[];
  whatsapp_integrations: WhatsAppIntegrationRecord[];
  notification_logs: NotificationLogRecord[];
  audit_logs: AuditLogRecord[];
  subscriptions: SubscriptionPlanRecord[];
  usage_records: UsageRecord[];
  support_access_grants: SupportAccessGrant[];
  platform_settings: PlatformSettingsRecord;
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
