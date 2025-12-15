import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null); // Add token state
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem('golden-bus-user');
    const storedToken = localStorage.getItem('golden-bus-token'); // Get stored token

    if (storedUser && storedToken) {
      setUser(JSON.parse(storedUser));
      setToken(storedToken); // Set token from localStorage
    }
    setIsLoading(false);
  }, []);

  // Login function
  // In your AuthContext.jsx, update the login function:
  // In AuthContext.jsx, update the login function:
  const login = async (email, password, redirectPath = null) => {
    setIsLoading(true);
    try {
      const res = await fetch("http://localhost:8000/api/customer_login/", {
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

      // Store user data
      localStorage.setItem("golden-bus-user", JSON.stringify(data.user));
      localStorage.setItem("golden-bus-token", data.token);
      setUser(data.user);
      console.log("🔑 AUTH: User data after login:", data.user);
      console.log("🔑 AUTH: User type:", data.user?.user_type);
      console.log("🔑 AUTH: User data after login:", data.user);
      console.log("🔑 AUTH: All user properties:", Object.keys(data.user));
      console.log("🔑 AUTH: Full user object:", JSON.stringify(data.user, null, 2));
      setToken(data.token);

      console.log("🔑 AUTH: Login successful for user:", data.user.email);
      console.log("🔑 AUTH: Redirect path passed:", redirectPath);

      // Store redirect path for use after login
      if (redirectPath) {
        localStorage.setItem("loginRedirect", redirectPath);
        console.log("🔑 AUTH: Saved redirect to localStorage:", redirectPath);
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
      const res = await axios.post('http://localhost:8000/api/customer_register/', {
        fullName: formData.fullName,
        username: formData.username,
        email: formData.email,
        password: formData.password,
        password2: formData.confirmPassword,
      });
      setUser(res.data.user);
      setToken(res.data.token); // Set token from registration
      localStorage.setItem('golden-bus-user', JSON.stringify(res.data.user));
      localStorage.setItem('golden-bus-token', res.data.token); // Store token
      setIsLoading(false);
      return true;
    } catch (err) {
      setIsLoading(false);
      return err.response?.data || false;
    }
  };

  // Send OTP for password reset
  const sendOTP = async (email) => {
    try {
      const res = await axios.post('http://localhost:8000/api/send-otp/', { email });
      return res.data;
    } catch (err) {
      return err.response?.data || { error: "Failed to send OTP" };
    }
  };

  // Reset password using OTP
  const resetPassword = async (email, otp, newPassword) => {
    try {
      const res = await axios.post('http://localhost:8000/api/reset-password/', {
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
    setUser(null);
    setToken(null); // Clear token
    localStorage.removeItem('golden-bus-user');
    localStorage.removeItem('golden-bus-token');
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