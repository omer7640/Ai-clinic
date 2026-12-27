import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { StatusText } from '../components/ui';
import type { Appointment, Branch, Doctor } from '../types';

interface BlockedSlot {
  id: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  reason: string;
  source: string;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function CalendarPage({
  refreshTick,
  onBookAtDate,
  onNotify,
}: {
  refreshTick: number;
  onBookAtDate: (date: string, doctorId?: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { user } = useAuth();
  const isDoctor = user?.role === 'doctor';
  const [view, setView] = useState<'day' | 'week' | 'month'>('week');
  const [cursor, setCursor] = useState(new Date());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [blocks, setBlocks] = useState<BlockedSlot[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');

  useEffect(() => {
    Promise.all([
      apiRequest<{ appointments: Appointment[] }>('/api/appointments'),
      apiRequest<{ blocks: BlockedSlot[] }>('/api/availability/blocks'),
      apiRequest<{ doctors: Doctor[] }>('/api/doctors'),
      apiRequest<{ branches: Branch[] }>('/api/branches'),
    ])
      .then(([a, bl, d, b]) => {
        setAppointments(a.appointments);
        setBlocks(bl.blocks);
        setDoctors(d.doctors);
        setBranches(b.branches);
      })
      .catch((err) => onNotify('error', err instanceof Error ? err.message : 'Calendar failed to load.'));
  }, [refreshTick]);

  const filteredApts = useMemo(() => {
    return appointments.filter((a) => {
      if (doctorFilter !== 'all' && a.doctorId !== doctorFilter) return false;
      if (branchFilter !== 'all' && a.branchId !== branchFilter) return false;
      return true;
    });
  }, [appointments, doctorFilter, branchFilter]);

  const shift = (dir: number) => {
    const next = new Date(cursor);
    if (view === 'day') next.setDate(next.getDate() + dir);
    else if (view === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    setCursor(next);
  };

  const weekDays = useMemo(() => {
    const start = new Date(cursor);
    const day = start.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    start.setDate(start.getDate() + diff);
    return Array.from({ length: 6 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);

  const monthDays = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const startOffset = (first.getDay() + 6) % 7;
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - startOffset);
    return Array.from({ length: 35 }).map((_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [cursor]);

  const cursorIso = toIsoDate(cursor);
  const todayIso = toIsoDate(new Date());

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Calendar</h1>
          <p className="text-sm text-[#526071] mt-1">
            {view === 'month'
              ? cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
              : view === 'week'
                ? `${weekDays[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${weekDays[5].toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
                : cursor.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['day', 'week', 'month'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize ${
                  view === v ? 'bg-white text-slate-900 shadow-sm' : 'text-[#526071] hover:text-slate-900'
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <div className="flex items-center border border-[#E5E9F0] bg-white rounded-md overflow-hidden">
            <button onClick={() => shift(-1)} className="p-2 hover:bg-slate-50" aria-label="Previous period">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCursor(new Date())}
              className="px-3 py-1.5 text-xs font-medium border-x border-[#E5E9F0] hover:bg-slate-50"
            >
              Today
            </button>
            <button onClick={() => shift(1)} className="p-2 hover:bg-slate-50" aria-label="Next period">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {!isDoctor && (
            <select
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-[#E5E9F0] rounded-md"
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
            onChange={(e) => setBranchFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-[#E5E9F0] rounded-md"
          >
            <option value="all">All branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* DAY VIEW */}
      {view === 'day' && (
        <div className="bg-white border border-[#E5E9F0] rounded-lg divide-y divide-[#E5E9F0]">
          {filteredApts.filter((a) => a.date === cursorIso).length === 0 &&
          blocks.filter((b) => b.date === cursorIso).length === 0 ? (
            <div className="p-10 text-center">
              <div className="text-sm font-medium text-slate-900">No appointments or blocks on {cursorIso}</div>
              {!isDoctor && (
                <button
                  onClick={() => onBookAtDate(cursorIso, doctorFilter !== 'all' ? doctorFilter : undefined)}
                  className="mt-3 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-md"
                >
                  Book appointment on this date
                </button>
              )}
            </div>
          ) : (
            <>
              {filteredApts
                .filter((a) => a.date === cursorIso)
                .sort((a, b) => a.startTime.localeCompare(b.startTime))
                .map((apt) => (
                  <div key={apt.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="font-mono tabular-nums text-xs font-semibold text-slate-900 w-24 shrink-0">
                        {apt.startTime}–{apt.endTime}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900">{apt.patientName}</div>
                        <div className="text-xs text-[#526071] truncate">
                          {apt.doctorName} · {apt.branchName} · {apt.reasonForConsultation}
                        </div>
                      </div>
                    </div>
                    <StatusText status={apt.status} />
                  </div>
                ))}
              {blocks
                .filter((b) => b.date === cursorIso && (doctorFilter === 'all' || b.doctorId === doctorFilter))
                .map((b) => (
                  <div key={b.id} className="p-4 bg-slate-50 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="font-mono tabular-nums text-xs text-[#526071] w-24">
                        {b.startTime}–{b.endTime}
                      </div>
                      <div className="text-xs text-slate-700">
                        <span className="font-medium">Blocked slot:</span> {b.reason}
                      </div>
                    </div>
                    <span className="text-xs text-[#526071]">{b.source === 'google_calendar' ? 'Google Calendar' : 'Manual'}</span>
                  </div>
                ))}
            </>
          )}
        </div>
      )}

      {/* WEEK VIEW */}
      {view === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-px bg-[#E5E9F0] border border-[#E5E9F0] rounded-lg overflow-hidden">
          {weekDays.map((d) => {
            const iso = toIsoDate(d);
            const dayApts = filteredApts
              .filter((a) => a.date === iso)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            const dayBlocks = blocks.filter(
              (b) => b.date === iso && (doctorFilter === 'all' || b.doctorId === doctorFilter)
            );
            const isToday = iso === todayIso;
            return (
              <div key={iso} className="bg-white min-h-[280px] flex flex-col">
                <div className={`px-3 py-2.5 border-b border-[#E5E9F0] flex items-center justify-between ${isToday ? 'bg-[#F0FDFA]' : ''}`}>
                  <div>
                    <div className="text-xs text-[#526071]">{d.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                    <div className={`text-sm font-mono tabular-nums font-semibold ${isToday ? 'text-[#0F766E]' : 'text-slate-900'}`}>
                      {d.getDate()}
                    </div>
                  </div>
                  {!isDoctor && (
                    <button
                      onClick={() => onBookAtDate(iso, doctorFilter !== 'all' ? doctorFilter : undefined)}
                      className="text-xs text-[#0F766E] hover:underline"
                    >
                      + Book
                    </button>
                  )}
                </div>
                <div className="p-2.5 space-y-2 flex-1">
                  {dayApts.map((apt) => (
                    <div
                      key={apt.id}
                      className="p-2 rounded border border-[#E5E9F0] bg-[#F7F9FB] text-xs space-y-0.5"
                    >
                      <div className="font-mono tabular-nums font-semibold text-slate-900">
                        {apt.startTime} · {apt.bookingRef}
                      </div>
                      <div className="font-medium text-slate-800 truncate">{apt.patientName}</div>
                      <div className="text-[#526071] truncate">{apt.doctorName}</div>
                      <div className="pt-0.5">
                        <StatusText status={apt.status} />
                      </div>
                    </div>
                  ))}
                  {dayBlocks.map((b) => (
                    <div key={b.id} className="p-2 rounded bg-slate-100 text-[11px] text-slate-600">
                      <span className="font-mono tabular-nums font-medium">{b.startTime}–{b.endTime}</span> · {b.reason}
                    </div>
                  ))}
                  {dayApts.length === 0 && dayBlocks.length === 0 && (
                    <div className="text-xs text-slate-400 py-4 text-center">Open</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MONTH VIEW */}
      {view === 'month' && (
        <div className="bg-white border border-[#E5E9F0] rounded-lg overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[#E5E9F0] text-xs font-medium text-[#526071]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => (
              <div key={w} className="px-3 py-2 text-center">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-[#E5E9F0]">
            {monthDays.map((d) => {
              const iso = toIsoDate(d);
              const count = filteredApts.filter((a) => a.date === iso && a.status !== 'cancelled').length;
              const inMonth = d.getMonth() === cursor.getMonth();
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  onClick={() => {
                    setCursor(d);
                    setView('day');
                  }}
                  className={`h-24 p-2 text-left hover:bg-slate-50 transition-colors flex flex-col justify-between ${
                    inMonth ? 'bg-white' : 'bg-[#F7F9FB] text-slate-400'
                  }`}
                >
                  <span
                    className={`text-xs font-mono tabular-nums font-semibold ${
                      isToday ? 'text-[#0F766E] underline' : ''
                    }`}
                  >
                    {d.getDate()}
                  </span>
                  {count > 0 && (
                    <span className="text-[11px] font-medium text-[#0F766E] tabular-nums">
                      {count} appt{count === 1 ? '' : 's'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
