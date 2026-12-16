import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorMessage } from '../components/ErrorMessage';
import { FormInput } from '../components/FormInput';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../utils/projectMetrics';

export function LoginPage() {
  const { login, loginDemo, bootstrapStatus } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const redirectForRole = (role: string) => {
    if (role === 'admin') return '/admin/dashboard';
    if (role === 'faculty') return '/faculty/dashboard';
    return '/dashboard';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      navigate(redirectForRole(user.role));
    } catch (err) {
      setError(extractApiError(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (role: 'student' | 'faculty') => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await loginDemo(role);
      navigate(redirectForRole(user.role));
    } catch (err) {
      setError(extractApiError(err, 'Unable to start preview session.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F7F7F5] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6">
          <p className="text-xs font-medium text-[#777777]">University Academic Workspace</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#252525]">
            Student Project Management Platform
          </h1>
          <p className="mt-1.5 text-sm text-[#777777]">
            Sign in to manage projects, teams, deliverables, and faculty reviews.
          </p>
        </div>

        <div className="rounded-lg border border-[#E8E8E5] bg-white p-6">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <ErrorMessage message={error} onDismiss={() => setError(null)} />

            <FormInput
              label="Institutional Email"
              type="email"
              placeholder="name@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />

            <FormInput
              label="Password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />

            <div className="flex items-center justify-between text-xs">
              <Link to="/forgot-password" className="text-[#777777] hover:text-[#252525] hover:underline">
                Forgot password?
              </Link>
              <Link to="/register" className="font-medium text-[#252525] hover:underline">
                Create account
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-[#252525] px-4 py-2 text-sm font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          {(bootstrapStatus.demoEnabled || bootstrapStatus.needsAdminSetup) && (
            <div className="mt-5 border-t border-[#E8E8E5] pt-4 space-y-2.5">
              {bootstrapStatus.demoEnabled && (
                <>
                  <p className="text-xs font-medium text-[#777777]">
                    Local Preview Quick Sign-In
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemo('student')}
                      className="rounded-md border border-[#E8E8E5] bg-[#FAFAF9] px-3 py-2 text-xs font-medium text-[#252525] hover:bg-[#F1F1EF] disabled:opacity-50 whitespace-nowrap"
                    >
                      Demo Student
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemo('faculty')}
                      className="rounded-md border border-[#E8E8E5] bg-[#FAFAF9] px-3 py-2 text-xs font-medium text-[#252525] hover:bg-[#F1F1EF] disabled:opacity-50 whitespace-nowrap"
                    >
                      Demo Faculty
                    </button>
                  </div>
                </>
              )}

              {bootstrapStatus.needsAdminSetup && (
                <div className="pt-1">
                  <Link
                    to="/setup-admin"
                    className="block w-full rounded-md border border-[#E8E8E5] bg-white px-3 py-2 text-center text-xs font-medium text-[#252525] hover:bg-[#F7F7F5]"
                  >
                    Claim Initial Administrator Account
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
