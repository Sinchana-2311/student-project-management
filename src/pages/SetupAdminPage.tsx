import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ErrorMessage } from '../components/ErrorMessage';
import { FormInput } from '../components/FormInput';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../utils/projectMetrics';

export function SetupAdminPage() {
  const { bootstrapStatus, setupInitialAdmin } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('Academic Administration');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!bootstrapStatus.needsAdminSetup) {
    return <Navigate to="/login" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!email.trim().includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      await setupInitialAdmin({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        department: department.trim(),
        phone: phone.trim(),
        passcode,
      });
      navigate('/admin/dashboard');
    } catch (err) {
      setError(extractApiError(err, 'Failed to configure administrator account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F7F7F5] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6">
          <p className="text-xs font-medium text-[#777777]">One-Time First-Run Setup</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#252525]">
            Claim Administrator Account
          </h1>
          <p className="mt-1.5 text-sm text-[#777777]">
            Create the primary administrator account for this platform. This setup locks permanently after completion.
          </p>
        </div>

        <div className="rounded-lg border border-[#E8E8E5] bg-white p-6">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <ErrorMessage message={error} onDismiss={() => setError(null)} />

            <FormInput
              label="Administrator Full Name"
              placeholder="e.g. Dr. Rajeshwari Iyer"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />

            <FormInput
              label="Administrator Email"
              type="email"
              placeholder="admin@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormInput
                label="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
              <FormInput
                label="Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 800-0001"
              />
            </div>

            <FormInput
              label="Password"
              type="password"
              placeholder="Min 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {bootstrapStatus.requiresAdminPasscode && (
              <FormInput
                label="Setup Passcode"
                type="password"
                placeholder="Server ADMIN_PASSCODE"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                required
              />
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-[#252525] px-4 py-2 text-sm font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {submitting ? 'Creating Administrator...' : 'Complete Admin Setup'}
            </button>

            <p className="text-center text-xs text-[#777777]">
              <Link to="/login" className="font-medium text-[#252525] hover:underline">
                Back to sign in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
