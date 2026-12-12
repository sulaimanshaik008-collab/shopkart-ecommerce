package com.shopkart.entity;

public enum PaymentTransactionType {
    ORDER_CREATED,
    PAYMENT_AUTHORIZED,
    PAYMENT_CAPTURED,
    PAYMENT_FAILED,
    WEBHOOK_RECEIVED,
    REFUND_INITIATED,
    REFUND_PROCESSED,
    REFUND_FAILED
}
