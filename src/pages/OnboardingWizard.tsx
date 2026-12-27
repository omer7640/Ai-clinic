import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import type { Clinic } from '../types';

export function OnboardingWizard({
  onComplete,
  onNotify,
}: {
  onComplete: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { clinic, setClinic } = useAuth();
  const [step, setStep] = useState(clinic?.onboardingStep || 1);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState(clinic?.name || '');
  const [description, setDescription] = useState(clinic?.description || '');
  const [address, setAddress] = useState(clinic?.address || '');
  const [city, setCity] = useState(clinic?.city || '');
  const [country, setCountry] = useState(clinic?.country || '');
  const [phone, setPhone] = useState(clinic?.phone || '');
  const [timezone, setTimezone] = useState(clinic?.timezone || 'Asia/Karachi');

  const [startHour, setStartHour] = useState(clinic?.workingHours.start || '09:00');
  const [endHour, setEndHour] = useState(clinic?.workingHours.end || '18:00');
  const [defaultDuration, setDefaultDuration] = useState(clinic?.policies.defaultAppointmentDuration || 30);
  const [cancelHours, setCancelHours] = useState(clinic?.policies.cancellationWindowHours || 4);

  const [doctorName, setDoctorName] = useState('');
  const [doctorSpec, setDoctorSpec] = useState('General Physician');
  const [doctorFee, setDoctorFee] = useState(3000);
  const [doctorAdded, setDoctorAdded] = useState(false);

  const steps = ['Clinic Profile', 'Hours & Policies', 'First Doctor', 'Integrations'];

  const saveStep = async (nextStep: number, markComplete = false) => {
    setSaving(true);
    try {
      const res = await apiRequest<{ clinic: Clinic }>('/api/clinics/current', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          description,
          address,
          city,
          country,
          phone,
          timezone,
          workingHours: { start: startHour, end: endHour },
          policies: {
            defaultAppointmentDuration: Number(defaultDuration),
            cancellationWindowHours: Number(cancelHours),
          },
          onboardingStep: nextStep,
          onboardingCompleted: markComplete,
        }),
      });
      setClinic(res.clinic);
      if (markComplete) {
        onNotify('success', 'Clinic setup completed. Welcome to your dashboard!');
        onComplete();
      } else {
        setStep(nextStep);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save setup progress.');
    } finally {
      setSaving(false);
    }
  };

  const addFirstDoctor = async () => {
    if (!doctorName.trim()) {
      onNotify('error', 'Enter a doctor name or skip to add doctors later.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/api/doctors', {
        method: 'POST',
        body: JSON.stringify({
          name: doctorName.trim(),
          specialization: doctorSpec.trim(),
          consultationFee: Number(doctorFee) || 2500,
          appointmentDuration: Number(defaultDuration) || 30,
          workingHours: { start: startHour, end: endHour },
        }),
      });
      setDoctorAdded(true);
      onNotify('success', `Added ${doctorName.trim()} to your clinic.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not add doctor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FB] py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <div className="text-xs font-medium text-[#0F766E]">Clinic Onboarding</div>
          <h1 className="text-2xl font-semibold text-slate-900 mt-1">Configure {clinic?.name}</h1>
          <p className="text-sm text-[#526071] mt-1">Complete these quick steps to launch your AI clinic workspace.</p>
        </div>

        {/* Progress indicator */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {steps.map((label, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step;
            return (
              <div key={label} className="space-y-1.5">
                <div className={`h-1.5 rounded-full ${done || active ? 'bg-[#0F766E]' : 'bg-slate-200'}`} />
                <div className={`text-xs truncate ${active ? 'font-semibold text-slate-900' : 'text-[#526071]'}`}>
                  {num}. {label}
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white border border-[#E5E9F0] rounded-xl p-6 space-y-5">
          {step === 1 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Clinic profile & contact</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Clinic name</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Short description</label>
                  <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Street address</label>
                  <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, suite, area" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Country</label>
                  <input value={country} onChange={(e) => setCountry(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Contact phone</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Time zone</label>
                  <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white">
                    <option value="Asia/Karachi">Asia/Karachi (PKT)</option>
                    <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                    <option value="Asia/Riyadh">Asia/Riyadh (AST)</option>
                    <option value="Europe/London">Europe/London (GMT/BST)</option>
                    <option value="America/New_York">America/New_York (EST/EDT)</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end pt-3 border-t border-[#E5E9F0]">
                <button disabled={saving} onClick={() => void saveStep(2)} className="px-5 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md">
                  Save & continue
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Working hours & booking policies</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Opening time</label>
                  <input type="time" value={startHour} onChange={(e) => setStartHour(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Closing time</label>
                  <input type="time" value={endHour} onChange={(e) => setEndHour(e.target.value)} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Default appointment duration (min)</label>
                  <select value={defaultDuration} onChange={(e) => setDefaultDuration(Number(e.target.value))} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm bg-white">
                    <option value={15}>15 minutes</option>
                    <option value={20}>20 minutes</option>
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Cancellation notice window (hours)</label>
                  <input type="number" min={1} max={72} value={cancelHours} onChange={(e) => setCancelHours(Number(e.target.value))} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
                </div>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E5E9F0]">
                <button onClick={() => setStep(1)} className="px-4 py-2 text-sm text-[#526071] hover:text-slate-900">Back</button>
                <button disabled={saving} onClick={() => void saveStep(3)} className="px-5 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md">
                  Save & continue
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Add your first doctor</h2>
              <p className="text-xs text-[#526071]">You can add more doctors, custom breaks, and branch assignments later in Doctors.</p>
              {doctorAdded ? (
                <div className="flex items-center gap-2 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md p-3">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{doctorName} has been added and scheduled.</span>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Doctor full name</label>
                    <input value={doctorName} onChange={(e) => setDoctorName(e.target.value)} placeholder="Dr. Tariq Mahmood" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Specialization</label>
                    <input value={doctorSpec} onChange={(e) => setDoctorSpec(e.target.value)} placeholder="General Physician" className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Consultation fee</label>
                    <input type="number" value={doctorFee} onChange={(e) => setDoctorFee(Number(e.target.value))} className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm font-mono tabular-nums" />
                  </div>
                  <div className="sm:col-span-2">
                    <button type="button" disabled={saving} onClick={() => void addFirstDoctor()} className="px-4 py-2 text-xs font-medium border border-[#0F766E] text-[#0F766E] hover:bg-[#F0FDFA] rounded-md">
                      Add doctor
                    </button>
                  </div>
                </div>
              )}
              <div className="flex justify-between pt-3 border-t border-[#E5E9F0]">
                <button onClick={() => setStep(2)} className="px-4 py-2 text-sm text-[#526071] hover:text-slate-900">Back</button>
                <button disabled={saving} onClick={() => void saveStep(4)} className="px-5 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md">
                  {doctorAdded ? 'Continue' : 'Skip & continue'}
                </button>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">External integrations (optional)</h2>
              <p className="text-sm text-[#526071]">
                You can connect WhatsApp Business Cloud API, individual Google Calendars, and n8n automation workflows anytime from the Integrations page. Until live credentials are configured, the platform runs safely in sandbox mode so you can test every workflow immediately.
              </p>
              <div className="divide-y divide-[#E5E9F0] border border-[#E5E9F0] rounded-lg">
                <div className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-slate-900">WhatsApp Business Cloud API</div>
                    <div className="text-xs text-[#526071]">Webhook verification & outbound reminder templates</div>
                  </div>
                  <span className="text-xs text-[#526071]">Configure later</span>
                </div>
                <div className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-slate-900">Google Calendar OAuth 2.0</div>
                    <div className="text-xs text-[#526071]">Per-doctor two-way busy sync & conflict repair queue</div>
                  </div>
                  <span className="text-xs text-[#526071]">Configure later</span>
                </div>
                <div className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-slate-900">n8n Scheduled Automations</div>
                    <div className="text-xs text-[#526071]">Exportable workflow JSONs for reminders & waitlist recovery</div>
                  </div>
                  <span className="text-xs text-[#526071]">Ready to export</span>
                </div>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E5E9F0]">
                <button onClick={() => setStep(3)} className="px-4 py-2 text-sm text-[#526071] hover:text-slate-900">Back</button>
                <button disabled={saving} onClick={() => void saveStep(4, true)} className="px-5 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md">
                  Finish & open dashboard
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
