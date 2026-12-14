import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Eye, RefreshCw } from 'lucide-react';
import { Customer, CustomerStatus } from '../../types';
import { useStoreData } from '../../hooks/useStoreData';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { adminService } from '../../services/adminService';
import { formatCurrency, formatDate } from '../../utils/formatters';
import {
  BadgeTone,
  Button,
  DataTable,
  DataTableColumn,
  LoadingSpinner,
  SearchBar,
  StatusBadge,
} from '../../components/common';
import { CustomerDetailsModal } from '../../components/admin/CustomerDetailsModal';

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

export const AdminCustomersPage: React.FC = () => {
  const { customers: mockCustomers } = useStoreData();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CustomerStatus>('ALL');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [liveCustomers, setLiveCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(!IS_MOCK_MODE);
  const [error, setError] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    if (IS_MOCK_MODE) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const users = await adminService.getUsers();
      setLiveCustomers(users.filter((u) => u.role !== 'ADMIN'));
    } catch (err) {
      setError(normalizeAxiosError(err).message);
      setLiveCustomers([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const customers = IS_MOCK_MODE ? mockCustomers : liveCustomers;

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.address.city.toLowerCase().includes(q)
      );
    });
  }, [customers, search, statusFilter]);

  const columns: DataTableColumn<Customer>[] = [
    {
      key: 'name',
      header: 'Customer',
      render: (customer) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-xs font-bold text-[#4F46E5]">
            {customer.name
              .split(' ')
              .map((n) => n[0])
              .join('')
              .slice(0, 2)}
          </div>
          <div>
            <p className="font-semibold text-[#111827]">{customer.name}</p>
            <p className="text-xs text-[#6B7280]">{customer.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (customer) => (
        <span className="text-sm text-[#6B7280]">
          {customer.address.city
            ? `${customer.address.city}, ${customer.address.state}`
            : 'Not provided'}
        </span>
      ),
    },
    {
      key: 'orders',
      header: 'Orders',
      align: 'center',
      render: (customer) => (
        <span className="font-semibold text-[#111827]">{customer.totalOrders}</span>
      ),
    },
    {
      key: 'spent',
      header: 'Total Spent',
      align: 'right',
      render: (customer) => (
        <span className="font-semibold text-[#111827]">
          {formatCurrency(customer.totalSpent)}
        </span>
      ),
    },
    {
      key: 'joined',
      header: 'Joined',
      render: (customer) => (
        <span className="text-sm text-[#6B7280]">{formatDate(customer.joinedAt)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (customer) => (
        <StatusBadge
          label={customer.status}
          tone={getCustomerStatusTone(customer.status)}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Details',
      align: 'right',
      render: (customer) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSelectedCustomer(customer)}
          leftIcon={<Eye className="h-3.5 w-3.5" />}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#111827]">Customer Management</h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            {IS_MOCK_MODE
              ? 'Browse mock customer profiles and order summaries'
              : `${customers.length} registered customer accounts`}
          </p>
        </div>
        {!IS_MOCK_MODE && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadCustomers()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </span>
          <Button variant="outline" size="sm" onClick={() => void loadCustomers()}>
            Retry
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
        <div className="min-w-60 flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by name, email, or city..."
            compact
          />
        </div>
        <select
          aria-label="Filter by customer status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | CustomerStatus)}
          className="h-10 rounded-xl border border-gray-300 bg-white px-3.5 text-sm text-[#1F2937] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-100"
        >
          <option value="ALL">All Customers</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {isLoading ? (
        <div className="py-12">
          <LoadingSpinner label="Loading customers..." />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filteredCustomers}
          rowKey={(row) => row.id}
          emptyMessage="No customers match your search."
        />
      )}

      <CustomerDetailsModal
        customer={selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
      />
    </div>
  );
};
