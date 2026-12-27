import React, { useEffect, useState } from 'react';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { DoctorAvatar, Modal, StatusText } from '../components/ui';
import type { Branch, Doctor } from '../types';

interface BlockedSlot {
  id: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  reason: string;
  source: string;
}

export function DoctorsPage({
  onNotify,
}: {
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { user } = useAuth();
  const isOwner = user?.role === 'clinic_owner';
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [blocks, setBlocks] = useState<BlockedSlot[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [blockTarget, setBlockTarget] = useState<Doctor | null>(null);

  // Add doctor form
  const [name, setName] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [description, setDescription] = useState('');
  const [fee, setFee] = useState(3000);
  const [duration, setDuration] = useState(30);
  const [startHour, setStartHour] = useState('09:00');
  const [endHour, setEndHour] = useState('17:00');

  // Block slot form
  const [blockDate, setBlockDate] = useState(new Date().toISOString().slice(0, 10));
  const [blockStart, setBlockStart] = useState('14:00');
  const [blockEnd, setBlockEnd] = useState('15:00');
  const [blockReason, setBlockReason] = useState('');

  const load = async () => {
    try {
      const [dRes, bRes, blkRes] = await Promise.all([
        apiRequest<{ doctors: Doctor[] }>('/api/doctors'),
        apiRequest<{ branches: Branch[] }>('/api/branches'),
        apiRequest<{ blocks: BlockedSlot[] }>('/api/availability/blocks'),
      ]);
      setDoctors(dRes.doctors);
      setBranches(bRes.branches);
      setBlocks(blkRes.blocks);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load doctors.');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/doctors', {
        method: 'POST',
        body: JSON.stringify({
          name,
          specialization,
          description,
          consultationFee: Number(fee),
          appointmentDuration: Number(duration),
          workingHours: { start: startHour, end: endHour },
        }),
      });
      onNotify('success', `Added ${name}.`);
      setAddOpen(false);
      setName('');
      setSpecialization('');
      setDescription('');
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not add doctor.');
    }
  };

  const handleBlockSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockTarget) return;
    try {
      await apiRequest('/api/availability/block', {
        method: 'POST',
        body: JSON.stringify({
          doctorId: blockTarget.id,
          date: blockDate,
          startTime: blockStart,
          endTime: blockEnd,
          reason: blockReason || 'Unavailable',
        }),
      });
      onNotify('success', `Blocked ${blockDate} ${blockStart}–${blockEnd} for ${blockTarget.name}.`);
      setBlockTarget(null);
      setBlockReason('');
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not block slot.');
    }
  };

  const removeBlock = async (id: string) => {
    try {
      await apiRequest(`/api/availability/block/${id}`, { method: 'DELETE' });
      onNotify('success', 'Blocked slot removed.');
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to remove block.');
    }
  };

  const addLeaveDate = async (doc: Doctor) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 2);
    const iso = tomorrow.toISOString().slice(0, 10);
    if (doc.leaveDates.includes(iso)) {
      onNotify('info', `${iso} is already marked as leave for ${doc.name}.`);
      return;
    }
    try {
      await apiRequest(`/api/doctors/${doc.id}`, {
        method: 'PUT',
        body: JSON.stringify({ leaveDates: [...doc.leaveDates, iso] }),
      });
      onNotify('success', `Marked ${iso} as leave for ${doc.name}.`);
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update leave dates.');
    }
  };

  const reconnectCalendar = async (doc: Doctor) => {
    try {
      const res = await apiRequest<{ repaired: number }>(`/api/integrations/google/reconnect/${doc.id}`, {
        method: 'POST',
      });
      onNotify('success', `Google Calendar connected for ${doc.name}. Repaired ${res.repaired} appointment(s).`);
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Calendar reconnection failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            {isOwner ? 'Doctors & schedules' : 'Availability & leave'}
          </h1>
          <p className="text-sm text-[#526071] mt-1">
            Configure consultation durations, breaks, leave dates, blocked slots, and Google Calendar sync.
          </p>
        </div>
        {isOwner && (
          <button
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Add doctor
          </button>
        )}
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        {doctors.map((doc) => {
          const docBranches = branches.filter((b) => doc.branchIds.includes(b.id)).map((b) => b.name).join(', ');
          const docBlocks = blocks.filter((b) => b.doctorId === doc.id);
          return (
            <div key={doc.id} className="bg-white border border-[#E5E9F0] rounded-lg p-5 flex flex-col gap-4">
              <div className="flex items-start gap-3.5">
                <DoctorAvatar src={doc.avatarUrl} name={doc.name} size="w-14 h-14" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-slate-900 truncate">{doc.name}</h2>
                  <div className="text-xs text-[#526071] mt-0.5">{doc.specialization}</div>
                  <div className="text-xs font-mono tabular-nums text-slate-700 mt-1">
                    {doc.currency} {doc.consultationFee.toLocaleString()} · {doc.appointmentDuration} min
                  </div>
                </div>
              </div>

              <div className="text-xs text-[#526071] space-y-1.5 border-t border-[#E5E9F0] pt-3">
                <div>
                  <span className="text-slate-900 font-medium">Hours:</span>{' '}
                  <span className="font-mono tabular-nums">{doc.workingHours.start}–{doc.workingHours.end}</span>
                </div>
                <div>
                  <span className="text-slate-900 font-medium">Branches:</span> {docBranches || 'Unassigned'}
                </div>
                <div>
                  <span className="text-slate-900 font-medium">Breaks:</span>{' '}
                  {doc.breaks.map((br) => `${br.start}–${br.end}`).join(', ') || 'None'}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-slate-900 font-medium">Google Calendar</span>
                  <StatusText status={doc.googleCalendarConnected ? 'connected' : 'needs_repair'} />
                </div>
              </div>

              {docBlocks.length > 0 && (
                <div className="space-y-1.5 border-t border-[#E5E9F0] pt-3">
                  <div className="text-xs font-medium text-slate-900">Blocked slots</div>
                  {docBlocks.map((blk) => (
                    <div key={blk.id} className="flex items-center justify-between gap-2 text-xs text-[#526071]">
                      <span className="truncate">
                        <span className="font-mono tabular-nums text-slate-800">{blk.date} {blk.startTime}–{blk.endTime}</span> · {blk.reason}
                      </span>
                      <button
                        onClick={() => void removeBlock(blk.id)}
                        className="text-slate-400 hover:text-red-700 shrink-0"
                        aria-label="Remove blocked slot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-auto pt-3 border-t border-[#E5E9F0] flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setBlockTarget(doc)}
                  className="px-3 py-1.5 text-xs font-medium border border-[#E5E9F0] hover:border-slate-300 rounded-md"
                >
                  Block time
                </button>
                <button
                  onClick={() => void addLeaveDate(doc)}
                  className="px-3 py-1.5 text-xs font-medium border border-[#E5E9F0] hover:border-slate-300 rounded-md"
                >
                  + Leave date
                </button>
                {!doc.googleCalendarConnected && (
                  <button
                    onClick={() => void reconnectCalendar(doc)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#0F766E] bg-[#F0FDFA] border border-teal-200 rounded-md"
                  >
                    <Calendar className="w-3 h-3" />
                    Connect calendar
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Doctor Modal */}
      <Modal open={addOpen} title="Add doctor" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAddDoctor} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. Nadia Ali" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Specialization</label>
              <input required value={specialization} onChange={(e) => setSpecialization(e.target.value)} placeholder="Pediatrician" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Consultation fee</label>
              <input type="number" value={fee} onChange={(e) => setFee(Number(e.target.value))} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Duration (minutes)</label>
              <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white">
                <option value={15}>15 min</option>
                <option value={20}>20 min</option>
                <option value={30}>30 min</option>
                <option value={45}>45 min</option>
                <option value={60}>60 min</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start time</label>
              <input type="time" value={startHour} onChange={(e) => setStartHour(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End time</label>
              <input type="time" value={endHour} onChange={(e) => setEndHour(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Professional description</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9F0]">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 text-xs text-slate-700">Cancel</button>
            <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-md">Save doctor</button>
          </div>
        </form>
      </Modal>

      {/* Block Time Modal */}
      <Modal
        open={Boolean(blockTarget)}
        title={`Block unavailable time · ${blockTarget?.name || ''}`}
        onClose={() => setBlockTarget(null)}
      >
        <form onSubmit={handleBlockSlot} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input type="date" required value={blockDate} onChange={(e) => setBlockDate(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start</label>
              <input type="time" required value={blockStart} onChange={(e) => setBlockStart(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End</label>
              <input type="time" required value={blockEnd} onChange={(e) => setBlockEnd(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reason</label>
            <input required value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="Ward round, conference, etc." className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9F0]">
            <button type="button" onClick={() => setBlockTarget(null)} className="px-4 py-2 text-xs text-slate-700">Cancel</button>
            <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-md">Block slot</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
