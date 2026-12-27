import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { apiRequest } from '../services/api';
import { EmptyState, StatusText } from '../components/ui';
import type { ChatMessage, Conversation } from '../types';

export function ConversationsPage({
  onNotify,
}: {
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const loadList = async () => {
    try {
      const res = await apiRequest<{ conversations: Conversation[] }>('/api/conversations');
      setConversations(res.conversations);
      if (!selectedId && res.conversations[0]) {
        setSelectedId(res.conversations[0].id);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not load conversations.');
    }
  };

  const loadMessages = async (id: string) => {
    try {
      const res = await apiRequest<{ conversation: Conversation; messages: ChatMessage[] }>(
        `/api/conversations/${id}/messages`
      );
      setMessages(res.messages);
    } catch {
      setMessages([]);
    }
  };

  useEffect(() => {
    void loadList();
  }, []);

  useEffect(() => {
    if (selectedId) void loadMessages(selectedId);
  }, [selectedId]);

  const activeConv = conversations.find((c) => c.id === selectedId) || null;

  const setMode = async (mode: 'ai_active' | 'human_takeover' | 'human_resolved' | 'returned_to_ai') => {
    if (!activeConv) return;
    try {
      await apiRequest(`/api/conversations/${activeConv.id}/mode`, {
        method: 'POST',
        body: JSON.stringify({ mode }),
      });
      onNotify('success', `Conversation mode updated to ${mode.replace(/_/g, ' ')}.`);
      void loadList();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update conversation mode.');
    }
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !replyText.trim()) return;
    setSending(true);
    try {
      await apiRequest(`/api/conversations/${activeConv.id}/reply`, {
        method: 'POST',
        body: JSON.stringify({ text: replyText.trim() }),
      });
      setReplyText('');
      await loadMessages(activeConv.id);
      await loadList();
      onNotify('success', 'Reply sent. Automated AI replies remain paused until handed back.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Reply failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Conversations & handover</h1>
        <p className="text-sm text-[#526071] mt-1">
          Take over AI conversations without losing history. Automated replies pause automatically while a receptionist is assigned.
        </p>
      </div>

      {conversations.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="WhatsApp threads and AI Receptionist simulator chats will appear here."
        />
      ) : (
        <div className="grid lg:grid-cols-12 bg-white border border-[#E5E9F0] rounded-lg overflow-hidden min-h-[540px]">
          {/* Thread list */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E5E9F0] divide-y divide-[#E5E9F0] max-h-[600px] overflow-y-auto">
            {conversations.map((c) => {
              const active = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-4 transition-colors ${active ? 'bg-[#F0FDFA]' : 'hover:bg-slate-50'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">{c.patientName}</span>
                    <StatusText status={c.mode} />
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#526071] mt-0.5">{c.whatsappPhone}</div>
                  <p className="text-xs text-[#526071] mt-1.5 line-clamp-2">{c.lastMessageText || 'No messages'}</p>
                </button>
              );
            })}
          </div>

          {/* Active thread */}
          <div className="lg:col-span-8 flex flex-col max-h-[600px]">
            {activeConv ? (
              <>
                <div className="px-5 py-3.5 border-b border-[#E5E9F0] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{activeConv.patientName}</div>
                    <div className="text-xs text-[#526071]">
                      <span className="font-mono tabular-nums">{activeConv.whatsappPhone}</span>
                      {activeConv.handoverReason ? ` · ${activeConv.handoverReason}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeConv.mode !== 'human_takeover' ? (
                      <button
                        onClick={() => void setMode('human_takeover')}
                        className="px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100"
                      >
                        Take over from AI
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => void setMode('returned_to_ai')}
                          className="px-3 py-1.5 text-xs font-medium text-[#0F766E] bg-[#F0FDFA] border border-teal-200 rounded-md"
                        >
                          Return to AI
                        </button>
                        <button
                          onClick={() => void setMode('human_resolved')}
                          className="px-3 py-1.5 text-xs font-medium border border-[#E5E9F0] rounded-md"
                        >
                          Mark resolved
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F9FB]">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.sender === 'patient' ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                          m.sender === 'patient'
                            ? 'bg-white border border-[#E5E9F0] text-slate-900'
                            : m.sender === 'receptionist'
                              ? 'bg-slate-900 text-white'
                              : 'bg-[#0F766E] text-white'
                        }`}
                      >
                        <div className={`text-[10px] font-medium mb-1 ${m.sender === 'patient' ? 'text-[#526071]' : 'text-white/75'}`}>
                          {m.senderName}
                        </div>
                        <div className="whitespace-pre-wrap">{m.text}</div>
                        {m.toolCalls && m.toolCalls.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-white/20 text-[11px] font-mono text-white/85 space-y-0.5">
                            {m.toolCalls.map((tc, i) => (
                              <div key={i}>Tool: {tc.toolName} → {tc.resultSummary}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={sendReply} className="p-3 border-t border-[#E5E9F0] flex items-center gap-2 bg-white">
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply manually as receptionist (pauses AI replies)..."
                    className="flex-1 rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-md"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send reply
                  </button>
                </form>
              </>
            ) : (
              <div className="p-10 text-sm text-[#526071]">Select a conversation to view history.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
