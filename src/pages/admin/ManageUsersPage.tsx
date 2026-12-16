import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, type Column } from '../../components/DataTable';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormInput, FormSelect } from '../../components/FormInput';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { Modal } from '../../components/Modal';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { UserProfile, UserRole } from '../../types';
import { extractApiError, formatShortDate } from '../../utils/projectMetrics';

interface ManageUsersPageProps {
  roleFilter: 'student' | 'faculty';
}

export function ManageUsersPage({ roleFilter }: ManageUsersPageProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editName, setEditName] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('student');
  const [editStatus, setEditStatus] = useState<'active' | 'inactive'>('active');
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/admin/users?role=${roleFilter}&search=${encodeURIComponent(search)}`);
      setUsers(res.data.data || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load user directory.'));
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openEdit = (u: UserProfile) => {
    setEditingUser(u);
    setEditName(u.full_name);
    setEditDepartment(u.department || '');
    setEditPhone(u.phone || '');
    setEditRole(u.role);
    setEditStatus(u.status);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    setError(null);
    try {
      await apiClient.patch(`/admin/users/${editingUser.id}`, {
        full_name: editName.trim(),
        department: editDepartment.trim(),
        phone: editPhone.trim(),
        role: editRole,
        status: editStatus,
      });
      setEditingUser(null);
      setSuccess('Account updated.');
      await loadUsers();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update user account.'));
    } finally {
      setSaving(false);
    }
  };

  const pageTitle = roleFilter === 'student' ? 'Manage Students' : 'Manage Faculty';

  const columns: Column<UserProfile>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (u) => (
        <div>
          <Link
            to={`/admin/users/${u.id}`}
            className="font-medium text-[#252525] hover:underline"
          >
            {u.full_name}
          </Link>
          <div className="text-xs text-[#777777]">{u.email}</div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (u) => <span className="text-xs text-[#555555]">{u.department || '—'}</span>,
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (u) => <span className="text-xs text-[#555555] tabular-nums">{u.phone || '—'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => <StatusBadge status={u.status} />,
    },
    {
      key: 'created_at',
      header: 'Joined',
      align: 'right',
      render: (u) => (
        <span className="text-xs text-[#777777]">{formatShortDate(u.created_at)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) => (
        <div className="flex justify-end gap-2">
          <Link
            to={`/admin/users/${u.id}`}
            className="rounded border border-[#E8E8E5] bg-white px-2.5 py-1 text-xs font-medium text-[#252525] hover:bg-[#F7F7F5]"
          >
            Details
          </Link>
          <button
            type="button"
            onClick={() => openEdit(u)}
            className="rounded border border-[#E8E8E5] bg-white px-2.5 py-1 text-xs font-medium text-[#252525] hover:bg-[#F7F7F5]"
          >
            Manage
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout title={pageTitle}>
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-[#252525]">{pageTitle}</h2>
            <p className="text-xs text-[#777777]">
              Inspect user details, update department metadata, or manage account status.
            </p>
          </div>
          <input
            type="search"
            aria-label={`Search ${roleFilter}s`}
            placeholder="Search by name, email, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-[#E8E8E5] bg-white px-3 py-1.5 text-sm text-[#252525] placeholder:text-[#999999] focus:border-[#252525] focus:outline-none sm:w-72"
          />
        </div>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

        {loading ? (
          <LoadingSpinner label="Loading accounts..." />
        ) : (
          <DataTable
            columns={columns}
            data={users}
            keyExtractor={(u) => u.id}
            emptyState={
              <EmptyState
                title={`No ${roleFilter} accounts found`}
                description="Registered accounts matching your filter will appear here."
              />
            }
          />
        )}
      </div>

      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Manage Account: ${editingUser?.full_name || ''}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormInput
            label="Full Name"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <FormInput
              label="Department"
              value={editDepartment}
              onChange={(e) => setEditDepartment(e.target.value)}
            />
            <FormInput
              label="Phone"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormSelect
              label="Role"
              value={editRole}
              onChange={(e) => setEditRole(e.target.value as UserRole)}
            >
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
              <option value="admin">Administrator</option>
            </FormSelect>
            <FormSelect
              label="Account Status"
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as 'active' | 'inactive')}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </FormSelect>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="rounded-md border border-[#E8E8E5] bg-white px-4 py-2 text-xs font-medium text-[#252525]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838]"
            >
              {saving ? 'Saving...' : 'Save Account'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
