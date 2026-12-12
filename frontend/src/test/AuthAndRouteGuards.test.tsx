import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext, AuthContextValue } from '../contexts/AuthContext';
import { LoginPage } from '../pages/customer/LoginPage';
import { RegisterPage } from '../pages/customer/RegisterPage';
import { AdminRoute, ProtectedRoute } from '../components/common/RouteGuards';
import { ApiError } from '../services/apiClient';

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    isAuthenticated: false,
    isAdmin: false,
    isLoading: false,
    authError: null,
    sessionRestoreFailed: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    updateProfile: vi.fn(),
    retrySessionRestore: vi.fn(),
    clearAuthError: vi.fn(),
    ...overrides,
  };
}

describe('Login, Registration, and Route Authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates login fields and surfaces backend login error', async () => {
    const loginMock = vi
      .fn()
      .mockRejectedValueOnce(new ApiError({ status: 401, message: 'Invalid email or password' }));

    render(
      <AuthContext.Provider value={createAuthValue({ login: loginMock })}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(screen.getByText('Email address is required.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'user@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'WrongPass#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith('user@example.com', 'WrongPass#1');
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password');
    });
  });

  it('validates registration fields and sends fullName to register()', async () => {
    const registerMock = vi.fn().mockResolvedValue({
      token: 'tok',
      tokenType: 'Bearer',
      expiresInMs: 3600,
      user: { id: '10', name: 'New Buyer', email: 'buyer@example.com', role: 'CUSTOMER' },
    });

    render(
      <AuthContext.Provider value={createAuthValue({ register: registerMock })}>
        <MemoryRouter initialEntries={['/register']}>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/account" element={<div>Account Home</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'New Buyer' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'buyer@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'short' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'other' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(registerMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'StrongPass#2026' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), {
      target: { value: 'StrongPass#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(registerMock).toHaveBeenCalledWith({
        fullName: 'New Buyer',
        email: 'buyer@example.com',
        password: 'StrongPass#2026',
        phone: undefined,
      });
    });
  });

  it('redirects unauthenticated users and blocks CUSTOMER from AdminRoute', () => {
    const unauthRender = render(
      <AuthContext.Provider value={createAuthValue()}>
        <MemoryRouter initialEntries={['/checkout']}>
          <Routes>
            <Route path="/login" element={<div>Login Target</div>} />
            <Route
              path="/checkout"
              element={
                <ProtectedRoute>
                  <div>Checkout View</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );
    expect(screen.getByText('Login Target')).toBeInTheDocument();
    unauthRender.unmount();

    const customerUser = {
      id: '2',
      name: 'Aarav Mehta',
      email: 'aarav.mehta@example.com',
      role: 'CUSTOMER' as const,
    };

    const customerAdminRender = render(
      <AuthContext.Provider
        value={createAuthValue({ isAuthenticated: true, user: customerUser })}
      >
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <div>Admin Secret Console</div>
                </AdminRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );
    expect(screen.getByText('Access Denied')).toBeInTheDocument();
    expect(screen.queryByText('Admin Secret Console')).not.toBeInTheDocument();
    customerAdminRender.unmount();

    const adminUser = { ...customerUser, id: '1', role: 'ADMIN' as const };
    render(
      <AuthContext.Provider
        value={createAuthValue({ isAuthenticated: true, isAdmin: true, user: adminUser })}
      >
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <div>Admin Secret Console</div>
                </AdminRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );
    expect(screen.getByText('Admin Secret Console')).toBeInTheDocument();
  });
});
