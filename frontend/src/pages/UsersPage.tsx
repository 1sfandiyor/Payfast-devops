import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Plus, Shield } from "lucide-react";
import { usersApi } from "../api/services";
import { Layout } from "../components/Layout";
import { Modal } from "../components/Modal";
import type { RoleName, UserProfile } from "../types";

export function UsersPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState<{
    username: string;
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    role_name: RoleName;
  }>({
    username: "",
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    role_name: "EMPLOYEE",
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await usersApi.list();
      setUsers(res.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await usersApi.create(form);
      setNotice(`Created user "${form.username}" (${form.role_name}).`);
      setForm({
        username: "",
        email: "",
        password: "",
        first_name: "",
        last_name: "",
        role_name: "EMPLOYEE",
      });
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user.");
    }
  };

  const handleRoleChange = async (u: UserProfile, roleName: RoleName) => {
    setError("");
    setNotice("");
    try {
      await usersApi.update(u.id, { role_name: roleName });
      setNotice(`Updated role for "${u.username}" to ${roleName}.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role.");
    }
  };

  const handleToggleActive = async (u: UserProfile) => {
    setError("");
    setNotice("");
    try {
      await usersApi.update(u.id, { is_active: !u.is_active });
      setNotice(`${u.is_active ? "Disabled" : "Enabled"} account "${u.username}".`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status.");
    }
  };

  return (
    <Layout
      title="Users & Access Control"
      subtitle="Manage team accounts and Admin, Manager, and Employee role permissions"
      actions={
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary py-2 text-xs">
          <Plus className="h-3.5 w-3.5" />
          Add Team Member
        </button>
      }
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="card-surface p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-navy-900">
              <Shield className="h-4 w-4 text-sky-600" />
              ADMIN
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Full control: users, roles, inventory, warehouses, suppliers, sales &amp; cancellations.
            </p>
          </div>
          <div className="card-surface p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-navy-900">
              <Shield className="h-4 w-4 text-emerald-600" />
              MANAGER
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Manage catalog, stock transfers, purchases, sales &amp; full business reports.
            </p>
          </div>
          <div className="card-surface p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-navy-900">
              <Shield className="h-4 w-4 text-amber-600" />
              EMPLOYEE
            </div>
            <p className="mt-1 text-xs text-slate-500">
              View stock &amp; prices and create new sales invoices (cannot delete records or cancel sales).
            </p>
          </div>
        </div>

        <div className="card-surface overflow-hidden">
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-500">Loading team accounts...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Username</th>
                    <th className="px-5 py-3.5">Email</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{u.username}</td>
                      <td className="px-5 py-3.5 text-slate-600">{u.email}</td>
                      <td className="px-5 py-3.5">
                        <select
                          aria-label={`Role for ${u.username}`}
                          value={u.role_display}
                          onChange={(e) => handleRoleChange(u, e.target.value as RoleName)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="MANAGER">MANAGER</option>
                          <option value="EMPLOYEE">EMPLOYEE</option>
                        </select>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.is_active
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {u.is_active ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className="btn-secondary py-1.5 text-xs"
                        >
                          {u.is_active ? "Disable" : "Enable"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        title="Create Team Member"
        subtitle="Assign username, email, password, and RBAC permission role."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Username</label>
              <input
                className="input-field"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Role</label>
              <select
                className="input-field"
                value={form.role_name}
                onChange={(e) => setForm({ ...form, role_name: e.target.value as RoleName })}
              >
                <option value="ADMIN">ADMIN</option>
                <option value="MANAGER">MANAGER</option>
                <option value="EMPLOYEE">EMPLOYEE</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Email</label>
            <input
              type="email"
              className="input-field"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">First Name</label>
              <input
                className="input-field"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Last Name</label>
              <input
                className="input-field"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Password (min 8 chars)</label>
            <input
              type="password"
              minLength={8}
              className="input-field"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create User
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
