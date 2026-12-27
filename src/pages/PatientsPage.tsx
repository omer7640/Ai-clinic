import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { EmptyState, LoadingRows, Modal, StatusText } from '../components/ui';
import type { Patient } from '../types';

export function PatientsPage({
  onNotify,
}: {
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { user } = useAuth();
  const isDoctor = user?.role === 'doctor';
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Patient | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'ur' | 'roman_ur'>('en');
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [notes, setNotes] = useState('');

  const load = async (search = q) => {
    setLoading(true);
    try {
      const res = await apiRequest<{ patients: Patient[] }>(
        `/api/patients${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`
      );
      setPatients(res.patients);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load patients.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load('');
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/patients', {
        method: 'POST',
        body: JSON.stringify({ fullName, phone, email, preferredLanguage, whatsappOptIn, notes }),
      });
      onNotify('success', `Patient ${fullName} registered.`);
      setCreateOpen(false);
      setFullName('');
      setPhone('');
      setEmail('');
      setNotes('');
      void load('');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not register patient.');
    }
  };

  const langLabel = (l: string) => (l === 'ur' ? 'Urdu' : l === 'roman_ur' ? 'Roman Urdu' : 'English');

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Patients</h1>
          <p className="text-sm text-[#526071] mt-1">
            Identified by verified WhatsApp phone number with duplicate detection enabled.
          </p>
        </div>
        {!isDoctor && (
          <button
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md whitespace-nowrap self-start sm:self-auto"
          >
            Register patient
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 max-w-md">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load(q)}
            placeholder="Search by name, phone, or patient ID..."
            className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-[#E5E9F0] rounded-md focus:border-[#0F766E] focus:outline-none"
          />
        </div>
        <button
          onClick={() => void load(q)}
          className="px-4 py-2 text-xs font-medium bg-white border border-[#E5E9F0] hover:border-slate-300 rounded-md"
        >
          Search
        </button>
      </div>

      {loading ? (
        <LoadingRows rows={6} />
      ) : patients.length === 0 ? (
        <EmptyState
          title="No patients found"
          description="Register a patient manually or let the AI WhatsApp Receptionist capture new patient details."
          actionLabel={!isDoctor ? 'Register patient' : undefined}
          onAction={!isDoctor ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <div className="bg-white border border-[#E5E9F0] rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E9F0] text-left text-xs font-medium text-[#526071]">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-4">Full name</th>
                <th className="py-2.5 px-4">WhatsApp phone</th>
                <th className="py-2.5 px-4">Language</th>
                <th className="py-2.5 px-4">Reminders</th>
                <th className="py-2.5 px-4 text-right">Visits</th>
                <th className="py-2.5 px-4 text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {patients.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#526071]">{p.patientCode}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{p.fullName}</td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-700">{p.phone}</td>
                  <td className="py-2.5 px-4 text-xs text-[#526071]">{langLabel(p.preferredLanguage)}</td>
                  <td className="py-2.5 px-4 text-xs text-[#526071]">
                    {p.whatsappOptIn ? 'Opted in' : 'Opted out'}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-900">
                    {p.appointmentCount ?? 0}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      onClick={() => setSelected(p)}
                      className="text-xs font-medium text-[#0F766E] hover:underline"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Register modal */}
      <Modal
        open={createOpen}
        title="Register new patient"
        subtitle="Duplicate WhatsApp phone numbers are checked automatically within your clinic."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full name</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">WhatsApp phone</label>
              <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+923001234567" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Preferred language</label>
              <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value as typeof preferredLanguage)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white">
                <option value="en">English</option>
                <option value="roman_ur">Roman Urdu</option>
                <option value="ur">Urdu</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email (optional)</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reception notes (non-diagnostic)</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Prefers morning appointments" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={whatsappOptIn} onChange={(e) => setWhatsappOptIn(e.target.checked)} />
            Patient consented to WhatsApp appointment reminders and waitlist offers
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9F0]">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-xs text-slate-700">Cancel</button>
            <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-md">Save patient</button>
          </div>
        </form>
      </Modal>

      {/* Patient history modal */}
      <Modal
        open={Boolean(selected)}
        title={selected?.fullName || ''}
        subtitle={selected ? `${selected.patientCode} · ${selected.phone} · ${langLabel(selected.preferredLanguage)}` : ''}
        onClose={() => setSelected(null)}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          {selected?.notes && <p className="text-xs text-[#526071] bg-[#F7F9FB] border border-[#E5E9F0] rounded-md p-3">{selected.notes}</p>}
          <h3 className="text-xs font-semibold text-slate-900">Appointment history</h3>
          {(selected?.appointments || []).length === 0 ? (
            <div className="text-xs text-[#526071]">No appointments recorded yet.</div>
          ) : (
            <div className="divide-y divide-[#E5E9F0] border border-[#E5E9F0] rounded-lg">
              {(selected?.appointments || []).map((a) => (
                <div key={a.id} className="p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono tabular-nums font-medium text-slate-900">
                      {a.bookingRef} · {a.date} {a.startTime}
                    </div>
                    <div className="text-xs text-[#526071] mt-0.5">{a.reasonForConsultation}</div>
                  </div>
                  <StatusText status={a.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
