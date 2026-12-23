import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Settings,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { api, isApiConfigured } from '../lib/api';
import { isValidBtId, normalizeBtId } from '../lib/utils';
import type { AdminItem } from '../types';
import { Wordmark } from './Wordmark';

interface LoginViewProps {
  mode: 'student' | 'admin';
  pendingItemId: string | null;
  offline: boolean;
  onModeChange: (mode: 'student' | 'admin') => void;
  onStudentLogin: (studentId: string) => void;
  onAdminLogin: (adminKey: string, items: AdminItem[]) => void;
}

export function LoginView({
  mode,
  pendingItemId,
  offline,
  onModeChange,
  onStudentLogin,
  onAdminLogin,
}: LoginViewProps) {
  const apiReady = isApiConfigured();

  const [btId, setBtId] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);

  useEffect(() => {
    setError('');
  }, [mode]);

  const handleStudentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const normalized = normalizeBtId(btId);
    if (!normalized) {
      setError('Please enter your BT ID (for example, 24BT0076).');
      return;
    }
    if (!isValidBtId(normalized)) {
      setError('Enter a valid BT ID starting with 24BT, 25BT, or 26BT followed by 3 or 4 digits (not all zeros).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.login(normalized);
      if (!res.ok) {
        setError(res.error || 'Could not sign in. Please try again.');
        return;
      }

      if (res.isAdmin) {
        onModeChange('admin');
        setAdminPassword('');
        return;
      }

      onStudentLogin(normalized);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSigningInAsAdmin = async () => {
    setError('');
    setCheckingAdmin(true);
    try {
      const res = await api.login('ADMIN');
      if (!res.ok) {
        setError(res.error || 'Admin sign-in is unavailable right now.');
        return;
      }
      onModeChange('admin');
      setAdminPassword('');
    } finally {
      setCheckingAdmin(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const key = adminPassword.trim();
    if (!key) {
      setError('Please enter the admin password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.adminList(key);
      if (!res.ok) {
        setError(res.error || 'Invalid admin password. Please try again.');
        return;
      }
      setAdminPassword('');
      onAdminLogin(key, res.items ?? []);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#F6F7FA] flex flex-col">
      <div className="relative overflow-hidden bg-gradient-to-br from-[#4A6B8A] via-[#41617F] to-[#34506B] text-white px-5 pt-10 pb-20 sm:pt-14 sm:pb-24 rounded-b-[32px] sm:rounded-b-[44px] shadow-[var(--shadow-card)]">
        <div className="max-w-md mx-auto text-center">
          <div className="inline-flex flex-col items-center">
            <Wordmark tone="light" size="lg" />
            <span className="mt-2 text-xs font-medium tracking-wide text-white/80">
              Campus Lost &amp; Found
            </span>
          </div>
          <p className="mt-4 text-sm sm:text-[15px] text-white/88 leading-relaxed max-w-xs mx-auto">
            {mode === 'admin'
              ? 'Sign in with your administrator password to review reports and manage listings.'
              : 'Report misplaced items, browse what was found on campus, and reunite things quickly.'}
          </p>
        </div>
      </div>

      <main className="flex-1 w-full max-w-md mx-auto px-4 -mt-12 pb-10 relative z-10">
        {!apiReady ? (
          <section className="glass-modal rounded-[24px] p-6 shadow-[var(--shadow-card)] border border-white/80">
            <div className="w-12 h-12 rounded-2xl bg-[#FEF6E7] text-[#A15C07] flex items-center justify-center mb-4">
              <Settings className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-semibold text-[#1E293B]">Setup required</h1>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              The backend API URL is not configured yet. Set{' '}
              <code className="px-1.5 py-0.5 rounded bg-[#EEF1F5] text-[#1E293B] text-xs font-medium">
                VITE_API_URL
              </code>{' '}
              to your deployed Google Apps Script web app URL and redeploy or restart the app.
            </p>
            <div className="mt-4 rounded-2xl bg-[#F6F7FA] p-4 text-xs text-[#475569] space-y-1.5">
              <p className="font-semibold text-[#1E293B]">Quick steps:</p>
              <p>1. Copy <code className="font-medium">.env.example</code> to <code className="font-medium">.env</code> for local use.</p>
              <p>2. Paste your Google Apps Script URL after <code className="font-medium">VITE_API_URL=</code>.</p>
              <p>3. On Vercel, add <code className="font-medium">VITE_API_URL</code> under Project Settings &gt; Environment Variables.</p>
            </div>
          </section>
        ) : (
          <section className="glass-modal rounded-[24px] p-6 sm:p-7 shadow-[var(--shadow-card)] border border-white/80">
            {offline && (
              <div className="mb-4 flex items-center gap-2.5 rounded-2xl bg-[#FEF6E7] text-[#A15C07] px-3.5 py-2.5 text-xs font-medium">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>You are offline. Reconnect to sign in.</span>
              </div>
            )}

            {pendingItemId && mode === 'student' && (
              <div className="mb-4 rounded-2xl bg-[#EAF0F6] text-[#3B5670] px-3.5 py-2.5 text-xs font-medium leading-relaxed">
                Sign in with your BT ID to view the shared item.
              </div>
            )}

            {mode === 'student' ? (
              <form onSubmit={handleStudentSubmit} noValidate className="space-y-5">
                <div>
                  <h1 className="text-xl font-semibold text-[#1E293B]">Student sign in</h1>
                  <p className="mt-1 text-sm text-[#64748B]">
                    Enter your BT ID to continue.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="bt-id-input"
                    className="block text-sm font-medium text-[#1E293B] mb-2"
                  >
                    BT ID
                  </label>
                  <input
                    id="bt-id-input"
                    type="text"
                    inputMode="text"
                    autoComplete="username"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder="e.g. 24BT0076"
                    value={btId}
                    onChange={(e) => {
                      setBtId(e.target.value);
                      if (error) setError('');
                    }}
                    disabled={submitting || checkingAdmin}
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-[#1E293B] placeholder:text-[#94A3B8] text-[15px] font-medium tracking-wide focus:bg-white focus:border-[#4A6B8A] transition-colors disabled:opacity-60"
                  />
                  <p className="mt-2 text-xs text-[#64748B]">
                    Accepts 24BT, 25BT, or 26BT followed by 3 or 4 digits.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-2xl bg-[#FEF3F2] text-[#B42318] px-3.5 py-3 text-sm leading-snug"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || checkingAdmin || offline}
                  className="w-full min-h-[48px] rounded-2xl bg-[#4A6B8A] hover:bg-[#3B5670] text-white font-semibold text-[15px] shadow-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Signing in...' : 'Continue'}
                </button>

                <div className="pt-2 border-t border-[#E6EBF1] text-center">
                  <button
                    type="button"
                    onClick={handleSigningInAsAdmin}
                    disabled={submitting || checkingAdmin || offline}
                    className="min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-[#4A6B8A] hover:text-[#3B5670] hover:underline transition-colors disabled:opacity-60"
                  >
                    {checkingAdmin ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    Signing in as admin?
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAdminSubmit} noValidate className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#EAF0F6] text-[#4A6B8A] flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h1 className="text-xl font-semibold text-[#1E293B]">Admin access</h1>
                    <p className="text-xs text-[#64748B]">
                      Password stays in memory for this session only.
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password-input"
                    className="block text-sm font-medium text-[#1E293B] mb-2"
                  >
                    Admin password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter password"
                      value={adminPassword}
                      onChange={(e) => {
                        setAdminPassword(e.target.value);
                        if (error) setError('');
                      }}
                      disabled={submitting}
                      className="w-full min-h-[48px] pl-4 pr-12 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-[#1E293B] placeholder:text-[#94A3B8] text-[15px] focus:bg-white focus:border-[#4A6B8A] transition-colors disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#1E293B] transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-2xl bg-[#FEF3F2] text-[#B42318] px-3.5 py-3 text-sm leading-snug"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || offline}
                  className="w-full min-h-[48px] rounded-2xl bg-[#4A6B8A] hover:bg-[#3B5670] text-white font-semibold text-[15px] shadow-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Verifying...' : 'Open Admin Panel'}
                </button>

                <div className="pt-2 border-t border-[#E6EBF1] text-center">
                  <button
                    type="button"
                    onClick={() => onModeChange('student')}
                    disabled={submitting}
                    className="min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#1E293B] transition-colors disabled:opacity-60"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to student login
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
