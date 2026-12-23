import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  FolderTree,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { useStoreData } from '../../hooks/useStoreData';
import { MONTHLY_SALES_DATA } from '../../data/analytics';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { adminService } from '../../services/adminService';
import { categoryService } from '../../services/categoryService';
import { MappedInventory } from '../../services/mappers';
import { productService } from '../../services/productService';
import { formatCurrency, formatDate, getStockStatus } from '../../utils/formatters';
import {
  Button,
  DataTable,
  DataTableColumn,
  LoadingSpinner,
  StatusBadge,
  getOrderStatusTone,
  getStockStatusTone,
} from '../../components/common';
import { DashboardStatCard } from '../../components/admin/DashboardStatCard';
import { SalesOverviewChart } from '../../components/admin/SalesOverviewChart';
import { Order, OrderStatus } from '../../types';

const STATUS_ORDER: OrderStatus[] = [
  'PENDING',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

export const AdminDashboardPage: React.FC = () => {
  const {
    customers: mockCustomers,
    products: mockProducts,
    categories: mockCategories,
    orders: mockOrders,
  } = useStoreData();

  const [isLoading, setIsLoading] = useState<boolean>(!IS_MOCK_MODE);
  const [sectionWarnings, setSectionWarnings] = useState<string[]>([]);
  const [totalProducts, setTotalProducts] = useState<number | null>(null);
  const [totalCategories, setTotalCategories] = useState<number | null>(null);
  const [activeCategories, setActiveCategories] = useState<number | null>(null);
  const [totalCustomers, setTotalCustomers] = useState<number | null>(null);
  const [liveOrders, setLiveOrders] = useState<Order[]>([]);
  const [totalOrders, setTotalOrders] = useState<number | null>(null);
  const [ordersComplete, setOrdersComplete] = useState<boolean>(false);
  const [lowStockAlerts, setLowStockAlerts] = useState<MappedInventory[]>([]);

  const loadDashboard = useCallback(async () => {
    if (IS_MOCK_MODE) {
      setIsLoading(false);
      setSectionWarnings([]);
      return;
    }

    setIsLoading(true);
    setSectionWarnings([]);

    const [prodRes, catRes, userRes, orderRes, invRes] = await Promise.allSettled([
      productService.getProducts({ page: 1, pageSize: 1 }),
      categoryService.getCategories(true),
      adminService.getUsers(),
      adminService.getAllOrdersUpToLimit(10),
      adminService.getLowStockInventory(),
    ]);

    const warnings: string[] = [];

    if (prodRes.status === 'fulfilled') {
      setTotalProducts(prodRes.value.totalItems);
    } else {
      setTotalProducts(null);
      warnings.push(`Products: ${normalizeAxiosError(prodRes.reason).message}`);
    }

    if (catRes.status === 'fulfilled') {
      setTotalCategories(catRes.value.length);
      setActiveCategories(catRes.value.filter((c) => c.isActive).length);
    } else {
      setTotalCategories(null);
      setActiveCategories(null);
      warnings.push(`Categories: ${normalizeAxiosError(catRes.reason).message}`);
    }

    if (userRes.status === 'fulfilled') {
      const customerUsers = userRes.value.filter((u) => u.role !== 'ADMIN');
      setTotalCustomers(customerUsers.length);
    } else {
      setTotalCustomers(null);
      warnings.push(`Customers: ${normalizeAxiosError(userRes.reason).message}`);
    }

    if (orderRes.status === 'fulfilled') {
      setLiveOrders(orderRes.value.orders);
      setTotalOrders(orderRes.value.totalOrders);
      setOrdersComplete(orderRes.value.isComplete);
    } else {
      setLiveOrders([]);
      setTotalOrders(null);
      setOrdersComplete(false);
      warnings.push(`Orders: ${normalizeAxiosError(orderRes.reason).message}`);
    }

    if (invRes.status === 'fulfilled') {
      setLowStockAlerts(invRes.value);
    } else {
      setLowStockAlerts([]);
      warnings.push(`Inventory alerts: ${normalizeAxiosError(invRes.reason).message}`);
    }

    setSectionWarnings(warnings);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const effectiveOrders = IS_MOCK_MODE ? mockOrders : liveOrders;

  const liveRevenue = useMemo(() => {
    if (IS_MOCK_MODE) {
      return mockOrders
        .filter((o) => o.status !== 'CANCELLED' && o.status !== 'REFUNDED')
        .reduce((sum, o) => sum + o.totalAmount, 0);
    }
    if (!ordersComplete) return null;
    return liveOrders
      .filter((o) => o.status !== 'CANCELLED' && o.status !== 'REFUNDED')
      .reduce((sum, o) => sum + o.totalAmount, 0);
  }, [liveOrders, mockOrders, ordersComplete]);

  const pendingOrdersCount = useMemo(
    () => effectiveOrders.filter((o) => o.status === 'PENDING').length,
    [effectiveOrders]
  );

  const outOfStockCount = useMemo(() => {
    if (IS_MOCK_MODE) {
      return mockProducts.filter((p) => p.stock <= 0).length;
    }
    return lowStockAlerts.filter((i) => i.quantityOnHand <= 0).length;
  }, [lowStockAlerts, mockProducts]);

  const statusBreakdown = useMemo(() => {
    const counts = new Map<OrderStatus, number>();
    STATUS_ORDER.forEach((s) => counts.set(s, 0));
    effectiveOrders.forEach((o) => {
      counts.set(o.status, (counts.get(o.status) ?? 0) + 1);
    });
    return STATUS_ORDER.map((status) => ({
      status,
      count: counts.get(status) ?? 0,
    }));
  }, [effectiveOrders]);

  const mockLowStock = useMemo(
    () => mockProducts.filter((p) => p.stock <= p.lowStockThreshold),
    [mockProducts]
  );

  const recentOrders = effectiveOrders.slice(0, 5);

  const orderColumns: DataTableColumn<Order>[] = [
    {
      key: 'orderNumber',
      header: 'Order ID',
      render: (order) => (
        <span className="font-semibold text-[#111827]">{order.orderNumber}</span>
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
      header: 'Date',
      render: (order) => <span className="text-[#6B7280]">{formatDate(order.createdAt)}</span>,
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
  ];

  if (isLoading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Loading admin dashboard..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] sm:text-[28px]">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {IS_MOCK_MODE
              ? 'Store performance summary using Phase 1 mock data'
              : 'Live operational metrics retrieved from ShopKart Spring Boot APIs'}
          </p>
        </div>
        {!IS_MOCK_MODE && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadDashboard()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        )}
      </div>

      {sectionWarnings.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-[#92400E]"
        >
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Some dashboard metrics could not be loaded:</span>
            </p>
            <ul className="list-disc pl-5">
              {sectionWarnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
          <Button variant="outline" size="sm" onClick={() => void loadDashboard()}>
            Retry
          </Button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <DashboardStatCard
          title="Total Customers"
          value={
            IS_MOCK_MODE
              ? String(mockCustomers.length)
              : totalCustomers !== null
              ? String(totalCustomers)
              : 'Unavailable'
          }
          subtitle={IS_MOCK_MODE ? 'mock accounts' : 'registered customers'}
          icon={Users}
          to="/admin/customers"
        />
        <DashboardStatCard
          title="Active Products"
          value={
            IS_MOCK_MODE
              ? String(mockProducts.length)
              : totalProducts !== null
              ? String(totalProducts)
              : 'Unavailable'
          }
          subtitle={
            IS_MOCK_MODE
              ? `${mockLowStock.length} stock alerts`
              : `${lowStockAlerts.length} low / ${outOfStockCount} out`
          }
          icon={Package}
          to="/admin/products"
        />
        <DashboardStatCard
          title="Total Categories"
          value={
            IS_MOCK_MODE
              ? String(mockCategories.length)
              : totalCategories !== null
              ? String(totalCategories)
              : 'Unavailable'
          }
          subtitle={
            IS_MOCK_MODE
              ? 'storefront departments'
              : activeCategories !== null
              ? `${activeCategories} active`
              : undefined
          }
          icon={FolderTree}
          to="/admin/categories"
        />
        <DashboardStatCard
          title="Total Orders"
          value={
            IS_MOCK_MODE
              ? String(mockOrders.length)
              : totalOrders !== null
              ? String(totalOrders)
              : 'Unavailable'
          }
          subtitle={`${pendingOrdersCount} pending fulfillment`}
          icon={ShoppingCart}
          to="/admin/orders"
        />
        <DashboardStatCard
          title="Total Revenue"
          value={
            liveRevenue !== null ? formatCurrency(liveRevenue) : 'Unavailable'
          }
          subtitle="excludes cancelled & refunded"
          icon={IndianRupee}
          to="/admin/orders"
        />
      </div>

      {/* Analytics / Status Distribution + Low Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          {IS_MOCK_MODE ? (
            <SalesOverviewChart data={MONTHLY_SALES_DATA} />
          ) : (
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold text-[#111827]">
                    <BarChart3 className="h-5 w-5 text-[#4F46E5]" />
                    <span>Order Status Breakdown</span>
                  </h2>
                  <p className="mt-1 text-xs text-[#4B5563]">
                    {!ordersComplete && totalOrders !== null && totalOrders > liveOrders.length
                      ? `Showing status distribution for ${liveOrders.length} of ${totalOrders} orders (sampled due to safety cap).`
                      : `Computed from complete backend order records (${totalOrders ?? 0} total orders).`}{' '}
                    6-month historical trend analytics are not exposed by the backend API.
                  </p>
                </div>
                <Link
                  to="/admin/orders"
                  className="text-xs font-semibold text-[#4F46E5] hover:underline"
                >
                  Manage Orders
                </Link>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {statusBreakdown.map(({ status, count }) => (
                  <div
                    key={status}
                    className="rounded-xl border border-gray-200 bg-[#F9FAFB] p-4"
                  >
                    <StatusBadge label={status} tone={getOrderStatusTone(status)} />
                    <p className="mt-3 text-2xl font-bold text-[#111827]">{count}</p>
                    <p className="text-xs text-[#6B7280]">
                      {count === 1 ? 'order' : 'orders'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs xl:col-span-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <h3 className="text-base font-semibold text-[#111827]">
                Low-Stock Alerts
              </h3>
            </div>
            <Link
              to="/admin/inventory"
              className="text-xs font-semibold text-[#4F46E5] hover:underline"
            >
              Manage
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {IS_MOCK_MODE ? (
              mockLowStock.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#6B7280]">
                  All products are well stocked.
                </p>
              ) : (
                mockLowStock.map((product) => {
                  const status = getStockStatus(product.stock, product.lowStockThreshold);
                  return (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-[#F9FAFB] p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#111827]">
                          {product.name}
                        </p>
                        <p className="text-xs text-[#6B7280]">
                          SKU: {product.sku} • {product.stock} left
                        </p>
                      </div>
                      <StatusBadge
                        label={status === 'OUT_OF_STOCK' ? 'Out' : 'Low'}
                        tone={getStockStatusTone(status)}
                      />
                    </div>
                  );
                })
              )
            ) : lowStockAlerts.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#4B5563]">
                All active products are above threshold.
              </p>
            ) : (
              <>
                {lowStockAlerts.slice(0, 6).map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-[#F9FAFB] p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#111827]">
                        {item.productName}
                      </p>
                      <p className="text-xs text-[#4B5563]">
                        SKU: {item.sku} • {item.quantityOnHand} left
                      </p>
                    </div>
                    <StatusBadge
                      label={item.quantityOnHand <= 0 ? 'Out' : 'Low'}
                      tone={getStockStatusTone(item.stockStatus)}
                    />
                  </div>
                ))}
                {lowStockAlerts.length > 6 && (
                  <p className="pt-1 text-center text-xs text-[#4B5563]">
                    Showing 6 of {lowStockAlerts.length} alerts —{' '}
                    <Link to="/admin/inventory" className="font-semibold text-[#4F46E5] hover:underline">
                      view all in Inventory
                    </Link>
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#111827]">Recent Orders</h2>
          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:underline"
          >
            <span>View All Orders</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <DataTable
          columns={orderColumns}
          data={recentOrders}
          rowKey={(row) => row.id}
          emptyMessage="No orders found."
        />
      </div>
    </div>
  );
};
