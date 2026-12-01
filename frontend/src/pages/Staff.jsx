import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  Ticket,
  RefreshCw,
  CheckCircle,
  Plus,
  Trash2,
  Shield,
  Search,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, BACKEND_PORTAL_URL } from '../utils/api';

const Staff = () => {
  const { user, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('schedules');
  const [stats, setStats] = useState({});
  const [buses, setBuses] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [ticketFilter, setTicketFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });

  const [newSchedule, setNewSchedule] = useState({
    bus_id: '',
    route_id: '',
    departure_time: '',
    arrival_time: '',
    price: '',
    is_published: true,
  });

  const notify = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4000);
  };

  const loadStaffData = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, schedRes, ticketsRes, refundsRes] = await Promise.all([
        apiFetch('/api/staff/overview/'),
        apiFetch('/api/staff/schedules/'),
        apiFetch('/api/staff/tickets/'),
        apiFetch('/api/staff/refunds/'),
      ]);

      const [overviewData, schedData, ticketsData, refundsData] = await Promise.all([
        overviewRes.json(),
        schedRes.json(),
        ticketsRes.json(),
        refundsRes.json(),
      ]);

      if (overviewRes.ok && overviewData.success) {
        setStats(overviewData.stats || {});
        setBuses(overviewData.buses || []);
        setRoutes(overviewData.routes || []);
      } else {
        notify(overviewData.message || 'Failed to load staff overview.', 'error');
      }

      if (schedRes.ok && schedData.success) {
        setSchedules(schedData.schedules || []);
      }
      if (ticketsRes.ok && ticketsData.success) {
        setTickets(ticketsData.tickets || []);
      }
      if (refundsRes.ok && refundsData.success) {
        setRefunds(refundsData.refunds || []);
      }
    } catch (err) {
      notify(`Unable to load staff operations: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaffData();
  }, [loadStaffData]);

  const handleCreateSchedule = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/staff/schedules/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSchedule),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify(data.message || 'Schedule created.');
        setNewSchedule({
          bus_id: '',
          route_id: '',
          departure_time: '',
          arrival_time: '',
          price: '',
          is_published: true,
        });
        await loadStaffData();
      } else {
        notify(data.message || 'Failed to create schedule.', 'error');
      }
    } catch (err) {
      notify(`Network error: ${err.message}`, 'error');
    }
  };

  const handleTogglePublish = async (schedule) => {
    try {
      const res = await apiFetch(`/api/staff/schedules/${schedule.id}/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_published: !schedule.is_published }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify(schedule.is_published ? 'Schedule unpublished.' : 'Schedule published.');
        await loadStaffData();
      } else {
        notify(data.message || 'Failed to update schedule.', 'error');
      }
    } catch (err) {
      notify(`Network error: ${err.message}`, 'error');
    }
  };

  const handleDeleteSchedule = async (scheduleId) => {
    try {
      const res = await apiFetch(`/api/staff/schedules/${scheduleId}/`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify('Schedule deleted.');
        await loadStaffData();
      } else {
        notify(data.message || 'Failed to delete schedule.', 'error');
      }
    } catch (err) {
      notify(`Network error: ${err.message}`, 'error');
    }
  };

  const handleCheckIn = async (ticketId) => {
    try {
      const res = await apiFetch('/api/staff/checkin/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket_id: ticketId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify(data.message);
        await loadStaffData();
      } else {
        notify(data.message || 'Check-in failed.', 'error');
      }
    } catch (err) {
      notify(`Network error: ${err.message}`, 'error');
    }
  };

  const filteredTickets = tickets.filter((t) => {
    if (!ticketFilter.trim()) return true;
    const q = ticketFilter.toLowerCase();
    return (
      t.booking_reference?.toLowerCase().includes(q) ||
      t.customer_name?.toLowerCase().includes(q) ||
      t.customer_email?.toLowerCase().includes(q) ||
      t.route?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-black text-white py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-golden-700 pb-6">
          <div className="flex items-center space-x-3">
            <div className="p-3 rounded-xl bg-golden-600/20 border border-golden-600">
              <LayoutDashboard className="h-7 w-7 text-golden-500" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-golden-500">Staff Operations Dashboard</h1>
              <p className="text-sm text-gray-400">
                Operator: {user?.fullName || user?.username} ({user?.email})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-gray-900 border border-golden-600 text-golden-400 hover:bg-gray-800 text-sm font-medium"
              >
                <Shield className="h-4 w-4" />
                <span>Admin Panel</span>
              </Link>
            )}
            <a
              href={`${BACKEND_PORTAL_URL}/staff/`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-gray-900 border border-gray-700 text-gray-200 hover:border-golden-500 text-sm font-medium"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Django Staff Portal</span>
            </a>
            <button
              onClick={loadStaffData}
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-golden-600 hover:bg-golden-500 text-black text-sm font-semibold"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {message.text && (
          <div
            className={`px-4 py-3 rounded-lg border ${
              message.type === 'error'
                ? 'bg-red-900/40 border-red-600 text-red-200'
                : 'bg-green-900/40 border-green-600 text-green-200'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gray-900 border border-golden-700/60 rounded-xl p-4">
            <p className="text-xs text-gray-400 uppercase">Published Schedules</p>
            <p className="text-2xl font-bold text-golden-500 mt-1">{stats.published_schedules ?? 0}</p>
          </div>
          <div className="bg-gray-900 border border-golden-700/60 rounded-xl p-4">
            <p className="text-xs text-gray-400 uppercase">Total Tickets</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.total_tickets ?? 0}</p>
          </div>
          <div className="bg-gray-900 border border-golden-700/60 rounded-xl p-4">
            <p className="text-xs text-gray-400 uppercase">Checked-In</p>
            <p className="text-2xl font-bold text-green-400 mt-1">{stats.total_checkins ?? 0}</p>
          </div>
          <div className="bg-gray-900 border border-golden-700/60 rounded-xl p-4">
            <p className="text-xs text-gray-400 uppercase">Pending Refunds</p>
            <p className="text-2xl font-bold text-amber-400 mt-1">{stats.pending_refunds ?? 0}</p>
          </div>
        </div>

        <div className="flex space-x-2 border-b border-gray-800 pb-2">
          <button
            onClick={() => setActiveTab('schedules')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              activeTab === 'schedules' ? 'bg-golden-600 text-black' : 'bg-gray-900 text-gray-300 hover:bg-gray-800'
            }`}
          >
            <Calendar className="h-4 w-4 inline mr-1.5" /> Schedules
          </button>
          <button
            onClick={() => setActiveTab('checkin')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              activeTab === 'checkin' ? 'bg-golden-600 text-black' : 'bg-gray-900 text-gray-300 hover:bg-gray-800'
            }`}
          >
            <Ticket className="h-4 w-4 inline mr-1.5" /> Tickets & Check-In
          </button>
          <button
            onClick={() => setActiveTab('refunds')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              activeTab === 'refunds' ? 'bg-golden-600 text-black' : 'bg-gray-900 text-gray-300 hover:bg-gray-800'
            }`}
          >
            Refund Requests ({refunds.length})
          </button>
        </div>

        {loading ? (
          <p className="text-gray-400">Loading staff dashboard...</p>
        ) : activeTab === 'schedules' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <form
              onSubmit={handleCreateSchedule}
              className="bg-gray-900 border border-golden-700/60 rounded-xl p-6 space-y-3 h-fit"
            >
              <h2 className="text-lg font-semibold text-white flex items-center">
                <Plus className="h-5 w-5 text-golden-500 mr-2" /> Add Schedule
              </h2>
              <select
                required
                value={newSchedule.bus_id}
                onChange={(e) => setNewSchedule({ ...newSchedule, bus_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
              >
                <option value="">Select Bus</option>
                {buses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.plate_number} ({b.bus_type}, {b.capacity} seats)
                  </option>
                ))}
              </select>
              <select
                required
                value={newSchedule.route_id}
                onChange={(e) => setNewSchedule({ ...newSchedule, route_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
              >
                <option value="">Select Route</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.departure} → {r.destination}
                  </option>
                ))}
              </select>
              <label className="block text-xs text-gray-400">Departure Time</label>
              <input
                type="datetime-local"
                required
                value={newSchedule.departure_time}
                onChange={(e) => setNewSchedule({ ...newSchedule, departure_time: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
              />
              <label className="block text-xs text-gray-400">Arrival Time</label>
              <input
                type="datetime-local"
                required
                value={newSchedule.arrival_time}
                onChange={(e) => setNewSchedule({ ...newSchedule, arrival_time: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
              />
              <input
                type="number"
                required
                min="1"
                step="0.01"
                placeholder="Price (ETB)"
                value={newSchedule.price}
                onChange={(e) => setNewSchedule({ ...newSchedule, price: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm"
              />
              <label className="flex items-center space-x-2 text-sm text-gray-300">
                <input
                  type="checkbox"
                  checked={newSchedule.is_published}
                  onChange={(e) => setNewSchedule({ ...newSchedule, is_published: e.target.checked })}
                />
                <span>Publish immediately to customers</span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-golden-600 hover:bg-golden-500 text-black font-semibold text-sm"
              >
                Create Schedule
              </button>
            </form>

            <div className="lg:col-span-2 bg-gray-900 border border-golden-700/60 rounded-xl p-6 overflow-x-auto">
              <h2 className="text-lg font-semibold text-white mb-4">Schedules ({schedules.length})</h2>
              {schedules.length === 0 ? (
                <p className="text-gray-400 text-sm">No schedules created yet.</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-800 text-gray-400">
                      <th className="py-2 pr-3">Route</th>
                      <th className="py-2 pr-3">Bus</th>
                      <th className="py-2 pr-3">Departure</th>
                      <th className="py-2 pr-3">Price</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {schedules.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-3 font-medium text-white">{s.route}</td>
                        <td className="py-3 pr-3 text-gray-300">{s.bus}</td>
                        <td className="py-3 pr-3 text-gray-300">
                          {new Date(s.departure_time).toLocaleString()}
                        </td>
                        <td className="py-3 pr-3 text-golden-400">{s.price} ETB</td>
                        <td className="py-3 pr-3">
                          <span className={s.is_published ? 'text-green-400' : 'text-gray-400'}>
                            {s.is_published ? 'Published' : 'Draft'}
                          </span>
                        </td>
                        <td className="py-3 text-right space-x-2">
                          <button
                            onClick={() => handleTogglePublish(s)}
                            className="px-2.5 py-1 rounded bg-gray-800 hover:bg-gray-700 text-xs text-golden-400"
                          >
                            {s.is_published ? 'Unpublish' : 'Publish'}
                          </button>
                          <button
                            onClick={() => handleDeleteSchedule(s.id)}
                            className="p-1.5 rounded bg-red-900/40 hover:bg-red-800 text-red-300"
                            title="Delete schedule"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : activeTab === 'checkin' ? (
          <div className="bg-gray-900 border border-golden-700/60 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 className="text-lg font-semibold text-white">Passenger Tickets & Check-In</h2>
              <div className="relative w-full sm:w-72">
                <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={ticketFilter}
                  onChange={(e) => setTicketFilter(e.target.value)}
                  placeholder="Search ref, email, route..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm text-white"
                />
              </div>
            </div>

            {filteredTickets.length === 0 ? (
              <p className="text-gray-400 text-sm">No matching tickets found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-800 text-gray-400">
                      <th className="py-2 pr-3">Ref</th>
                      <th className="py-2 pr-3">Passenger</th>
                      <th className="py-2 pr-3">Route</th>
                      <th className="py-2 pr-3">Seat</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Check-In</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {filteredTickets.map((t) => (
                      <tr key={t.id}>
                        <td className="py-3 pr-3 font-mono text-golden-400">{t.booking_reference}</td>
                        <td className="py-3 pr-3">
                          <p className="text-white">{t.customer_name}</p>
                          <p className="text-xs text-gray-400">{t.customer_email}</p>
                        </td>
                        <td className="py-3 pr-3 text-gray-300">{t.route}</td>
                        <td className="py-3 pr-3 text-white">{t.seat_number}</td>
                        <td className="py-3 pr-3 text-gray-300 capitalize">{t.status}</td>
                        <td className="py-3 text-right">
                          {t.checked_in ? (
                            <span className="inline-flex items-center text-green-400 text-xs font-medium">
                              <CheckCircle className="h-4 w-4 mr-1" /> Checked In
                            </span>
                          ) : (
                            <button
                              onClick={() => handleCheckIn(t.id)}
                              className="px-3 py-1.5 rounded bg-golden-600 hover:bg-golden-500 text-black text-xs font-semibold"
                            >
                              Check In
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-gray-900 border border-golden-700/60 rounded-xl p-6 overflow-x-auto">
            <h2 className="text-lg font-semibold text-white mb-4">Refund Requests</h2>
            {refunds.length === 0 ? (
              <p className="text-gray-400 text-sm">No refund requests found.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-800 text-gray-400">
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Customer</th>
                    <th className="py-2 pr-3">Route</th>
                    <th className="py-2 pr-3">Reason</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {refunds.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-3 text-golden-400">#{r.id}</td>
                      <td className="py-3 pr-3 text-white">{r.customer_email}</td>
                      <td className="py-3 pr-3 text-gray-300">{r.route}</td>
                      <td className="py-3 pr-3 text-gray-300 capitalize">{r.reason}</td>
                      <td className="py-3 pr-3 text-white">{r.requested_amount} ETB</td>
                      <td className="py-3 pr-3 text-amber-400 capitalize">{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Staff;