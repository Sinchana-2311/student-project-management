import React, { useState } from 'react';
import { ErrorMessage } from '../components/ErrorMessage';
import { FormInput } from '../components/FormInput';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { apiClient } from '../services/api';
import { extractApiError, formatShortDate } from '../utils/projectMetrics';

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [saving, setSaving] = useState(false);
  const [resetSending, setResetSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
        department: department.trim(),
      });
      setSuccess('Profile details updated.');
    } catch (err) {
      setError(extractApiError(err, 'Could not update profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setSuccess(null);
    setResetSending(true);
    try {
      const res = await apiClient.post('/auth/forgot-password', { email: user.email });
      setSuccess(res.data?.data?.message || 'Password reset email dispatched.');
    } catch (err) {
      setError(extractApiError(err, 'Failed to request password reset.'));
    } finally {
      setResetSending(false);
    }
  };

  return (
    <DashboardLayout title="My Profile">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-lg border border-[#E8E8E5] bg-white p-6">
          <div className="border-b border-[#E8E8E5] pb-4">
            <h2 className="font-display text-base font-semibold text-[#252525]">
              Account Information
            </h2>
            <p className="mt-1 text-xs text-[#777777]">
              Role: <span className="capitalize text-[#252525] font-medium">{user.role}</span> · Joined{' '}
              <span className="tabular-nums">{formatShortDate(user.created_at)}</span>
            </p>
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <ErrorMessage message={error} onDismiss={() => setError(null)} />
            <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

            <FormInput label="Email Address" value={user.email} disabled className="bg-[#FAFAF9] text-[#777777]" />

            <FormInput
              label="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormInput
                label="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 234-8910"
              />
              <FormInput
                label="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Computer Science"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>

        <div className="rounded-lg border border-[#E8E8E5] bg-white p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#252525]">
                Password Security
              </h2>
              <p className="mt-1 text-xs text-[#777777]">
                Request a password reset email through Supabase Authentication.
              </p>
            </div>
            <button
              type="button"
              onClick={handlePasswordReset}
              disabled={resetSending}
              className="rounded-md border border-[#E8E8E5] bg-white px-4 py-2 text-xs font-medium text-[#252525] hover:bg-[#F7F7F5] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {resetSending ? 'Sending...' : 'Send Password Reset'}
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
