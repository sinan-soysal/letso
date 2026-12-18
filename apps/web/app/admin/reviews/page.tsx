'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Spinner } from '@/components/ui/spinner';

interface ReviewRow {
  review: {
    id: string;
    bookingId: string;
    cleanlinessRating: number;
    accuracyRating: number;
    communicationRating: number;
    overallRating: number;
    comment: string | null;
    hostReply: string | null;
    hostRepliedAt: string | null;
    publishedAt: string | null;
    createdAt: string;
  };
  guestName: string;
  unitName: string;
  propertyName: string;
}

function starDisplay(rating: number): string {
  return '★'.repeat(rating) + '☆'.repeat(5 - rating);
}

function formatDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function ReviewsPage() {
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReview, setSelectedReview] = useState<ReviewRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiClient<ReviewRow[]>('/admin/reviews');
      setRows(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openDetail(row: ReviewRow) {
    setSelectedReview(row);
    setDetailOpen(true);
  }

  function openReply(row: ReviewRow) {
    setSelectedReview(row);
    setReplyText(row.review.hostReply ?? '');
    setReplyOpen(true);
  }

  async function handleSubmitReply() {
    if (!selectedReview || !replyText.trim() || submittingReply) return;
    setSubmittingReply(true);
    try {
      await apiClient(`/admin/reviews/${selectedReview.review.id}/reply`, {
        method: 'PUT',
        body: { reply: replyText.trim() },
      });
      setReplyOpen(false);
      await load();
    } catch {
      // ignore
    } finally {
      setSubmittingReply(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Guest Reviews</h1>
      </div>

      {rows.length === 0 ? (
        <Card>
          <p className="py-8 text-center text-gray-500">No reviews yet.</p>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Guest
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Property
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Rating
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Reply
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Published
                </th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {rows.map((row) => (
                <tr
                  key={row.review.id}
                  className="cursor-pointer transition-colors hover:bg-gray-50"
                  onClick={() => openDetail(row)}
                >
                  <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                    {row.guestName}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                    {row.propertyName} &middot; {row.unitName}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-yellow-500">
                    {starDisplay(row.review.overallRating)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                    {formatDate(row.review.createdAt)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm">
                    {row.review.hostReply ? (
                      <span className="text-green-600">Replied</span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm">
                    {row.review.publishedAt ? (
                      <span className="text-green-600">Yes</span>
                    ) : (
                      <span className="text-yellow-600">No</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        openReply(row);
                      }}
                    >
                      {row.review.hostReply ? 'Edit Reply' : 'Reply'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail modal */}
      <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title="Review Detail">
        {selectedReview && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-gray-500">Guest</p>
                <p className="font-medium">{selectedReview.guestName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Property</p>
                <p className="font-medium">{selectedReview.propertyName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Unit</p>
                <p className="font-medium">{selectedReview.unitName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Submitted</p>
                <p className="font-medium">{formatDate(selectedReview.review.createdAt)}</p>
              </div>
            </div>

            <div>
              <p className="mb-1 text-sm text-gray-500">Ratings</p>
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <span className="w-36 text-sm text-gray-600">Cleanliness</span>
                  <span className="text-yellow-500">
                    {starDisplay(selectedReview.review.cleanlinessRating)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-36 text-sm text-gray-600">Accuracy</span>
                  <span className="text-yellow-500">
                    {starDisplay(selectedReview.review.accuracyRating)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-36 text-sm text-gray-600">Communication</span>
                  <span className="text-yellow-500">
                    {starDisplay(selectedReview.review.communicationRating)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-36 text-sm font-medium text-gray-700">Overall</span>
                  <span className="text-lg text-yellow-500">
                    {starDisplay(selectedReview.review.overallRating)}
                  </span>
                </div>
              </div>
            </div>

            {selectedReview.review.comment && (
              <div>
                <p className="mb-1 text-sm text-gray-500">Comment</p>
                <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                  {selectedReview.review.comment}
                </p>
              </div>
            )}

            {selectedReview.review.hostReply && (
              <div>
                <p className="mb-1 text-sm text-gray-500">
                  Your Reply ({formatDate(selectedReview.review.hostRepliedAt)})
                </p>
                <p className="rounded-lg bg-blue-50 p-3 text-sm text-gray-700">
                  {selectedReview.review.hostReply}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setDetailOpen(false);
                  openReply(selectedReview);
                }}
              >
                {selectedReview.review.hostReply ? 'Edit Reply' : 'Reply'}
              </Button>
              <Button onClick={() => setDetailOpen(false)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reply modal */}
      <Modal
        open={replyOpen}
        onClose={() => setReplyOpen(false)}
        title={selectedReview?.review.hostReply ? 'Edit Reply' : 'Reply to Review'}
      >
        {selectedReview && (
          <div className="space-y-4">
            {selectedReview.review.comment && (
              <div>
                <p className="mb-1 text-sm text-gray-500">Guest comment</p>
                <p className="rounded-lg bg-gray-50 p-3 text-sm italic text-gray-600">
                  &ldquo;{selectedReview.review.comment}&rdquo;
                </p>
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Your reply</label>
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                rows={4}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                placeholder="Thank the guest for their feedback..."
              />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setReplyOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSubmitReply} disabled={!replyText.trim() || submittingReply}>
                {submittingReply ? 'Saving...' : 'Save Reply'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
