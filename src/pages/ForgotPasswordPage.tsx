import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorMessage } from '../components/ErrorMessage';
import { FormInput } from '../components/FormInput';
import { apiClient } from '../services/api';
import { extractApiError } from '../utils/projectMetrics';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!email.trim().includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.post('/auth/forgot-password', { email: email.trim() });
      setSuccess(res.data?.data?.message || 'Password reset instructions sent.');
    } catch (err) {
      setError(extractApiError(err, 'Failed to process password reset request.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F7F7F5] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#252525]">
            Reset Password
          </h1>
          <p className="mt-1.5 text-sm text-[#777777]">
            Enter your institutional email address to receive password reset instructions.
          </p>
        </div>

        <div className="rounded-lg border border-[#E8E8E5] bg-white p-6">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <ErrorMessage message={error} onDismiss={() => setError(null)} />
            <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

            <FormInput
              label="Institutional Email"
              type="email"
              placeholder="name@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-[#252525] px-4 py-2 text-sm font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {submitting ? 'Sending...' : 'Send reset instructions'}
            </button>

            <p className="text-center text-xs text-[#777777]">
              <Link to="/login" className="font-medium text-[#252525] hover:underline">
                Return to sign in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
