import {
  AddressType,
  AuthUser,
  BackendPaymentMethod,
  CancellationRequest,
  CancellationStatus,
  CartItem,
  CartSummary,
  Category,
  Customer,
  CustomerAddress,
  CustomerStatus,
  EmailDeliveryStatus,
  EmailEventType,
  EmailNotification,
  GatewayOrderSession,
  Order,
  OrderItem,
  OrderPayment,
  OrderRefund,
  OrderShipment,
  OrderStatus,
  PaginatedResult,
  PaymentMethod,
  PaymentStatus,
  PaymentTransaction,
  PaymentTransactionType,
  Product,
  ProductReview,
  ProductSpecification,
  RefundStatus,
  ReviewStatus,
  ShipmentHistoryEntry,
  ShipmentStatus,
  StockStatus,
  TrackingMode,
} from '../types';

export type BackendRoleName = 'ROLE_CUSTOMER' | 'ROLE_ADMIN';

export interface BackendAddressDto {
  id: number;
  recipientName: string;
  phone: string;
  street: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  addressType?: AddressType;
  isDefault: boolean;
}

export interface BackendUserDto {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: BackendRoleName | string;
  status: CustomerStatus;
  totalOrders: number;
  totalSpent: number;
  createdAt: string;
  addresses: BackendAddressDto[];
}

export interface BackendAuthResponse {
  token: string;
  tokenType: string;
  expiresInMs: number;
  user: BackendUserDto;
}

