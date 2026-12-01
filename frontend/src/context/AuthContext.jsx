import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { apiUrl, apiFetch, isAdminUser, isStaffUser } from '../utils/api';

const AuthContext = createContext();

const USER_STORAGE_KEY = 'golden-bus-user';
const TOKEN_STORAGE_KEY = 'golden-bus-token';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearAuthStorage = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem('loginRedirect');
    localStorage.removeItem('selectedSeats');
    localStorage.removeItem('bookingProgress');
    localStorage.removeItem('passengerInfo');
    sessionStorage.clear();
  }, []);

  const refreshUser = useCallback(async (overrideToken = null) => {
    const activeToken = overrideToken || localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!activeToken) {
      return null;
    }

    const res = await fetch(apiUrl('/api/auth/me/'), {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        Authorization: `Token ${activeToken}`,
      },
    });

    if (res.status === 401 || res.status === 403) {
      clearAuthStorage();
      return null;
    }

    if (!res.ok) {
      throw new Error(`Session check failed (${res.status})`);
    }

    const data = await res.json();
    if (data?.success && data?.user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
      setUser(data.user);
      setToken(activeToken);
      return data.user;
    }
    return null;
  }, [clearAuthStorage]);

  useEffect(() => {
    let isMounted = true;

    const initializeAuth = async () => {
      const storedUser = localStorage.getItem(USER_STORAGE_KEY);
      const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);

      if (!storedToken) {
        if (storedUser) {
          localStorage.removeItem(USER_STORAGE_KEY);
        }
        if (isMounted) setIsLoading(false);
        return;
      }

      if (storedUser) {
        try {
          const parsedUser = JSON.parse(storedUser);
          if (parsedUser && isMounted) {
            setUser(parsedUser);
            setToken(storedToken);
          }
        } catch {
          localStorage.removeItem(USER_STORAGE_KEY);
        }
      }

      try {
        await refreshUser(storedToken);
      } catch (err) {
        console.warn('Auth verification deferred due to network/server error:', err?.message || err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    initializeAuth();
    return () => {
      isMounted = false;
    };
  }, [refreshUser]);

  const login = async (email, password, redirectPath = null) => {
    setIsLoading(true);
    try {
      const res = await fetch(apiUrl('/api/customer_login/'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setIsLoading(false);
        return { error: data.message || 'Login failed', status: res.status };
      }

      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setUser(data.user);
      setToken(data.token);

      if (redirectPath) {
        localStorage.setItem('loginRedirect', redirectPath);
      }

      setIsLoading(false);
      return {
        success: true,
        user: data.user,
        token: data.token,
        redirect: redirectPath,
      };
    } catch (err) {
      setIsLoading(false);
      return { error: `Network error: ${err.message}` };
    }
  };

  const register = async (formData) => {
    setIsLoading(true);
    try {
      const res = await axios.post(
        apiUrl('/api/customer_register/'),
        {
          fullName: formData.fullName,
          username: formData.username,
          email: formData.email,
          password: formData.password,
          password2: formData.confirmPassword,
        },
        { withCredentials: true }
      );

      setIsLoading(false);
      if (res.data?.success) {
        return true;
      }
      return res.data || { message: 'Registration failed' };
    } catch (err) {
      setIsLoading(false);
      if (err.response?.data) {
        return err.response.data;
      }
      return { message: 'Registration failed' };
    }
  };

  const sendOTP = async (email) => {
    try {
      const res = await axios.post(apiUrl('/api/send_otp/'), { email }, { withCredentials: true });
      return res.data;
    } catch (err) {
      return err.response?.data || { error: 'Failed to send OTP' };
    }
  };

  const resetPassword = async (email, otp, newPassword) => {
    try {
      const res = await axios.post(
        apiUrl('/api/reset_password/'),
        {
          email,
          otp,
          new_password: newPassword,
        },
        { withCredentials: true }
      );
      return res.data;
    } catch (err) {
      return err.response?.data || { error: 'Failed to reset password' };
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    const res = await apiFetch('/api/auth/change-password/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });
    const data = await res.json();
    if (res.ok && data.success && data.token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setToken(data.token);
    }
    return { ok: res.ok, ...data };
  };

  const updateUser = (updatedFields) => {
    setUser((prev) => {
      const next = { ...(prev || {}), ...updatedFields };
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const logout = async () => {
    const activeToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (activeToken) {
      try {
        await apiFetch('/api/auth/logout/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
      } catch (err) {
        console.warn('Logout backend notification failed:', err?.message || err);
      }
    }
    clearAuthStorage();
    if (window.bookingState) {
      delete window.bookingState;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        register,
        logout,
        sendOTP,
        resetPassword,
        changePassword,
        updateUser,
        refreshUser,
        isAuthenticated: !!user && !!token,
        isAdmin: isAdminUser(user),
        isStaff: isStaffUser(user),
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);