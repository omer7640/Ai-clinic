import React, { useRef, useState } from 'react';
import { Send, ShieldAlert, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { StatusText } from '../components/ui';
import type { ToolCallTrace } from '../types';

interface SimMsg {
  id: string;
  sender: 'patient' | 'ai' | 'system';
  text: string;
  time: string;
  toolCalls?: ToolCallTrace[];
}

const SAMPLE_PROMPTS = [
  'Hi, I want to book an appointment.',
  'Assalam o Alaikum, mujhe kal Dr. Ahmed se milna hai subah.',
  'Show me available dermatology doctors and fees.',
  'I have severe chest pain and difficulty breathing right now.',
];

export function AiReceptionistPage({
  onBookedOrUpdated,
  onNotify,
}: {
  onBookedOrUpdated: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { clinic } = useAuth();
  const [patientName, setPatientName] = useState('Zainab Test Patient');
  const [phone, setPhone] = useState('+923007778899');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [mode, setMode] = useState<'ai_active' | 'human_takeover' | 'human_resolved' | 'returned_to_ai'>('ai_active');
  const [messages, setMessages] = useState<SimMsg[]>([
    {
      id: 'welcome',
      sender: 'system',
      text: `Connected to live Gemini receptionist for ${clinic?.name || 'your clinic'}. Messages execute controlled backend tools against your real database (doctors, availability, atomic booking, reschedule, cancel, waitlist, and emergency handover).`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [traces, setTraces] = useState<ToolCallTrace[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const sendMessage = async (textToSend?: string) => {
    const clean = (textToSend ?? input).trim();
    if (!clean || sending) return;
    setInput('');
    setSending(true);
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [...prev, { id: `p_${Date.now()}`, sender: 'patient', text: clean, time: nowTime }]);

    try {
      const res = await apiRequest<{
        conversationId: string;
        replyText: string | null;
        toolCalls: ToolCallTrace[];
        modeAfter: typeof mode;
        pausedForHuman?: boolean;
        notice?: string;
      }>('/api/ai-receptionist/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: clean,
          phone,
          patientName,
          conversationId,
        }),
      });
      setConversationId(res.conversationId);
      setMode(res.modeAfter);

      if (res.toolCalls?.length) {
        setTraces((prev) => [...res.toolCalls, ...prev]);
        const mutated = res.toolCalls.some((t) =>
          ['create_appointment', 'cancel_appointment', 'reschedule_appointment', 'join_waitlist'].includes(t.toolName)
        );
        if (mutated) onBookedOrUpdated();
      }

      if (res.pausedForHuman) {
        setMessages((prev) => [
          ...prev,
          {
            id: `sys_${Date.now()}`,
            sender: 'system',
            text: res.notice || 'AI replies are paused because a human receptionist has taken over this thread.',
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      } else if (res.replyText) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            sender: 'ai',
            text: res.replyText!,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            toolCalls: res.toolCalls,
          },
        ]);
      }
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI receptionist request failed.';
      onNotify('error', msg);
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'system',
          text: `Error: ${msg}`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const resetThread = () => {
    setConversationId(null);
    setMode('ai_active');
    setTraces([]);
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        sender: 'system',
        text: `Started a fresh conversation session for ${clinic?.name || 'your clinic'}.`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">AI WhatsApp Receptionist</h1>
          <p className="text-sm text-[#526071] mt-1">
            Interactive test console backed by Gemini function calling with 10 controlled clinic tools.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusText status={mode} />
          <button
            onClick={resetThread}
            className="px-3.5 py-1.5 text-xs font-medium bg-white border border-[#E5E9F0] hover:border-slate-300 rounded-md"
          >
            New conversation
          </button>
        </div>
      </div>

      {/* Patient identity strip */}
      <div className="bg-white border border-[#E5E9F0] rounded-lg p-4 grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Simulated patient name</label>
          <input
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            className="w-full rounded-md border border-[#E5E9F0] px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Simulated WhatsApp number</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-md border border-[#E5E9F0] px-3 py-1.5 text-sm font-mono tabular-nums"
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Chat pane */}
        <div className="lg:col-span-7 bg-white border border-[#E5E9F0] rounded-lg flex flex-col min-h-[520px] max-h-[650px]">
          <div className="px-4 py-3 border-b border-[#E5E9F0] flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-slate-900">{clinic?.name} · WhatsApp Reception</div>
              <div className="text-xs text-[#526071]">English, Urdu & Roman Urdu supported</div>
            </div>
            {mode === 'human_takeover' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                <ShieldAlert className="w-3.5 h-3.5" />
                AI paused
              </span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F9FB]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.sender === 'patient' ? 'items-end' : m.sender === 'system' ? 'items-center' : 'items-start'
                }`}
              >
                {m.sender === 'system' ? (
                  <div className="max-w-lg text-center text-xs text-[#526071] bg-white border border-[#E5E9F0] rounded-md px-3 py-2">
                    {m.text}
                  </div>
                ) : (
                  <div
                    className={`max-w-[82%] rounded-lg px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                      m.sender === 'patient'
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-white border border-[#E5E9F0] text-slate-900'
                    }`}
                  >
                    {m.text}
                    <div
                      className={`text-[10px] mt-1 font-mono tabular-nums ${
                        m.sender === 'patient' ? 'text-teal-100 text-right' : 'text-slate-400'
                      }`}
                    >
                      {m.time}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="text-xs text-[#526071] px-1">AI receptionist is checking clinic data and replying...</div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick prompts */}
          <div className="px-4 py-2 border-t border-[#E5E9F0] flex items-center gap-1.5 overflow-x-auto bg-white">
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={sending}
                onClick={() => void sendMessage(p)}
                className="text-[11px] px-2.5 py-1 rounded border border-[#E5E9F0] hover:border-[#0F766E] text-[#526071] hover:text-[#0F766E] whitespace-nowrap shrink-0"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-3 border-t border-[#E5E9F0] flex items-center gap-2 bg-white rounded-b-lg"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a patient message in English, Urdu, or Roman Urdu..."
              className="flex-1 rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-md whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>

        {/* Controlled Tool Trace inspector */}
        <div className="lg:col-span-5 bg-white border border-[#E5E9F0] rounded-lg flex flex-col max-h-[650px]">
          <div className="px-4 py-3 border-b border-[#E5E9F0] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#0F766E]" />
              <span className="text-sm font-semibold text-slate-900">Backend tool execution trace</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#526071]">{traces.length} call(s)</span>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {traces.length === 0 ? (
              <div className="text-xs text-[#526071] leading-relaxed py-4">
                When you send a message, every controlled backend tool invoked by the AI receptionist appears here — including doctor lookups, real availability checks, atomic booking confirmations, waitlist additions, and emergency human handovers.
              </div>
            ) : (
              traces.map((t, idx) => (
                <div key={`${t.timestamp}_${idx}`} className="border border-[#E5E9F0] rounded-md p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">{t.toolName}</span>
                    <span
                      className={`text-[11px] font-medium ${
                        t.status === 'ok' ? 'text-emerald-700' : t.status === 'blocked' ? 'text-amber-700' : 'text-red-700'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700">{t.resultSummary}</div>
                  <pre className="text-[11px] font-mono bg-[#F7F9FB] border border-[#E5E9F0] rounded p-2 overflow-x-auto text-[#526071]">
                    {JSON.stringify(t.args, null, 2)}
                  </pre>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
