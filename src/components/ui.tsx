import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, RefreshCw, X, XCircle } from 'lucide-react';
import type { AppointmentStatus } from '../types';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm shadow-sm bg-white ${
            t.type === 'error'
              ? 'border-red-200 text-red-900'
              : t.type === 'success'
                ? 'border-emerald-200 text-slate-900'
                : 'border-[#E5E9F0] text-slate-900'
          }`}
        >
          {t.type === 'error' ? (
            <XCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
          ) : t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" />
          )}
          <span className="flex-1 leading-snug">{t.message}</span>
          <button
            onClick={() => onDismiss(t.id)}
            className="text-slate-400 hover:text-slate-700 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

// Clean unboxed semantic status text (zero-pill discipline; never hue-only!)
export function StatusText({ status }: { status: AppointmentStatus | string }) {
  const s = status.toLowerCase();
  const map: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
    confirmed: {
      label: 'Confirmed',
      color: 'text-emerald-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    completed: {
      label: 'Completed',
      color: 'text-emerald-800',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    checked_in: {
      label: 'Checked in',
      color: 'text-[#0F766E]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    in_consultation: {
      label: 'In consultation',
      color: 'text-[#0F766E]',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    pending: {
      label: 'Pending',
      color: 'text-amber-700',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    rescheduled: {
      label: 'Rescheduled',
      color: 'text-amber-700',
      icon: <RefreshCw className="w-3.5 h-3.5 shrink-0" />,
    },
    cancelled: {
      label: 'Cancelled',
      color: 'text-red-700',
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    no_show: {
      label: 'No-show',
      color: 'text-red-700',
      icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    offered: {
      label: 'Offer sent',
      color: 'text-amber-700',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    waiting: {
      label: 'Waiting',
      color: 'text-slate-700',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    accepted: {
      label: 'Accepted',
      color: 'text-emerald-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    declined: {
      label: 'Declined',
      color: 'text-red-700',
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    expired: {
      label: 'Expired',
      color: 'text-slate-500',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    slot_taken: {
      label: 'Slot taken',
      color: 'text-slate-500',
      icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    active: {
      label: 'Active',
      color: 'text-emerald-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    connected: {
      label: 'Connected',
      color: 'text-emerald-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    synced: {
      label: 'Synced',
      color: 'text-emerald-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    sandbox_mode: {
      label: 'Sandbox mode',
      color: 'text-amber-700',
      icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    sandbox_logged: {
      label: 'Sandbox logged',
      color: 'text-slate-600',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    needs_repair: {
      label: 'Needs repair',
      color: 'text-red-700',
      icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    failed: {
      label: 'Failed',
      color: 'text-red-700',
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    suspended: {
      label: 'Suspended',
      color: 'text-red-700',
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    ai_active: {
      label: 'AI active',
      color: 'text-[#0F766E]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    human_takeover: {
      label: 'Human takeover',
      color: 'text-amber-700',
      icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    human_resolved: {
      label: 'Resolved',
      color: 'text-slate-600',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    },
    returned_to_ai: {
      label: 'Returned to AI',
      color: 'text-[#0F766E]',
      icon: <RefreshCw className="w-3.5 h-3.5 shrink-0" />,
    },
  };
  const cfg = map[s] || {
    label: status.replace(/_/g, ' '),
    color: 'text-slate-700',
    icon: null,
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${cfg.color}`}>
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[1px]">
      <div
        className={`w-full ${maxWidth} bg-white border border-[#E5E9F0] rounded-xl shadow-lg max-h-[90vh] flex flex-col`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5E9F0]">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900 truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#526071] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function DoctorAvatar({
  src,
  name,
  size = 'w-11 h-11',
}: {
  src?: string;
  name: string;
  size?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .map((p) => p[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (!src || failed) {
    return (
      <div
        className={`${size} rounded-lg bg-[#F0FDFA] border border-teal-200/70 text-[#0F766E] font-semibold text-sm flex items-center justify-center shrink-0`}
        aria-label={name}
      >
        {initials || 'DR'}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${size} rounded-lg object-cover border border-[#E5E9F0] shrink-0 bg-slate-100`}
    />
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-12 px-6 text-center bg-white border border-[#E5E9F0] rounded-lg">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="text-sm text-[#526071] mt-1 max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 rounded-md bg-slate-100 border border-[#E5E9F0]" />
      ))}
    </div>
  );
}

export function sourceLabel(src: string): string {
  const map: Record<string, string> = {
    whatsapp_ai: 'WhatsApp AI',
    receptionist: 'Receptionist',
    admin: 'Admin',
    walk_in: 'Walk-in',
    waitlist_recovery: 'Waitlist recovery',
  };
  return map[src] || src;
}
