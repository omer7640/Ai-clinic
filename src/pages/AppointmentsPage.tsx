import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { EmptyState, LoadingRows, Modal, StatusText, sourceLabel } from '../components/ui';
import type { Appointment, Branch, Doctor, SlotRecommendation } from '../types';

export function AppointmentsPage({
  refreshTick,
  onBookNew,
  onNotify,
}: {
  refreshTick: number;
  onBookNew: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { user } = useAuth();
  const isDoctor = user?.role === 'doctor';
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newSlots, setNewSlots] = useState<SlotRecommendation[]>([]);
  const [newStartTime, setNewStartTime] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (doctorFilter !== 'all') params.set('doctorId', doctorFilter);
      if (branchFilter !== 'all') params.set('branchId', branchFilter);
      if (q.trim()) params.set('q', q.trim());

      const [aRes, dRes, bRes] = await Promise.all([
        apiRequest<{ appointments: Appointment[] }>(`/api/appointments?${params.toString()}`),
        apiRequest<{ doctors: Doctor[] }>('/api/doctors'),
        apiRequest<{ branches: Branch[] }>('/api/branches'),
      ]);
      setAppointments(aRes.appointments);
      setDoctors(dRes.doctors);
      setBranches(bRes.branches);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [refreshTick, statusFilter, doctorFilter, branchFilter]);

  useEffect(() => {
    if (!rescheduleTarget || !newDate) return;
    apiRequest<{ slots: SlotRecommendation[] }>(
      `/api/availability?doctorId=${rescheduleTarget.doctorId}&branchId=${rescheduleTarget.branchId}&date=${newDate}&duration=${rescheduleTarget.duration}`
    )
      .then((res) => {
        setNewSlots(res.slots);
        setNewStartTime(res.slots[0]?.startTime || '');
      })
      .catch(() => setNewSlots([]));
  }, [rescheduleTarget, newDate]);

  const updateStatus = async (aptId: string, status: string) => {
    try {
      await apiRequest(`/api/appointments/${aptId}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      onNotify('success', `Marked as ${status.replace(/_/g, ' ')}.`);
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const confirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    try {
      const res = await apiRequest<{ waitlistOffer?: { id: string } | null }>(
        `/api/appointments/${cancelTarget.id}/cancel`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: cancelReason || 'Cancelled by staff' }),
        }
      );
      onNotify(
        'success',
        res.waitlistOffer
          ? `Cancelled ${cancelTarget.bookingRef}. Waitlist recovery offer dispatched automatically.`
          : `Cancelled ${cancelTarget.bookingRef}. No eligible waitlist match found.`
      );
      setCancelTarget(null);
      setCancelReason('');
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Cancellation failed.');
    }
  };

  const confirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !newDate || !newStartTime) return;
    try {
      await apiRequest(`/api/appointments/${rescheduleTarget.id}/reschedule`, {
        method: 'POST',
        body: JSON.stringify({
          newDate,
          newStartTime,
          reason: rescheduleReason || 'Rescheduled by staff',
        }),
      });
      onNotify('success', `Rescheduled ${rescheduleTarget.bookingRef} to ${newDate} at ${newStartTime}.`);
      setRescheduleTarget(null);
      setRescheduleReason('');
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Reschedule failed.');
    }
  };

  const totalPages = Math.max(1, Math.ceil(appointments.length / pageSize));
  const paginated = appointments.slice((page - 1) * pageSize, page * pageSize);

  const tabs = [
    { key: 'all', label: 'All' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'pending', label: 'Pending' },
    { key: 'checked_in', label: 'Checked in' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelled', label: 'Cancelled' },
    { key: 'no_show', label: 'No-show' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Appointments</h1>
          <p className="text-sm text-[#526071] mt-1 tabular-nums">{appointments.length} appointment(s) matching current filters</p>
        </div>
        {!isDoctor && (
          <button
            onClick={onBookNew}
            className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md whitespace-nowrap self-start sm:self-auto"
          >
            New appointment
          </button>
        )}
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                setStatusFilter(t.key);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === t.key ? 'bg-white text-slate-900 shadow-sm' : 'text-[#526071] hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void load()}
              placeholder="Search patient, ref..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#E5E9F0] rounded-md focus:border-[#0F766E] focus:outline-none w-48"
            />
          </div>
          {!isDoctor && (
            <select
              value={doctorFilter}
              onChange={(e) => {
                setDoctorFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs bg-white border border-[#E5E9F0] rounded-md"
            >
              <option value="all">All doctors</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 text-xs bg-white border border-[#E5E9F0] rounded-md"
          >
            <option value="all">All branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => void load()}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E5E9F0] hover:border-slate-300 rounded-md"
          >
            Apply
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingRows rows={6} />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No appointments found"
          description="Try widening your status filter or schedule a new appointment."
          actionLabel={!isDoctor ? 'Book appointment' : undefined}
          onAction={!isDoctor ? onBookNew : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E5E9F0] rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E9F0] text-left text-xs font-medium text-[#526071]">
                <th className="py-2.5 px-4">Ref</th>
                <th className="py-2.5 px-4">Patient</th>
                <th className="py-2.5 px-4">Doctor · Branch</th>
                <th className="py-2.5 px-4">Date & Time</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Calendar</th>
                <th className="py-2.5 px-4">Source</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {paginated.map((apt) => (
                <tr key={apt.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                    {apt.bookingRef}
                  </td>
                  <td className="py-2.5 px-4 min-w-[150px]">
                    <div className="font-medium text-slate-900">{apt.patientName}</div>
                    <div className="text-xs text-[#526071] font-mono tabular-nums">{apt.patientPhone}</div>
                  </td>
                  <td className="py-2.5 px-4 min-w-[160px]">
                    <div className="text-xs font-medium text-slate-900">{apt.doctorName}</div>
                    <div className="text-xs text-[#526071]">{apt.branchName}</div>
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                    <div className="text-slate-900">{apt.date}</div>
                    <div className="text-[#526071]">
                      {apt.startTime}–{apt.endTime}
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <StatusText status={apt.status} />
                  </td>
                  <td className="py-2.5 px-4">
                    <StatusText status={apt.calendarSyncStatus} />
                  </td>
                  <td className="py-2.5 px-4 text-xs text-[#526071] whitespace-nowrap">
                    {sourceLabel(apt.bookingSource)}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2.5">
                    {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                      <>
                        {apt.status !== 'checked_in' && apt.status !== 'no_show' && (
                          <button
                            onClick={() => void updateStatus(apt.id, 'checked_in')}
                            className="text-xs font-medium text-[#0F766E] hover:underline"
                          >
                            Check in
                          </button>
                        )}
                        <button
                          onClick={() => void updateStatus(apt.id, 'completed')}
                          className="text-xs font-medium text-emerald-700 hover:underline"
                        >
                          Complete
                        </button>
                        <button
                          onClick={() => void updateStatus(apt.id, 'no_show')}
                          className="text-xs text-[#526071] hover:text-red-700"
                        >
                          No-show
                        </button>
                        {!isDoctor && (
                          <>
                            <button
                              onClick={() => {
                                setRescheduleTarget(apt);
                                setNewDate(apt.date);
                              }}
                              className="text-xs text-slate-700 hover:text-slate-900 underline"
                            >
                              Reschedule
                            </button>
                            <button
                              onClick={() => setCancelTarget(apt)}
                              className="text-xs text-red-700 hover:underline"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-[#E5E9F0] flex items-center justify-between text-xs text-[#526071]">
              <span className="tabular-nums">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="px-3 py-1 border border-[#E5E9F0] rounded disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  className="px-3 py-1 border border-[#E5E9F0] rounded disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        title={`Cancel appointment ${cancelTarget?.bookingRef || ''}`}
        subtitle="Cancelling releases the slot immediately and automatically triggers waiting-list matching."
        onClose={() => setCancelTarget(null)}
      >
        <form onSubmit={confirmCancel} className="space-y-4">
          <div className="text-sm text-slate-700">
            <strong>{cancelTarget?.patientName}</strong> with <strong>{cancelTarget?.doctorName}</strong> on{' '}
            <span className="font-mono tabular-nums">
              {cancelTarget?.date} {cancelTarget?.startTime}
            </span>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Cancellation reason</label>
            <input
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Patient requested cancellation"
              className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9F0]">
            <button type="button" onClick={() => setCancelTarget(null)} className="px-4 py-2 text-xs text-slate-700">
              Keep appointment
            </button>
            <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md">
              Confirm cancellation
            </button>
          </div>
        </form>
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        title={`Reschedule ${rescheduleTarget?.bookingRef || ''}`}
        subtitle="Revalidates doctor availability, keeps original history, and frees the previous slot for waitlist recovery."
        onClose={() => setRescheduleTarget(null)}
      >
        <form onSubmit={confirmReschedule} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">New date</label>
            <input
              type="date"
              required
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Available slots</label>
            {newSlots.length === 0 ? (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-3">
                No available slots on {newDate}. Choose another date.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                {newSlots.map((s) => (
                  <button
                    key={s.startTime}
                    type="button"
                    onClick={() => setNewStartTime(s.startTime)}
                    className={`py-2 px-2 text-xs font-mono tabular-nums border rounded-md ${
                      newStartTime === s.startTime
                        ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-semibold'
                        : 'border-[#E5E9F0] hover:border-slate-300'
                    }`}
                  >
                    {s.startTime}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason</label>
            <input
              value={rescheduleReason}
              onChange={(e) => setRescheduleReason(e.target.value)}
              placeholder="Patient requested earlier slot"
              className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9F0]">
            <button type="button" onClick={() => setRescheduleTarget(null)} className="px-4 py-2 text-xs text-slate-700">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newStartTime}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-md"
            >
              Save new time
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
