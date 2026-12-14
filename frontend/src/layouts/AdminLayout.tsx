import React, { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { ExternalLink, Menu } from 'lucide-react';
import { IS_MOCK_MODE } from '../services/apiClient';
import { Sidebar } from '../components/common';

export const AdminLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F9FAFB] text-[#1F2937]">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6 lg:px-8 md:h-[72px]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#1F2937] hover:bg-gray-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-[#111827] sm:text-lg">
                ShopKart Management Console
              </h1>
              <p className="hidden text-xs text-[#6B7280] sm:block">
                {IS_MOCK_MODE
                  ? 'Phase 1 Demo Workspace (Local Mock State)'
                  : 'Connected to Live Spring Boot REST API'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`hidden rounded-full px-3 py-1 text-xs font-semibold ring-1 sm:inline-flex ${
                IS_MOCK_MODE
                  ? 'bg-amber-50 text-amber-700 ring-amber-600/20'
                  : 'bg-green-50 text-[#16A34A] ring-green-600/20'
              }`}
            >
              {IS_MOCK_MODE ? 'Mock Data Mode' : 'Live API Mode'}
            </span>
            <Link
              to="/"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#111827] transition-colors hover:bg-gray-50"
            >
              <span>View Store</span>
              <ExternalLink className="h-4 w-4 text-[#4F46E5]" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
