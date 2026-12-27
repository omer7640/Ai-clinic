import React, { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { apiRequest } from '../services/api';
import { StatusText } from '../components/ui';

interface IntegrationsPayload {
  whatsapp: Array<{
    id: string;
    displayPhoneNumber: string;
    phoneNumberId: string;
    status: string;
    approvedTemplates: string[];
    lastWebhookAt?: string;
  }>;
  calendar: Array<{
    id: string;
    doctorId: string;
    doctorName: string;
    connectedEmail: string;
    status: string;
    lastSyncedAt?: string;
    lastError?: string | null;
  }>;
  notificationLogs: Array<{
    id: string;
    channel: string;
    eventType: string;
    recipient: string;
    payloadSummary: string;
    status: string;
    error?: string | null;
    createdAt: string;
  }>;
  n8nWorkflows: Array<{
    id: string;
    name: string;
    description: string;
    triggerSchedule: string;
    workflowJson: Record<string, unknown>;
  }>;
  envStatus: {
    geminiConfigured: boolean;
    whatsappLive: boolean;
    googleOAuthLive: boolean;
    n8nSecretConfigured: boolean;
  };
  webhookUrl: string;
}

export function IntegrationsPage({
  onNotify,
}: {
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [data, setData] = useState<IntegrationsPayload | null>(null);
  const [sweeping, setSweeping] = useState(false);

  const load = async () => {
    try {
      const res = await apiRequest<IntegrationsPayload>('/api/integrations');
      setData(res);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load integrations.');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const reconnectDoctor = async (doctorId: string, name: string) => {
    try {
      const res = await apiRequest<{ repaired: number }>(`/api/integrations/google/reconnect/${doctorId}`, {
        method: 'POST',
      });
      onNotify('success', `Reconnected ${name}. Repaired ${res.repaired} appointment sync record(s).`);
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Reconnect failed.');
    }
  };

  const runSweep = async () => {
    setSweeping(true);
    try {
      const res = await apiRequest<{
        remindersSent: number;
        followUpsSent: number;
        offersExpired: number;
        unconfirmedReleased: number;
      }>('/api/automations/run-sweep', { method: 'POST' });
      onNotify(
        'success',
        `Automation sweep completed: ${res.remindersSent} reminders, ${res.followUpsSent} follow-ups, ${res.offersExpired} expired offers.`
      );
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Sweep failed.');
    } finally {
      setSweeping(false);
    }
  };

  const downloadWorkflow = (wf: { id: string; workflowJson: Record<string, unknown> }) => {
    const blob = new Blob([JSON.stringify(wf.workflowJson, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${wf.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', `Downloaded ${wf.id}.json for n8n import.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Integrations & automations</h1>
          <p className="text-sm text-[#526071] mt-1">
            Official WhatsApp Business Cloud API, per-doctor Google Calendar OAuth sync, and exportable n8n workflows.
          </p>
        </div>
        <button
          onClick={() => void runSweep()}
          disabled={sweeping}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md self-start sm:self-auto whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${sweeping ? 'animate-spin' : ''}`} />
          Run idempotent sweep now
        </button>
      </div>

      {/* WhatsApp Cloud API */}
      <div className="bg-white border border-[#E5E9F0] rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">WhatsApp Business Platform</h2>
            <p className="text-xs text-[#526071] mt-0.5">
              Webhook endpoint: <span className="font-mono text-slate-800">{data?.webhookUrl}</span>
            </p>
          </div>
          <StatusText status={data?.envStatus.whatsappLive ? 'connected' : 'sandbox_mode'} />
        </div>
        <div className="divide-y divide-[#E5E9F0] border-t border-[#E5E9F0]">
          {(data?.whatsapp || []).map((w) => (
            <div key={w.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-mono font-medium text-slate-900">{w.displayPhoneNumber}</div>
                <div className="text-[#526071] mt-0.5">Templates: {w.approvedTemplates.join(', ')}</div>
              </div>
              <StatusText status={w.status} />
            </div>
          ))}
        </div>
      </div>

      {/* Google Calendar Sync Queue */}
      <div className="bg-white border border-[#E5E9F0] rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Google Calendar sync per doctor</h2>
            <p className="text-xs text-[#526071] mt-0.5">
              The clinic database is authoritative; Google Calendar synchronizes externally with retry & repair.
            </p>
          </div>
          <StatusText status={data?.envStatus.googleOAuthLive ? 'connected' : 'sandbox_mode'} />
        </div>
        <div className="divide-y divide-[#E5E9F0] border-t border-[#E5E9F0]">
          {(data?.calendar || []).map((c) => (
            <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-slate-900">{c.doctorName}</div>
                <div className="text-xs text-[#526071]">
                  {c.connectedEmail}
                  {c.lastError ? ` · ${c.lastError}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <StatusText status={c.status === 'connected' ? 'connected' : 'needs_repair'} />
                <button
                  onClick={() => void reconnectDoctor(c.doctorId, c.doctorName)}
                  className="px-3 py-1.5 text-xs font-medium border border-[#E5E9F0] hover:border-[#0F766E] rounded-md"
                >
                  {c.status === 'connected' ? 'Re-sync & repair' : 'Reconnect calendar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* n8n Workflows */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">n8n workflow templates (ready to import)</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {(data?.n8nWorkflows || []).map((wf) => (
            <div key={wf.id} className="bg-white border border-[#E5E9F0] rounded-lg p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-900">{wf.name}</div>
                <div className="text-xs text-[#0F766E] mt-0.5">{wf.triggerSchedule}</div>
                <p className="text-xs text-[#526071] mt-2 leading-relaxed">{wf.description}</p>
              </div>
              <button
                onClick={() => downloadWorkflow(wf)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E5E9F0] hover:border-slate-300 rounded-md self-start"
              >
                <Download className="w-3.5 h-3.5" />
                Download workflow JSON
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Notification Logs */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Recent notification & sync logs</h2>
        <div className="bg-white border border-[#E5E9F0] rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E9F0] text-left text-xs font-medium text-[#526071]">
                <th className="py-2.5 px-4">Channel</th>
                <th className="py-2.5 px-4">Event</th>
                <th className="py-2.5 px-4">Recipient</th>
                <th className="py-2.5 px-4">Summary</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {(data?.notificationLogs || []).map((n) => (
                <tr key={n.id}>
                  <td className="py-2.5 px-4 text-xs font-mono text-slate-700 whitespace-nowrap">{n.channel}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-900 whitespace-nowrap">{n.eventType}</td>
                  <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-[#526071] whitespace-nowrap">{n.recipient}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-700">{n.payloadSummary}</td>
                  <td className="py-2.5 px-4"><StatusText status={n.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