export interface BackendCategoryDto {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  productCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface BackendProductDto {
  id: number;
  sku: string;
  name: string;
  slug: string;
  categoryId: number;
  categoryName: string;
  brand: string;
  shortDescription: string;
  description: string;
  price: number;
  originalPrice: number | null;
  discountPercent: number | null;
  rating: number;
  reviewCount: number;
  stock: number;
  lowStockThreshold: number;
  stockStatus: StockStatus;
  images: string[];
  specifications: ProductSpecification[];
  isFeatured: boolean;
  isTrending: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface BackendPagedResponse<T> {
  items: T[];
  totalItems: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
}

export interface BackendInventoryDto {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  quantityOnHand: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  stockStatus: StockStatus;
  updatedAt: string;
}

export interface BackendCartItemDto {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  availableStock: number;
}

export interface BackendCartDto {
  cartId: number;
  userId: number;
  currency: string;
  items: BackendCartItemDto[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  total: number;
  freeShippingRemaining: number;
}

export interface BackendWishlistItemDto {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  price: number;
  imageUrl: string | null;
  stock: number;
  addedAt: string;
}

export interface BackendWishlistDto {
  wishlistId: number;
  userId: number;
  items: BackendWishlistItemDto[];
}

export interface BackendPaymentDto {
  id: number;
  orderId: number;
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

export interface BackendOrderItemDto {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  productImageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface BackendOrderShippingAddressDto {
  addressId: number | null;
  recipientName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface BackendOrderDto {
  id: number;
  orderNumber: string;
  customerId: number;
  customerName: string;
  customerEmail: string;
  shippingAddress: BackendOrderShippingAddressDto;
  items: BackendOrderItemDto[];
  payments: BackendPaymentDto[];
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  totalAmount: number;
  status: OrderStatus;
  estimatedDelivery: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackendReviewDto {
  id: number;
  productId: number;
  productName?: string | null;
  userId: number;
  userName: string;
  rating: number;
  title: string | null;
  comment: string | null;
  isVerifiedPurchase: boolean;
  status?: ReviewStatus;
  moderationReason?: string | null;
  moderatedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

const EMPTY_ADDRESS: CustomerAddress = {
  street: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
};

export function mapBackendRole(role: string): AuthUser['role'] {
  if (role === 'ROLE_ADMIN' || role === 'ADMIN') {
    return 'ADMIN';
  }
  return 'CUSTOMER';
}

export function mapAddressDto(addr: BackendAddressDto): CustomerAddress {
  return {
    id: String(addr.id),
    recipientName: addr.recipientName,
    phone: addr.phone,
    street: addr.street,
    addressLine2: addr.addressLine2 ?? undefined,
    city: addr.city,
    state: addr.state,
    postalCode: addr.postalCode,
    country: addr.country,
    addressType: addr.addressType ?? 'HOME',
    isDefault: addr.isDefault,
  };
}

export function mapUserDtoToAuthUser(dto: BackendUserDto): AuthUser {
  const mappedAddresses = Array.isArray(dto.addresses)
    ? dto.addresses.map(mapAddressDto)
    : [];
  const defaultAddr = mappedAddresses.find((a) => a.isDefault) ?? mappedAddresses[0];

  return {
    id: String(dto.id),
    name: dto.fullName,
    email: dto.email,
    role: mapBackendRole(dto.role),
    phone: dto.phone ?? undefined,
    avatarUrl: dto.avatarUrl ?? undefined,
    status: dto.status,
    totalOrders: dto.totalOrders,
    totalSpent: Number(dto.totalSpent),
    createdAt: dto.createdAt,
    defaultAddress: defaultAddr,
    addresses: mappedAddresses,
  };
}

export function mapUserDtoToCustomer(dto: BackendUserDto): Customer {
  const addresses = Array.isArray(dto.addresses) ? dto.addresses : [];
  const primaryAddr = addresses.find((a) => a.isDefault) ?? addresses[0];

  return {
    id: String(dto.id),
    name: dto.fullName,
    email: dto.email,
    phone: dto.phone ?? '',
    role: mapBackendRole(dto.role),
    avatarUrl: dto.avatarUrl ?? undefined,
    status: dto.status,
    totalOrders: dto.totalOrders,
    totalSpent: Number(dto.totalSpent),
    joinedAt: dto.createdAt,
    address: primaryAddr ? mapAddressDto(primaryAddr) : { ...EMPTY_ADDRESS },
  };
}

export interface MappedAuthSession {
  token: string;
  tokenType: string;
  expiresInMs: number;
  user: AuthUser;
}

export function mapAuthResponse(dto: BackendAuthResponse): MappedAuthSession {
  return {
    token: dto.token,
    tokenType: dto.tokenType,
    expiresInMs: dto.expiresInMs,
    user: mapUserDtoToAuthUser(dto.user),
  };
}

export function mapCategoryDto(dto: BackendCategoryDto): Category {
  return {
    id: String(dto.id),
    name: dto.name,
    slug: dto.slug,
    description: dto.description ?? '',
    image: dto.imageUrl ?? '',
    productCount: dto.productCount,
    isActive: dto.isActive,
  };
}

export function mapProductDto(dto: BackendProductDto): Product {
  return {
    id: String(dto.id),
    sku: dto.sku,
    name: dto.name,
    slug: dto.slug,
    categoryId: String(dto.categoryId),
    categoryName: dto.categoryName,
    brand: dto.brand,
    shortDescription: dto.shortDescription,
    description: dto.description,
    price: Number(dto.price),
    originalPrice: dto.originalPrice !== null ? Number(dto.originalPrice) : undefined,
    discountPercent: dto.discountPercent ?? undefined,
    rating: Number(dto.rating),
    reviewCount: dto.reviewCount,
    stock: dto.stock,
    lowStockThreshold: dto.lowStockThreshold,
    stockStatus: dto.stockStatus,
    images: Array.isArray(dto.images) ? dto.images : [],
    specifications: Array.isArray(dto.specifications) ? dto.specifications : [],
    isFeatured: dto.isFeatured,
    isTrending: dto.isTrending,
    isActive: dto.isActive,
    createdAt: dto.createdAt,
  };
}

export function mapPagedProducts(
  dto: BackendPagedResponse<BackendProductDto>
): PaginatedResult<Product> {
  return {
    items: dto.items.map(mapProductDto),
    totalItems: dto.totalItems,
    currentPage: dto.currentPage,
    totalPages: dto.totalPages,
    pageSize: dto.pageSize,
  };
}

export function mapCartItemDto(dto: BackendCartItemDto): CartItem {
  const product: Product = {
    id: String(dto.productId),
    sku: dto.sku,
    name: dto.productName,
    slug: '',
    categoryId: '',
    categoryName: '',
    brand: '',
    shortDescription: '',
    description: '',
    price: Number(dto.unitPrice),
    rating: 0,
    reviewCount: 0,
    stock: dto.availableStock,
    lowStockThreshold: 10,
    images: dto.imageUrl ? [dto.imageUrl] : [],
    specifications: [],
    createdAt: '',
  };

  return {
    product,
    quantity: dto.quantity,
  };
}

export interface MappedCart {
  cartId: string;
  userId: string;
  items: CartItem[];
  summary: CartSummary;
}

export function mapCartDto(dto: BackendCartDto): MappedCart {
  return {
    cartId: String(dto.cartId),
    userId: String(dto.userId),
    items: dto.items.map(mapCartItemDto),
    summary: {
      currency: dto.currency,
      itemCount: dto.itemCount,
      subtotal: Number(dto.subtotal),
      shippingFee: Number(dto.shippingFee),
      taxAmount: Number(dto.taxAmount),
      total: Number(dto.total),
      freeShippingRemaining: Number(dto.freeShippingRemaining),
    },
  };
}

export function mapWishlistProductIds(dto: BackendWishlistDto): string[] {
  return dto.items.map((item) => String(item.productId));
}

export function mapWishlistItemToProduct(item: BackendWishlistItemDto): Product {
  return {
    id: String(item.productId),
    sku: item.sku,
    name: item.productName,
    slug: '',
    categoryId: '',
    categoryName: '',
    brand: '',
    shortDescription: '',
    description: '',
    price: Number(item.price),
    rating: 0,
    reviewCount: 0,
    stock: item.stock,
    lowStockThreshold: 10,
    images: item.imageUrl ? [item.imageUrl] : [],
    specifications: [],
    createdAt: item.addedAt,
  };
}

export function mapPaymentMethod(method: BackendPaymentMethod | undefined): PaymentMethod {
  switch (method) {
    case 'UPI':
      return 'UPI_DEMO';
    case 'COD':
      return 'COD_DEMO';
    case 'CARD':
    case 'NET_BANKING':
    default:
      return 'CARD_DEMO';
  }
}

export function mapPaymentDto(dto: BackendPaymentDto): OrderPayment {
  return {
    id: String(dto.id),
    orderId: String(dto.orderId),
    paymentMethod: dto.paymentMethod,
    provider: dto.provider,
    providerReference: dto.providerReference,
    gatewayOrderId: dto.gatewayOrderId ?? null,
    gatewayPaymentId: dto.gatewayPaymentId ?? null,
    paymentSessionId: dto.paymentSessionId ?? null,
    amount: Number(dto.amount),
    currency: dto.currency,
    status: dto.status,
    failureReason: dto.failureReason ?? null,
    simulated: Boolean(dto.simulated),
    paidAt: dto.paidAt,
    createdAt: dto.createdAt,
  };
}

export function mapOrderItemDto(dto: BackendOrderItemDto): OrderItem {
  return {
    productId: String(dto.productId),
    productName: dto.productName,
    productImage: dto.productImageUrl ?? '',
    sku: dto.sku,
    unitPrice: Number(dto.unitPrice),
    quantity: dto.quantity,
    lineTotal: Number(dto.lineTotal),
  };
}

export function mapOrderDto(dto: BackendOrderDto): Order {
  const payments = Array.isArray(dto.payments) ? dto.payments.map(mapPaymentDto) : [];
  const primaryPayment = payments[0];

  return {
    id: String(dto.id),
    orderNumber: dto.orderNumber,
    customerId: String(dto.customerId),
    customerName: dto.customerName,
    customerEmail: dto.customerEmail,
    items: dto.items.map(mapOrderItemDto),
    subtotal: Number(dto.subtotal),
    shippingFee: Number(dto.shippingFee),
    taxAmount: Number(dto.taxAmount),
    totalAmount: Number(dto.totalAmount),
    status: dto.status,
    paymentMethod: mapPaymentMethod(primaryPayment?.paymentMethod),
    payments,
    shippingAddress: {
      id:
        dto.shippingAddress.addressId !== null
          ? String(dto.shippingAddress.addressId)
          : undefined,
      recipientName: dto.shippingAddress.recipientName,
      phone: dto.shippingAddress.phone,
      street: dto.shippingAddress.street,
      city: dto.shippingAddress.city,
      state: dto.shippingAddress.state,
      postalCode: dto.shippingAddress.postalCode,
      country: dto.shippingAddress.country,
    },
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    estimatedDelivery: dto.estimatedDelivery ?? undefined,
  };
}

export function mapReviewDto(dto: BackendReviewDto): ProductReview {
  return {
    id: String(dto.id),
    productId: String(dto.productId),
    productName: dto.productName ?? undefined,
    userId: String(dto.userId),
    userName: dto.userName,
    rating: dto.rating,
    title: dto.title,
    comment: dto.comment,
    isVerifiedPurchase: dto.isVerifiedPurchase,
    status: dto.status ?? 'APPROVED',
    moderationReason: dto.moderationReason ?? null,
    moderatedAt: dto.moderatedAt ?? null,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

export interface MappedInventory {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  quantityOnHand: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  stockStatus: StockStatus;
  updatedAt: string;
}

export function mapInventoryDto(dto: BackendInventoryDto): MappedInventory {
  return {
    id: String(dto.id),
    productId: String(dto.productId),
    productName: dto.productName,
    sku: dto.sku,
    quantityOnHand: dto.quantityOnHand,
    reservedQuantity: dto.reservedQuantity,
    lowStockThreshold: dto.lowStockThreshold,
    stockStatus: dto.stockStatus,
    updatedAt: dto.updatedAt,
  };
}

export type StockMovementType =
  | 'RESTOCK'
  | 'ORDER_PLACED'
  | 'ORDER_CANCELLED'
  | 'ORDER_REFUNDED'
  | 'MANUAL_ADJUSTMENT';

export interface BackendStockMovementDto {
  id: number;
  productId: number;
  movementType: StockMovementType;
  quantityDelta: number;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: number | null;
  note: string | null;
  createdByUserId: number | null;
  createdAt: string;
}

export interface MappedStockMovement {
  id: string;
  productId: string;
  movementType: StockMovementType;
  quantityDelta: number;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdByUserId: string | null;
  createdAt: string;
}

export function mapStockMovementDto(dto: BackendStockMovementDto): MappedStockMovement {
  return {
    id: String(dto.id),
    productId: String(dto.productId),
    movementType: dto.movementType,
    quantityDelta: dto.quantityDelta,
    balanceAfter: dto.balanceAfter,
    referenceType: dto.referenceType,
    referenceId: dto.referenceId !== null ? String(dto.referenceId) : null,
    note: dto.note,
    createdByUserId: dto.createdByUserId !== null ? String(dto.createdByUserId) : null,
    createdAt: dto.createdAt,
  };
}

export function mapPagedOrders(
  dto: BackendPagedResponse<BackendOrderDto>
): PaginatedResult<Order> {
  return {
    items: Array.isArray(dto.items) ? dto.items.map(mapOrderDto) : [],
    totalItems: dto.totalItems,
    currentPage: dto.currentPage,
    totalPages: dto.totalPages,
    pageSize: dto.pageSize,
  };
}

export interface BackendGatewayOrderResponse {
  paymentId: number;
  orderId: number;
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

export function mapGatewayOrderResponse(dto: BackendGatewayOrderResponse): GatewayOrderSession {
  return {
    paymentId: String(dto.paymentId),
    orderId: String(dto.orderId),
    orderNumber: dto.orderNumber,
    provider: dto.provider,
    keyId: dto.keyId,
    gatewayOrderId: dto.gatewayOrderId,
    paymentSessionId: dto.paymentSessionId,
    amountInPaise: dto.amountInPaise,
    amount: Number(dto.amount),
    currency: dto.currency,
    sandboxMode: dto.sandboxMode,
    status: dto.status,
  };
}

export interface BackendPaymentTransactionDto {
  id: number;
  paymentId: number;
  orderId: number;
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

export function mapPaymentTransactionDto(dto: BackendPaymentTransactionDto): PaymentTransaction {
  return {
    id: String(dto.id),
    paymentId: String(dto.paymentId),
    orderId: String(dto.orderId),
    transactionType: dto.transactionType,
    gatewayProvider: dto.gatewayProvider,
    gatewayOrderId: dto.gatewayOrderId,
    gatewayPaymentId: dto.gatewayPaymentId,
    webhookEventId: dto.webhookEventId,
    amount: Number(dto.amount),
    currency: dto.currency,
    status: dto.status,
    signatureVerified: dto.signatureVerified,
    simulated: dto.simulated,
    details: dto.details,
    createdAt: dto.createdAt,
  };
}

export interface BackendCancellationRequestDto {
  id: number;
  orderId: number;
  orderNumber: string;
  userId: number;
  customerName: string;
  customerEmail: string;
  reason: string;
  status: CancellationStatus;
  adminNote: string | null;
  reviewedBy: number | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function mapCancellationRequestDto(dto: BackendCancellationRequestDto): CancellationRequest {
  return {
    id: String(dto.id),
    orderId: String(dto.orderId),
    orderNumber: dto.orderNumber,
    userId: String(dto.userId),
    customerName: dto.customerName,
    customerEmail: dto.customerEmail,
    reason: dto.reason,
    status: dto.status,
    adminNote: dto.adminNote,
    reviewedBy: dto.reviewedBy !== null ? String(dto.reviewedBy) : null,
    reviewedByName: dto.reviewedByName,
    reviewedAt: dto.reviewedAt,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

export interface BackendRefundDto {
  id: number;
  orderId: number;
  orderNumber: string;
  paymentId: number;
  cancellationRequestId: number | null;
  amount: number;
  currency: string;
  provider: string;
  gatewayRefundId: string | null;
  refundReference: string;
  status: RefundStatus;
  simulated: boolean;
  reason: string | null;
  initiatedBy: number | null;
  processedAt: string | null;
  createdAt: string;
}

export function mapRefundDto(dto: BackendRefundDto): OrderRefund {
  return {
    id: String(dto.id),
    orderId: String(dto.orderId),
    orderNumber: dto.orderNumber,
    paymentId: String(dto.paymentId),
    cancellationRequestId:
      dto.cancellationRequestId !== null ? String(dto.cancellationRequestId) : null,
    amount: Number(dto.amount),
    currency: dto.currency,
    provider: dto.provider,
    gatewayRefundId: dto.gatewayRefundId,
    refundReference: dto.refundReference,
    status: dto.status,
    simulated: dto.simulated,
    reason: dto.reason,
    initiatedBy: dto.initiatedBy !== null ? String(dto.initiatedBy) : null,
    processedAt: dto.processedAt,
    createdAt: dto.createdAt,
  };
}

export interface BackendShipmentHistoryDto {
  id: number;
  status: ShipmentStatus;
  location: string | null;
  note: string | null;
  updatedByName: string | null;
  createdAt: string;
}

export interface BackendShipmentDto {
  id: number;
  orderId: number;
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
  history: BackendShipmentHistoryDto[];
}

export function mapShipmentDto(dto: BackendShipmentDto): OrderShipment {
  const history: ShipmentHistoryEntry[] = Array.isArray(dto.history)
    ? dto.history.map((h) => ({
        id: String(h.id),
        status: h.status,
        location: h.location,
        note: h.note,
        updatedByName: h.updatedByName,
        createdAt: h.createdAt,
      }))
    : [];

  return {
    id: String(dto.id),
    orderId: String(dto.orderId),
    orderNumber: dto.orderNumber,
    carrierName: dto.carrierName,
    trackingNumber: dto.trackingNumber,
    trackingMode: dto.trackingMode,
    status: dto.status,
    shippedAt: dto.shippedAt,
    estimatedDeliveryDate: dto.estimatedDeliveryDate,
    deliveredAt: dto.deliveredAt,
    notes: dto.notes,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    history,
  };
}

export interface BackendEmailNotificationDto {
  id: number;
  eventType: EmailEventType;
  recipientEmail: string;
  subject: string;
  deliveryStatus: EmailDeliveryStatus;
  provider: string;
  referenceType: string | null;
  referenceId: number | null;
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string;
}

export function mapEmailNotificationDto(dto: BackendEmailNotificationDto): EmailNotification {
  return {
    id: String(dto.id),
    eventType: dto.eventType,
    recipientEmail: dto.recipientEmail,
    subject: dto.subject,
    deliveryStatus: dto.deliveryStatus,
    provider: dto.provider,
    referenceType: dto.referenceType,
    referenceId: dto.referenceId !== null ? String(dto.referenceId) : null,
    errorMessage: dto.errorMessage,
    sentAt: dto.sentAt,
    createdAt: dto.createdAt,
  };
}

export function mapPagedReviews(
  dto: BackendPagedResponse<BackendReviewDto>
): PaginatedResult<ProductReview> {
  return {
    items: Array.isArray(dto.items) ? dto.items.map(mapReviewDto) : [],
    totalItems: dto.totalItems,
    currentPage: dto.currentPage,
    totalPages: dto.totalPages,
    pageSize: dto.pageSize,
  };
}

export function mapPagedCancellations(
  dto: BackendPagedResponse<BackendCancellationRequestDto>
): PaginatedResult<CancellationRequest> {
  return {
    items: Array.isArray(dto.items) ? dto.items.map(mapCancellationRequestDto) : [],
    totalItems: dto.totalItems,
    currentPage: dto.currentPage,
    totalPages: dto.totalPages,
    pageSize: dto.pageSize,
  };
}
