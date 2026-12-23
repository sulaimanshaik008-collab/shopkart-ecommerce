import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, RefreshCw, Star, Trash2, XCircle } from 'lucide-react';
import { ProductReview, ReviewStatus } from '../../types';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { adminService } from '../../services/adminService';
import { formatDate } from '../../utils/formatters';
import {
  Button,
  DataTable,
  DataTableColumn,
  LoadingSpinner,
  Modal,
  Pagination,
  SearchBar,
  StatusBadge,
  getWorkflowStatusTone,
} from '../../components/common';

export const AdminReviewsPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | ReviewStatus>('PENDING');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(!IS_MOCK_MODE);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [busyReviewId, setBusyReviewId] = useState<string | null>(null);
  const [rejectingReview, setRejectingReview] = useState<ProductReview | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [isModerating, setIsModerating] = useState(false);
  const [deletingReview, setDeletingReview] = useState<ProductReview | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadReviews = useCallback(async () => {
    if (IS_MOCK_MODE) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const res = await adminService.getAdminReviews({
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        page,
        pageSize: 15,
      });
      setReviews(res.items);
      setTotalItems(res.totalItems);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(normalizeAxiosError(err).message);
      setReviews([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const handleApprove = async (reviewId: string) => {
    if (busyReviewId) return;
    setBusyReviewId(reviewId);
    setError(null);
    setFeedback(null);
    try {
      await adminService.approveReview(reviewId);
      setFeedback(`Review #${reviewId} approved for public display.`);
      await loadReviews();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
    } finally {
      setBusyReviewId(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectingReview || !rejectReason.trim() || isModerating) return;
    setIsModerating(true);
    setError(null);
    setFeedback(null);
    try {
      await adminService.rejectReview(rejectingReview.id, rejectReason);
      setFeedback(`Review #${rejectingReview.id} rejected.`);
      setRejectingReview(null);
      setRejectReason('');
      await loadReviews();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
    } finally {
      setIsModerating(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingReview || isDeleting) return;
    setIsDeleting(true);
    setError(null);
    setFeedback(null);
    try {
      await adminService.deleteAdminReview(deletingReview.id);
      setFeedback(`Review #${deletingReview.id} deleted.`);
      setDeletingReview(null);
      await loadReviews();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return reviews;
    return reviews.filter(
      (r) =>
        (r.productName || '').toLowerCase().includes(q) ||
        r.userName.toLowerCase().includes(q) ||
        (r.title || '').toLowerCase().includes(q) ||
        (r.comment || '').toLowerCase().includes(q)
    );
  }, [reviews, search]);

  const columns: DataTableColumn<ProductReview>[] = [
    {
      key: 'product',
      header: 'Product & Customer',
      render: (r) => (
        <div>
          <p className="font-semibold text-[#111827]">
            {r.productName || `Product #${r.productId}`}
          </p>
          <p className="text-xs text-[#4B5563]">
            By {r.userName} • {formatDate(r.createdAt)}
            {r.isVerifiedPurchase ? ' • Verified Purchase' : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'rating',
      header: 'Review',
      render: (r) => (
        <div className="max-w-md">
          <div className="flex items-center gap-0.5 text-amber-400">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Star
                key={idx}
                className={`h-3.5 w-3.5 ${idx < r.rating ? 'fill-current' : 'text-gray-200'}`}
              />
            ))}
          </div>
          {r.title && <p className="mt-1 text-xs font-semibold text-[#111827]">{r.title}</p>}
          {r.comment && <p className="mt-0.5 line-clamp-2 text-xs text-[#4B5563]">{r.comment}</p>}
          {r.moderationReason && (
            <p className="mt-1 text-xs text-[#B91C1C]">Reason: {r.moderationReason}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (r) => (
        <StatusBadge
          label={r.status || 'PENDING'}
          tone={getWorkflowStatusTone(r.status || 'PENDING')}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Moderation',
      align: 'right',
      render: (r) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          {r.status !== 'APPROVED' && (
            <Button
              size="sm"
              variant="outline"
              isLoading={busyReviewId === r.id}
              disabled={Boolean(busyReviewId)}
              onClick={() => void handleApprove(r.id)}
              leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />}
            >
              Approve
            </Button>
          )}
          {r.status !== 'REJECTED' && (
            <Button
              size="sm"
              variant="outline"
              disabled={Boolean(busyReviewId)}
              onClick={() => {
                setRejectingReview(r);
                setRejectReason('');
              }}
              leftIcon={<XCircle className="h-3.5 w-3.5 text-[#B91C1C]" />}
            >
              Reject
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            disabled={Boolean(busyReviewId)}
            onClick={() => setDeletingReview(r)}
            leftIcon={<Trash2 className="h-3.5 w-3.5 text-[#B91C1C]" />}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] sm:text-[28px]">
            Review Moderation
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {totalItems} review(s) matched. Only approved reviews appear on public product pages.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-56">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search loaded reviews..."
              compact
            />
          </div>
          <select
            aria-label="Filter reviews by moderation status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | ReviewStatus);
              setPage(1);
            }}
            className="sk-select"
          >
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="ALL">All Reviews</option>
          </select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadReviews()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        </div>
      </div>

      {IS_MOCK_MODE && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-indigo-200 bg-[#EEF2FF] px-4 py-3 text-sm text-[#3730A3]"
        >
          <Info className="h-4 w-4 shrink-0" />
          <span>
            Review moderation requires live backend APIs and is disabled in local mock mode.
          </span>
        </div>
      )}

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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-semibold underline"
            >
              Dismiss
            </button>
            <Button variant="outline" size="sm" onClick={() => void loadReviews()}>
              Retry
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="py-12">
          <LoadingSpinner label="Loading reviews..." />
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={filteredReviews}
            rowKey={(r) => r.id}
            emptyMessage="No reviews match the selected moderation status."
          />
          {totalPages > 1 && (
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          )}
        </>
      )}

      <Modal
        isOpen={Boolean(rejectingReview)}
        onClose={() => {
          if (!isModerating) setRejectingReview(null);
        }}
        preventClose={isModerating}
        title="Reject Customer Review"
        description="Provide a moderation reason explaining why the review will not be published."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectingReview(null)} disabled={isModerating}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleRejectConfirm()}
              isLoading={isModerating}
              disabled={!rejectReason.trim() || isModerating}
            >
              Reject Review
            </Button>
          </>
        }
      >
        <div>
          <label htmlFor="reject-reason-input" className="mb-1.5 block text-xs font-semibold text-[#1F2937]">
            Moderation Reason
          </label>
          <textarea
            id="reject-reason-input"
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g., Contains spam links or off-topic content"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-[#1F2937] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(deletingReview)}
        onClose={() => {
          if (!isDeleting) setDeletingReview(null);
        }}
        preventClose={isDeleting}
        title="Delete Customer Review"
        description="Permanently removes this customer review and updates the product's average rating."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeletingReview(null)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleDeleteConfirm()}
              isLoading={isDeleting}
              disabled={isDeleting}
            >
              Delete Review
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#1F2937]">
          Delete review by <strong className="text-[#111827]">{deletingReview?.userName}</strong> on{' '}
          <strong className="text-[#111827]">
            {deletingReview?.productName || `Product #${deletingReview?.productId ?? ''}`}
          </strong>
          ?
        </p>
      </Modal>
    </div>
  );
};
