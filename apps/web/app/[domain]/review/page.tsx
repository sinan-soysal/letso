'use client';

import { useState, useCallback } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

const ratingLabels = ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

interface RatingFieldProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
}

function RatingField({ label, value, onChange }: RatingFieldProps) {
  return (
    <div>
      <p className="mb-1 text-sm font-medium text-gray-700">{label}</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            className={`text-2xl transition-colors ${
              star <= value ? 'text-yellow-400' : 'text-gray-200'
            } hover:text-yellow-300`}
          >
            ★
          </button>
        ))}
        {value > 0 && <span className="ml-2 text-sm text-gray-500">{ratingLabels[value - 1]}</span>}
      </div>
    </div>
  );
}

export default function ReviewPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const domain = params.domain as string;
  const bookingId = searchParams.get('bookingId') || '';

  const [email, setEmail] = useState('');
  const [cleanliness, setCleanliness] = useState(0);
  const [accuracy, setAccuracy] = useState(0);
  const [communication, setCommunication] = useState(0);
  const [overall, setOverall] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = email && cleanliness > 0 && accuracy > 0 && communication > 0 && overall > 0;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await apiClient('/reviews', {
        method: 'POST',
        body: {
          bookingId,
          email,
          cleanlinessRating: cleanliness,
          accuracyRating: accuracy,
          communicationRating: communication,
          overallRating: overall,
          comment: comment.trim() || undefined,
        },
        auth: false,
      });
      setSubmitted(true);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to submit review';
      if (message.includes('403')) {
        setError('Email does not match the booking. Please use the email you booked with.');
      } else if (message.includes('409')) {
        setError('You have already submitted a review for this booking.');
      } else {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }, [
    canSubmit,
    submitting,
    bookingId,
    email,
    cleanliness,
    accuracy,
    communication,
    overall,
    comment,
  ]);

  if (!bookingId) {
    return (
      <main>
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="mb-4 text-2xl font-bold text-gray-900">Review not available</h1>
          <p className="text-gray-600">No booking specified.</p>
        </div>
      </main>
    );
  }

  if (submitted) {
    return (
      <main>
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <div className="rounded-lg bg-green-50 p-8">
            <div className="mb-3 text-4xl">✓</div>
            <h2 className="mb-2 text-2xl font-bold text-green-800">Thank You!</h2>
            <p className="mb-6 text-green-600">Your review has been submitted and published.</p>
            <Button onClick={() => router.push(`/${domain}`)}>Back to property</Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main>
      <div className="mx-auto max-w-lg px-4 py-12">
        <button
          onClick={() => router.back()}
          className="mb-6 text-sm text-gray-500 hover:text-gray-700"
        >
          ← Back
        </button>

        <h1 className="mb-2 text-2xl font-bold text-gray-900">Leave a Review</h1>
        <p className="mb-8 text-gray-500">Share your experience to help future guests.</p>

        <Card>
          <div className="space-y-6">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Email used for booking
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                placeholder="you@example.com"
                required
              />
            </div>

            <RatingField label="Cleanliness" value={cleanliness} onChange={setCleanliness} />
            <RatingField label="Accuracy" value={accuracy} onChange={setAccuracy} />
            <RatingField label="Communication" value={communication} onChange={setCommunication} />
            <RatingField label="Overall experience" value={overall} onChange={setOverall} />

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Comment (optional)
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={4}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                placeholder="Tell others about your stay..."
                maxLength={2000}
              />
              <p className="mt-1 text-right text-xs text-gray-400">{comment.length}/2000</p>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <Button className="w-full" onClick={handleSubmit} disabled={!canSubmit || submitting}>
              {submitting ? <Spinner size="sm" /> : 'Submit Review'}
            </Button>
          </div>
        </Card>
      </div>
    </main>
  );
}
