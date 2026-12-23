import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, ShoppingBag } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import {
  isRequired,
  isValidEmail,
  isValidPassword,
  isValidPhone,
} from '../../utils/validators';
import { Button, Input } from '../../components/common';

interface RegisterErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
}

interface LocationState {
  from?: {
    pathname: string;
    search?: string;
    hash?: string;
  };
}

function resolvePostRegisterPath(role: 'CUSTOMER' | 'ADMIN', state: LocationState | null): string {
  const from = state?.from;
  const requestedTarget = from
    ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
    : null;
  if (
    requestedTarget &&
    requestedTarget !== '/login' &&
    requestedTarget !== '/register' &&
    (role === 'ADMIN' || !requestedTarget.startsWith('/admin'))
  ) {
    return requestedTarget;
  }
  return role === 'ADMIN' ? '/admin' : '/account';
}

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { register, isAuthenticated, user, clearAuthError } = useAuth();

  const state = (location.state as LocationState | null) ?? null;

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    clearAuthError();
  }, [clearAuthError]);

  useEffect(() => {
    if (isAuthenticated && user && !submitting) {
      navigate(resolvePostRegisterPath(user.role, state), { replace: true });
    }
  }, [isAuthenticated, user, submitting, state, navigate]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: RegisterErrors = {};

    if (!isRequired(fullName)) {
      nextErrors.fullName = 'Full name is required.';
    } else if (fullName.trim().length > 120) {
      nextErrors.fullName = 'Full name must not exceed 120 characters.';
    }

    if (!isRequired(email)) {
      nextErrors.email = 'Email address is required.';
    } else if (!isValidEmail(email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (phone.trim() && !isValidPhone(phone)) {
      nextErrors.phone = 'Please enter a valid phone number.';
    }

    if (!isRequired(password)) {
      nextErrors.password = 'Password is required.';
    } else if (!isValidPassword(password, 8)) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }

    if (!isRequired(confirmPassword)) {
      nextErrors.confirmPassword = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const session = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() ? phone.trim() : undefined,
      });

      if (session.token || IS_MOCK_MODE) {
        const from = state?.from;
        const target =
          from && !from.pathname.startsWith('/admin')
            ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
            : '/account';
        navigate(target, { replace: true });
      } else {
        navigate('/login', {
          replace: true,
          state: {
            from: state?.from,
            registeredMessage: 'Account created successfully. Please sign in.',
          },
        });
      }
    } catch (error) {
      const apiError = normalizeAxiosError(error);
      if (apiError.fieldErrors) {
        setErrors({
          fullName: apiError.fieldErrors.fullName,
          email: apiError.fieldErrors.email,
          phone: apiError.fieldErrors.phone,
          password: apiError.fieldErrors.password,
        });
      }
      setSubmitError(apiError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const passwordLongEnough = password.length >= 8;
  const passwordsMatch = Boolean(confirmPassword) && password === confirmPassword;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-13rem)] w-full max-w-[440px] flex-col justify-center px-4 py-10 sm:px-6 sm:py-12">
      <div className="w-full rounded-2xl border border-gray-200 bg-white p-8 shadow-sm sm:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4F46E5] text-white shadow-xs">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#111827] sm:text-[26px]">
            Create Account
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563]">
            Join ShopKart for faster checkout and order tracking
          </p>
        </div>

        {submitError && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-[13px] font-medium text-[#B91C1C]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <Input
            label="Full Name"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
            }}
            error={errors.fullName}
            placeholder="Elena Rostova"
            className="h-12 text-[15px]"
          />

          <Input
            label="Email Address"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            error={errors.email}
            placeholder="elena@example.com"
            className="h-12 text-[15px]"
          />

          <Input
            label="Phone Number (Optional)"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
            }}
            error={errors.phone}
            placeholder="+91 98765 43210"
            className="h-12 text-[15px]"
          />

          <div>
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              error={errors.password}
              placeholder="Minimum 8 characters"
              className="h-12 text-[15px]"
              rightAdornment={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-[#4B5563] transition-colors hover:bg-gray-100 hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
                >
                  {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              }
            />
            {password.length > 0 && (
              <p
                className={`mt-1.5 text-xs font-medium ${
                  passwordLongEnough ? 'text-[#15803D]' : 'text-[#4B5563]'
                }`}
              >
                {passwordLongEnough ? '✓ At least 8 characters' : '• Use at least 8 characters'}
              </p>
            )}
          </div>

          <div>
            <Input
              label="Confirm Password"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errors.confirmPassword) {
                  setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
              }}
              error={errors.confirmPassword}
              placeholder="Re-enter password"
              className="h-12 text-[15px]"
              rightAdornment={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide confirmation field' : 'Show confirmation field'}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-[#4B5563] transition-colors hover:bg-gray-100 hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-[18px] w-[18px]" />
                  ) : (
                    <Eye className="h-[18px] w-[18px]" />
                  )}
                </button>
              }
            />
            {confirmPassword.length > 0 && password === confirmPassword && (
              <p className="mt-1.5 text-xs font-medium text-[#15803D]">
                {passwordsMatch ? '✓ Passwords match' : ''}
              </p>
            )}
          </div>

          <div className="pt-1">
            <Button type="submit" size="lg" fullWidth isLoading={submitting}>
              Create Account
            </Button>
          </div>
        </form>

        <p className="mt-6 text-center text-sm text-[#4B5563]">
          Already have an account?{' '}
          <Link
            to="/login"
            state={state?.from ? { from: state.from } : undefined}
            className="font-semibold text-[#4338CA] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
