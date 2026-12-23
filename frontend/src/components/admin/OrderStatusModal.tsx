import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Order, OrderRefund, OrderShipment, OrderStatus, ShipmentStatus } from '../../types';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { adminService } from '../../services/adminService';
import { cancellationService } from '../../services/cancellationService';
import { shipmentService } from '../../services/shipmentService';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Button, Input, Modal, StatusBadge, getOrderStatusTone, getWorkflowStatusTone } from '../common';

export interface OrderStatusModalProps {
  order: Order | null;
  onClose: () => void;
  onSaveStatus: (orderId: string, status: OrderStatus) => Promise<void> | void;
  onWorkflowUpdated?: () => Promise<void> | void;
}

const SHIPMENT_STATUSES: ShipmentStatus[] = [
  'PROCESSING',
  'PACKED',
  'SHIPPED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED',
];

const ALL_STATUSES: OrderStatus[] = [
  'PENDING',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

function getAllowedStatusOptions(currentStatus: OrderStatus): OrderStatus[] {
  if (IS_MOCK_MODE) {
    return ALL_STATUSES;
  }
  switch (currentStatus) {
    case 'REFUNDED':
      return ['REFUNDED'];
    case 'CANCELLED':
      return ['CANCELLED', 'REFUNDED'];
    case 'DELIVERED':
      return ['DELIVERED', 'REFUNDED'];
    default:
      return ALL_STATUSES;
  }
}

export const OrderStatusModal: React.FC<OrderStatusModalProps> = ({
  order,
  onClose,
  onSaveStatus,
  onWorkflowUpdated,
}) => {
  const [status, setStatus] = useState<OrderStatus>('PENDING');
  const [error, setError] = useState<string | null>(null);
  const [workflowFeedback, setWorkflowFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  const [shipment, setShipment] = useState<OrderShipment | null>(null);
  const [refunds, setRefunds] = useState<OrderRefund[]>([]);
  const [carrierName, setCarrierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState('');
  const [shipmentStatus, setShipmentStatus] = useState<ShipmentStatus>('PROCESSING');
  const [shipmentLocation, setShipmentLocation] = useState('');
  const [shipmentNote, setShipmentNote] = useState('');
  const [shipmentBusy, setShipmentBusy] = useState(false);

  const [refundReason, setRefundReason] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);
  const [confirmRefundOpen, setConfirmRefundOpen] = useState(false);
  const [confirmStatusOpen, setConfirmStatusOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsWarning, setDetailsWarning] = useState<string | null>(null);

  const loadExtendedDetails = useCallback(async (orderId: string) => {
    if (IS_MOCK_MODE) {
      setShipment(null);
      setRefunds([]);
      setDetailsLoading(false);
      setDetailsWarning(null);
      return;
    }
    setDetailsLoading(true);
    setDetailsWarning(null);
    const [shipRes, refundRes] = await Promise.allSettled([
      shipmentService.getOrderShipment(orderId),
      cancellationService.getOrderRefunds(orderId),
    ]);
    const warnings: string[] = [];
    if (shipRes.status === 'fulfilled') {
      setShipment(shipRes.value);
      if (shipRes.value) {
        setCarrierName(shipRes.value.carrierName);
        setTrackingNumber(shipRes.value.trackingNumber);
        setEstimatedDeliveryDate(shipRes.value.estimatedDeliveryDate || '');
        setShipmentStatus(shipRes.value.status);
      } else {
        setCarrierName('');
        setTrackingNumber('');
        setEstimatedDeliveryDate('');
        setShipmentStatus('PROCESSING');
      }
    } else {
      warnings.push('shipment details');
    }
    if (refundRes.status === 'fulfilled') {
      setRefunds(refundRes.value);
    } else {
      warnings.push('refund history');
    }
    if (warnings.length > 0) {
      setDetailsWarning(`Could not load ${warnings.join(' and ')}.`);
    }
    setDetailsLoading(false);
  }, []);

  useEffect(() => {
    if (order) {
      setStatus(order.status);
      setError(null);
      setWorkflowFeedback(null);
      setIsSaving(false);
      savingRef.current = false;
      setShipmentLocation('');
      setShipmentNote('');
      setRefundReason('');
      setConfirmRefundOpen(false);
      setConfirmStatusOpen(false);
      void loadExtendedDetails(order.id);
    }
  }, [loadExtendedDetails, order]);

  if (!order) return null;

  const allowedOptions = getAllowedStatusOptions(order.status);
  const isTerminal = !IS_MOCK_MODE && order.status === 'REFUNDED';
  const primaryPayment = order.payments?.[0];
  const hasRefundablePayment =
    !IS_MOCK_MODE &&
    (order.payments ?? []).some((p) => p.status === 'CAPTURED' || p.status === 'AUTHORIZED') &&
    refunds.length === 0;

  const handleSaveShipment = async () => {
    if (!order || shipmentBusy || IS_MOCK_MODE) return;
    setError(null);
    setWorkflowFeedback(null);
    setShipmentBusy(true);
    try {
      const updated = shipment
        ? await adminService.updateShipmentStatus(shipment.id, {
            status: shipmentStatus,
            carrierName: carrierName || undefined,
            trackingNumber: trackingNumber || undefined,
            estimatedDeliveryDate: estimatedDeliveryDate || undefined,
            location: shipmentLocation || undefined,
            note: shipmentNote || undefined,
          })
        : await adminService.createShipment({
            orderId: order.id,
            carrierName,
            trackingNumber,
            estimatedDeliveryDate: estimatedDeliveryDate || undefined,
            location: shipmentLocation || undefined,
            notes: shipmentNote || undefined,
          });
      setShipment(updated);
      setShipmentLocation('');
      setShipmentNote('');
      setWorkflowFeedback(`Shipment updated (${updated.status}).`);
      await onWorkflowUpdated?.();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
    } finally {
      setShipmentBusy(false);
    }
  };

  const hasUnsavedShipmentChanges =
    !IS_MOCK_MODE &&
    (carrierName !== (shipment?.carrierName ?? '') ||
      trackingNumber !== (shipment?.trackingNumber ?? '') ||
      estimatedDeliveryDate !== (shipment?.estimatedDeliveryDate ?? '') ||
      shipmentStatus !== (shipment?.status ?? 'PROCESSING') ||
      Boolean(shipmentLocation.trim()) ||
      Boolean(shipmentNote.trim()));

  const executeInitiateRefund = async () => {
    if (!order || refundBusy || IS_MOCK_MODE) return;
    setError(null);
    setWorkflowFeedback(null);
    setRefundBusy(true);
    try {
      const issued = await adminService.initiateRefund(order.id, {
        reason: refundReason || 'Admin initiated order refund',
      });
      setConfirmRefundOpen(false);
      setWorkflowFeedback(
        `Refund ${issued.refundReference} (${issued.status}${issued.simulated ? ' • Simulated' : ''}) recorded.`
      );
      await loadExtendedDetails(order.id);
      await onWorkflowUpdated?.();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
      setConfirmRefundOpen(false);
    } finally {
      setRefundBusy(false);
    }
  };

  const executeSaveStatus = async () => {
    if (savingRef.current || isSaving || isTerminal) return;

    setError(null);
    savingRef.current = true;
    setIsSaving(true);
    try {
      await onSaveStatus(order.id, status);
      setConfirmStatusOpen(false);
      onClose();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
      setConfirmStatusOpen(false);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleSave = () => {
    if (savingRef.current || isSaving || isTerminal) return;
    if (!IS_MOCK_MODE && (status === 'CANCELLED' || status === 'REFUNDED') && status !== order.status) {
      setConfirmStatusOpen(true);
      return;
    }
    void executeSaveStatus();
  };

  return (
    <Modal
      isOpen={Boolean(order)}
      onClose={() => {
        if (!isSaving && !refundBusy && !shipmentBusy) onClose();
      }}
      preventClose={isSaving || refundBusy || shipmentBusy}
      title={`Manage Order ${order.orderNumber} (#${order.id})`}
      description={`Placed on ${formatDate(order.createdAt)} by ${order.customerName}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Close
          </Button>
          <Button
            onClick={handleSave}
            isLoading={isSaving}
            disabled={isSaving || isTerminal}
          >
            {isSaving ? 'Updating...' : 'Update Status'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {detailsLoading && (
          <p className="text-xs text-[#4B5563]">Loading shipment and refund details...</p>
        )}

        {detailsWarning && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#B45309]"
          >
            <span>{detailsWarning}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void loadExtendedDetails(order.id)}
            >
              Retry
            </Button>
          </div>
        )}

        {hasUnsavedShipmentChanges && (
          <div
            role="status"
            className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-xs font-medium text-[#B45309]"
          >
            You have unsaved manual shipment edits. Click &ldquo;Save Shipment Update&rdquo; / &ldquo;Create Manual Shipment&rdquo; to apply them before updating status.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
          >
            {error}
          </div>
        )}

        {workflowFeedback && (
          <div
            role="status"
            className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs font-medium text-[#15803D]"
          >
            {workflowFeedback}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F9FAFB] p-4">
          <div>
            <p className="text-xs text-[#6B7280]">Current Status</p>
            <div className="mt-1">
              <StatusBadge label={order.status} tone={getOrderStatusTone(order.status)} />
            </div>
          </div>
          {primaryPayment && (
            <div>
              <p className="text-xs text-[#6B7280]">Payment</p>
              <p className="mt-0.5 text-sm font-semibold text-[#111827]">
                {primaryPayment.paymentMethod} • {primaryPayment.status}
              </p>
            </div>
          )}
          <div className="text-right">
            <p className="text-xs text-[#6B7280]">Total Amount</p>
            <p className="mt-0.5 text-lg font-bold text-[#111827]">
              {formatCurrency(order.totalAmount)}
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="order-status-select"
            className="mb-1.5 block text-sm font-medium text-[#1F2937]"
          >
            {IS_MOCK_MODE ? 'New Order Status (Mock State)' : 'Order Fulfillment Status'}
          </label>
          <select
            id="order-status-select"
            value={status}
            disabled={isTerminal || isSaving}
            onChange={(e) => setStatus(e.target.value as OrderStatus)}
            className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#1F2937] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-gray-50 disabled:text-[#6B7280]"
          >
            {allowedOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          {!IS_MOCK_MODE && (
            <p className="mt-1.5 text-xs text-[#6B7280]">
              {isTerminal
                ? 'Refunded orders cannot transition to another status.'
                : 'Transitioning to CANCELLED or REFUNDED automatically restores inventory and marks captured payments as REFUNDED on the backend.'}
            </p>
          )}
        </div>

        <div>
          <h4 className="text-xs font-semibold tracking-wider text-[#6B7280] uppercase">
            Order Items ({order.items.length})
          </h4>
          <ul className="mt-2.5 divide-y divide-gray-100 rounded-xl border border-gray-200">
            {order.items.map((item) => (
              <li
                key={item.productId}
                className="flex items-center justify-between px-3.5 py-2.5 text-sm"
              >
                <div>
                  <p className="font-medium text-[#111827]">{item.productName}</p>
                  <p className="text-xs text-[#6B7280]">
                    Qty: {item.quantity} × {formatCurrency(item.unitPrice)}
                  </p>
                </div>
                <span className="font-semibold text-[#111827]">
                  {formatCurrency(item.lineTotal)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-200 p-3.5 text-xs text-[#6B7280]">
            <p className="font-semibold text-[#111827]">Shipping Address</p>
            <p className="mt-1">
              {order.shippingAddress.recipientName && (
                <>
                  {order.shippingAddress.recipientName}
                  <br />
                </>
              )}
              {order.shippingAddress.phone && (
                <>
                  {order.shippingAddress.phone}
                  <br />
                </>
              )}
              {order.shippingAddress.street}, {order.shippingAddress.city},{' '}
              {order.shippingAddress.state} {order.shippingAddress.postalCode},{' '}
              {order.shippingAddress.country}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 p-3.5 text-xs text-[#6B7280]">
            <p className="font-semibold text-[#111827]">Backend Totals</p>
            <div className="mt-1.5 space-y-1">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>
                  {order.shippingFee === 0 ? 'Free' : formatCurrency(order.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>GST</span>
                <span>{formatCurrency(order.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-1 text-sm font-bold text-[#111827]">
                <span>Total</span>
                <span>{formatCurrency(order.totalAmount)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Manual Shipment Tracking Assignment & Updates */}
        {!IS_MOCK_MODE && order.status !== 'CANCELLED' && order.status !== 'REFUNDED' && (
          <div className="space-y-3 rounded-xl border border-gray-200 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-[#111827]">
                {shipment ? 'Update Manual Shipment Tracking' : 'Assign Manual Shipment Tracking'}
              </p>
              {shipment && (
                <StatusBadge
                  label={shipment.status}
                  tone={getWorkflowStatusTone(shipment.status)}
                />
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Carrier Name"
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
                placeholder="e.g., BlueDart / Delhivery"
              />
              <Input
                label="Tracking Number"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="e.g., BD-90817263"
              />
              <div>
                <label
                  htmlFor="admin-shipment-status"
                  className="mb-1.5 block text-sm font-medium text-[#1F2937]"
                >
                  Shipment Status
                </label>
                <select
                  id="admin-shipment-status"
                  value={shipmentStatus}
                  disabled={!shipment}
                  onChange={(e) => setShipmentStatus(e.target.value as ShipmentStatus)}
                  className="sk-select w-full disabled:bg-gray-50"
                >
                  {SHIPMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Estimated Delivery Date"
                type="date"
                value={estimatedDeliveryDate}
                onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
              />
              <Input
                label="Location / Hub (Optional)"
                value={shipmentLocation}
                onChange={(e) => setShipmentLocation(e.target.value)}
                placeholder="Bengaluru Hub"
              />
              <Input
                label="Tracking Note (Optional)"
                value={shipmentNote}
                onChange={(e) => setShipmentNote(e.target.value)}
                placeholder="Dispatched via express air"
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              isLoading={shipmentBusy}
              disabled={!carrierName.trim() || !trackingNumber.trim()}
              onClick={() => void handleSaveShipment()}
            >
              {shipment ? 'Save Shipment Update' : 'Create Manual Shipment'}
            </Button>
          </div>
        )}

        {/* Admin Refund Action & Refund History */}
        {!IS_MOCK_MODE && (hasRefundablePayment || refunds.length > 0) && (
          <div className="space-y-3 rounded-xl border border-gray-200 p-4 text-xs">
            <p className="font-semibold text-[#111827]">Refund Administration</p>
            {refunds.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F9FAFB] p-2.5"
              >
                <span>
                  <strong>{r.refundReference}</strong> • {formatCurrency(r.amount)} via {r.provider}
                  {r.simulated ? ' (Simulated)' : ''}
                </span>
                <StatusBadge label={r.status} tone={getWorkflowStatusTone(r.status)} />
              </div>
            ))}
            {hasRefundablePayment && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  aria-label="Refund reason"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Refund reason..."
                  className="min-h-10 min-w-44 flex-1 rounded-xl border border-gray-300 px-3 py-1.5 text-xs focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
                />
                <Button
                  size="sm"
                  variant="danger"
                  isLoading={refundBusy}
                  onClick={() => setConfirmRefundOpen(true)}
                >
                  Initiate Refund
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <Modal
        isOpen={confirmStatusOpen}
        onClose={() => {
          if (!isSaving) setConfirmStatusOpen(false);
        }}
        preventClose={isSaving}
        title={`Confirm ${status} Transition?`}
        description="Changing an order to CANCELLED or REFUNDED restores product stock and triggers backend refund state."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => setConfirmStatusOpen(false)}
            >
              Back
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isSaving}
              onClick={() => void executeSaveStatus()}
            >
              Confirm {status}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#4B5563]">
          Update order <strong className="text-[#111827]">{order.orderNumber}</strong> from{' '}
          <strong>{order.status}</strong> to <strong>{status}</strong>?
        </p>
      </Modal>

      <Modal
        isOpen={confirmRefundOpen}
        onClose={() => {
          if (!refundBusy) setConfirmRefundOpen(false);
        }}
        preventClose={refundBusy}
        title="Confirm Refund Initiation"
        description="This issues a backend refund transaction against the captured payment."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={refundBusy}
              onClick={() => setConfirmRefundOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={refundBusy}
              onClick={() => void executeInitiateRefund()}
            >
              Confirm Refund ({formatCurrency(order.totalAmount)})
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#4B5563]">
          Refund <strong className="text-[#111827]">{formatCurrency(order.totalAmount)}</strong> for order{' '}
          <strong className="text-[#111827]">{order.orderNumber}</strong>?
        </p>
      </Modal>
    </Modal>
  );
};
