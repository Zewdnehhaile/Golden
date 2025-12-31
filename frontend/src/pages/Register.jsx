import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bus, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTranslation } from '../utils/TranslationContext';

const Register = ({ onClose, openLogin }) => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });
  const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const commonDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com'];

    if (!emailRegex.test(email)) return false;

    const domain = email.split('@')[1];
    // Allow all domains, just check format
    return true;
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!agreeTerms) {
      return setError(t('must_agree_terms'));
    }
    // Check if passwords match
    if (formData.password !== formData.confirmPassword) {
      return setError(t('passwords_do_not_match'));
    }

    setLoading(true);
    const result = await registerUser(formData);

    if (result === true) {
      setError(t('registration_success'));

      setTimeout(() => {
        onClose?.();
        openLogin?.();
      }, 3000);
    }
    else if (typeof result === "object") {
      // Handle backend validation errors
      const errorMessage = result.message || Object.values(result).flat().join(" | ");
      setError(errorMessage);
    } else {
      setError(t('registration_failed'));
    }

    setLoading(false);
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
              <span className="text-golden-600">{t('register')}</span>
              <span className="text-golden-500"> • {t('golden_bus')}</span>
            </h1>
          </div>

          <div className="h-px w-32 bg-gradient-to-r from-transparent via-golden-300 to-transparent mx-auto mb-3"></div>

          <p className="text-gray-700 font-medium text-base">
            {t('create_account_to_book')}
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div
              className={`px-4 py-3 rounded-lg border 
                ${error.includes(t('registration_success'))
                  ? "bg-green-900/40 border-green-600 text-green-300"
                  : "bg-red-900/50 border-red-700 text-red-300"
                }`}
            >
              {error}
            </div>
          )}

          <input
            type="text"
            name="fullName"
            placeholder={t('full_name')}
            value={formData.fullName}
            onChange={(e) => {
              const value = e.target.value;
              // Allow letters, spaces, apostrophes, and hyphens (for Ethiopian names)
              const validName = value.replace(/[^a-zA-Z\s'\-/ሀ-ፚ]/g, '');
              if (validName.length <= 16) {
                setFormData({ ...formData, fullName: validName });
              }
              setError('');
            }}
            className="w-full p-3 rounded-lg bg-gray-900 text-white border border-gray-700"
            required
          />
          {formData.fullName && formData.fullName.length < 3 && (
            <p className="text-red-400 text-sm">{t('full_name_min_3')}</p>
          )}

          <input
            type="text"
            name="username"
            placeholder={t('username')}
            value={formData.username}
            onChange={(e) => {
              const value = e.target.value;
              // Allow only letters and numbers, max 9 characters
              const validUsername = value.replace(/[^a-zA-Z0-9]/g, '');
              if (validUsername.length <= 9) {
                setFormData({ ...formData, username: validUsername });
              }
              setError('');
            }}
            className="w-full p-3 rounded-lg bg-gray-900 text-white border border-gray-700"
            required
          />
          {formData.username && (
            <div className="text-xs mt-1">
              <p className={formData.username.length >= 3 && formData.username.length <= 9 ? 'text-green-400' : 'text-red-400'}>
                {t('username_3_9_chars')} {formData.username.length >= 3 && formData.username.length <= 9 ? t('checkmark') : t('x_mark')}
              </p>
              <p className={/[a-zA-Z]/.test(formData.username) ? 'text-green-400' : 'text-red-400'}>
                {t('at_least_one_letter')} {/[a-zA-Z]/.test(formData.username) ? t('checkmark') : t('x_mark')}
              </p>
              <p className={/^[a-zA-Z]/.test(formData.username) ? 'text-green-400' : 'text-yellow-400'}>
                {t('should_start_with_letter')} {/^[a-zA-Z]/.test(formData.username) ? t('checkmark') : t('warning')}
              </p>
            </div>
          )}

          <input
            type="email"
            name="email"
            placeholder={t('email')}
            value={formData.email}
            onChange={(e) => {
              const value = e.target.value;
              setFormData({ ...formData, email: value });
            }}
            onBlur={() => {
              // Validate email format on blur
              if (formData.email && !isValidEmail(formData.email)) {
                setError(t('valid_email_required'));
              }
              setError('');
            }}
            className="w-full p-3 rounded-lg bg-gray-900 text-white border border-gray-700"
            required
          />
          {formData.email && !isValidEmail(formData.email) && (
            <p className="text-yellow-400 text-sm">{t('valid_email_example')}</p>
          )}

          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder={t('password')}
              value={formData.password}
              onChange={(e) => {
                setFormData({ ...formData, password: e.target.value });
                setError('');
              }}
              className="w-full p-3 rounded-lg bg-gray-900 text-white border border-gray-700"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-3 text-gray-400"
            >
              {showPassword ? <EyeOff /> : <Eye />}
            </button>

            {/* Password requirements */}
            {formData.password && (
              <div className="mt-2 text-xs space-y-1">
                <p className={`${formData.password.length >= 8 ? 'text-green-400' : 'text-red-400'}`}>
                  {t('at_least_8_chars')} {formData.password.length >= 8 ? t('checkmark') : t('x_mark')}
                </p>
                <p className={`${/[A-Z]/.test(formData.password) ? 'text-green-400' : 'text-red-400'}`}>
                  {t('one_uppercase')} {/[A-Z]/.test(formData.password) ? t('checkmark') : t('x_mark')}
                </p>
                <p className={`${/[a-z]/.test(formData.password) ? 'text-green-400' : 'text-red-400'}`}>
                  {t('one_lowercase')} {/[a-z]/.test(formData.password) ? t('checkmark') : t('x_mark')}
                </p>
                <p className={`${/[!@#$%^&*(),.?":{}|<>]/.test(formData.password) ? 'text-green-400' : 'text-red-400'}`}>
                  {t('one_special_char')} {/[!@#$%^&*(),.?":{}|<>]/.test(formData.password) ? t('checkmark') : t('x_mark')}
                </p>
              </div>
            )}
          </div>

          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              name="confirmPassword"
              placeholder={t('confirm_password')}
              value={formData.confirmPassword}
              onChange={(e) => {
                setFormData({ ...formData, confirmPassword: e.target.value });
                setError('');
              }}
              className="w-full p-3 rounded-lg bg-gray-900 text-white border border-gray-700"
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              className="absolute right-3 top-3 text-gray-400"
            >
              {showConfirm ? <EyeOff /> : <Eye />}
            </button>

            {/* Password match validation */}
            {formData.confirmPassword && formData.password !== formData.confirmPassword && (
              <p className="text-red-400 text-sm mt-1">{t('passwords_do_not_match')}</p>
            )}
            {formData.confirmPassword && formData.password === formData.confirmPassword && (
              <p className="text-green-400 text-sm mt-1">{t('passwords_match')}</p>
            )}
          </div>
          {/* ADD THIS CHECKBOX SECTION HERE */}
          {/* Terms and Conditions Checkbox */}
          <div className="flex items-start space-x-2 mt-4">
            <input
              type="checkbox"
              id="agreeTerms"
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
              className="mt-1 h-4 w-4 text-golden-600 bg-gray-800 border-gray-700 rounded"
            />
            <div>
              <label htmlFor="agreeTerms" className="text-sm text-gray-400">
                {t('agree_to_terms')}{' '}
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="text-golden-500 underline hover:text-golden-400"
                >
                  {t('terms_conditions')}
                </button>
                {' '}{t('and')}{' '}
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="text-golden-500 underline hover:text-golden-400"
                >
                  {t('privacy_policy')}
                </button>
              </label>
              {!agreeTerms && (
                <p className="text-red-400 text-xs mt-1">
                  {t('must_agree_terms')}
                </p>
              )}
            </div>
          </div>
          <button
            type="submit"
            disabled={loading || !agreeTerms}
            className={`w-full py-3 rounded-lg text-black ${loading || !agreeTerms ? 'bg-gray-700 cursor-not-allowed' : 'bg-golden-600'
              }`} >
            {loading ? t('loading') + '...' : t('create_account')}
          </button>

          <p className="text-center text-gray-400">
            {t('already_have_account')}{' '}
            <button
              type="button"
              onClick={openLogin}
              className="text-golden-500 ml-1 underline"
            >
              {t('login')}
            </button>
          </p>
        </form>
      </div>
      {/* Terms & Conditions Modal */}
      {showTermsModal && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="sticky top-0 bg-gray-900 p-6 border-b border-gray-700 flex justify-between items-center">
              <h2 className="text-2xl font-bold text-golden-500">
                {t('terms_modal_title')}
              </h2>
              <button
                onClick={() => setShowTermsModal(false)}
                className="text-gray-400 hover:text-white text-2xl"
              >
                &times;
              </button>
            </div>

            <div className="p-6">
              <div className="space-y-6">
                <section>
                  <h3 className="text-xl font-semibold text-white mb-3">
                    {t('acceptance_of_terms')}
                  </h3>
                  <p className="text-gray-300">
                    {t('acceptance_of_terms_text')}
                  </p>
                </section>

                <section>
                  <h3 className="text-xl font-semibold text-white mb-3">
                    {t('account_responsibilities')}
                  </h3>
                  <ul className="list-disc pl-5 text-gray-300 space-y-2">
                    <li>{t('account_responsibilities_list_1')}</li>
                    <li>{t('account_responsibilities_list_2')}</li>
                    <li>{t('account_responsibilities_list_3')}</li>
                    <li>{t('account_responsibilities_list_4')}</li>
                  </ul>
                </section>

                <section>
                  <h3 className="text-xl font-semibold text-white mb-3">
                    {t('booking_payments')}
                  </h3>
                  <p className="text-gray-300">
                    {t('booking_payments_text')}
                  </p>
                </section>

                <section>
                  <h3 className="text-xl font-semibold text-white mb-3">
                    {t('privacy_policy_title')}
                  </h3>
                  <p className="text-gray-300">
                    {t('privacy_policy_text')}
                  </p>
                </section>

                <section>
                  <h3 className="text-xl font-semibold text-white mb-3">
                    {t('service_modifications')}
                  </h3>
                  <p className="text-gray-300">
                    {t('service_modifications_text')}
                  </p>
                </section>
              </div>

              <div className="mt-8 pt-6 border-t border-gray-700">
                <button
                  onClick={() => setShowTermsModal(false)}
                  className="w-full py-3 bg-golden-600 text-black rounded-lg font-semibold hover:bg-golden-700"
                >
                  {t('i_understand')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Register;