import React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { Customer } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { BadgeTone, Button, Modal, StatusBadge } from '../common';

export interface CustomerDetailsModalProps {
  customer: Customer | null;
  onClose: () => void;
}

function getCustomerStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'SUSPENDED':
      return 'error';
    case 'INACTIVE':
    default:
      return 'neutral';
  }
}

export const CustomerDetailsModal: React.FC<CustomerDetailsModalProps> = ({
  customer,
  onClose,
}) => {
  if (!customer) return null;

  const hasAddress = Boolean(
    customer.address.street || customer.address.city || customer.address.country
  );

  return (
    <Modal
      isOpen={Boolean(customer)}
      onClose={onClose}
      title={customer.name}
      description={`Customer ID: #${customer.id}`}
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-xl bg-[#F9FAFB] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#4F46E5] text-base font-bold text-white">
              {customer.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </div>
            <div>
              <p className="font-semibold text-[#111827]">{customer.name}</p>
              <p className="text-xs text-[#6B7280]">Joined {formatDate(customer.joinedAt)}</p>
            </div>
          </div>
          <StatusBadge
            label={customer.status}
            tone={getCustomerStatusTone(customer.status)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-gray-200 p-3.5">
            <p className="text-xs text-[#6B7280]">Total Orders</p>
            <p className="mt-1 text-xl font-bold text-[#111827]">{customer.totalOrders}</p>
          </div>
          <div className="rounded-xl border border-gray-200 p-3.5">
            <p className="text-xs text-[#6B7280]">Lifetime Spend</p>
            <p className="mt-1 text-xl font-bold text-[#111827]">
              {formatCurrency(customer.totalSpent)}
            </p>
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border border-gray-200 p-4 text-sm text-[#1F2937]">
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-[#4F46E5]" />
            <span>{customer.email}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Phone className="h-4 w-4 text-[#4F46E5]" />
            <span>{customer.phone || 'Not provided'}</span>
          </div>
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]" />
            <span>
              {hasAddress
                ? `${customer.address.street}, ${customer.address.city}, ${customer.address.state} ${customer.address.postalCode}, ${customer.address.country}`
                : 'No saved address on file'}
            </span>
          </div>
        </div>

        <p className="text-xs text-[#6B7280]">
          Customer directory is read-only. Account suspension, deletion, or role changes are not exposed by the backend API.
        </p>
      </div>
    </Modal>
  );
};
