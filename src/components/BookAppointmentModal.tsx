import React, { useEffect, useState } from 'react';
import { Modal } from './ui';
import { apiRequest } from '../services/api';
import type { Branch, Doctor, Patient, SlotRecommendation } from '../types';

export function BookAppointmentModal({
  open,
  onClose,
  onBooked,
  onNotify,
  initialDate,
  initialDoctorId,
}: {
  open: boolean;
  onClose: () => void;
  onBooked: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
  initialDate?: string;
  initialDoctorId?: string;
}) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [slots, setSlots] = useState<SlotRecommendation[]>([]);
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [doctorId, setDoctorId] = useState(initialDoctorId || '');
  const [branchId, setBranchId] = useState('');
  const [patientId, setPatientId] = useState('');
  const [date, setDate] = useState(initialDate || new Date().toISOString().slice(0, 10));
  const [preferredTimeRange, setPreferredTimeRange] = useState<'any' | 'morning' | 'afternoon' | 'evening'>('any');
  const [selectedStartTime, setSelectedStartTime] = useState('');
  const [reason, setReason] = useState('');
  const [bookingSource, setBookingSource] = useState<'receptionist' | 'walk_in'>('receptionist');
  const [submitting, setSubmitting] = useState(false);

  // Quick walk-in patient inline creator
  const [newPatientMode, setNewPatientMode] = useState(false);
  const [newPatName, setNewPatName] = useState('');
  const [newPatPhone, setNewPatPhone] = useState('');

  useEffect(() => {
    if (!open) return;
    Promise.all([
      apiRequest<{ doctors: Doctor[] }>('/api/doctors'),
      apiRequest<{ branches: Branch[] }>('/api/branches'),
      apiRequest<{ patients: Patient[] }>('/api/patients'),
    ])
      .then(([d, b, p]) => {
        const activeDocs = d.doctors.filter((x) => x.isActive);
        setDoctors(activeDocs);
        setBranches(b.branches.filter((x) => x.isActive));
        setPatients(p.patients);
        const doc = activeDocs.find((x) => x.id === initialDoctorId) || activeDocs[0];
        if (doc) {
          setDoctorId(doc.id);
          setBranchId(doc.branchIds[0] || b.branches[0]?.id || '');
        }
        if (p.patients[0] && !patientId) setPatientId(p.patients[0].id);
      })
      .catch(() => {});
  }, [open, initialDoctorId]);

  useEffect(() => {
    if (initialDate) setDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    if (!open || !doctorId || !date) return;
    setLoadingSlots(true);
    setSelectedStartTime('');
    apiRequest<{ slots: SlotRecommendation[]; unavailableReason?: string }>(
      `/api/availability?doctorId=${encodeURIComponent(doctorId)}&branchId=${encodeURIComponent(branchId)}&date=${encodeURIComponent(date)}&preferredTimeRange=${preferredTimeRange}`
    )
      .then((res) => {
        setSlots(res.slots);
        setUnavailableReason(res.unavailableReason || null);
        if (res.slots[0]) setSelectedStartTime(res.slots[0].startTime);
      })
      .catch(() => {
        setSlots([]);
      })
      .finally(() => setLoadingSlots(false));
  }, [open, doctorId, branchId, date, preferredTimeRange]);

  const selectedDoctor = doctors.find((d) => d.id === doctorId);
  const doctorBranches = branches.filter((b) => !selectedDoctor || selectedDoctor.branchIds.includes(b.id));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorId || !branchId || !date || !selectedStartTime) {
      onNotify('error', 'Please select a doctor, branch, date, and available time slot.');
      return;
    }
    setSubmitting(true);
    try {
      let targetPatientId = patientId;
      if (newPatientMode) {
        const createdPat = await apiRequest<{ patient: Patient }>('/api/patients', {
          method: 'POST',
          body: JSON.stringify({ fullName: newPatName, phone: newPatPhone }),
        });
        targetPatientId = createdPat.patient.id;
      }
      if (!targetPatientId) {
        onNotify('error', 'Select an existing patient or register a new walk-in patient.');
        setSubmitting(false);
        return;
      }
      await apiRequest('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          doctorId,
          branchId,
          patientId: targetPatientId,
          date,
          startTime: selectedStartTime,
          reasonForConsultation: reason,
          bookingSource,
        }),
      });
      onNotify('success', `Appointment booked for ${date} at ${selectedStartTime}.`);
      setReason('');
      setNewPatientMode(false);
      setNewPatName('');
      setNewPatPhone('');
      onBooked();
      onClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not book appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Book appointment"
      subtitle="Availability is checked atomically against working hours, breaks, leave, and calendar blocks."
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Patient selection or inline walk-in */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-medium text-slate-700">Patient</label>
            <button
              type="button"
              onClick={() => setNewPatientMode(!newPatientMode)}
              className="text-xs text-[#0F766E] hover:underline"
            >
              {newPatientMode ? 'Select existing patient' : '+ Register new walk-in'}
            </button>
          </div>
          {newPatientMode ? (
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                value={newPatName}
                onChange={(e) => setNewPatName(e.target.value)}
                placeholder="Patient full name"
                className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm"
              />
              <input
                required
                value={newPatPhone}
                onChange={(e) => setNewPatPhone(e.target.value)}
                placeholder="+923001234567"
                className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          ) : (
            <select
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} · {p.phone}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Doctor</label>
            <select
              value={doctorId}
              onChange={(e) => {
                const nextDocId = e.target.value;
                setDoctorId(nextDocId);
                const d = doctors.find((x) => x.id === nextDocId);
                if (d?.branchIds[0]) setBranchId(d.branchIds[0]);
              }}
              className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.specialization})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Branch</label>
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white"
            >
              {doctorBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Time preference</label>
            <select
              value={preferredTimeRange}
              onChange={(e) => setPreferredTimeRange(e.target.value as typeof preferredTimeRange)}
              className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white"
            >
              <option value="any">Any time</option>
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Booking source</label>
            <select
              value={bookingSource}
              onChange={(e) => setBookingSource(e.target.value as typeof bookingSource)}
              className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white"
            >
              <option value="receptionist">Receptionist</option>
              <option value="walk_in">Walk-in</option>
            </select>
          </div>
        </div>

        {/* Intelligent recommended slots */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Recommended available slots
          </label>
          {loadingSlots ? (
            <div className="text-xs text-[#526071] py-3">Checking live schedule & calendar blocks...</div>
          ) : slots.length === 0 ? (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-3">
              {unavailableReason || 'No slots available for this doctor and date. Try another day or add the patient to the waiting list.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
              {slots.map((s) => {
                const active = selectedStartTime === s.startTime;
                return (
                  <button
                    key={s.startTime}
                    type="button"
                    onClick={() => setSelectedStartTime(s.startTime)}
                    className={`p-2 rounded-md border text-left transition-colors ${
                      active
                        ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                        : 'border-[#E5E9F0] hover:border-slate-300 text-slate-900'
                    }`}
                  >
                    <div className="text-xs font-mono tabular-nums font-semibold">
                      {s.startTime}–{s.endTime}
                    </div>
                    <div className="text-[11px] text-[#526071] truncate mt-0.5">{s.reason}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Reason for consultation</label>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Brief consultation reason in patient's words"
            className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9F0]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !selectedStartTime}
            className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-md"
          >
            {submitting ? 'Booking...' : 'Confirm booking'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
