import React, { useCallback, useEffect, useState } from 'react';
import { Bell, MessageSquare, RefreshCw, Star, Trash2 } from 'lucide-react';
import { EmailNotification, ProductReview } from '../../types';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { notificationService } from '../../services/notificationService';
import { reviewService } from '../../services/reviewService';
import { formatDate } from '../../utils/formatters';
import { Button, StatusBadge, getWorkflowStatusTone } from '../common';

export const NotificationsAndReviewsSection: React.FC = () => {
  const [notifications, setNotifications] = useState<EmailNotification[]>([]);
  const [notifLoading, setNotifLoading] = useState(!IS_MOCK_MODE);
  const [notifError, setNotifError] = useState<string | null>(null);

  const [myReviews, setMyReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(!IS_MOCK_MODE);
  const [reviewsError, setReviewsError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (IS_MOCK_MODE) {
      setNotifLoading(false);
      setReviewsLoading(false);
      return;
    }

    setNotifLoading(true);
    setReviewsLoading(true);
    setNotifError(null);
    setReviewsError(null);

    const [nRes, rRes] = await Promise.allSettled([
      notificationService.getMyNotifications(),
      reviewService.getMyReviews(),
    ]);

    if (nRes.status === 'fulfilled') {
      setNotifications(nRes.value);
    } else {
      setNotifError(normalizeAxiosError(nRes.reason).message);
    }
    setNotifLoading(false);

    if (rRes.status === 'fulfilled') {
      setMyReviews(rRes.value);
    } else {
      setReviewsError(normalizeAxiosError(rRes.reason).message);
    }
    setReviewsLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDeleteReview = async (reviewId: string) => {
    try {
      await reviewService.deleteReview(reviewId);
      setMyReviews((prev) => prev.filter((r) => r.id !== reviewId));
    } catch (err) {
      setReviewsError(normalizeAxiosError(err).message);
    }
  };

  if (IS_MOCK_MODE) {
    return null;
  }

  return (
    <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
      {/* Transactional Email Notification Log */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4.5 w-4.5 text-[#4F46E5]" />
            <h2 className="text-base font-bold text-[#111827]">Notification Updates</h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void loadData()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        </div>

        {notifLoading ? (
          <p className="mt-4 text-xs text-[#6B7280]">Loading notification history...</p>
        ) : notifError ? (
          <p className="mt-4 text-xs text-[#DC2626]">{notifError}</p>
        ) : notifications.length === 0 ? (
          <p className="mt-4 text-xs text-[#6B7280]">
            Transactional account, order, payment, refund, and shipment alerts will appear here.
          </p>
        ) : (
          <ul className="mt-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {notifications.map((n) => (
              <li
                key={n.id}
                className="rounded-xl border border-gray-200 bg-[#F9FAFB] p-3.5 text-[13px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#111827]">{n.subject}</span>
                  <StatusBadge
                    label={
                      n.deliveryStatus === 'SKIPPED_UNCONFIGURED'
                        ? 'RECORDED (SMTP UNSET)'
                        : n.deliveryStatus
                    }
                    tone={getWorkflowStatusTone(n.deliveryStatus)}
                  />
                </div>
                <p className="mt-1 text-xs text-[#6B7280]">
                  {n.eventType} • {formatDate(n.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* My Product Reviews & Moderation Status */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4.5 w-4.5 text-[#4F46E5]" />
            <h2 className="text-base font-bold text-[#111827]">My Product Reviews</h2>
          </div>
        </div>

        {reviewsLoading ? (
          <p className="mt-4 text-xs text-[#6B7280]">Loading your reviews...</p>
        ) : reviewsError ? (
          <p className="mt-4 text-xs text-[#DC2626]">{reviewsError}</p>
        ) : myReviews.length === 0 ? (
          <p className="mt-4 text-xs text-[#6B7280]">
            You have not submitted any product reviews yet.
          </p>
        ) : (
          <ul className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
            {myReviews.map((review) => (
              <li
                key={review.id}
                className="rounded-xl border border-gray-200 bg-[#F9FAFB] p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#111827]">
                    {review.productName || `Product #${review.productId}`}
                  </span>
                  <StatusBadge
                    label={review.status || 'APPROVED'}
                    tone={getWorkflowStatusTone(review.status || 'APPROVED')}
                  />
                </div>
                <div className="mt-1.5 flex items-center gap-1 text-amber-400">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={`h-3 w-3 ${idx < review.rating ? 'fill-current' : 'text-gray-300'}`}
                    />
                  ))}
                  <span className="ml-1.5 text-xs text-[#6B7280]">
                    {formatDate(review.createdAt)}
                  </span>
                </div>
                {review.title && (
                  <p className="mt-1.5 text-sm font-semibold text-[#111827]">{review.title}</p>
                )}
                {review.comment && <p className="mt-1 text-[13px] text-[#4B5563]">{review.comment}</p>}
                {review.moderationReason && (
                  <p className="mt-1.5 rounded bg-red-50 px-2.5 py-1 text-xs text-[#DC2626]">
                    Moderation note: {review.moderationReason}
                  </p>
                )}
                <div className="mt-2.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleDeleteReview(review.id)}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 text-xs font-semibold text-[#DC2626] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Review
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
