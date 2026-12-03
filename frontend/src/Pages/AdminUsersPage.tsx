import React, { useState, useEffect } from "react";
import { UserPlus, Search, Shield, Mail, UserCheck } from "lucide-react";
import type { Role } from "../types/auth.types";
import { authApi } from "../service/auth";

export interface SystemUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  createdAt: string;
}

const ROLE_LABELS: Record<Role, string> = {
  LandOfficer: "Land Officer",
  VerificationOfficer: "Verification Officer",
  Registar: "Registrar",
  LandOwner: "Land Owner",
  Admin: "System Admin",
};

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("LandOfficer");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName || !trimmedEmail) return;

    createUser(trimmedName, trimmedEmail, role);
  };

  const handleRoleChange = (userId: string, newRole: Role) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)),
    );
    setStatusMessage(`Updated role for ${userId} to ${ROLE_LABELS[newRole]}.`);
  };

  const fetchUsers = async (query: { search?: string; role?: string }) => {
    try {
      const response = await authApi.getAllUsers(query);
      setUsers(response.data);
    } catch (e) {
      console.log(e);
    }
  };

  const toggleActive = async (userId: string) => {
    try {
      const response = await authApi.toggleActive(userId);
      // setUsers(response.data);
      fetchUsers({});
    } catch (e) {
      console.log(e);
    }
  };

  const createUser = async (name: string, email: string, role: Role) => {
    try {
      await authApi.createUser({
        name,
        email,
        role,
        active: true,
      });
      setName("");
      setEmail("");
      setRole("LandOfficer");
      setStatusMessage(`Created ${name} (${ROLE_LABELS[role]}).`);
    } catch (e) {
      console.log(e);
    }
  };

  useEffect(() => {
    fetchUsers({search, role: roleFilter});
  }, [search, roleFilter]);

  return (
    <div className="page-content">
      <div className="page-header">
        <div>
          <h2>User & Role Management</h2>
          <p className="muted">
            Create accounts, assign roles, and view all system users.
          </p>
        </div>
        <span className="badge">{users.length} Total Users</span>
      </div>

      {statusMessage && (
        <div className="notice" role="status">
          <UserCheck size={16} />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="admin-grid">
        {/* Create User Form */}
        <section className="card">
          <div className="card-header">
            <UserPlus size={18} />
            <h3>Create User</h3>
          </div>

          <form onSubmit={handleCreateUser} className="stack">
            <label className="field">
              <span>Full Name</span>
              <input
                type="text"
                placeholder="e.g. Samuel Mwangi"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span>Email Address</span>
              <div className="input-with-icon">
                <Mail size={15} />
                <input
                  type="email"
                  placeholder="s.mwangi@hakiardhi.go.ke"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </label>

            <label className="field">
              <span>Assign Role</span>
              <div className="input-with-icon">
                <Shield size={15} />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                >
                  {(Object.keys(ROLE_LABELS) as Role[]).map((roleKey) => (
                    <option key={roleKey} value={roleKey}>
                      {ROLE_LABELS[roleKey]}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            <button type="submit" className="btn-primary">
              <UserPlus size={16} />
              <span>Create User</span>
            </button>
          </form>
        </section>

        {/* Users List */}
        <section className="card">
          <div className="card-header toolbar">
            <h3>All Users ({users.length})</h3>

            <div className="filters">
              <div className="input-with-icon search-box">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Search name or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Filter by role"
              >
                <option value="ALL">All Roles</option>
                {(Object.keys(ROLE_LABELS) as Role[]).map((roleKey) => (
                  <option key={roleKey} value={roleKey}>
                    {ROLE_LABELS[roleKey]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="empty-cell">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr key={user.id}>
                      <td className="mono">{user.id}</td>
                      <td>
                        <div className="user-cell">
                          <div className="avatar">{user.name[0] ?? "?"}</div>
                          <div>
                            <div className="user-name">{user.name}</div>
                            <div className="muted small">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <select
                          value={user.role}
                          onChange={(e) =>
                            handleRoleChange(user.id, e.target.value as Role)
                          }
                          aria-label={`Role for ${user.name}`}
                        >
                          {(Object.keys(ROLE_LABELS) as Role[]).map(
                            (roleKey) => (
                              <option key={roleKey} value={roleKey}>
                                {ROLE_LABELS[roleKey]}
                              </option>
                            ),
                          )}
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => toggleActive(user.id)}
                          className={`status-pill ${user.active ? "active" : "inactive"}`}
                        >
                          {user.active ? "Active" : "Suspended"}
                        </button>
                      </td>
                      <td className="mono small">{user.createdAt}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AdminUsersPage;
