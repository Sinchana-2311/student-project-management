import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorMessage } from '../components/ErrorMessage';
import { FormInput, FormSelect } from '../components/FormInput';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../utils/projectMetrics';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'student' | 'faculty'>('student');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!email.trim().includes('@')) {
      setError('Please enter a valid institutional email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
        department: department.trim(),
        phone: phone.trim(),
      });
      navigate(user.role === 'faculty' ? '/faculty/dashboard' : '/dashboard');
    } catch (err) {
      setError(extractApiError(err, 'Unable to create account.'));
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
            Create an Account
          </h1>
          <p className="mt-1.5 text-sm text-[#777777]">
            Register as a student or faculty guide. Administrator access is provisioned separately.
          </p>
        </div>

        <div className="rounded-lg border border-[#E8E8E5] bg-white p-6">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <ErrorMessage message={error} onDismiss={() => setError(null)} />

            <FormInput
              label="Full Name"
              placeholder="e.g. Ananya Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />

            <FormInput
              label="Institutional Email"
              type="email"
              placeholder="name@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormSelect
                label="Role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'student' | 'faculty')}
              >
                <option value="student">Student</option>
                <option value="faculty">Faculty / Guide</option>
              </FormSelect>

              <FormInput
                label="Department"
                placeholder="Computer Science"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>

            <FormInput
              label="Phone Number"
              type="tel"
              placeholder="+1 (555) 010-2400"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormInput
                label="Password"
                type="password"
                placeholder="Min 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <FormInput
                label="Confirm Password"
                type="password"
                placeholder="Repeat password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-[#252525] px-4 py-2 text-sm font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {submitting ? 'Creating account...' : 'Create account'}
            </button>

            <p className="text-center text-xs text-[#777777]">
              Already registered?{' '}
              <Link to="/login" className="font-medium text-[#252525] hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
