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
  Pagination,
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
  const [sortKey, setSortKey] = useState<'name' | 'orders' | 'spent' | ''>('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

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
    const list = customers.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.address.city.toLowerCase().includes(q)
      );
    });

    if (!sortKey) return list;
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortKey === 'orders') {
        cmp = a.totalOrders - b.totalOrders;
      } else if (sortKey === 'spent') {
        cmp = a.totalSpent - b.totalSpent;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [customers, search, sortDirection, sortKey, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedCustomers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCustomers.slice(start, start + PAGE_SIZE);
  }, [filteredCustomers, safePage]);

  const handleSort = (key: string) => {
    if (key !== 'name' && key !== 'orders' && key !== 'spent') return;
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection(key === 'name' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const columns: DataTableColumn<Customer>[] = [
    {
      key: 'name',
      header: 'Customer',
      sortable: true,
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
            <p className="text-xs text-[#4B5563]">{customer.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (customer) => (
        <span className="text-sm text-[#4B5563]">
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
      sortable: true,
      render: (customer) => (
        <span className="font-semibold text-[#111827]">{customer.totalOrders}</span>
      ),
    },
    {
      key: 'spent',
      header: 'Total Spent',
      align: 'right',
      sortable: true,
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
        <span className="text-sm text-[#4B5563]">{formatDate(customer.joinedAt)}</span>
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
          <h1 className="text-2xl font-bold text-[#111827] sm:text-[28px]">
            Customer Management
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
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
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search by name, email, or city..."
            compact
          />
        </div>
        <select
          aria-label="Filter by customer status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | CustomerStatus);
            setPage(1);
          }}
          className="sk-select"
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
        <>
          <DataTable
            columns={columns}
            data={paginatedCustomers}
            rowKey={(row) => row.id}
            emptyMessage="No customers match your search."
            sortKey={sortKey}
            sortDirection={sortDirection}
            onSort={handleSort}
          />
          {totalPages > 1 && (
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          )}
        </>
      )}

      <CustomerDetailsModal
        customer={selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
      />
    </div>
  );
};
