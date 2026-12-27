import React, { useEffect, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, ShieldCheck, Stethoscope, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import type { DemoAccount } from '../types';

const HERO_LOBBY_SRC = '/src/assets/images/clinic_hero_lobby_1798123526658.jpg';

export function AuthPage({ onNotify }: { onNotify: (type: 'success' | 'error' | 'info', msg: string) => void }) {
  const { login, register, loginDemo } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [loading, setLoading] = useState(false);

  // Login form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register form
  const [clinicName, setClinicName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('Pakistan');

  // Forgot form
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  useEffect(() => {
    apiRequest<{ accounts: DemoAccount[] }>('/api/auth/demo-accounts')
      .then((res) => setDemoAccounts(res.accounts))
      .catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      onNotify('success', 'Signed in to your clinic workspace.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword.length < 8) {
      onNotify('error', 'Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      await register({
        clinicName,
        ownerName,
        email: regEmail,
        password: regPassword,
        phone,
        city,
        country,
      });
      onNotify('success', 'Clinic registered. Complete your setup wizard to go live.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail }),
      });
      setForgotSent(true);
      onNotify('info', 'Reset instructions queued if an account exists.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoClick = async (id: string) => {
    setLoading(true);
    try {
      await loginDemo(id);
      onNotify('success', 'Opened scoped demo workspace.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setLoading(false);
    }
  };

  const roleIcon = (role: string) => {
    if (role === 'super_admin') return <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />;
    if (role === 'doctor') return <Stethoscope className="w-4 h-4 text-[#0F766E] shrink-0" />;
    if (role === 'receptionist') return <UserCheck className="w-4 h-4 text-[#0F766E] shrink-0" />;
    return <Building2 className="w-4 h-4 text-[#0F766E] shrink-0" />;
  };

  const roleLabel = (role: string) => {
    if (role === 'super_admin') return 'Super Admin';
    if (role === 'clinic_owner') return 'Clinic Owner';
    if (role === 'receptionist') return 'Receptionist';
    return 'Doctor';
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F7F9FB]">
      {/* Left architectural clinic visual */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-slate-900">
        <img
          src={HERO_LOBBY_SRC}
          alt="Modern outpatient clinic reception lobby"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/20" />
        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div>
            <span className="text-lg font-bold tracking-tight font-display">AI Clinic Management System</span>
          </div>
          <div className="max-w-xl">
            <h1 className="text-4xl font-semibold leading-tight tracking-tight [text-wrap:balance]">
              Intelligent clinic reception, scheduling, and recovery in one workspace.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-200 max-w-md">
              Multi-tenant SaaS operations for independent clinics, multi-doctor practices, and multi-branch healthcare groups — with automated WhatsApp reception, smart waitlist recovery, and real-time calendar safeguards.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-6 pt-6 border-t border-white/20 text-xs text-slate-200">
              <div>
                <div className="font-semibold text-white">Tenant Isolated</div>
                <div className="mt-0.5 text-slate-300">Scoped clinic & staff access</div>
              </div>
              <div>
                <div className="font-semibold text-white">Atomic Booking</div>
                <div className="mt-0.5 text-slate-300">Prevents double-bookings</div>
              </div>
              <div>
                <div className="font-semibold text-white">Trilingual AI</div>
                <div className="mt-0.5 text-slate-300">English, Urdu & Roman Urdu</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right auth + demo launcher */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <span className="text-lg font-bold tracking-tight text-slate-900 font-display">AI Clinic Management System</span>
          </div>

          {/* Mode tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-[#526071] hover:text-slate-900'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-[#526071] hover:text-slate-900'
              }`}
            >
              Register clinic
            </button>
          </div>

          <div className="bg-white border border-[#E5E9F0] rounded-xl p-6">
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Welcome back</h2>
                  <p className="text-xs text-[#526071] mt-1">Sign in with your clinic account credentials.</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@yourclinic.com"
                    className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setForgotSent(false);
                      }}
                      className="text-xs text-[#0F766E] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-md transition-colors"
                >
                  {loading ? 'Signing in...' : 'Sign in'}
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Create your clinic workspace</h2>
                  <p className="text-xs text-[#526071] mt-1">Starts a new isolated tenant and opens the setup wizard.</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Clinic name</label>
                  <input
                    type="text"
                    required
                    value={clinicName}
                    onChange={(e) => setClinicName(e.target.value)}
                    placeholder="Shifa Family Clinic"
                    className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Owner full name</label>
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Dr. Amina Raza"
                      className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Phone number</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+92 300 0000000"
                      className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Work email</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="admin@shifaclinic.com"
                    className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password (8+ characters)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Lahore"
                      className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Country</label>
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="Pakistan"
                      className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-md transition-colors"
                >
                  {loading ? 'Creating workspace...' : 'Create clinic & start setup'}
                </button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgot} className="space-y-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Reset password</h2>
                  <p className="text-xs text-[#526071] mt-1">We will queue a password reset token for your email address.</p>
                </div>
                {forgotSent ? (
                  <div className="flex items-start gap-2 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md p-3">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>If that email matches a registered account, reset instructions have been queued.</span>
                  </div>
                ) : (
                  <>
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="you@yourclinic.com"
                      className="w-full rounded-md border border-[#E5E9F0] px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md"
                    >
                      Send reset request
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-xs text-[#526071] hover:text-slate-900"
                >
                  Back to sign in
                </button>
              </form>
            )}
          </div>

          {/* Demo role switcher */}
          {demoAccounts.length > 0 && (
            <div className="pt-2">
              <div className="text-xs font-medium text-[#526071] mb-2.5">
                Explore seeded demo workspaces (isolated tenants & roles)
              </div>
              <div className="grid grid-cols-1 gap-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={loading}
                    onClick={() => void handleDemoClick(acc.id)}
                    className="flex items-center justify-between gap-3 w-full px-3.5 py-2.5 bg-white border border-[#E5E9F0] hover:border-[#0F766E] rounded-lg text-left transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {roleIcon(acc.role)}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {acc.name} · {roleLabel(acc.role)}
                        </div>
                        <div className="text-[11px] text-[#526071] truncate">{acc.clinicName}</div>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0F766E] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
