import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { AnalyticsOverview, Branch, Doctor } from '../types';

const PIE_COLORS = ['#0F766E', '#15803D', '#D97706', '#64748B', '#DC2626', '#991B1B'];

export function AnalyticsPage({
  onNotify,
}: {
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { user } = useAuth();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [branchId, setBranchId] = useState('all');
  const [doctorId, setDoctorId] = useState('all');

  useEffect(() => {
    if (user?.role === 'super_admin') return;
    Promise.all([
      apiRequest<{ branches: Branch[] }>('/api/branches'),
      apiRequest<{ doctors: Doctor[] }>('/api/doctors'),
    ])
      .then(([b, d]) => {
        setBranches(b.branches);
        setDoctors(d.doctors);
      })
      .catch(() => {});
  }, [user?.role]);

  useEffect(() => {
    if (user?.role === 'super_admin') return;
    const params = new URLSearchParams();
    if (branchId !== 'all') params.set('branchId', branchId);
    if (doctorId !== 'all') params.set('doctorId', doctorId);
    apiRequest<AnalyticsOverview>(`/api/analytics/overview?${params.toString()}`)
      .then(setData)
      .catch((err) => onNotify('error', err instanceof Error ? err.message : 'Analytics failed to load.'));
  }, [branchId, doctorId, user?.role]);

  if (user?.role === 'super_admin') {
    return (
      <div className="bg-white border border-[#E5E9F0] rounded-lg p-6">
        <h1 className="text-xl font-semibold text-slate-900">Platform usage analytics</h1>
        <p className="text-sm text-[#526071] mt-1">
          Open Platform Overview to view cross-tenant aggregate usage without exposing clinic patient records.
        </p>
      </div>
    );
  }

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Analytics & reporting</h1>
          <p className="text-sm text-[#526071] mt-1">Computed live from your clinic database records.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white border border-[#E5E9F0] rounded-md"
          >
            <option value="all">All branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white border border-[#E5E9F0] rounded-md"
          >
            <option value="all">All doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E9F0] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E5E9F0]">
        <div className="p-5">
          <div className="text-xs text-[#526071]">Completion rate</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-1">{k?.completionRate ?? 0}%</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#526071]">Cancellation rate</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-amber-700 mt-1">{k?.cancellationRate ?? 0}%</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#526071]">No-show rate</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-red-700 mt-1">{k?.noShowRate ?? 0}%</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#526071]">Recovered value</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#0F766E] mt-1">
            PKR {(k?.recoveredValue ?? 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-[#526071] mt-0.5 tabular-nums">{k?.waitlistConversionRate ?? 0}% waitlist conversion</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E5E9F0] rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Appointments & recovery trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.dailySeries || []} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#526071' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#526071' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E5E9F0', boxShadow: 'none' }} />
                <Area type="monotone" dataKey="total" name="Total" stroke="#0F766E" fill="#CCFBF1" strokeWidth={2} />
                <Area type="monotone" dataKey="completed" name="Completed" stroke="#15803D" fill="transparent" strokeWidth={2} />
                <Area type="monotone" dataKey="recovered" name="Recovered" stroke="#D97706" fill="transparent" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E5E9F0] rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Status distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.statusBreakdown || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {(data?.statusBreakdown || []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E5E9F0' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E5E9F0] rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Doctor utilization & appointments</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.doctors || []} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#526071' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: '#0F172A' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E5E9F0' }} />
                <Bar dataKey="appointments" name="Appointments" fill="#0F766E" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5E9F0] rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Reception automation split</h2>
          <div className="divide-y divide-[#E5E9F0] text-sm">
            <div className="py-2.5 flex justify-between">
              <span className="text-[#526071]">AI-handled threads</span>
              <span className="font-mono tabular-nums font-medium">{k?.aiHandledConversations ?? 0}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-[#526071]">Human-handled threads</span>
              <span className="font-mono tabular-nums font-medium">{k?.humanHandledConversations ?? 0}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-[#526071]">Successful AI bookings</span>
              <span className="font-mono tabular-nums font-medium text-[#0F766E]">{k?.aiBookings ?? 0}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-[#526071]">Slots recovered via waitlist</span>
              <span className="font-mono tabular-nums font-medium text-emerald-700">{k?.recoveredSlots ?? 0}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
