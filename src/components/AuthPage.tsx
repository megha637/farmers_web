import { useEffect, useState, type FormEvent } from 'react';
import {
  ShoppingBag,
  Tractor,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { registerUser, signInDemoRole, signInUser } from '../lib/marketData';
import type { Profile, UserRole } from '../types/database';

interface AuthPageProps {
  initialRole?: UserRole;
  promptNotice?: string | null;
  onAuthSuccess: (profile: Profile) => void;
  onBackToMarketplace: () => void;
}

export function AuthPage({
  initialRole = 'buyer',
  promptNotice = null,
  onAuthSuccess,
  onBackToMarketplace,
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<UserRole>(initialRole);
  const [showPassword, setShowPassword] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (mode === 'register') {
      if (!fullName.trim()) {
        setError('Please enter your full name.');
        return;
      }
      const cleanPhone = phone.replace(/\D/g, '');
      if (cleanPhone.length < 10) {
        setError('Please enter a valid 10-digit phone number.');
        return;
      }
      if (!village.trim() || !district.trim() || !stateName.trim()) {
        setError('Please enter your village, district, and state.');
        return;
      }
      if (!/^\d{6}$/.test(pincode.trim())) {
        setError('Please enter a valid 6-digit PIN code.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }

      setLoading(true);
      try {
        const result = await registerUser({
          email,
          password,
          full_name: fullName,
          role,
          phone,
          village,
          district,
          state: stateName,
          pincode,
        });

        if (result.confirmationRequired) {
          setInfoMessage(
            'Account created. Please check your email to confirm your address, then sign in.'
          );
          setMode('login');
        } else if (result.profile) {
          onAuthSuccess(result.profile);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to complete registration.';
        setError(message);
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const profile = await signInUser({ email, password });
      onAuthSuccess(profile);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign in failed.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoSignIn = async (demoRole: UserRole) => {
    setLoading(true);
    setError(null);
    try {
      const profile = await signInDemoRole(demoRole);
      onAuthSuccess(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setLoading(false);
    }
  };

  const showQuickAccess = !isSupabaseConfigured();

  return (
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-10 space-y-6">
      <div>
        <button
          type="button"
          onClick={onBackToMarketplace}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4C5B50] hover:text-[#18221B]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Marketplace</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Editorial Farmland Panel */}
        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden min-h-[260px] lg:min-h-[600px] border border-[#D4DDD0]">
          <img
            src="/src/assets/images/auth_farmland_morning_1797181440274.jpg"
            alt="Terraced green farmland in morning sunlight"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F1B13]/90 via-[#0F1B13]/45 to-[#0F1B13]/20" />

          <div className="relative z-10 h-full flex flex-col justify-end p-6 sm:p-8 text-white space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#B7DEC4]">
              Direct Village-to-Home Harvest Exchange
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight [text-wrap:balance]">
              Fresh crops directly from farmers in your PIN code
            </h1>
            <p className="text-sm text-[#E2EAE3] leading-relaxed max-w-md">
              Farmers list daily harvest quantities with live camera photos, AI quality grading, and flexible discounts. Buyers discover nearby produce and choose pickup or farmer delivery.
            </p>
            <div className="pt-3 border-t border-white/20 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#D3E2D5]">
              <span>Zero Middlemen</span>
              <span aria-hidden="true">·</span>
              <span>PIN Code Matching</span>
              <span aria-hidden="true">·</span>
              <span>₹10/km Transparent Delivery</span>
            </div>
          </div>
        </div>

        {/* Auth Form Column */}
        <div className="lg:col-span-7 bg-white border border-[#DCE3D8] rounded-2xl p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="max-w-xl w-full mx-auto space-y-6">
            <div className="border-b border-[#E7ECE4] pb-4">
              <h2 className="font-display text-2xl font-bold text-[#18221B]">
                {mode === 'login' ? 'Sign in to your account' : 'Create your market account'}
              </h2>
              <p className="text-sm text-[#526056] mt-1">
                {mode === 'login'
                  ? 'Access your Farmer Dashboard or Buyer Orders.'
                  : 'Register as a Farmer to sell crops or as a Buyer to order local produce.'}
              </p>
            </div>

            {promptNotice && (
              <div className="p-3.5 rounded-lg bg-[#FEF5E6] border border-[#F2D5A7] text-sm text-[#8A4B08]">
                {promptNotice}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFF3EC] rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2 px-3 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-[#18221B] shadow-sm'
                    : 'text-[#526056] hover:text-[#18221B]'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`py-2 px-3 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-[#18221B] shadow-sm'
                    : 'text-[#526056] hover:text-[#18221B]'
                }`}
              >
                Register
              </button>
            </div>

            {/* Role Selector */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#3B4A3F]">
                Select Account Role
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('buyer')}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-colors ${
                    role === 'buyer'
                      ? 'border-[#1B5E3A] bg-[#F2F8F4] text-[#18221B]'
                      : 'border-[#DCE3D8] bg-white text-[#4C5B50] hover:border-[#B6C4B1]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                      role === 'buyer'
                        ? 'bg-[#1B5E3A] text-white'
                        : 'bg-[#EFF3EC] text-[#4C5B50]'
                    }`}
                  >
                    <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#18221B]">
                      Buyer (User)
                    </div>
                    <div className="text-xs text-[#526056] truncate">
                      Browse nearby crops & order
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('farmer')}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-colors ${
                    role === 'farmer'
                      ? 'border-[#1B5E3A] bg-[#F2F8F4] text-[#18221B]'
                      : 'border-[#DCE3D8] bg-white text-[#4C5B50] hover:border-[#B6C4B1]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                      role === 'farmer'
                        ? 'bg-[#1B5E3A] text-white'
                        : 'bg-[#EFF3EC] text-[#4C5B50]'
                    }`}
                  >
                    <Tractor className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#18221B]">Farmer</div>
                    <div className="text-xs text-[#526056] truncate">
                      List crops, set discounts & deliver
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-[#FCEAEA] border border-[#F2C2C2] text-sm text-[#9B2226]"
              >
                {error}
              </div>
            )}

            {infoMessage && (
              <div
                role="status"
                className="p-3.5 rounded-lg bg-[#E8F5EC] border border-[#BBDDC6] text-sm text-[#155733]"
              >
                {infoMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-sm font-medium text-[#2A382E] mb-1.5"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Ramesh Kulkarni"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-phone"
                      className="block text-sm font-medium text-[#2A382E] mb-1.5"
                    >
                      Phone Number
                    </label>
                    <input
                      id="auth-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 9876543210"
                      className="w-full px-3.5 py-2.5 text-sm tabular-nums bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-sm font-medium text-[#2A382E] mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[#2A382E] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#526056] hover:text-[#18221B]"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {mode === 'register' && (
                <div className="pt-2 border-t border-[#EAEFEA] space-y-4">
                  <p className="text-xs font-semibold text-[#3B4A3F]">
                    Location Details (Used for PIN Code & Village Matching)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="auth-village"
                        className="block text-sm font-medium text-[#2A382E] mb-1.5"
                      >
                        Village Name
                      </label>
                      <input
                        id="auth-village"
                        type="text"
                        required
                        value={village}
                        onChange={(e) => setVillage(e.target.value)}
                        placeholder="e.g. Baramati"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-district"
                        className="block text-sm font-medium text-[#2A382E] mb-1.5"
                      >
                        District
                      </label>
                      <input
                        id="auth-district"
                        type="text"
                        required
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        placeholder="e.g. Pune"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-state"
                        className="block text-sm font-medium text-[#2A382E] mb-1.5"
                      >
                        State
                      </label>
                      <input
                        id="auth-state"
                        type="text"
                        required
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        placeholder="e.g. Maharashtra"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-pincode"
                        className="block text-sm font-medium text-[#2A382E] mb-1.5"
                      >
                        PIN Code
                      </label>
                      <input
                        id="auth-pincode"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={pincode}
                        onChange={(e) =>
                          setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="6-digit PIN (e.g. 413102)"
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAFBFA] border border-[#CFD8CB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3A]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-5 bg-[#1B5E3A] hover:bg-[#14472C] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <span>
                  {loading
                    ? mode === 'login'
                      ? 'Signing In...'
                      : 'Creating Account...'
                    : mode === 'login'
                      ? `Sign In as ${role === 'farmer' ? 'Farmer' : 'Buyer'}`
                      : `Register as ${role === 'farmer' ? 'Farmer' : 'Buyer'}`}
                </span>
                {!loading && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
              </button>
            </form>

            {showQuickAccess && (
              <div className="pt-4 border-t border-[#EAEFEA] space-y-2.5">
                <p className="text-xs text-[#526056]">
                  Or explore immediately with a sample local account:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleQuickDemoSignIn('buyer')}
                    className="py-2.5 px-3.5 border border-[#CFD8CB] bg-[#FAFBFA] hover:bg-[#EFF3EC] text-xs font-semibold text-[#18221B] rounded-lg transition-colors"
                  >
                    Continue as Buyer (Ananya)
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleQuickDemoSignIn('farmer')}
                    className="py-2.5 px-3.5 border border-[#CFD8CB] bg-[#FAFBFA] hover:bg-[#EFF3EC] text-xs font-semibold text-[#18221B] rounded-lg transition-colors"
                  >
                    Continue as Farmer (Ramesh)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
