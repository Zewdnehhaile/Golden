import axios from 'axios';
import { apiUrl, getAuthHeaders } from '../src/utils/api';

const authConfig = () => ({
  headers: getAuthHeaders(),
  withCredentials: true,
});

// ----- Schedules -----
export const getSchedules = async () => {
  try {
    const res = await axios.get(apiUrl('/api/staff/schedules/'), authConfig());
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to fetch schedules' };
  }
};

export const addSchedule = async (scheduleData) => {
  try {
    const res = await axios.post(apiUrl('/api/staff/schedules/'), scheduleData, authConfig());
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to add schedule' };
  }
};

export const updateSchedule = async (id, scheduleData) => {
  try {
    const res = await axios.patch(apiUrl(`/api/staff/schedules/${id}/`), scheduleData, authConfig());
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to update schedule' };
  }
};

export const deleteSchedule = async (id) => {
  try {
    const res = await axios.delete(apiUrl(`/api/staff/schedules/${id}/`), authConfig());
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to delete schedule' };
  }
};

// ----- Tickets -----
export const getTickets = async () => {
  try {
    const res = await axios.get(apiUrl('/api/staff/tickets/'), authConfig());
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to fetch tickets' };
  }
};

export const checkInPassenger = async (ticketId) => {
  try {
    const res = await axios.post(apiUrl('/api/staff/checkin/'), { ticket_id: ticketId }, authConfig());
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to check in passenger' };
  }
};

// ----- Overview / Reports -----
export const getReports = async () => {
  try {
    const res = await axios.get(apiUrl('/api/staff/overview/'), authConfig());
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to fetch reports' };
  }
};

// ----- Staff Account -----
export const getStaffDetails = async () => {
  try {
    const res = await axios.get(apiUrl('/api/auth/me/'), authConfig());
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to fetch staff details' };
  }
};
