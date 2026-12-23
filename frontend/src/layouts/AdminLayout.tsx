import React, { useContext, useId, useRef, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { ExternalLink, LogOut, Menu } from 'lucide-react';
import { AuthContext } from '../contexts/AuthContext';
import { IS_MOCK_MODE } from '../services/apiClient';
import { Sidebar } from '../components/common';

export const AdminLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const auth = useContext(AuthContext);
  const sidebarId = useId();
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  return (
    <div className="flex min-h-screen bg-[#F9FAFB] text-[#1F2937]">
      <Sidebar
        id={sidebarId}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        returnFocusRef={menuButtonRef}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 sm:px-6 lg:px-8 md:h-[72px]">
          <div className="flex min-w-0 items-center gap-3">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              aria-expanded={sidebarOpen}
              aria-controls={sidebarId}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#1F2937] hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-[#111827] sm:text-lg">
                ShopKart Management Console
              </p>
              <p className="hidden truncate text-xs text-[#4B5563] sm:block">
                {IS_MOCK_MODE
                  ? 'Demo Workspace (Local Mock State)'
                  : 'Connected to Live Spring Boot REST API'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span
              className={`hidden rounded-full px-3 py-1 text-xs font-semibold ring-1 sm:inline-flex ${
                IS_MOCK_MODE
                  ? 'bg-[#FFFBEB] text-[#B45309] ring-[#B45309]/20'
                  : 'bg-[#F0FDF4] text-[#15803D] ring-[#15803D]/20'
              }`}
            >
              {IS_MOCK_MODE ? 'Mock Data Mode' : 'Live API Mode'}
            </span>
            {auth?.user && (
              <span className="hidden max-w-[160px] truncate text-xs font-medium text-[#4B5563] md:inline">
                {auth.user.email}
              </span>
            )}
            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#111827] transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            >
              <span className="hidden sm:inline">View Store</span>
              <span className="sm:hidden">Store</span>
              <ExternalLink className="h-4 w-4 text-[#4F46E5]" />
            </Link>
            {auth?.isAuthenticated && (
              <button
                type="button"
                onClick={auth.logout}
                aria-label="Sign out"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-gray-200 bg-white text-[#4B5563] transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
