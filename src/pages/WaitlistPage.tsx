import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { EmptyState, Modal, StatusText } from '../components/ui';
import type { Clinic, Doctor, Patient, WaitlistEntry, WaitlistOffer } from '../types';

export function WaitlistPage({
  onChanged,
  onNotify,
}: {
  onChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { clinic, setClinic } = useAuth();
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [offers, setOffers] = useState<WaitlistOffer[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [addOpen, setAddOpen] = useState(false);

  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [preferredDate, setPreferredDate] = useState(new Date().toISOString().slice(0, 10));
  const [preferredTimeRange, setPreferredTimeRange] = useState<'any' | 'morning' | 'afternoon' | 'evening'>('any');
  const [isUrgent, setIsUrgent] = useState(false);
  const [notes, setNotes] = useState('');

  const load = async () => {
    try {
      const [wRes, pRes, dRes] = await Promise.all([
        apiRequest<{ entries: WaitlistEntry[]; offers: WaitlistOffer[] }>('/api/waitlist'),
        apiRequest<{ patients: Patient[] }>('/api/patients'),
        apiRequest<{ doctors: Doctor[] }>('/api/doctors'),
      ]);
      setEntries(wRes.entries);
      setOffers(wRes.offers);
      setPatients(pRes.patients);
      setDoctors(dRes.doctors.filter((d) => d.isActive));
      if (!patientId && pRes.patients[0]) setPatientId(pRes.patients[0].id);
      if (!doctorId && dRes.doctors[0]) setDoctorId(dRes.doctors[0].id);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load waiting list.');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/waitlist', {
        method: 'POST',
        body: JSON.stringify({
          patientId,
          doctorId,
          preferredDates: [preferredDate],
          preferredTimeRange,
          isUrgent,
          notes,
        }),
      });
      onNotify('success', 'Patient added to waiting list.');
      setAddOpen(false);
      setNotes('');
      setIsUrgent(false);
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not add waitlist entry.');
    }
  };

  const respondOffer = async (offerId: string, decision: 'accept' | 'decline') => {
    try {
      const res = await apiRequest<{ appointment?: { bookingRef: string } }>(`/api/waitlist/${offerId}/${decision}`, {
        method: 'POST',
      });
      onNotify(
        'success',
        decision === 'accept'
          ? `Slot claimed atomically! Confirmed booking ${res.appointment?.bookingRef || ''}.`
          : 'Offer declined and passed to next eligible patient.'
      );
      onChanged();
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not process offer response.');
      void load();
    }
  };

  const updatePriorityRule = async (rule: 'fcfs' | 'urgent_first' | 'returning_first') => {
    try {
      const res = await apiRequest<{ clinic: Clinic }>('/api/clinics/current', {
        method: 'PUT',
        body: JSON.stringify({ policies: { waitlistPriorityRule: rule } }),
      });
      setClinic(res.clinic);
      onNotify('success', 'Updated clinic waitlist priority rule.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update rule.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Smart appointment recovery</h1>
          <p className="text-sm text-[#526071] mt-1">
            When a confirmed appointment is cancelled, the next eligible patient receives a single time-limited WhatsApp offer. Only one patient can claim a slot.
          </p>
        </div>
        <button
          onClick={() => setAddOpen(true)}
          className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md self-start sm:self-auto whitespace-nowrap"
        >
          Add to waiting list
        </button>
      </div>

      {/* Priority rule selector */}
      <div className="bg-white border border-[#E5E9F0] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-slate-900">Active priority rule</div>
          <div className="text-xs text-[#526071] mt-0.5">
            Offer expiration window: <span className="font-mono tabular-nums">{clinic?.policies.waitlistOfferExpiryMinutes || 45} min</span>
          </div>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {[
            { key: 'fcfs', label: 'First-come first-served' },
            { key: 'urgent_first', label: 'Urgent first' },
            { key: 'returning_first', label: 'Returning first' },
          ].map((opt) => (
            <button
              key={opt.key}
              onClick={() => void updatePriorityRule(opt.key as 'fcfs' | 'urgent_first' | 'returning_first')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                clinic?.policies.waitlistPriorityRule === opt.key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-[#526071] hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active & historical offers */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Dispatched recovery offers</h2>
        {offers.length === 0 ? (
          <EmptyState
            title="No recovery offers yet"
            description="Cancel an appointment that matches a waitlisted patient to trigger an automatic recovery offer."
          />
        ) : (
          <div className="bg-white border border-[#E5E9F0] rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5E9F0] text-left text-xs font-medium text-[#526071]">
                  <th className="py-2.5 px-4">Patient</th>
                  <th className="py-2.5 px-4">Doctor</th>
                  <th className="py-2.5 px-4">Recovered slot</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Expires</th>
                  <th className="py-2.5 px-4 text-right">Simulate response</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9F0]">
                {offers.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{o.patientName}</div>
                      <div className="text-xs font-mono tabular-nums text-[#526071]">{o.patientPhone}</div>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">{o.doctorName}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-900">
                      {o.date} · {o.startTime}–{o.endTime}
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusText status={o.status} />
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#526071]">
                      {new Date(o.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                      {o.status === 'pending' && (
                        <>
                          <button
                            onClick={() => void respondOffer(o.id, 'accept')}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded"
                          >
                            YES (Accept)
                          </button>
                          <button
                            onClick={() => void respondOffer(o.id, 'decline')}
                            className="px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded hover:bg-red-50"
                          >
                            NO (Decline)
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Waiting list queue */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Waiting list queue</h2>
        <div className="bg-white border border-[#E5E9F0] rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E9F0] text-left text-xs font-medium text-[#526071]">
                <th className="py-2.5 px-4">Patient</th>
                <th className="py-2.5 px-4">Doctor</th>
                <th className="py-2.5 px-4">Preferred dates</th>
                <th className="py-2.5 px-4">Window</th>
                <th className="py-2.5 px-4">Priority</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {entries.map((w) => (
                <tr key={w.id}>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{w.patientName}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-700">{w.doctorName}</td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#526071]">
                    {w.preferredDates.join(', ')}
                  </td>
                  <td className="py-2.5 px-4 text-xs capitalize text-slate-700">{w.preferredTimeRange}</td>
                  <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-700">
                    {w.priorityScore} {w.isUrgent ? '· Urgent' : ''}
                  </td>
                  <td className="py-2.5 px-4">
                    <StatusText status={w.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add to waitlist modal */}
      <Modal open={addOpen} title="Add patient to waiting list" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Patient</label>
            <select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white">
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.fullName} · {p.phone}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Preferred doctor</label>
            <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white">
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>{d.name} ({d.specialization})</option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Preferred date</label>
              <input type="date" required value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Time range</label>
              <select value={preferredTimeRange} onChange={(e) => setPreferredTimeRange(e.target.value as typeof preferredTimeRange)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white">
                <option value="any">Any time</option>
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="evening">Evening</option>
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={isUrgent} onChange={(e) => setIsUrgent(e.target.checked)} />
            Flag as priority urgent request
          </label>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Flexible for afternoon cancellations" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9F0]">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 text-xs text-slate-700">Cancel</button>
            <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-md">Add to queue</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
