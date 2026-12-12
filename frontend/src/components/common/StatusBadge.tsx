import React from 'react';

export type BadgeTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: 'bg-green-50 text-[#16A34A] ring-green-600/20',
  warning: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  error: 'bg-red-50 text-[#DC2626] ring-red-600/20',
  info: 'bg-indigo-50 text-[#4F46E5] ring-indigo-600/20',
  neutral: 'bg-gray-100 text-[#6B7280] ring-gray-500/20',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ label, tone = 'neutral' }) => {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  );
};

export function getOrderStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'DELIVERED':
      return 'success';
    case 'SHIPPED':
    case 'PROCESSING':
      return 'info';
    case 'PENDING':
      return 'warning';
    case 'CANCELLED':
      return 'error';
    case 'REFUNDED':
      return 'neutral';
    default:
      return 'neutral';
  }
}

export function getStockStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'IN_STOCK':
      return 'success';
    case 'LOW_STOCK':
      return 'warning';
    case 'OUT_OF_STOCK':
      return 'error';
    default:
      return 'neutral';
  }
}

export function getWorkflowStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'APPROVED':
    case 'DELIVERED':
    case 'PROCESSED':
    case 'SENT':
    case 'CAPTURED':
      return 'success';
    case 'PENDING':
    case 'PROCESSING':
    case 'PACKED':
    case 'INITIATED':
    case 'SIMULATED':
    case 'AUTHORIZED':
      return 'warning';
    case 'SHIPPED':
    case 'IN_TRANSIT':
    case 'OUT_FOR_DELIVERY':
      return 'info';
    case 'REJECTED':
    case 'FAILED':
    case 'DELIVERY_FAILED':
    case 'CANCELLED':
    case 'RETURNED':
      return 'error';
    case 'SKIPPED_UNCONFIGURED':
    case 'REFUNDED':
    default:
      return 'neutral';
  }
}
