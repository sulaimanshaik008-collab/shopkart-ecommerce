import React from 'react';

export type BadgeTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: 'bg-[#F0FDF4] text-[#15803D] ring-[#15803D]/20',
  warning: 'bg-[#FFFBEB] text-[#B45309] ring-[#B45309]/20',
  error: 'bg-[#FEF2F2] text-[#B91C1C] ring-[#B91C1C]/20',
  info: 'bg-[#EEF2FF] text-[#4338CA] ring-[#4338CA]/20',
  neutral: 'bg-[#F3F4F6] text-[#4B5563] ring-[#4B5563]/20',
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
