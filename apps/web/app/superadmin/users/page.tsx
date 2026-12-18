'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';

interface User {
  id: string;
  email: string;
  role: string;
  tenantId: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  emailConfirmed: boolean;
}

interface Tenant {
  id: string;
  name: string;
}

export default function SuperAdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const router = useRouter();

  const [editing, setEditing] = useState<User | null>(null);
  const [editRole, setEditRole] = useState('host');
  const [editTenantId, setEditTenantId] = useState('');
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const [resetting, setResetting] = useState<{ id: string; email: string } | null>(null);
  const [resetLink, setResetLink] = useState<string | null>(null);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [resetCopied, setResetCopied] = useState(false);

  const [deleting, setDeleting] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      const data = await apiClient<User[]>('/superadmin/users');
      setUsers(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTenants = useCallback(async () => {
    try {
      const data = await apiClient<Tenant[]>('/superadmin/tenants');
      setTenants(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchUsers();
    fetchTenants();
  }, [fetchUsers, fetchTenants]);

  function tenantName(tenantId: string | null): string {
    if (!tenantId) return '—';
    const t = tenants.find((t) => t.id === tenantId);
    return t?.name ?? '—';
  }

  function openEdit(user: User) {
    setEditing(user);
    setEditRole(user.role);
    setEditTenantId(user.tenantId ?? '');
    setEditError('');
  }

  async function handleSaveEdit() {
    if (!editing) return;
    setSaving(true);
    setEditError('');
    try {
      const updated = await apiClient<{
        id: string;
        email: string;
        role: string;
        tenantId: string | null;
      }>(`/superadmin/users/${editing.id}`, {
        method: 'PUT',
        body: {
          role: editRole,
          tenantId: editRole === 'super_admin' ? null : editTenantId || null,
        },
      });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
      setEditing(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update user');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetPassword(user: { id: string; email: string }) {
    setGeneratingLink(true);
    setResetLink(null);
    setResetCopied(false);
    try {
      const data = await apiClient<{ link: string }>(
        `/superadmin/users/${user.id}/reset-password`,
        { method: 'POST', body: { email: user.email } },
      );
      setResetLink(data.link);
    } catch {
      setResetLink('Failed to generate reset link');
    } finally {
      setGeneratingLink(false);
    }
  }

  async function handleDelete(id: string) {
    setDeleting(id);
    try {
      await apiClient(`/superadmin/users/${id}`, { method: 'DELETE' });
      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch {
      // ignore
    } finally {
      setDeleting(null);
    }
  }

  async function copyResetLink() {
    if (resetLink) {
      await navigator.clipboard.writeText(resetLink);
      setResetCopied(true);
    }
  }

  const filtered = users.filter((u) => u.email?.toLowerCase().includes(search.toLowerCase()));

  if (loading) return <div className="text-gray-500">Loading...</div>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Users</h1>
        <Button onClick={() => router.push('/superadmin/users/create')}>Create User</Button>
      </div>

      <div className="mb-4">
        <input
          type="text"
          placeholder="Search by email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-purple-500 focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border bg-white p-6 text-center text-gray-500">
          {search ? 'No users match your search.' : 'No users yet.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                <th className="px-4 py-3 font-medium text-gray-600">Email</th>
                <th className="px-4 py-3 font-medium text-gray-600">Role</th>
                <th className="px-4 py-3 font-medium text-gray-600">Tenant</th>
                <th className="px-4 py-3 font-medium text-gray-600">Confirmed</th>
                <th className="px-4 py-3 font-medium text-gray-600">Last Sign In</th>
                <th className="px-4 py-3 font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{u.email}</td>
                  <td className="px-4 py-3">
                    <Badge variant={u.role === 'super_admin' ? 'warning' : 'default'}>
                      {u.role}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{tenantName(u.tenantId)}</td>
                  <td className="px-4 py-3">
                    {u.emailConfirmed ? (
                      <Badge variant="success">Yes</Badge>
                    ) : (
                      <Badge variant="danger">No</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {u.lastSignInAt ? new Date(u.lastSignInAt).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" onClick={() => openEdit(u)}>
                        Edit
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setResetting({ id: u.id, email: u.email ?? '' })}
                      >
                        Reset PW
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={deleting === u.id}
                        onClick={() => handleDelete(u.id)}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit User">
        <div className="space-y-4">
          {editError && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{editError}</div>
          )}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Email</label>
            <p className="text-sm text-gray-500">{editing?.email}</p>
          </div>
          <Select
            label="Role"
            options={[
              { value: 'host', label: 'Host' },
              { value: 'super_admin', label: 'Super Admin' },
            ]}
            value={editRole}
            onChange={(e) => {
              setEditRole(e.target.value);
              if (e.target.value === 'super_admin') setEditTenantId('');
            }}
          />
          {editRole === 'host' && (
            <Select
              label="Tenant"
              options={tenants.map((t) => ({ value: t.id, label: t.name }))}
              placeholder="Select a tenant"
              value={editTenantId}
              onChange={(e) => setEditTenantId(e.target.value)}
            />
          )}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} loading={saving}>
              Save
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!resetting}
        onClose={() => {
          setResetting(null);
          setResetLink(null);
          setResetCopied(false);
        }}
        title="Reset Password"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Generate a password reset link for <strong>{resetting?.email}</strong>?
          </p>
          {!resetLink && (
            <div className="flex justify-end">
              <Button onClick={() => handleResetPassword(resetting!)} loading={generatingLink}>
                Generate Link
              </Button>
            </div>
          )}
          {resetLink && (
            <>
              <div className="rounded-lg bg-gray-50 p-3">
                <p className="mb-1 text-xs font-medium text-gray-500">Reset Link</p>
                <p className="break-all text-sm text-gray-900">{resetLink}</p>
              </div>
              <div className="flex justify-end gap-3">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setResetting(null);
                    setResetLink(null);
                    setResetCopied(false);
                  }}
                >
                  Done
                </Button>
                <Button onClick={copyResetLink}>{resetCopied ? 'Copied!' : 'Copy Link'}</Button>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
