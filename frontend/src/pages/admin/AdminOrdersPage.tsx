import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, RefreshCw } from 'lucide-react';
import { CancellationRequest, Order, OrderShipment, OrderStatus } from '../../types';
import { useStoreData } from '../../hooks/useStoreData';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { adminService } from '../../services/adminService';
import { orderService } from '../../services/orderService';
import { formatCurrency, formatDate } from '../../utils/formatters';
import {
  Button,
  DataTable,
  DataTableColumn,
  LoadingSpinner,
  Modal,
  Pagination,
  SearchBar,
  StatusBadge,
  getOrderStatusTone,
  getWorkflowStatusTone,
} from '../../components/common';
import { OrderStatusModal } from '../../components/admin/OrderStatusModal';

export const AdminOrdersPage: React.FC = () => {
  const { orders: mockOrders, updateOrderStatus } = useStoreData();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [page, setPage] = useState(1);

  const [liveOrders, setLiveOrders] = useState<Order[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState<boolean>(!IS_MOCK_MODE);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [activeTab, setActiveTab] = useState<'orders' | 'cancellations' | 'shipments'>('orders');
  const [cancellations, setCancellations] = useState<CancellationRequest[]>([]);
  const [shipments, setShipments] = useState<OrderShipment[]>([]);
  const [tabWarning, setTabWarning] = useState<string | null>(null);
  const [cancelStatusFilter, setCancelStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [cancelPage, setCancelPage] = useState(1);
  const [approvingCancelId, setApprovingCancelId] = useState<string | null>(null);
  const [managingShipmentOrderId, setManagingShipmentOrderId] = useState<string | null>(null);
  const [rejectingCancel, setRejectingCancel] = useState<CancellationRequest | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  const loadOrders = useCallback(async () => {
    if (IS_MOCK_MODE) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    setTabWarning(null);
    try {
      const res = await adminService.getOrders({
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        page,
        pageSize: 10,
      });
      setLiveOrders(res.items);
      setTotalItems(res.totalItems);
      setTotalPages(res.totalPages);
      const [cRes, sRes] = await Promise.allSettled([
        adminService.getCancellations({ page: 1, pageSize: 50 }),
        adminService.getShipments(),
      ]);
      const warnings: string[] = [];
      if (cRes.status === 'fulfilled') {
        setCancellations(cRes.value.items);
      } else {
        setCancellations([]);
        warnings.push(`Cancellation requests: ${normalizeAxiosError(cRes.reason).message}`);
      }
      if (sRes.status === 'fulfilled') {
        setShipments(sRes.value);
      } else {
        setShipments([]);
        warnings.push(`Shipments: ${normalizeAxiosError(sRes.reason).message}`);
      }
      if (warnings.length > 0) {
        setTabWarning(warnings.join(' • '));
      }
    } catch (err) {
      setError(normalizeAxiosError(err).message);
      setLiveOrders([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const displayedOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const source = IS_MOCK_MODE ? mockOrders : liveOrders;
    return source.filter((order) => {
      if (IS_MOCK_MODE && statusFilter !== 'ALL' && order.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerEmail.toLowerCase().includes(q)
      );
    });
  }, [liveOrders, mockOrders, search, statusFilter]);

  const handleApproveCancellation = async (req: CancellationRequest) => {
    if (approvingCancelId) return;
    setApprovingCancelId(req.id);
    setError(null);
    setFeedback(null);
    try {
      await adminService.approveCancellation(req.id, 'Approved by administrator');
      setFeedback(`Cancellation for ${req.orderNumber} approved and inventory restored.`);
      await loadOrders();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
    } finally {
      setApprovingCancelId(null);
    }
  };

  const handleRejectCancellationConfirm = async () => {
    if (!rejectingCancel || !rejectNote.trim() || isRejecting) return;
    setIsRejecting(true);
    setError(null);
    setFeedback(null);
    try {
      await adminService.rejectCancellation(rejectingCancel.id, rejectNote);
      setFeedback(`Cancellation request for ${rejectingCancel.orderNumber} rejected.`);
      setRejectingCancel(null);
      setRejectNote('');
      await loadOrders();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
    } finally {
      setIsRejecting(false);
    }
  };

  const handleManageShipmentOrder = async (orderId: string) => {
    const existing = liveOrders.find((o) => o.id === orderId);
    if (existing) {
      setSelectedOrder(existing);
      return;
    }
    setManagingShipmentOrderId(orderId);
    setError(null);
    try {
      const order = await orderService.getOrderById(orderId);
      setSelectedOrder(order);
    } catch (err) {
      setError(normalizeAxiosError(err).message);
    } finally {
      setManagingShipmentOrderId(null);
    }
  };

  const filteredCancellations = useMemo(() => {
    if (cancelStatusFilter === 'ALL') return cancellations;
    return cancellations.filter((c) => c.status === cancelStatusFilter);
  }, [cancelStatusFilter, cancellations]);

  const CANCEL_PAGE_SIZE = 10;
  const cancelTotalPages = Math.max(1, Math.ceil(filteredCancellations.length / CANCEL_PAGE_SIZE));
  const safeCancelPage = Math.min(cancelPage, cancelTotalPages);
  const paginatedCancellations = useMemo(() => {
    const start = (safeCancelPage - 1) * CANCEL_PAGE_SIZE;
    return filteredCancellations.slice(start, start + CANCEL_PAGE_SIZE);
  }, [filteredCancellations, safeCancelPage]);

  const handleSaveStatus = async (orderId: string, status: OrderStatus) => {
    setFeedback(null);
    if (IS_MOCK_MODE) {
      updateOrderStatus(orderId, status);
      setFeedback(`Updated order status to ${status} in mock state.`);
      return;
    }

    const updated = await adminService.updateOrderStatus(orderId, status);
    setFeedback(`Order ${updated.orderNumber} updated to ${updated.status}.`);
    await loadOrders();
  };

  const columns: DataTableColumn<Order>[] = [
    {
      key: 'orderNumber',
      header: 'Order',
      render: (order) => (
        <div>
          <p className="font-semibold text-[#111827]">{order.orderNumber}</p>
          <p className="text-xs text-[#6B7280]">
            #{order.id} • {order.items.length} item(s)
          </p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (order) => (
        <div>
          <p className="font-medium text-[#111827]">{order.customerName}</p>
          <p className="text-xs text-[#6B7280]">{order.customerEmail}</p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Order Date',
      render: (order) => (
        <span className="text-sm text-[#6B7280]">{formatDate(order.createdAt)}</span>
      ),
    },
    {
      key: 'payment',
      header: 'Payment',
      render: (order) => {
        const payment = order.payments?.[0];
        return (
          <span className="text-xs font-medium text-[#4B5563]">
            {payment ? `${payment.paymentMethod} • ${payment.status}` : order.paymentMethod}
          </span>
        );
      },
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (order) => (
        <span className="font-semibold text-[#111827]">
          {formatCurrency(order.totalAmount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (order) => (
        <StatusBadge label={order.status} tone={getOrderStatusTone(order.status)} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (order) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSelectedOrder(order)}
          leftIcon={<Eye className="h-3.5 w-3.5" />}
        >
          Manage
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] sm:text-[28px]">
            Order Management
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {IS_MOCK_MODE
              ? 'Review customer orders and update fulfillment status (mock state)'
              : `${totalItems} total orders recorded in backend`}
          </p>
        </div>
        {!IS_MOCK_MODE && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadOrders()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-[#15803D]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </span>
          <Button variant="outline" size="sm" onClick={() => void loadOrders()}>
            Retry
          </Button>
        </div>
      )}

      {tabWarning && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-[#92400E]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Partial data load warning: {tabWarning}</span>
          </span>
          <Button variant="outline" size="sm" onClick={() => void loadOrders()}>
            Retry
          </Button>
        </div>
      )}

      {!IS_MOCK_MODE && (
        <div
          aria-label="Order management sections"
          className="flex flex-wrap gap-2 border-b border-gray-200 pb-3"
        >
          {[
            { id: 'orders', label: `All Orders (${totalItems})` },
            {
              id: 'cancellations',
              label: `Cancellation Requests (${cancellations.filter((c) => c.status === 'PENDING').length} pending)`,
            },
            { id: 'shipments', label: `Shipments (${shipments.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id as 'orders' | 'cancellations' | 'shipments')}
              className={`min-h-10 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#4F46E5] text-white'
                  : 'border border-gray-200 bg-white text-[#4B5563] hover:bg-gray-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {activeTab === 'orders' ? (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
            <div className="min-w-60 flex-1">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search current page by order # or customer..."
                compact
              />
            </div>
            <select
              aria-label="Filter by order status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | OrderStatus);
                setPage(1);
              }}
              className="sk-select"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="PROCESSING">Processing</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </div>

          {isLoading ? (
            <div className="py-12">
              <LoadingSpinner label="Loading orders..." />
            </div>
          ) : (
            <>
              <DataTable
                columns={columns}
                data={displayedOrders}
                rowKey={(row) => row.id}
                emptyMessage="No orders match your filter."
              />
              {!IS_MOCK_MODE && totalPages > 1 && (
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  onPageChange={setPage}
                />
              )}
            </>
          )}
        </>
      ) : activeTab === 'cancellations' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
            <p className="text-sm text-[#4B5563]">
              Showing {filteredCancellations.length} cancellation request(s)
            </p>
            <select
              aria-label="Filter cancellation requests by status"
              value={cancelStatusFilter}
              onChange={(e) => {
                setCancelStatusFilter(e.target.value as 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED');
                setCancelPage(1);
              }}
              className="sk-select"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending Review</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
          <DataTable
            columns={[
              {
                key: 'order',
                header: 'Order / Customer',
                render: (c) => (
                  <div>
                    <p className="font-semibold text-[#111827]">{c.orderNumber}</p>
                    <p className="text-xs text-[#4B5563]">{c.customerName} • {c.customerEmail}</p>
                  </div>
                ),
              },
              {
                key: 'reason',
                header: 'Reason',
                render: (c) => <span className="text-xs text-[#374151]">{c.reason}</span>,
              },
              {
                key: 'status',
                header: 'Status',
                render: (c) => (
                  <StatusBadge label={c.status} tone={getWorkflowStatusTone(c.status)} />
                ),
              },
              {
                key: 'actions',
                header: 'Decision',
                align: 'right',
                render: (c) =>
                  c.status === 'PENDING' ? (
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        isLoading={approvingCancelId === c.id}
                        disabled={Boolean(approvingCancelId)}
                        onClick={() => void handleApproveCancellation(c)}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={Boolean(approvingCancelId)}
                        onClick={() => {
                          setRejectingCancel(c);
                          setRejectNote('');
                        }}
                      >
                        Reject
                      </Button>
                    </div>
                  ) : (
                    <span className="text-xs text-[#4B5563]">{c.adminNote || 'Reviewed'}</span>
                  ),
              },
            ]}
            data={paginatedCancellations}
            rowKey={(c) => c.id}
            emptyMessage="No cancellation requests match the selected filter."
          />
          {cancelTotalPages > 1 && (
            <Pagination
              currentPage={safeCancelPage}
              totalPages={cancelTotalPages}
              onPageChange={setCancelPage}
            />
          )}
        </div>
      ) : (
        <DataTable
          columns={[
            {
              key: 'order',
              header: 'Order',
              render: (s) => <span className="font-semibold text-[#111827]">{s.orderNumber}</span>,
            },
            {
              key: 'carrier',
              header: 'Carrier & Tracking',
              render: (s) => (
                <div>
                  <p className="text-sm font-medium text-[#111827]">{s.carrierName}</p>
                  <p className="font-mono text-xs text-[#4B5563]">{s.trackingNumber}</p>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Shipment Status',
              render: (s) => (
                <StatusBadge label={s.status} tone={getWorkflowStatusTone(s.status)} />
              ),
            },
            {
              key: 'eta',
              header: 'Estimated Delivery',
              render: (s) => (
                <span className="text-xs text-[#4B5563]">
                  {s.estimatedDeliveryDate || 'Pending'}
                </span>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              render: (s) => (
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={managingShipmentOrderId === s.orderId}
                  disabled={Boolean(managingShipmentOrderId)}
                  onClick={() => void handleManageShipmentOrder(s.orderId)}
                  leftIcon={<Eye className="h-3.5 w-3.5" />}
                >
                  Manage Order
                </Button>
              ),
            },
          ]}
          data={shipments}
          rowKey={(s) => s.id}
          emptyMessage="No manual shipments created yet."
        />
      )}

      <OrderStatusModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onSaveStatus={handleSaveStatus}
        onWorkflowUpdated={loadOrders}
      />

      <Modal
        isOpen={Boolean(rejectingCancel)}
        onClose={() => {
          if (!isRejecting) setRejectingCancel(null);
        }}
        preventClose={isRejecting}
        title={`Reject Cancellation (${rejectingCancel?.orderNumber ?? ''})`}
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              disabled={isRejecting}
              onClick={() => setRejectingCancel(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isRejecting}
              disabled={!rejectNote.trim() || isRejecting}
              onClick={() => void handleRejectCancellationConfirm()}
            >
              Reject Request
            </Button>
          </>
        }
      >
        <input
          type="text"
          aria-label="Rejection note"
          value={rejectNote}
          onChange={(e) => setRejectNote(e.target.value)}
          placeholder="Rejection note required..."
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-[#1F2937] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />
      </Modal>
    </div>
  );
};
