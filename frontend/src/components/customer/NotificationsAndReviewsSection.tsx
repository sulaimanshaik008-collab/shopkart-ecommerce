import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, MessageSquare, RefreshCw, Star, Trash2 } from 'lucide-react';
import { EmailNotification, ProductReview } from '../../types';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { notificationService } from '../../services/notificationService';
import { reviewService } from '../../services/reviewService';
import { formatDate } from '../../utils/formatters';
import { Button, Modal, StatusBadge, getWorkflowStatusTone } from '../common';

export const NotificationsAndReviewsSection: React.FC = () => {
  const [notifications, setNotifications] = useState<EmailNotification[]>([]);
  const [notifLoading, setNotifLoading] = useState(!IS_MOCK_MODE);
  const [notifError, setNotifError] = useState<string | null>(null);

  const [myReviews, setMyReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(!IS_MOCK_MODE);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [deletingReview, setDeletingReview] = useState<ProductReview | null>(null);
  const [isDeletingReview, setIsDeletingReview] = useState(false);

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

  const handleConfirmDeleteReview = async () => {
    if (!deletingReview || isDeletingReview) return;
    setIsDeletingReview(true);
    try {
      await reviewService.deleteReview(deletingReview.id);
      setMyReviews((prev) => prev.filter((r) => r.id !== deletingReview.id));
      setDeletingReview(null);
    } catch (err) {
      setReviewsError(normalizeAxiosError(err).message);
      setDeletingReview(null);
    } finally {
      setIsDeletingReview(false);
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
          <p className="mt-4 text-xs text-[#4B5563]">Loading notification history...</p>
        ) : notifError ? (
          <p className="mt-4 text-xs font-medium text-[#B91C1C]">{notifError}</p>
        ) : notifications.length === 0 ? (
          <p className="mt-4 text-xs text-[#4B5563]">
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
                        ? 'LOGGED IN ACCOUNT'
                        : n.deliveryStatus
                    }
                    tone={getWorkflowStatusTone(n.deliveryStatus)}
                  />
                </div>
                <p className="mt-1 text-xs text-[#4B5563]">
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
          <p className="mt-4 text-xs text-[#4B5563]">Loading your reviews...</p>
        ) : reviewsError ? (
          <p className="mt-4 text-xs font-medium text-[#B91C1C]">{reviewsError}</p>
        ) : myReviews.length === 0 ? (
          <p className="mt-4 text-xs text-[#4B5563]">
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
                  <Link
                    to={`/products/${review.productId}`}
                    className="font-semibold text-[#111827] hover:text-[#4F46E5] hover:underline"
                  >
                    {review.productName || `Product #${review.productId}`}
                  </Link>
                  <StatusBadge
                    label={review.status || 'APPROVED'}
                    tone={getWorkflowStatusTone(review.status || 'APPROVED')}
                  />
                </div>
                <div className="mt-1.5 flex items-center gap-1 text-amber-500">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={`h-3 w-3 ${idx < review.rating ? 'fill-current' : 'text-gray-300'}`}
                    />
                  ))}
                  <span className="ml-1.5 text-xs text-[#4B5563]">
                    {formatDate(review.createdAt)}
                  </span>
                </div>
                {review.title && (
                  <p className="mt-1.5 text-sm font-semibold text-[#111827]">{review.title}</p>
                )}
                {review.comment && <p className="mt-1 text-[13px] text-[#4B5563]">{review.comment}</p>}
                {review.moderationReason && (
                  <p className="mt-1.5 rounded bg-[#FEF2F2] px-2.5 py-1 text-xs text-[#B91C1C]">
                    Moderation note: {review.moderationReason}
                  </p>
                )}
                <div className="mt-2.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDeletingReview(review)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#B91C1C] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C]"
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

      <Modal
        isOpen={Boolean(deletingReview)}
        onClose={() => {
          if (!isDeletingReview) setDeletingReview(null);
        }}
        preventClose={isDeletingReview}
        title="Delete Review?"
        description="This permanently removes your review from the product page."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={isDeletingReview}
              onClick={() => setDeletingReview(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isDeletingReview}
              onClick={() => void handleConfirmDeleteReview()}
            >
              Delete Review
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#4B5563]">
          Remove review for{' '}
          <strong className="text-[#111827]">
            {deletingReview?.productName || `Product #${deletingReview?.productId}`}
          </strong>
          ?
        </p>
      </Modal>
    </div>
  );
};
