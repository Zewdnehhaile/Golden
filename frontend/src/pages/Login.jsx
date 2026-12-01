import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, Bus, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTranslation } from '../utils/TranslationContext';
import { apiUrl, getPostLoginRoute } from '../utils/api';

const Login = ({ onClose, openRegister, redirectTo = '/' }) => {
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const fromState = location.state?.from
    ? `${location.state.from.pathname || '/'}${location.state.from.search || ''}`
    : null;

  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotMessage, setForgotMessage] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const validateEmail = (value) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!value) return t('email_required');
    if (!emailRegex.test(value)) return t('valid_email_required');
    return '';
  };

  const validatePassword = (value) => {
    if (!value) return t('password_required');
    return '';
  };

  const resolveDestination = (loggedInUser) => {
    const explicitTarget = fromState || (redirectTo && redirectTo !== '/' ? redirectTo : null);
    if (explicitTarget && explicitTarget !== '/login') {
      return explicitTarget;
    }
    return getPostLoginRoute(loggedInUser);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setEmailError('');
    setPasswordError('');
    setError('');

    const emailValidation = validateEmail(email);
    const passwordValidation = validatePassword(password);

    if (emailValidation || passwordValidation) {
      if (emailValidation) setEmailError(emailValidation);
      if (passwordValidation) setPasswordError(passwordValidation);
      return;
    }

    setLoading(true);

    try {
      const targetBeforeLogin = fromState || redirectTo || '/';
      const result = await login(email, password, targetBeforeLogin);

      if (result?.error) {
        const errorMsg = result.error.toLowerCase();

        if (errorMsg.includes('email not found')) {
          setEmailError(t('email_not_found'));
        } else if (errorMsg.includes('invalid password') || errorMsg.includes('incorrect password')) {
          setPasswordError(t('invalid_password'));
        } else if (errorMsg.includes('deactivated')) {
          setError(result.error);
        } else if (errorMsg.includes('invalid credentials')) {
          setError(t('invalid_credentials'));
        } else {
          setError(`${t('login_failed')}: ${result.error}`);
        }
        setLoading(false);
        return;
      }

      setShowSuccessMessage(true);
      const destination = resolveDestination(result.user);

      setTimeout(() => {
        onClose?.();
        localStorage.removeItem('loginRedirect');
        sessionStorage.removeItem('loginRedirect');
        navigate(destination, { replace: true });
      }, 900);
    } catch (err) {
      setError(`${t('unexpected_error')}: ${err.message}`);
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    try {
      const res = await fetch(apiUrl('/api/send_otp/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
        credentials: 'include',
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setForgotMessage(t('otp_sent'));
        setForgotStep(2);
      } else {
        setForgotMessage(data.message || data.error || t('something_went_wrong'));
      }
    } catch (err) {
      setForgotMessage(`${t('error')}: ${err.message}. ${t('check_backend')}`);
    }
  };

  const handleResetPassword = async () => {
    try {
      const res = await fetch(apiUrl('/api/reset_password/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail,
          otp,
          new_password: newPassword,
        }),
        credentials: 'include',
      });

      const responseText = await res.text();
      let data;
      try {
        data = JSON.parse(responseText);
      } catch {
        setForgotMessage(t('invalid_server_response'));
        return;
      }

      if (res.ok && data.success) {
        setForgotMessage(t('password_reset_success'));
        setTimeout(() => {
          setShowForgot(false);
          setForgotStep(1);
          setForgotEmail('');
          setOtp('');
          setNewPassword('');
        }, 2000);
      } else {
        setForgotMessage(data.message || data.error || t('something_went_wrong'));
        if (data.message && data.message.includes('No OTP requested or OTP expired')) {
          setOtp('');
        }
      }
    } catch {
      setForgotMessage(t('network_error_check_server'));
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center mb-10">
          <div className="flex justify-center items-center space-x-3 mb-4">
            <div className="p-3 bg-gradient-to-br from-golden-300 to-yellow-200 rounded-full shadow-sm">
              <Bus className="h-10 w-10 text-golden-700" />
            </div>
            <h1 className="text-3xl font-bold">
              <span className="text-golden-600">{t('login')}</span>
              <span className="text-golden-500"> • {t('golden_bus')}</span>
            </h1>
          </div>
          <div className="h-px w-32 bg-gradient-to-r from-transparent via-golden-300 to-transparent mx-auto mb-3" />
          <p className="text-gray-400 font-medium text-base">
            {t('enter_email_password')}
          </p>
        </div>

        {showSuccessMessage && (
          <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
            <div className="bg-gray-900 p-8 rounded-2xl border border-golden-500 max-w-md w-full mx-4">
              <div className="text-center">
                <div className="w-16 h-16 bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">{t('welcome')}!</h3>
                <p className="text-golden-400 text-lg mb-4">
                  {t('hello')}, {user?.first_name || user?.username || t('user')}!
                </p>
                <p className="text-gray-300 mb-6">
                  {t('login_success_redirecting')}
                </p>
                <div className="w-full bg-gray-700 rounded-full h-2">
                  <div className="bg-golden-500 h-2 rounded-full animate-pulse" />
                </div>
              </div>
            </div>
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
              <input
                type="email"
                placeholder={t('email')}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError('');
                }}
                onBlur={() => {
                  if (email) setEmailError(validateEmail(email));
                }}
                required
                className="w-full pl-10 py-3 rounded-lg bg-gray-900 text-white border border-gray-700"
              />
              {emailError && <p className="text-red-400 text-sm mt-1">{emailError}</p>}
            </div>

            <div className="relative">
              <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder={t('password')}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setPasswordError('');
                }}
                onBlur={() => {
                  if (password) setPasswordError(validatePassword(password));
                }}
                required
                className="w-full pl-10 pr-10 py-3 rounded-lg bg-gray-900 text-white border border-gray-700"
              />
              {passwordError && <p className="text-red-400 text-sm mt-1">{passwordError}</p>}
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-gray-400"
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </button>

              <p className="text-right text-sm text-gray-400 mt-1">
                <button
                  type="button"
                  onClick={() => setShowForgot(true)}
                  className="text-golden-500 hover:underline"
                >
                  {t('forgot_password')}?
                </button>
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-golden-600 hover:bg-golden-500 rounded-lg text-black font-semibold transition-colors"
          >
            {loading ? `${t('loading')}...` : t('sign_in')}
          </button>

          <p className="text-center text-gray-400">
            {t('dont_have_account')}{' '}
            <button
              type="button"
              onClick={() => (openRegister ? openRegister() : navigate('/register'))}
              className="text-golden-500 underline ml-1"
            >
              {t('register')}
            </button>
          </p>
        </form>
      </div>

      {showForgot && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="relative bg-gray-900 p-6 rounded-xl shadow-xl w-full max-w-md border border-golden-600 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => {
                setShowForgot(false);
                setForgotStep(1);
                setForgotMessage('');
              }}
              className="absolute top-3 right-3 text-gray-400 hover:text-golden-400 text-xl"
            >
              ✕
            </button>

            {forgotStep === 1 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-white">{t('forgot_password')}</h2>
                <input
                  type="email"
                  placeholder={t('enter_your_email')}
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="w-full pl-3 py-2 rounded-lg bg-gray-800 text-white border border-gray-700"
                />
                <button
                  onClick={handleSendOtp}
                  className="w-full py-2 bg-golden-600 text-black rounded-lg font-medium"
                >
                  {t('send_otp')}
                </button>
                {forgotMessage && (
                  <div className="mt-2">
                    <p className={`${forgotMessage.includes(t('otp_sent')) ? 'text-green-500' : 'text-red-500'}`}>
                      {forgotMessage}
                    </p>
                  </div>
                )}
              </div>
            )}

            {forgotStep === 2 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-white">{t('reset_password')}</h2>
                <p className="text-gray-400 text-sm">
                  {t('otp_sent_to')}: {forgotEmail}
                </p>
                <input
                  type="text"
                  placeholder={t('enter_otp')}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full pl-3 py-2 rounded-lg bg-gray-800 text-white border border-gray-700"
                />
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder={t('new_password')}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-3 pr-10 py-2 rounded-lg bg-gray-800 text-white border border-gray-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-2 text-gray-400"
                  >
                    {showNewPassword ? <EyeOff /> : <Eye />}
                  </button>
                </div>
                <button
                  onClick={handleResetPassword}
                  className="w-full py-2 bg-golden-600 text-black rounded-lg font-medium"
                >
                  {t('reset_password')}
                </button>

                {forgotMessage && (
                  <div
                    className={`p-3 rounded-lg ${
                      forgotMessage.includes(t('password_reset_success'))
                        ? 'bg-green-900/30 text-green-400'
                        : 'bg-red-900/30 text-red-400'
                    }`}
                  >
                    <p className="text-center">{forgotMessage}</p>

                    {forgotMessage.includes('No OTP requested or OTP expired') && (
                      <div className="flex justify-center mt-3">
                        <button
                          type="button"
                          onClick={() => {
                            setForgotStep(1);
                            setOtp('');
                            setForgotMessage('');
                          }}
                          className="px-4 py-2 bg-golden-700 hover:bg-golden-600 text-white rounded-lg font-medium transition-colors"
                        >
                          {t('request_new_otp')}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {!forgotMessage && (
                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep(1);
                        setForgotMessage('');
                      }}
                      className="text-golden-500 hover:text-golden-400 hover:underline text-sm"
                    >
                      {t('didnt_receive_otp_resend')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;