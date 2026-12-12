import React from 'react';
import { Outlet } from 'react-router-dom';
import { Footer, Navbar } from '../components/common';

export const CustomerLayout: React.FC = () => {
  return (
    <div className="flex min-h-screen flex-col bg-[#F9FAFB] text-[#1F2937]">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};
