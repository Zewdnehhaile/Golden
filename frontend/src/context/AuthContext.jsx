import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null); // Add token state
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem('golden-bus-user');
    const storedToken = localStorage.getItem('golden-bus-token');

    console.log('🔍 AuthContext - Loading user from localStorage:', {
      storedUser: storedUser,
      storedToken: storedToken ? 'exists' : 'missing'
    });

    if (storedUser && storedToken) {
      try {
        const parsedUser = JSON.parse(storedUser);
        console.log('🔍 AuthContext - Parsed user:', parsedUser);
        setUser(parsedUser);
        setToken(storedToken);
      } catch (error) {
        console.error('❌ AuthContext - Error parsing user data:', error);
        console.error('❌ Raw storedUser:', storedUser);
        logout(); // Clear corrupted data
      }
    }
    setIsLoading(false);
  }, []);
   
  // Login function
  // In your AuthContext.jsx, update the login function:
  // In AuthContext.jsx, update the login function:
  const login = async (email, password, redirectPath = null) => {
    setIsLoading(true);
    try {
      const res = await fetch("https://golden-bus-backend.onrender.com/api/customer_login/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({ email, password }),
      });

      console.log("🔑 AUTH: Login response status:", res.status);

      const data = await res.json();
      console.log("🔑 AUTH: Login response data:", data);

      if (!res.ok) {
        setIsLoading(false);
        return { error: data.message || "Login failed" };
      }

      if (!data.success) {
        setIsLoading(false);
        return { error: data.message || "Login failed" };
      }

      // Allow all user types (customer, staff, admin)
      console.log("🔑 AUTH: Login successful for user type:", data.user?.user_type);

      // Store user data
      localStorage.setItem("golden-bus-user", JSON.stringify(data.user));
      localStorage.setItem("golden-bus-token", data.token);
      setUser(data.user);
      setToken(data.token);

      // Store redirect path for use after login
      if (redirectPath) {
        localStorage.setItem("loginRedirect", redirectPath);
      }

      setIsLoading(false);
      return {
        success: true,
        user: data.user,
        token: data.token,
        redirect: redirectPath
      };

    } catch (err) {
      console.error("🔑 AUTH: Login network error:", err);
      setIsLoading(false);
      return { error: `Network error: ${err.message}` };
    }
  };

  // Registration function
  const register = async (formData) => {
    setIsLoading(true);
    try {
      const res = await axios.post('https://golden-bus-backend.onrender.com/api/customer_register/', {
        fullName: formData.fullName,
        username: formData.username,
        email: formData.email,
        password: formData.password,
        password2: formData.confirmPassword,
      });

      // Success
      setUser(res.data.user);
      setToken(res.data.token);
      localStorage.setItem('golden-bus-user', JSON.stringify(res.data.user));
      localStorage.setItem('golden-bus-token', res.data.token);
      setIsLoading(false);
      return true;

    } catch (err) {
      setIsLoading(false);
      console.error('Registration error:', err.response?.data || err.message);

      if (err.response?.data) {
        return err.response.data; // Should be {success: false, message: '...'}
      } else {
        return { message: 'Registration failed' };
      }
    }
  };

  // Send OTP for password reset
  const sendOTP = async (email) => {
    try {
      const res = await axios.post('https://golden-bus-backend.onrender.com/api/send-otp/', { email });
      return res.data;
    } catch (err) {
      return err.response?.data || { error: "Failed to send OTP" };
    }
  };

  // Reset password using OTP
  const resetPassword = async (email, otp, newPassword) => {
    try {
      const res = await axios.post('https://golden-bus-backend.onrender.com/api/reset-password/', {
        email,
        otp,
        new_password: newPassword,
      });
      return res.data;
    } catch (err) {
      return err.response?.data || { error: "Failed to reset password" };
    }
  };
  const logout = () => {
    console.log('🔄 Starting logout process...');

    // Clear all auth data
    setUser(null);
    setToken(null);
    localStorage.removeItem('golden-bus-user');
    localStorage.removeItem('golden-bus-token');
    localStorage.removeItem('loginRedirect');

    // Clear booking-related data
    localStorage.removeItem('selectedSeats');
    localStorage.removeItem('bookingProgress');
    localStorage.removeItem('passengerInfo');

    // Clear all session storage
    sessionStorage.clear();
    console.log('✅ Local and session storage cleared');

    // Disable browser back/forward buttons
    window.history.pushState(null, null, window.location.href);
    console.log('✅ Browser history state pushed');

    // Block back/forward navigation
    const blockNavigation = function (event) {
      window.history.pushState(null, null, window.location.href);
      console.log('🚫 Blocked back/forward navigation attempt');
    };
    window.onpopstate = blockNavigation;

    // Also clear any ongoing booking state in memory
    if (window.bookingState) {
      delete window.bookingState;
    }

    console.log('✅ Logout complete, redirecting to home...');

    // Force redirect to home page after a short delay
    setTimeout(() => {
      window.location.href = '/';
      // Optional: reload to clear React state
      // window.location.reload();
    }, 100);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token, // Provide token in context
        login,
        register,
        logout,
        sendOTP,
        resetPassword,
        isAuthenticated: !!user && !!token, // Check both user and token
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);