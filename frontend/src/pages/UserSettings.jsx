import React, { useState, useEffect } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../utils/TranslationContext';
import { apiFetch } from '../utils/api';

const UserSettings = () => {
  const { t } = useTranslation();
  const { user, isAuthenticated, isLoading, updateUser, changePassword, sendOTP, resetPassword } = useAuth();
  const [fullName, setFullName] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [directNewPassword, setDirectNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showDirectPassword, setShowDirectPassword] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [popup, setPopup] = useState({ show: false, message: '', type: '' });

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username || '');
    }
  }, [user]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-white">
        Loading...
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  const showPopup = (message, type = 'success') => {
    setPopup({ show: true, message, type });
    setTimeout(() => setPopup({ show: false, message: '', type: '' }), 3500);
  };

  const handleNameUpdate = async () => {
    try {
      const res = await apiFetch('/api/update_name/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showPopup(t('name_update_success'));
        updateUser(data.user || { fullName });
      } else {
        showPopup(data.message || data.error || t('name_update_failed'), 'error');
      }
    } catch {
      showPopup(t('network_error'), 'error');
    }
  };

  const handleDirectPasswordChange = async (e) => {
    e.preventDefault();
    if (!currentPassword || !directNewPassword) {
      showPopup('Please fill in both current and new passwords.', 'error');
      return;
    }
    if (directNewPassword !== confirmNewPassword) {
      showPopup('New passwords do not match.', 'error');
      return;
    }

    try {
      const data = await changePassword(currentPassword, directNewPassword);
      if (data.ok && data.success) {
        showPopup(t('password_update_success'));
        setCurrentPassword('');
        setDirectNewPassword('');
        setConfirmNewPassword('');
      } else {
        showPopup(data.message || t('password_reset_failed'), 'error');
      }
    } catch {
      showPopup(t('network_error'), 'error');
    }
  };

  const handleSendOtp = async () => {
    try {
      const data = await sendOTP(user.email);
      if (data.success) {
        setOtpSent(true);
        showPopup(t('otp_sent'));
      } else {
        showPopup(data.message || data.error || t('otp_failed'), 'error');
      }
    } catch {
      showPopup(t('network_error'), 'error');
    }
  };

  const handleResetPassword = async () => {
    try {
      const data = await resetPassword(user.email, otp, newPassword);
      if (data.success) {
        showPopup(t('password_update_success'));
        setOtpSent(false);
        setOtp('');
        setNewPassword('');
        setShowPassword(false);
      } else {
        showPopup(data.message || t('password_reset_failed'), 'error');
      }
    } catch {
      showPopup(t('network_error'), 'error');
    }
  };

  return (
    <div className="min-h-screen bg-black py-12">
      <div className="max-w-2xl mx-auto p-6">
        {popup.show && (
          <div
            className={`fixed top-20 right-6 px-6 py-3 rounded-lg shadow-lg text-white z-50 ${
              popup.type === 'error' ? 'bg-red-600' : 'bg-green-600'
            }`}
          >
            {popup.message}
          </div>
        )}

        <div className="mb-4">
          <Link to="/" className="text-golden-500 hover:text-golden-400 font-medium">
            &larr; {t('back_to_home')}
          </Link>
        </div>

        <h2 className="text-3xl font-bold mb-6 text-center text-white">{t('user_settings')}</h2>

        <div className="bg-gray-900 shadow-md rounded-lg p-5 mb-6 border border-golden-600">
          <h3 className="text-xl font-semibold mb-3 text-golden-500">{t('update_name')}</h3>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="border w-full p-2 rounded mb-3 bg-gray-800 text-white border-gray-700"
            placeholder={t('enter_new_full_name')}
          />
          <button
            onClick={handleNameUpdate}
            className="bg-golden-600 hover:bg-golden-700 text-black px-4 py-2 rounded w-full font-medium"
          >
            {t('save_name')}
          </button>
        </div>

        <form onSubmit={handleDirectPasswordChange} className="bg-gray-900 shadow-md rounded-lg p-5 mb-6 border border-golden-600 space-y-3">
          <h3 className="text-xl font-semibold text-golden-500">Change Password</h3>
          <input
            type={showDirectPassword ? 'text' : 'password'}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="border w-full p-2 rounded bg-gray-800 text-white border-gray-700"
            placeholder="Current password"
          />
          <div className="relative">
            <input
              type={showDirectPassword ? 'text' : 'password'}
              value={directNewPassword}
              onChange={(e) => setDirectNewPassword(e.target.value)}
              className="border w-full p-2 rounded bg-gray-800 text-white border-gray-700 pr-10"
              placeholder={t('enter_new_password')}
            />
            <button
              type="button"
              onClick={() => setShowDirectPassword(!showDirectPassword)}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400"
            >
              {showDirectPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          <input
            type={showDirectPassword ? 'text' : 'password'}
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            className="border w-full p-2 rounded bg-gray-800 text-white border-gray-700"
            placeholder="Confirm new password"
          />
          <button
            type="submit"
            className="bg-golden-600 hover:bg-golden-700 text-black px-4 py-2 rounded w-full font-medium"
          >
            Update Password
          </button>
        </form>

        <div className="bg-gray-900 shadow-md rounded-lg p-5 border border-golden-600">
          <h3 className="text-xl font-semibold mb-3 text-golden-500">{t('reset_password')} (OTP)</h3>
          {!otpSent && (
            <button
              onClick={handleSendOtp}
              className="bg-yellow-600 hover:bg-yellow-700 text-black px-4 py-2 rounded w-full font-medium"
            >
              {t('send_otp')}
            </button>
          )}

          {otpSent && (
            <>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="border w-full p-2 rounded mb-3 mt-3 bg-gray-800 text-white border-gray-700"
                placeholder={t('enter_otp')}
              />
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="border w-full p-2 rounded mb-3 bg-gray-800 text-white border-gray-700 pr-10"
                  placeholder={t('enter_new_password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              <button
                onClick={handleResetPassword}
                className="bg-green-600 hover:bg-green-700 text-black px-4 py-2 rounded w-full font-medium"
              >
                {t('reset_password_button')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default UserSettings;