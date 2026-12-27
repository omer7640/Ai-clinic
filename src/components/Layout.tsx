import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  Calendar,
  CalendarCheck,
  Clock,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  MessagesSquare,
  Settings,
  Shield,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

export function Layout({
  children,
  onPrimaryAction,
  primaryActionLabel,
}: {
  children: React.ReactNode;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
}) {
  const { user, clinic, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const role = user?.role || 'clinic_owner';

  const navItems: NavItem[] =
    role === 'super_admin'
      ? [
          { to: '/platform', label: 'Platform Overview', icon: <Shield className="w-4 h-4" /> },
          { to: '/analytics', label: 'Usage & Analytics', icon: <BarChart3 className="w-4 h-4" /> },
        ]
      : role === 'doctor'
        ? [
            { to: '/', label: 'My Schedule', icon: <LayoutDashboard className="w-4 h-4" /> },
            { to: '/appointments', label: 'My Appointments', icon: <CalendarCheck className="w-4 h-4" /> },
            { to: '/calendar', label: 'Calendar', icon: <Calendar className="w-4 h-4" /> },
            { to: '/patients', label: 'Patients', icon: <Users className="w-4 h-4" /> },
            { to: '/doctors', label: 'Availability & Leave', icon: <Stethoscope className="w-4 h-4" /> },
          ]
        : role === 'receptionist'
          ? [
              { to: '/', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
              { to: '/appointments', label: 'Appointments', icon: <CalendarCheck className="w-4 h-4" /> },
              { to: '/calendar', label: 'Calendar', icon: <Calendar className="w-4 h-4" /> },
              { to: '/patients', label: 'Patients', icon: <Users className="w-4 h-4" /> },
              { to: '/waitlist', label: 'Waiting List', icon: <Clock className="w-4 h-4" /> },
              { to: '/ai-receptionist', label: 'AI Receptionist', icon: <MessageSquare className="w-4 h-4" /> },
              { to: '/conversations', label: 'Conversations', icon: <MessagesSquare className="w-4 h-4" /> },
            ]
          : [
              { to: '/', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
              { to: '/appointments', label: 'Appointments', icon: <CalendarCheck className="w-4 h-4" /> },
              { to: '/calendar', label: 'Calendar', icon: <Calendar className="w-4 h-4" /> },
              { to: '/patients', label: 'Patients', icon: <Users className="w-4 h-4" /> },
              { to: '/doctors', label: 'Doctors', icon: <Stethoscope className="w-4 h-4" /> },
              { to: '/branches', label: 'Branches', icon: <Building2 className="w-4 h-4" /> },
              { to: '/waitlist', label: 'Waiting List', icon: <Clock className="w-4 h-4" /> },
              { to: '/ai-receptionist', label: 'AI Receptionist', icon: <MessageSquare className="w-4 h-4" /> },
              { to: '/conversations', label: 'Conversations', icon: <MessagesSquare className="w-4 h-4" /> },
              { to: '/analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
              { to: '/integrations', label: 'Integrations', icon: <Activity className="w-4 h-4" /> },
              { to: '/staff', label: 'Staff & Access', icon: <Shield className="w-4 h-4" /> },
              { to: '/settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
              { to: '/billing', label: 'Billing', icon: <CreditCard className="w-4 h-4" /> },
            ];

  const activeItem = navItems.find((item) => item.to === location.pathname) || navItems[0];
  const roleLabel =
    role === 'super_admin'
      ? 'Super Admin'
      : role === 'clinic_owner'
        ? 'Clinic Owner'
        : role === 'receptionist'
          ? 'Receptionist'
          : 'Doctor';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E5E9F0]">
      <div className="h-14 px-5 flex items-center justify-between border-b border-[#E5E9F0] shrink-0">
        <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap font-display">
          AI Clinic
        </span>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-800"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-[#E5E9F0]">
        <div className="text-xs font-semibold text-slate-900 truncate">
          {role === 'super_admin' ? 'Platform Console' : clinic?.name || 'Clinic Workspace'}
        </div>
        <div className="text-xs text-[#526071] mt-0.5 truncate">
          {user?.name} · {roleLabel}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#F0FDFA] text-[#0F766E] font-medium'
                  : 'text-[#526071] hover:bg-slate-50 hover:text-slate-900'
              }`
            }
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-[#E5E9F0] shrink-0">
        <button
          onClick={() => void logout()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F9FB] text-[#0F172A]">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] h-full shadow-xl">{sidebarContent}</div>
          <div className="flex-1 bg-slate-900/35" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 sticky top-0 z-30 bg-white border-b border-[#E5E9F0] px-4 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-[#526071] truncate whitespace-nowrap">
              <span>{role === 'super_admin' ? 'Platform' : clinic?.name || 'Workspace'}</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-medium text-slate-900">{activeItem?.label}</span>
            </div>
          </div>

          {onPrimaryAction && primaryActionLabel && (
            <button
              onClick={onPrimaryAction}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {primaryActionLabel}
            </button>
          )}
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
