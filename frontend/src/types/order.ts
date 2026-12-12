import { CustomerAddress } from './customer';

export type OrderStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PaymentMethod = 'CARD_DEMO' | 'UPI_DEMO' | 'COD_DEMO';

export type BackendPaymentMethod = 'CARD' | 'UPI' | 'COD' | 'NET_BANKING';

export type PaymentStatus =
  | 'PENDING'
  | 'AUTHORIZED'
  | 'CAPTURED'
  | 'FAILED'
  | 'REFUNDED';

export interface OrderPayment {
  id: string;
  orderId: string;
  paymentMethod: BackendPaymentMethod;
  provider: string;
  providerReference: string | null;
  gatewayOrderId?: string | null;
  gatewayPaymentId?: string | null;
  paymentSessionId?: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  failureReason?: string | null;
  simulated?: boolean;
  paidAt: string | null;
  createdAt: string;
}

export interface GatewayOrderSession {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  provider: string;
  keyId: string;
  gatewayOrderId: string;
  paymentSessionId: string;
  amountInPaise: number;
  amount: number;
  currency: string;
  sandboxMode: boolean;
  status: PaymentStatus;
}

export type PaymentTransactionType =
  | 'ORDER_CREATED'
  | 'PAYMENT_AUTHORIZED'
  | 'PAYMENT_CAPTURED'
  | 'PAYMENT_FAILED'
  | 'WEBHOOK_RECEIVED'
  | 'REFUND_INITIATED'
  | 'REFUND_PROCESSED'
  | 'REFUND_FAILED';

export interface PaymentTransaction {
  id: string;
  paymentId: string;
  orderId: string;
  transactionType: PaymentTransactionType;
  gatewayProvider: string;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  webhookEventId: string | null;
  amount: number;
  currency: string;
  status: string;
  signatureVerified: boolean;
  simulated: boolean;
  details: string | null;
  createdAt: string;
}

export type CancellationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface CancellationRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  reason: string;
  status: CancellationStatus;
  adminNote: string | null;
  reviewedBy: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type RefundStatus = 'INITIATED' | 'PROCESSED' | 'FAILED';

export interface OrderRefund {
  id: string;
  orderId: string;
  orderNumber: string;
  paymentId: string;
  cancellationRequestId: string | null;
  amount: number;
  currency: string;
  provider: string;
  gatewayRefundId: string | null;
  refundReference: string;
  status: RefundStatus;
  simulated: boolean;
  reason: string | null;
  initiatedBy: string | null;
  processedAt: string | null;
  createdAt: string;
}

export type ShipmentStatus =
  | 'PROCESSING'
  | 'PACKED'
  | 'SHIPPED'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RETURNED';

export type TrackingMode = 'MANUAL_ADMIN' | 'CARRIER_API';

export interface ShipmentHistoryEntry {
  id: string;
  status: ShipmentStatus;
  location: string | null;
  note: string | null;
  updatedByName: string | null;
  createdAt: string;
}

export interface OrderShipment {
  id: string;
  orderId: string;
  orderNumber: string;
  carrierName: string;
  trackingNumber: string;
  trackingMode: TrackingMode;
  status: ShipmentStatus;
  shippedAt: string | null;
  estimatedDeliveryDate: string | null;
  deliveredAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  history: ShipmentHistoryEntry[];
}

export type EmailEventType =
  | 'REGISTRATION_WELCOME'
  | 'ORDER_CONFIRMATION'
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILURE'
  | 'ORDER_CANCELLATION'
  | 'REFUND_UPDATE'
  | 'SHIPMENT_DISPATCHED'
  | 'OUT_FOR_DELIVERY'
  | 'ORDER_DELIVERED';

export type EmailDeliveryStatus =
  | 'PENDING'
  | 'SENT'
  | 'SIMULATED'
  | 'FAILED'
  | 'SKIPPED_UNCONFIGURED';

export interface EmailNotification {
  id: string;
  eventType: EmailEventType;
  recipientEmail: string;
  subject: string;
  deliveryStatus: EmailDeliveryStatus;
  provider: string;
  referenceType: string | null;
  referenceId: string | null;
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  productImage: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  payments?: OrderPayment[];
  shippingAddress: CustomerAddress;
  createdAt: string;
  updatedAt: string;
  estimatedDelivery?: string;
}
