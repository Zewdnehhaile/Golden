import axios from 'axios';

const BASE_URL = 'https://golden-bus-backend.onrender.com/core/'; // adjust to your backend core API path

// ----- Schedules -----
export const getSchedules = async () => {
  try {
    const res = await axios.get(`${BASE_URL}/schedules/`);
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to fetch schedules' };
  }
};

export const addSchedule = async (scheduleData) => {
  try {
    const res = await axios.post(`${BASE_URL}/schedules/`, scheduleData);
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to add schedule' };
  }
};

export const updateSchedule = async (id, scheduleData) => {
  try {
    const res = await axios.put(`${BASE_URL}/schedules/${id}/`, scheduleData);
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to update schedule' };
  }
};

export const deleteSchedule = async (id) => {
  try {
    const res = await axios.delete(`${BASE_URL}/schedules/${id}/`);
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to delete schedule' };
  }
};

// ----- Tickets -----
export const getTickets = async () => {
  try {
    const res = await axios.get(`${BASE_URL}/tickets/`);
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to fetch tickets' };
  }
};

export const cancelTicket = async (id) => {
  try {
    const res = await axios.post(`${BASE_URL}/tickets/${id}/cancel/`);
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to cancel ticket' };
  }
};

// ----- Check-in -----
export const checkInPassenger = async (ticketId, seatNumber) => {
  try {
    const res = await axios.post(`${BASE_URL}/checkin/`, { ticketId, seatNumber });
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to check in passenger' };
  }
};

// ----- Reporting -----
export const getReports = async (type = 'daily') => {
  try {
    const res = await axios.get(`${BASE_URL}/reports/?type=${type}`);
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to fetch reports' };
  }
};

// ----- Staff Account (Optional) -----
export const getStaffDetails = async () => {
  try {
    const res = await axios.get(`${BASE_URL}/staff/me/`);
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to fetch staff details' };
  }
};

export const updateStaffDetails = async (staffData) => {
  try {
    const res = await axios.put(`${BASE_URL}/staff/me/`, staffData);
    return res.data;
  } catch (err) {
    console.error(err);
    return { error: 'Failed to update staff details' };
  }
};
