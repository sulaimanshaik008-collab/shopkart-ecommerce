import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, ShoppingBag } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { normalizeAxiosError } from '../../services/apiClient';
import { isRequired, isValidEmail } from '../../utils/validators';
import { Button, Input } from '../../components/common';

interface LocationState {
  from?: {
    pathname: string;
    search?: string;
    hash?: string;
  };
  registeredMessage?: string;
}

function resolvePostLoginPath(role: 'CUSTOMER' | 'ADMIN', state: LocationState | null): string {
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

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated, user, authError, clearAuthError } = useAuth();

  const state = (location.state as LocationState | null) ?? null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    clearAuthError();
  }, [clearAuthError]);

  useEffect(() => {
    if (isAuthenticated && user && !submitting) {
      navigate(resolvePostLoginPath(user.role, state), { replace: true });
    }
  }, [isAuthenticated, user, submitting, state, navigate]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: { email?: string; password?: string } = {};

    if (!isRequired(email)) {
      nextErrors.email = 'Email address is required.';
    } else if (!isValidEmail(email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!isRequired(password)) {
      nextErrors.password = 'Password is required.';
    }

    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const loggedUser = await login(email, password);
      navigate(resolvePostLoginPath(loggedUser.role, state), { replace: true });
    } catch (error) {
      const apiError = normalizeAxiosError(error);
      setSubmitError(apiError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = submitError || authError;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-13rem)] w-full max-w-[440px] flex-col justify-center px-4 py-10 sm:px-6 sm:py-12">
      <div className="w-full rounded-2xl border border-gray-200 bg-white p-8 shadow-sm sm:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4F46E5] text-white shadow-xs">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#111827] sm:text-[26px]">
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#6B7280]">
            Sign in to manage your ShopKart orders and wishlist
          </p>
        </div>

        {state?.registeredMessage && !displayError && (
          <div
            role="status"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 p-3.5 text-[13px] font-medium text-[#16A34A]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{state.registeredMessage}</span>
          </div>
        )}

        {displayError && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[13px] font-medium text-[#DC2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{displayError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <Input
            label="Email Address"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            placeholder="you@example.com"
            className="h-12 text-[15px]"
          />

          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            placeholder="Enter password"
            className="h-12 text-[15px]"
            rightAdornment={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-gray-100 hover:text-[#111827]"
              >
                {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
              </button>
            }
          />

          <div className="pt-1">
            <Button type="submit" size="lg" fullWidth isLoading={submitting}>
              Sign In
            </Button>
          </div>
        </form>

        <p className="mt-6 text-center text-sm text-[#6B7280]">
          New to ShopKart?{' '}
          <Link
            to="/register"
            state={state?.from ? { from: state.from } : undefined}
            className="font-semibold text-[#4F46E5] hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
};
