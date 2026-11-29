import React, { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  AlertCircle,
  Loader2,
  KeyRound,
} from 'lucide-react';
import { PhotoEzLogo } from './PhotoEzLogo';
import { TenantOverview, UserAccount } from '../../shared/types';

interface AuthScreenProps {
  initialMode?: 'login' | 'register';
  onSuccess: (data: {
    token: string;
    user: Omit<UserAccount, 'passwordHash'>;
    overview: TenantOverview | null;
  }) => void;
  onBack: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  initialMode = 'login',
  onSuccess,
  onBack,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const serverBase = window.location.port === '5173' ? 'http://localhost:4000' : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { email, password, name, businessName };

      const res = await fetch(`${serverBase}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Autentikasi gagal');
      }
      localStorage.setItem('photoez_token', data.token);
      onSuccess({ token: data.token, user: data.user, overview: data.overview || null });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setError('Server tidak merespons (timeout 10 detik). Pastikan server backend terbaru sedang berjalan.');
      } else {
        setError(err?.message || 'Terjadi kesalahan saat menghubungi server');
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const fillDemo = (role: 'superadmin' | 'tenant') => {
    setMode('login');
    setError(null);
    if (role === 'superadmin') {
      setEmail('owner@photoez.id');
      setPassword('admin123');
    } else {
      setEmail('demo@photoez.id');
      setPassword('demo123');
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 relative overflow-y-auto"
      style={{
        background:
          'linear-gradient(135deg, #EAF8F1 0%, #F4FAF8 45%, #E7F0FC 100%)',
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {/* Back to Landing Link */}
      <button
        type="button"
        onClick={onBack}
        className="absolute top-5 left-5 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/80 hover:bg-white text-xs font-semibold text-[#475569] hover:text-[#17212B] shadow-sm border border-[#E8EDF1] transition-all cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Kembali ke Beranda</span>
      </button>

      {/* Top Floating Brand Pill (Invenza Style) */}
      <div className="mb-6 bg-white rounded-2xl shadow-md shadow-emerald-900/5 border border-[#E8EDF1] px-5 py-3 flex items-center justify-center">
        <PhotoEzLogo variant="dark" size="md" showTagline />
      </div>

      {/* Main White Login / Register Card */}
      <div className="w-full max-w-[420px] bg-white rounded-2xl shadow-xl shadow-slate-900/5 border border-[#E8EDF1] overflow-hidden">
        {/* Top Accent Line */}
        <div className="h-1 w-full bg-gradient-to-r from-[#22B573] via-[#10B981] to-[#3B82F6]" />

        <div className="p-7 sm:p-8">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
              {mode === 'login' ? 'Welcome back!' : 'Create account'}
            </h1>
            <p className="text-xs text-[#6B7280] mt-1.5">
              {mode === 'login'
                ? 'Sign in to your PhotoEZ account.'
                : 'Daftar akun PhotoEZ untuk mendapatkan Trial 3 Hari.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Budi Santoso"
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#17212B] focus:outline-none focus:bg-white focus:border-[#22B573] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    Business / Studio Name
                  </label>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="PhotoEZ Studio Jakarta"
                    className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#17212B] focus:outline-none focus:bg-white focus:border-[#22B573] transition-colors"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@photoez.id"
                className="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#17212B] focus:outline-none focus:bg-white focus:border-[#22B573] transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#334155]">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => fillDemo('superadmin')}
                    className="text-[11px] font-semibold text-[#22B573] hover:text-[#15945A] cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-3.5 pr-10 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#17212B] focus:outline-none focus:bg-white focus:border-[#22B573] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'login' && (
              <label className="flex items-center gap-2 text-xs text-[#475569] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#22B573] cursor-pointer"
                />
                <span>Remember me for 30 days</span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#22B573] hover:bg-[#15945A] text-white font-bold text-sm shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : mode === 'login' ? (
                <LogIn className="w-4 h-4" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            </button>
          </form>

          {/* Toggle Login / Register Link */}
          <div className="mt-6 text-center text-xs text-[#6B7280]">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className="font-bold text-[#22B573] hover:text-[#15945A] cursor-pointer"
                >
                  Create account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="font-bold text-[#22B573] hover:text-[#15945A] cursor-pointer"
                >
                  Sign In
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Floating Demo Credentials Box (Invenza Style) */}
      <div className="mt-5 w-full max-w-[420px] rounded-xl bg-[#E6F6EE]/90 border border-[#22B573]/25 px-5 py-3.5 text-center shadow-sm">
        <div className="text-[11px] font-bold text-[#15945A] flex items-center justify-center gap-1.5 mb-2">
          <KeyRound className="w-3.5 h-3.5" />
          <span>Demo Credentials (Klik untuk isi otomatis)</span>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 text-[11px] text-[#334155]">
          <button
            type="button"
            onClick={() => fillDemo('superadmin')}
            className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-[#22B573]/20 transition-all cursor-pointer"
          >
            Owner: <b>owner@photoez.id</b> / <b>admin123</b>
          </button>
          <button
            type="button"
            onClick={() => fillDemo('tenant')}
            className="px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-[#22B573]/20 transition-all cursor-pointer"
          >
            Tenant: <b>demo@photoez.id</b> / <b>demo123</b>
          </button>
        </div>
      </div>
    </div>
  );
};
