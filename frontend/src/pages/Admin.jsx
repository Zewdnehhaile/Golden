import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  UserPlus,
  Users,
  AlertTriangle,
  CheckCircle,
  XCircle,
  KeyRound,
  RefreshCw,
  LayoutDashboard,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, BACKEND_PORTAL_URL } from '../utils/api';

const Admin = () => {
  const { user } = useAuth();
  const [staffList, setStaffList] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState({ text: '', type: '' });

  const [newStaff, setNewStaff] = useState({
    username: '',
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    phone: '',
    user_type: 'staff',
  });

  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const notify = (text, type = 'success') => {
    setStatusMessage({ text, type });
    setTimeout(() => setStatusMessage({ text: '', type: '' }), 4000);
  };

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [staffRes, appealsRes] = await Promise.all([
        apiFetch('/api/admin/staff/'),
        apiFetch('/api/admin/pending-appeals/'),
      ]);

      const staffData = await staffRes.json();
      const appealsData = await appealsRes.json();

      if (staffRes.ok && staffData.success) {
        setStaffList(staffData.staff || []);
      } else {
        notify(staffData.message || 'Failed to load staff accounts.', 'error');
      }

      if (appealsRes.ok && appealsData.success) {
        setAppeals(appealsData.appeals || []);
      }
    } catch (err) {
      notify(`Unable to connect to backend: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/admin/staff/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newStaff),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify(data.message || 'Staff account created.');
        setNewStaff({
          username: '',
          email: '',
          password: '',
          first_name: '',
          last_name: '',
          phone: '',
          user_type: 'staff',
        });
        await loadAdminData();
      } else {
        notify(data.message || 'Could not create staff account.', 'error');
      }
    } catch (err) {
      notify(`Network error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (member) => {
    try {
      const res = await apiFetch(`/api/admin/staff/${member.id}/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !member.is_active }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify(data.message);
        await loadAdminData();
      } else {
        notify(data.message || 'Action failed.', 'error');
      }
    } catch (err) {
      notify(`Network error: ${err.message}`, 'error');
    }
  };

  const handleResetStaffPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget || !resetPasswordValue) return;
    try {
      const res = await apiFetch(`/api/admin/staff/${resetTarget.id}/reset-password/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ new_password: resetPasswordValue }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify(data.message);
        setResetTarget(null);
        setResetPasswordValue('');
      } else {
        notify(data.message || 'Password reset failed.', 'error');
      }
    } catch (err) {
      notify(`Network error: ${err.message}`, 'error');
    }
  };

  const handleReviewAppeal = async (appealId, action) => {
    try {
      const res = await apiFetch(`/api/admin/appeals/${appealId}/review/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify(data.message);
        await loadAdminData();
      } else {
        notify(data.message || 'Failed to review appeal.', 'error');
      }
    } catch (err) {
      notify(`Network error: ${err.message}`, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-black text-white py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-golden-700 pb-6">
          <div className="flex items-center space-x-3">
            <div className="p-3 rounded-xl bg-golden-600/20 border border-golden-600">
              <Shield className="h-7 w-7 text-golden-500" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-golden-500">
                {user?.is_superuser ? 'Super Admin Control Panel' : 'Admin Control Panel'}
              </h1>
              <p className="text-sm text-gray-400">
                Signed in as {user?.email} ({user?.is_superuser ? 'Super Admin' : 'Admin'})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/staff"
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-gray-900 border border-golden-600 text-golden-400 hover:bg-gray-800 text-sm font-medium"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Staff Operations</span>
            </Link>
            <a
              href={`${BACKEND_PORTAL_URL}/admin/`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-gray-900 border border-gray-700 text-gray-200 hover:border-golden-500 text-sm font-medium"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Django Admin</span>
            </a>
            <button
              onClick={loadAdminData}
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-golden-600 hover:bg-golden-500 text-black text-sm font-semibold"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {statusMessage.text && (
          <div
            className={`px-4 py-3 rounded-lg border ${
              statusMessage.type === 'error'
                ? 'bg-red-900/40 border-red-600 text-red-200'
                : 'bg-green-900/40 border-green-600 text-green-200'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="bg-gray-900 border border-golden-700/70 rounded-xl p-6">
            <div className="flex items-center space-x-2 mb-4">
              <UserPlus className="h-5 w-5 text-golden-500" />
              <h2 className="text-lg font-semibold text-white">Create Staff Account</h2>
            </div>

            <form onSubmit={handleCreateStaff} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Username"
                value={newStaff.username}
                onChange={(e) => setNewStaff({ ...newStaff, username: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={newStaff.email}
                onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="First name"
                  value={newStaff.first_name}
                  onChange={(e) => setNewStaff({ ...newStaff, first_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
                />
                <input
                  type="text"
                  placeholder="Last name"
                  value={newStaff.last_name}
                  onChange={(e) => setNewStaff({ ...newStaff, last_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Phone"
                value={newStaff.phone}
                onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
              />
              <select
                value={newStaff.user_type}
                onChange={(e) => setNewStaff({ ...newStaff, user_type: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
              >
                <option value="staff">Staff</option>
                {user?.is_superuser && <option value="admin">Admin</option>}
              </select>
              <input
                type="password"
                required
                placeholder="Initial password (min 8 chars)"
                value={newStaff.password}
                onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-golden-600 hover:bg-golden-500 text-black font-semibold text-sm transition-colors"
              >
                {submitting ? 'Creating...' : 'Create Account'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-gray-900 border border-golden-700/70 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <Users className="h-5 w-5 text-golden-500" />
                <h2 className="text-lg font-semibold text-white">Staff & Admin Accounts ({staffList.length})</h2>
              </div>
            </div>

            {loading ? (
              <p className="text-gray-400 text-sm">Loading staff accounts...</p>
            ) : staffList.length === 0 ? (
              <p className="text-gray-400 text-sm">No staff accounts found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-800 text-gray-400">
                      <th className="py-2 pr-3">Account</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {staffList.map((member) => {
                      const isSelf = member.id === user?.id;
                      const lockedSuperuser = member.is_superuser && !user?.is_superuser;
                      return (
                        <tr key={member.id}>
                          <td className="py-3 pr-3">
                            <p className="font-medium text-white">{member.fullName || member.username}</p>
                            <p className="text-xs text-gray-400">{member.email}</p>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="text-xs font-medium px-2 py-1 rounded bg-gray-800 text-golden-400">
                              {member.is_superuser ? 'Super Admin' : member.user_type}
                            </span>
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`text-xs font-medium ${
                                member.is_active ? 'text-green-400' : 'text-red-400'
                              }`}
                            >
                              {member.is_active ? 'Active' : 'Deactivated'}
                            </span>
                          </td>
                          <td className="py-3 text-right space-x-2">
                            {!lockedSuperuser && (
                              <>
                                <button
                                  onClick={() => setResetTarget(member)}
                                  className="inline-flex items-center px-2.5 py-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs"
                                >
                                  <KeyRound className="h-3.5 w-3.5 mr-1" /> Reset PW
                                </button>
                                {!isSelf && (
                                  <button
                                    onClick={() => handleToggleActive(member)}
                                    className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-medium ${
                                      member.is_active
                                        ? 'bg-red-900/50 hover:bg-red-800 text-red-200'
                                        : 'bg-green-900/50 hover:bg-green-800 text-green-200'
                                    }`}
                                  >
                                    {member.is_active ? 'Deactivate' : 'Activate'}
                                  </button>
                                )}
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="bg-gray-900 border border-golden-700/70 rounded-xl p-6">
          <div className="flex items-center space-x-2 mb-4">
            <AlertTriangle className="h-5 w-5 text-golden-500" />
            <h2 className="text-lg font-semibold text-white">Pending Fraud & Unblock Appeals ({appeals.length})</h2>
          </div>

          {appeals.length === 0 ? (
            <p className="text-gray-400 text-sm">No pending appeals at this time.</p>
          ) : (
            <div className="space-y-4">
              {appeals.map((appeal) => (
                <div
                  key={appeal.id}
                  className="p-4 rounded-lg bg-gray-800/70 border border-gray-700 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-white">
                      {appeal.user_email} <span className="text-xs text-golden-400">({appeal.fraud_type})</span>
                    </p>
                    <p className="text-sm text-gray-300">{appeal.appeal_text || appeal.description}</p>
                    <p className="text-xs text-gray-400">
                      Risk Score: {appeal.risk_score} | Severity: {appeal.severity}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleReviewAppeal(appeal.id, 'approve')}
                      className="inline-flex items-center px-3 py-1.5 rounded bg-green-600 hover:bg-green-500 text-black text-xs font-semibold"
                    >
                      <CheckCircle className="h-4 w-4 mr-1" /> Approve
                    </button>
                    <button
                      onClick={() => handleReviewAppeal(appeal.id, 'reject')}
                      className="inline-flex items-center px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                    >
                      <XCircle className="h-4 w-4 mr-1" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {resetTarget && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 px-4">
          <form
            onSubmit={handleResetStaffPassword}
            className="bg-gray-900 border border-golden-600 rounded-xl p-6 max-w-md w-full space-y-4"
          >
            <h3 className="text-lg font-bold text-golden-500">
              Reset Password: {resetTarget.username}
            </h3>
            <input
              type="password"
              required
              placeholder="New password"
              value={resetPasswordValue}
              onChange={(e) => setResetPasswordValue(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
            />
            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => {
                  setResetTarget(null);
                  setResetPasswordValue('');
                }}
                className="px-4 py-2 rounded-lg bg-gray-800 text-gray-300 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-golden-600 hover:bg-golden-500 text-black font-semibold text-sm"
              >
                Save Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Admin;