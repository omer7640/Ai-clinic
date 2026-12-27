export interface N8nWorkflowBundle {
  id: string;
  name: string;
  description: string;
  triggerSchedule: string;
  workflowJson: Record<string, unknown>;
}

export function buildN8nWorkflows(baseUrl: string): N8nWorkflowBundle[] {
  const safeBase = baseUrl.replace(/\/+$/, '') || 'https://your-clinic-app.example';

  return [
    {
      id: 'n8n_reminders',
      name: 'Appointment Reminders (24h & 1h)',
      description: 'Runs every 15 minutes and invokes the idempotent reminder sweep endpoint to dispatch 24h and 1h WhatsApp reminders without duplicates.',
      triggerSchedule: 'Every 15 minutes',
      workflowJson: {
        name: 'AI Clinic - 24h & 1h Appointment Reminders',
        nodes: [
          {
            name: 'Schedule Trigger',
            type: 'n8n-nodes-base.scheduleTrigger',
            parameters: { rule: { interval: [{ field: 'minutes', minutesInterval: 15 }] } },
          },
          {
            name: 'Trigger Idempotent Reminder Sweep',
            type: 'n8n-nodes-base.httpRequest',
            parameters: {
              method: 'POST',
              url: `${safeBase}/api/automations/n8n/sweep`,
              authentication: 'genericCredentialType',
              headerParameters: {
                parameters: [{ name: 'X-N8N-Webhook-Secret', value: '={{$env.N8N_WEBHOOK_SECRET}}' }],
              },
              jsonParameters: true,
              bodyParametersJson: '{"job":"reminders"}',
            },
          },
        ],
        connections: {
          'Schedule Trigger': { main: [[{ node: 'Trigger Idempotent Reminder Sweep', type: 'main', index: 0 }]] },
        },
      },
    },
    {
      id: 'n8n_waitlist_expiry',
      name: 'Waitlist Recovery & Offer Expiry',
      description: 'Checks expired waiting-list slot offers every 10 minutes and cascades the slot to the next eligible patient atomically.',
      triggerSchedule: 'Every 10 minutes',
      workflowJson: {
        name: 'AI Clinic - Waitlist Offer Expiry',
        nodes: [
          {
            name: 'Schedule Trigger',
            type: 'n8n-nodes-base.scheduleTrigger',
            parameters: { rule: { interval: [{ field: 'minutes', minutesInterval: 10 }] } },
          },
          {
            name: 'Cascade Expired Offers',
            type: 'n8n-nodes-base.httpRequest',
            parameters: {
              method: 'POST',
              url: `${safeBase}/api/automations/n8n/sweep`,
              headerParameters: {
                parameters: [{ name: 'X-N8N-Webhook-Secret', value: '={{$env.N8N_WEBHOOK_SECRET}}' }],
              },
              jsonParameters: true,
              bodyParametersJson: '{"job":"waitlist_expiry"}',
            },
          },
        ],
        connections: {
          'Schedule Trigger': { main: [[{ node: 'Cascade Expired Offers', type: 'main', index: 0 }]] },
        },
      },
    },
    {
      id: 'n8n_noshow_followup',
      name: 'No-Show Confirmation & Follow-up',
      description: 'Identifies unconfirmed upcoming appointments, sends WhatsApp follow-ups, and respects clinic-level auto-release policies.',
      triggerSchedule: 'Every 30 minutes',
      workflowJson: {
        name: 'AI Clinic - No-Show Follow-Up',
        nodes: [
          {
            name: 'Schedule Trigger',
            type: 'n8n-nodes-base.scheduleTrigger',
            parameters: { rule: { interval: [{ field: 'minutes', minutesInterval: 30 }] } },
          },
          {
            name: 'Run No-Show Sweep',
            type: 'n8n-nodes-base.httpRequest',
            parameters: {
              method: 'POST',
              url: `${safeBase}/api/automations/n8n/sweep`,
              headerParameters: {
                parameters: [{ name: 'X-N8N-Webhook-Secret', value: '={{$env.N8N_WEBHOOK_SECRET}}' }],
              },
              jsonParameters: true,
              bodyParametersJson: '{"job":"no_show"}',
            },
          },
        ],
        connections: {
          'Schedule Trigger': { main: [[{ node: 'Run No-Show Sweep', type: 'main', index: 0 }]] },
        },
      },
    },
    {
      id: 'n8n_calendar_sync',
      name: 'Google Calendar Retry Queue',
      description: 'Retries failed or pending Google Calendar event synchronizations safely with idempotency keys.',
      triggerSchedule: 'Every 20 minutes',
      workflowJson: {
        name: 'AI Clinic - Calendar Sync Repair',
        nodes: [
          {
            name: 'Schedule Trigger',
            type: 'n8n-nodes-base.scheduleTrigger',
            parameters: { rule: { interval: [{ field: 'minutes', minutesInterval: 20 }] } },
          },
          {
            name: 'Retry Calendar Queue',
            type: 'n8n-nodes-base.httpRequest',
            parameters: {
              method: 'POST',
              url: `${safeBase}/api/automations/n8n/calendar-retry`,
              headerParameters: {
                parameters: [{ name: 'X-N8N-Webhook-Secret', value: '={{$env.N8N_WEBHOOK_SECRET}}' }],
              },
              jsonParameters: true,
              bodyParametersJson: '{}',
            },
          },
        ],
        connections: {
          'Schedule Trigger': { main: [[{ node: 'Retry Calendar Queue', type: 'main', index: 0 }]] },
        },
      },
    },
  ];
}

export async function dispatchWhatsAppCloudMessage(params: {
  to: string;
  bodyText: string;
}): Promise<{ ok: boolean; mode: 'live' | 'sandbox'; externalId?: string; error?: string }> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneId) {
    return { ok: true, mode: 'sandbox', externalId: `sbx_${Date.now()}` };
  }

  try {
    const cleanTo = params.to.replace(/[^\d]/g, '');
    const resp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanTo,
        type: 'text',
        text: { body: params.bodyText },
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      return { ok: false, mode: 'live', error: `WhatsApp Graph API error (${resp.status}): ${errText.slice(0, 200)}` };
    }
    const json = (await resp.json()) as { messages?: Array<{ id?: string }> };
    return { ok: true, mode: 'live', externalId: json.messages?.[0]?.id };
  } catch (err) {
    return { ok: false, mode: 'live', error: err instanceof Error ? err.message : 'WhatsApp network failure' };
  }
}
