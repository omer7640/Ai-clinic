import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, CalendarCheck, Check, MessageSquare, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { EmptyState, LoadingRows, StatusText, sourceLabel } from '../components/ui';
import type { AnalyticsOverview, Appointment, Conversation } from '../types';

export function OverviewPage({
  refreshTick,
  onBookNew,
  onNotify,
}: {
  refreshTick: number;
  onBookNew: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [todayApts, setTodayApts] = useState<Appointment[]>([]);
  const [handovers, setHandovers] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [sweeping, setSweeping] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const [aRes, aptRes] = await Promise.all([
        apiRequest<AnalyticsOverview>('/api/analytics/overview'),
        apiRequest<{ appointments: Appointment[] }>(`/api/appointments?date=${today}`),
      ]);
      setAnalytics(aRes);
      setTodayApts(aptRes.appointments);

      if (user?.role === 'clinic_owner' || user?.role === 'receptionist') {
        const cRes = await apiRequest<{ conversations: Conversation[] }>('/api/conversations');
        setHandovers(cRes.conversations.filter((c) => c.mode === 'human_takeover'));
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [refreshTick, user?.role]);

  const updateStatus = async (aptId: string, status: string) => {
    try {
      await apiRequest(`/api/appointments/${aptId}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      onNotify('success', `Appointment updated to ${status.replace(/_/g, ' ')}.`);
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const runSweep = async () => {
    setSweeping(true);
    try {
      const res = await apiRequest<{
        remindersSent: number;
        offersExpired: number;
        followUpsSent: number;
        unconfirmedReleased: number;
      }>('/api/automations/run-sweep', { method: 'POST' });
      onNotify(
        'success',
        `Sweep finished: ${res.remindersSent} reminder(s), ${res.followUpsSent} follow-up(s), ${res.offersExpired} expired offer(s).`
      );
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Sweep failed.');
    } finally {
      setSweeping(false);
    }
  };

  if (loading && !analytics) {
    return (
      <div className="space-y-6">
        <div className="h-24 rounded-lg bg-white border border-[#E5E9F0] animate-pulse" />
        <LoadingRows rows={6} />
      </div>
    );
  }

  const k = analytics?.kpis;
  const isDoctor = user?.role === 'doctor';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            {isDoctor ? 'My clinical schedule' : user?.role === 'receptionist' ? 'Reception desk' : 'Clinic overview'}
          </h1>
          <p className="text-sm text-[#526071] mt-1">
            Live database snapshot for today · {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>

        {!isDoctor && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => void runSweep()}
              disabled={sweeping}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-[#E5E9F0] hover:border-slate-300 rounded-md transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${sweeping ? 'animate-spin' : ''}`} />
              Run reminders & sweep
            </button>
            <button
              onClick={() => navigate('/ai-receptionist')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F766E] bg-[#F0FDFA] border border-teal-200/80 hover:bg-teal-100/70 rounded-md transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Test AI Receptionist
            </button>
          </div>
        )}
      </div>

      {/* Flat single-row KPI strip with hairline dividers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E9F0] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E5E9F0]">
        <div className="p-5">
          <div className="text-xs text-[#526071]">Appointments today</div>
          <div className="text-3xl font-semibold text-slate-900 font-mono tabular-nums mt-1">{k?.totalToday ?? 0}</div>
          <div className="text-xs text-[#526071] mt-1 tabular-nums">{k?.confirmedToday ?? 0} confirmed or completed</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#526071]">Pending confirmation</div>
          <div className="text-3xl font-semibold text-amber-700 font-mono tabular-nums mt-1">{k?.pendingConfirmations ?? 0}</div>
          <div className="text-xs text-[#526071] mt-1 tabular-nums">{k?.noShowRate ?? 0}% historical no-show rate</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#526071]">{isDoctor ? 'Completion rate' : 'Waitlist patients'}</div>
          <div className="text-3xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {isDoctor ? `${k?.completionRate ?? 0}%` : k?.waitlistPatients ?? 0}
          </div>
          <div className="text-xs text-[#526071] mt-1 tabular-nums">
            {isDoctor ? `${k?.completedTotal ?? 0} completed visits` : `${k?.recoveredSlots ?? 0} cancelled slots recovered`}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#526071]">{isDoctor ? 'Cancelled' : 'AI bookings'}</div>
          <div className="text-3xl font-semibold text-[#0F766E] font-mono tabular-nums mt-1">
            {isDoctor ? k?.cancelledTotal ?? 0 : k?.aiBookings ?? 0}
          </div>
          <div className="text-xs text-[#526071] mt-1 tabular-nums">
            {isDoctor ? `${k?.noShowTotal ?? 0} missed visits` : `${k?.pendingHandovers ?? 0} active human handover(s)`}
          </div>
        </div>
      </div>

      {/* Main 2-col split */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Today's schedule</h2>
            <button
              onClick={() => navigate('/appointments')}
              className="text-xs font-medium text-[#0F766E] hover:underline inline-flex items-center gap-1"
            >
              View all appointments
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayApts.length === 0 ? (
            <EmptyState
              title="No appointments scheduled today"
              description="Book a walk-in or scheduled appointment, or test booking via the WhatsApp AI Receptionist."
              actionLabel={isDoctor ? undefined : 'Book appointment'}
              onAction={isDoctor ? undefined : onBookNew}
            />
          ) : (
            <div className="bg-white border border-[#E5E9F0] rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E5E9F0] text-left text-xs font-medium text-[#526071]">
                    <th className="py-2.5 px-4">Time</th>
                    <th className="py-2.5 px-4">Patient</th>
                    {!isDoctor && <th className="py-2.5 px-4">Doctor</th>}
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Source</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E9F0]">
                  {todayApts.map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-900 whitespace-nowrap">
                        {apt.startTime}–{apt.endTime}
                      </td>
                      <td className="py-2.5 px-4 min-w-[150px]">
                        <div className="font-medium text-slate-900">{apt.patientName}</div>
                        <div className="text-xs text-[#526071] font-mono tabular-nums">{apt.bookingRef}</div>
                      </td>
                      {!isDoctor && (
                        <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">{apt.doctorName}</td>
                      )}
                      <td className="py-2.5 px-4">
                        <StatusText status={apt.status} />
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[#526071] whitespace-nowrap">
                        {sourceLabel(apt.bookingSource)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {(apt.status === 'confirmed' || apt.status === 'pending' || apt.status === 'rescheduled') && (
                          <button
                            onClick={() => void updateStatus(apt.id, 'checked_in')}
                            className="text-xs font-medium text-[#0F766E] hover:underline"
                          >
                            Check in
                          </button>
                        )}
                        {(apt.status === 'checked_in' || apt.status === 'in_consultation') && (
                          <button
                            onClick={() => void updateStatus(apt.id, 'completed')}
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Complete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Side column: daily chart + human handover queue */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-[#E5E9F0] rounded-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900">7-day volume</h2>
              <span className="text-xs text-[#526071] tabular-nums">{k?.completionRate ?? 0}% completed</span>
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics?.dailySeries || []} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#526071' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#526071' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E5E9F0', boxShadow: 'none' }}
                  />
                  <Bar dataKey="total" name="Appointments" fill="#0F766E" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="recovered" name="Recovered" fill="#5EEAD4" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {!isDoctor && (
            <div className="bg-white border border-[#E5E9F0] rounded-lg p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900">Human handover queue</h2>
                <button
                  onClick={() => navigate('/conversations')}
                  className="text-xs font-medium text-[#0F766E] hover:underline"
                >
                  Open inbox
                </button>
              </div>
              {handovers.length === 0 ? (
                <div className="text-xs text-[#526071] py-3 flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>All WhatsApp conversations are currently handled smoothly.</span>
                </div>
              ) : (
                <div className="divide-y divide-[#E5E9F0]">
                  {handovers.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => navigate('/conversations')}
                      className="w-full py-2.5 text-left hover:bg-slate-50 transition-colors rounded px-1 -mx-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 truncate">{c.patientName}</span>
                        <StatusText status={c.mode} />
                      </div>
                      <p className="text-xs text-[#526071] mt-0.5 line-clamp-1">
                        {c.handoverReason || c.lastMessageText || 'Waiting for receptionist reply'}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
