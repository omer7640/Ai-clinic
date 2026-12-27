import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { Modal, StatusText } from '../components/ui';
import type { Branch, Clinic, SafeUser } from '../types';

type NotifyFn = (type: 'success' | 'error' | 'info', msg: string) => void;

// ========================
// BRANCHES PAGE
// ========================
export function BranchesPage({ onNotify }: { onNotify: NotifyFn }) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');

  const load = () => {
    apiRequest<{ branches: Branch[] }>('/api/branches')
      .then((res) => setBranches(res.branches))
      .catch((err) => onNotify('error', err instanceof Error ? err.message : 'Failed to load branches.'));
  };

  useEffect(() => {
    load();
  }, []);

  const createBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/branches', {
        method: 'POST',
        body: JSON.stringify({ name, address, phone, whatsappNumber }),
      });
      onNotify('success', `Branch ${name} created.`);
      setOpen(false);
      setName('');
      setAddress('');
      setPhone('');
      setWhatsappNumber('');
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not create branch.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Branches</h1>
          <p className="text-sm text-[#526071] mt-1">Manage multiple locations, hours, and WhatsApp routing numbers.</p>
        </div>
        <button onClick={() => setOpen(true)} className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-md">
          Add branch
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {branches.map((b) => (
          <div key={b.id} className="bg-white border border-[#E5E9F0] rounded-lg p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">{b.name}</h2>
              <StatusText status={b.isActive ? 'active' : 'suspended'} />
            </div>
            <p className="text-xs text-[#526071]">{b.address || 'Address not configured'}</p>
            <div className="text-xs text-slate-700 font-mono tabular-nums pt-2 border-t border-[#E5E9F0] space-y-1">
              <div>Hours: {b.workingHours.start}–{b.workingHours.end} · {b.timezone}</div>
              <div>Phone: {b.phone || '—'}</div>
              <div>WhatsApp: {b.whatsappNumber || 'Inherits clinic default'}</div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={open} title="Add clinic branch" onClose={() => setOpen(false)}>
        <form onSubmit={createBranch} className="space-y-4">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Branch name" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
            <input value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="WhatsApp number" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9F0]">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-md">Save branch</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ========================
// STAFF & PERMISSIONS PAGE
// ========================
export function StaffPage({ onNotify }: { onNotify: NotifyFn }) {
  const [staff, setStaff] = useState<SafeUser[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'receptionist' | 'doctor'>('receptionist');

  const load = () => {
    apiRequest<{ staff: SafeUser[] }>('/api/staff')
      .then((res) => setStaff(res.staff))
      .catch((err) => onNotify('error', err instanceof Error ? err.message : 'Failed to load staff.'));
  };

  useEffect(() => {
    load();
  }, []);

  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/staff', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role }),
      });
      onNotify('success', `Staff account created for ${name}.`);
      setOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not add staff member.');
    }
  };

  const toggleActive = async (u: SafeUser) => {
    try {
      await apiRequest(`/api/staff/${u.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      onNotify('success', `${u.name} ${u.isActive ? 'deactivated' : 'reactivated'}.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Staff & permissions</h1>
          <p className="text-sm text-[#526071] mt-1">Role-based access control enforced on every backend route.</p>
        </div>
        <button onClick={() => setOpen(true)} className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-md">
          Add staff member
        </button>
      </div>

      <div className="bg-white border border-[#E5E9F0] rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#E5E9F0] text-left text-xs font-medium text-[#526071]">
              <th className="py-2.5 px-4">Name</th>
              <th className="py-2.5 px-4">Email</th>
              <th className="py-2.5 px-4">Role</th>
              <th className="py-2.5 px-4">Permissions</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9F0]">
            {staff.map((u) => (
              <tr key={u.id}>
                <td className="py-2.5 px-4 font-medium text-slate-900">{u.name}</td>
                <td className="py-2.5 px-4 text-xs text-[#526071]">{u.email}</td>
                <td className="py-2.5 px-4 text-xs capitalize text-slate-700">{u.role.replace(/_/g, ' ')}</td>
                <td className="py-2.5 px-4 text-xs text-[#526071]">{u.permissions.join(', ')}</td>
                <td className="py-2.5 px-4"><StatusText status={u.isActive ? 'active' : 'suspended'} /></td>
                <td className="py-2.5 px-4 text-right">
                  {u.role !== 'clinic_owner' && (
                    <button onClick={() => void toggleActive(u)} className="text-xs text-[#0F766E] hover:underline">
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} title="Create staff account" onClose={() => setOpen(false)}>
        <form onSubmit={addStaff} className="space-y-4">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Work email" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Temporary password (8+ chars)" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          <select value={role} onChange={(e) => setRole(e.target.value as 'receptionist' | 'doctor')} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white">
            <option value="receptionist">Receptionist</option>
            <option value="doctor">Doctor</option>
          </select>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9F0]">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-md">Create account</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ========================
// SETTINGS & POLICIES PAGE
// ========================
export function SettingsPage({ onNotify }: { onNotify: NotifyFn }) {
  const { clinic, setClinic } = useAuth();
  const [name, setName] = useState(clinic?.name || '');
  const [cancelHours, setCancelHours] = useState(clinic?.policies.cancellationWindowHours ?? 4);
  const [defaultDuration, setDefaultDuration] = useState(clinic?.policies.defaultAppointmentDuration ?? 30);
  const [offerExpiry, setOfferExpiry] = useState(clinic?.policies.waitlistOfferExpiryMinutes ?? 45);
  const [reminder24h, setReminder24h] = useState(clinic?.policies.reminder24hEnabled ?? true);
  const [reminder1h, setReminder1h] = useState(clinic?.policies.reminder1hEnabled ?? true);
  const [autoRelease, setAutoRelease] = useState(clinic?.policies.autoReleaseUnconfirmed ?? false);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ clinic: Clinic }>('/api/clinics/current', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          policies: {
            cancellationWindowHours: Number(cancelHours),
            defaultAppointmentDuration: Number(defaultDuration),
            waitlistOfferExpiryMinutes: Number(offerExpiry),
            reminder24hEnabled: reminder24h,
            reminder1hEnabled: reminder1h,
            autoReleaseUnconfirmed: autoRelease,
          },
        }),
      });
      setClinic(res.clinic);
      onNotify('success', 'Clinic settings and automation policies saved.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Settings & policies</h1>
        <p className="text-sm text-[#526071] mt-1">Control reminder timings, cancellation rules, and no-show policies.</p>
      </div>

      <form onSubmit={save} className="bg-white border border-[#E5E9F0] rounded-lg p-6 space-y-5">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Clinic name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Cancel notice (hrs)</label>
            <input type="number" min={1} max={72} value={cancelHours} onChange={(e) => setCancelHours(Number(e.target.value))} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Default duration (min)</label>
            <input type="number" min={10} max={120} value={defaultDuration} onChange={(e) => setDefaultDuration(Number(e.target.value))} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Waitlist expiry (min)</label>
            <input type="number" min={5} max={240} value={offerExpiry} onChange={(e) => setOfferExpiry(Number(e.target.value))} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
          </div>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-[#E5E9F0]">
          <label className="flex items-center gap-2.5 text-sm text-slate-800">
            <input type="checkbox" checked={reminder24h} onChange={(e) => setReminder24h(e.target.checked)} />
            Send WhatsApp reminder 24 hours before appointment
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-800">
            <input type="checkbox" checked={reminder1h} onChange={(e) => setReminder1h(e.target.checked)} />
            Send WhatsApp reminder 1 hour before appointment (recommended)
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-800">
            <input type="checkbox" checked={autoRelease} onChange={(e) => setAutoRelease(e.target.checked)} />
            Allow automatic release of unconfirmed appointments and offer to waitlist
          </label>
          <p className="text-xs text-[#526071] pl-6">
            Appointments are never auto-cancelled unless you explicitly enable this policy. Individual doctors can override this rule.
          </p>
        </div>

        <div className="flex justify-end pt-3 border-t border-[#E5E9F0]">
          <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md">
            {saving ? 'Saving...' : 'Save policies'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ========================
// BILLING & SUBSCRIPTIONS PAGE
// ========================
export function BillingPage({ onNotify }: { onNotify: NotifyFn }) {
  const [data, setData] = useState<{
    plans: Array<{
      id: string;
      name: string;
      targetAudience: string;
      billingCycle: string;
      priceDisplay: string;
      maxBranches: number;
      maxDoctors: number;
      maxStaff: number;
      monthlyWhatsAppMessages: number;
      monthlyAiTurns: number;
      features: string[];
    }>;
    currentPlan: { id: string; name: string; maxBranches: number; maxDoctors: number; maxStaff: number; monthlyWhatsAppMessages: number; monthlyAiTurns: number };
    usage: { period: string; whatsappMessagesSent: number; aiTurnsProcessed: number; appointmentsBooked: number; slotsRecovered: number };
    counts: { branches: number; doctors: number; staff: number };
  } | null>(null);

  const load = () => {
    apiRequest<typeof data>('/api/billing')
      .then(setData)
      .catch((err) => onNotify('error', err instanceof Error ? err.message : 'Could not load billing.'));
  };

  useEffect(() => {
    load();
  }, []);

  const switchPlan = async (planId: string) => {
    try {
      await apiRequest('/api/billing/plan', { method: 'POST', body: JSON.stringify({ planId }) });
      onNotify('success', 'Subscription plan updated.');
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update plan.');
    }
  };

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Subscription & usage</h1>
        <p className="text-sm text-[#526071] mt-1">Current billing period: <span className="font-mono tabular-nums">{data.usage.period}</span> · Active plan: <strong>{data.currentPlan.name}</strong></p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E9F0] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E5E9F0]">
        <div className="p-4">
          <div className="text-xs text-[#526071]">Branches used</div>
          <div className="text-xl font-mono tabular-nums font-semibold mt-1">{data.counts.branches} / {data.currentPlan.maxBranches}</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#526071]">Doctors used</div>
          <div className="text-xl font-mono tabular-nums font-semibold mt-1">{data.counts.doctors} / {data.currentPlan.maxDoctors}</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#526071]">WhatsApp messages</div>
          <div className="text-xl font-mono tabular-nums font-semibold mt-1">{data.usage.whatsappMessagesSent.toLocaleString()} / {data.currentPlan.monthlyWhatsAppMessages.toLocaleString()}</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#526071]">AI turns processed</div>
          <div className="text-xl font-mono tabular-nums font-semibold mt-1">{data.usage.aiTurnsProcessed.toLocaleString()} / {data.currentPlan.monthlyAiTurns.toLocaleString()}</div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        {data.plans.map((p) => {
          const isCurrent = p.id === data.currentPlan.id;
          return (
            <div key={p.id} className={`bg-white border rounded-lg p-5 flex flex-col gap-4 ${isCurrent ? 'border-[#0F766E]' : 'border-[#E5E9F0]'}`}>
              <div>
                <div className="text-xs text-[#526071]">{p.targetAudience}</div>
                <h2 className="text-lg font-semibold text-slate-900 mt-0.5">{p.name}</h2>
                <div className="text-xs font-mono text-slate-700 mt-1">{p.priceDisplay} · {p.billingCycle}</div>
              </div>
              <div className="text-xs text-[#526071] space-y-1 border-t border-[#E5E9F0] pt-3 tabular-nums">
                <div>Up to {p.maxBranches} branch(es) · {p.maxDoctors} doctor(s) · {p.maxStaff} staff</div>
                <div>{p.monthlyWhatsAppMessages.toLocaleString()} WhatsApp msgs/mo</div>
                <div>{p.monthlyAiTurns.toLocaleString()} AI receptionist turns/mo</div>
              </div>
              <ul className="text-xs text-slate-700 space-y-1 flex-1">
                {p.features.map((f) => (
                  <li key={f}>· {f}</li>
                ))}
              </ul>
              <button
                disabled={isCurrent}
                onClick={() => void switchPlan(p.id)}
                className={`w-full py-2 text-xs font-medium rounded-md ${
                  isCurrent
                    ? 'bg-[#F0FDFA] text-[#0F766E] border border-teal-200'
                    : 'bg-[#0F766E] text-white hover:bg-[#115E59]'
                }`}
              >
                {isCurrent ? 'Current plan' : `Switch to ${p.name}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ========================
// SUPER ADMIN PLATFORM CONSOLE
// ========================
export function SuperAdminPage({ onNotify }: { onNotify: NotifyFn }) {
  const [data, setData] = useState<{
    clinics: Array<{
      id: string;
      name: string;
      city: string;
      country: string;
      status: string;
      planName: string;
      branchCount: number;
      doctorCount: number;
      appointmentCount: number;
    }>;
    totalUsage: { whatsappMessagesSent: number; aiTurnsProcessed: number; appointmentsBooked: number; slotsRecovered: number };
    integrationErrors: Array<{ id: string; clinicId: string; eventType: string; error?: string; createdAt: string }>;
    auditLogs: Array<{ id: string; actorName: string; action: string; details: string; createdAt: string }>;
  } | null>(null);
  const [grantClinicId, setGrantClinicId] = useState<string | null>(null);
  const [grantReason, setGrantReason] = useState('');

  const load = () => {
    apiRequest<typeof data>('/api/superadmin/overview')
      .then(setData)
      .catch((err) => onNotify('error', err instanceof Error ? err.message : 'Could not load platform overview.'));
  };

  useEffect(() => {
    load();
  }, []);

  const setClinicStatus = async (clinicId: string, status: string) => {
    try {
      await apiRequest(`/api/superadmin/clinics/${clinicId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      onNotify('success', `Clinic status updated to ${status}.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const requestSupportAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantClinicId) return;
    try {
      await apiRequest('/api/superadmin/support-access', {
        method: 'POST',
        body: JSON.stringify({ clinicId: grantClinicId, reason: grantReason }),
      });
      onNotify('success', 'Audited support access request logged. Requires clinic owner approval.');
      setGrantClinicId(null);
      setGrantReason('');
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Request failed.');
    }
  };

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Platform administration</h1>
        <p className="text-sm text-[#526071] mt-1">
          Super administrators manage tenant lifecycles, usage, and integration health without unrestricted access to sensitive patient records.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E9F0] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E5E9F0]">
        <div className="p-4">
          <div className="text-xs text-[#526071]">Registered clinics</div>
          <div className="text-2xl font-mono tabular-nums font-semibold mt-1">{data.clinics.length}</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#526071]">Total WhatsApp messages</div>
          <div className="text-2xl font-mono tabular-nums font-semibold mt-1">{data.totalUsage.whatsappMessagesSent.toLocaleString()}</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#526071]">Total AI turns</div>
          <div className="text-2xl font-mono tabular-nums font-semibold mt-1">{data.totalUsage.aiTurnsProcessed.toLocaleString()}</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#526071]">Slots recovered</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#0F766E] mt-1">{data.totalUsage.slotsRecovered}</div>
        </div>
      </div>

      <div className="bg-white border border-[#E5E9F0] rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#E5E9F0] text-left text-xs font-medium text-[#526071]">
              <th className="py-2.5 px-4">Clinic</th>
              <th className="py-2.5 px-4">Location</th>
              <th className="py-2.5 px-4">Plan</th>
              <th className="py-2.5 px-4 text-right">Branches / Doctors / Appts</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9F0]">
            {data.clinics.map((c) => (
              <tr key={c.id}>
                <td className="py-2.5 px-4 font-medium text-slate-900">{c.name}</td>
                <td className="py-2.5 px-4 text-xs text-[#526071]">{c.city}, {c.country}</td>
                <td className="py-2.5 px-4 text-xs text-slate-700">{c.planName}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                  {c.branchCount} / {c.doctorCount} / {c.appointmentCount}
                </td>
                <td className="py-2.5 px-4"><StatusText status={c.status} /></td>
                <td className="py-2.5 px-4 text-right space-x-3 whitespace-nowrap">
                  <button
                    onClick={() => void setClinicStatus(c.id, c.status === 'active' ? 'suspended' : 'active')}
                    className="text-xs text-amber-700 hover:underline"
                  >
                    {c.status === 'active' ? 'Suspend' : 'Activate'}
                  </button>
                  <button
                    onClick={() => setGrantClinicId(c.id)}
                    className="text-xs text-[#0F766E] hover:underline"
                  >
                    Request support access
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-[#E5E9F0] rounded-lg p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Recent audit logs</h2>
        <div className="divide-y divide-[#E5E9F0] text-xs">
          {data.auditLogs.slice(0, 12).map((l) => (
            <div key={l.id} className="py-2 flex flex-wrap justify-between gap-2">
              <span className="text-slate-900">
                <strong>{l.actorName}</strong> · <span className="font-mono text-[#0F766E]">{l.action}</span> — {l.details}
              </span>
              <span className="font-mono tabular-nums text-[#526071]">{new Date(l.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={Boolean(grantClinicId)}
        title="Request audited support access"
        subtitle="Creates an immutable audit record and requires explicit clinic owner approval."
        onClose={() => setGrantClinicId(null)}
      >
        <form onSubmit={requestSupportAccess} className="space-y-4">
          <textarea
            required
            minLength={10}
            rows={3}
            value={grantReason}
            onChange={(e) => setGrantReason(e.target.value)}
            placeholder="Describe the support ticket or integration failure requiring temporary access..."
            className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setGrantClinicId(null)} className="px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-md">Submit request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
