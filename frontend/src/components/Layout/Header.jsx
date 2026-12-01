import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bus, Menu, X, User, LogOut, Settings, Globe, Shield, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTranslation } from '../../utils/TranslationContext';
import { apiUrl } from '../../utils/api';
import Login from '../../pages/Login.jsx';
import Register from '../../pages/Register.jsx';

const Header = ({
  showLogin,
  closeLoginModal,
  showRegister,
  openRegisterModal,
  closeRegisterModal,
  loginRedirect,
  setLoginRedirect,
  setShowLogin,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');
  const { user, logout, isAuthenticated, isAdmin, isStaff } = useAuth();
  const { t, language, changeLanguage } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const isActive = (path) => location.pathname === path;

  const handleLogout = async () => {
    setIsUserMenuOpen(false);
    setIsMenuOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isLangMenuOpen && !event.target.closest('.language-menu-container')) {
        setIsLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isLangMenuOpen]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isUserMenuOpen && !event.target.closest('.user-menu-container')) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isUserMenuOpen]);

  const openLoginWithRedirect = (redirectTo = '/') => {
    setLoginRedirect(redirectTo);
    closeLoginModal();
    setShowLogin(true);
  };

  const getCsrfToken = () => {
    const name = 'csrftoken';
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
      const cookies = document.cookie.split(';');
      for (let i = 0; i < cookies.length; i++) {
        const cookie = cookies[i].trim();
        if (cookie.substring(0, name.length + 1) === `${name}=`) {
          cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
          break;
        }
      }
    }
    return cookieValue;
  };

  const handleLanguageChange = async (langCode) => {
    setIsLangMenuOpen(false);
    changeLanguage(langCode);
    localStorage.setItem('language', langCode);

    try {
      const csrfToken = getCsrfToken();
      await fetch(apiUrl('/api/set-language/'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'X-CSRFToken': csrfToken } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ language: langCode }),
      });
    } catch (error) {
      console.warn('Language sync skipped:', error?.message || error);
    }

    setStatusBanner(langCode === 'en' ? 'Language: English' : 'ቋንቋ: አማርኛ');
    setTimeout(() => setStatusBanner(''), 2500);
  };

  const handleMyBookingsClick = (e) => {
    e.preventDefault();
    if (isAuthenticated) {
      navigate('/bookings');
      if (isMenuOpen) setIsMenuOpen(false);
    } else {
      openLoginWithRedirect('/bookings');
      if (isMenuOpen) setIsMenuOpen(false);
    }
  };

  return (
    <header className="bg-black border-b border-golden-600 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="flex items-center space-x-2 group">
            <Bus className="h-8 w-8 text-golden-500 group-hover:text-golden-400 transition-colors" />
            <span className="text-xl font-display font-bold text-golden-500 group-hover:text-golden-400 transition-colors">
              Golden Bus
            </span>
          </Link>

          <nav className="hidden md:flex items-center space-x-7">
            <Link
              to="/"
              className={`${isActive('/') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} transition-colors font-medium`}
            >
              {t('home')}
            </Link>
            <Link
              to="/search"
              className={`${isActive('/search') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} transition-colors font-medium`}
            >
              {t('search_buses')}
            </Link>
            <button
              onClick={handleMyBookingsClick}
              className={`${isActive('/bookings') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} transition-colors font-medium`}
            >
              {t('my_bookings')}
            </button>
            <Link
              to="/contact"
              className={`${isActive('/contact') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} transition-colors font-medium`}
            >
              {t('contact')}
            </Link>
            {isAuthenticated && isStaff && (
              <Link
                to="/staff"
                className={`${isActive('/staff') ? 'text-golden-500' : 'text-amber-300 hover:text-golden-400'} transition-colors font-medium flex items-center space-x-1`}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Staff</span>
              </Link>
            )}
            {isAuthenticated && isAdmin && (
              <Link
                to="/admin"
                className={`${isActive('/admin') ? 'text-golden-500' : 'text-golden-400 hover:text-golden-300'} transition-colors font-medium flex items-center space-x-1`}
              >
                <Shield className="h-4 w-4" />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          <div className="flex items-center space-x-4">
            {statusBanner && (
              <span className="hidden lg:inline-block text-xs text-golden-400 bg-gray-900 border border-golden-700 px-2.5 py-1 rounded">
                {statusBanner}
              </span>
            )}

            <div className="relative language-menu-container">
              <button
                onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
                className="flex items-center space-x-1 text-gray-300 hover:text-golden-400 transition-colors p-2 rounded-full hover:bg-gray-800"
                title={t('language')}
                aria-label="Language"
              >
                <Globe className="h-5 w-5" />
                <span className="text-xs uppercase font-semibold">{language}</span>
              </button>

              {isLangMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-gray-900 rounded-lg shadow-lg border border-gray-700 z-50">
                  <div className="py-1">
                    <button
                      onClick={() => handleLanguageChange('en')}
                      className="flex items-center w-full px-4 py-3 text-sm text-gray-300 hover:bg-gray-800 hover:text-golden-400"
                    >
                      <span className="mr-3">EN</span>
                      English
                    </button>

                    <button
                      onClick={() => handleLanguageChange('am')}
                      className="flex items-center w-full px-4 py-3 text-sm text-gray-300 hover:bg-gray-800 hover:text-golden-400"
                    >
                      <span className="mr-3">AM</span>
                      አማርኛ (Amharic)
                    </button>
                  </div>
                </div>
              )}
            </div>

            {isAuthenticated ? (
              <div className="relative user-menu-container">
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center space-x-2 text-gray-300 hover:text-golden-400 transition-colors"
                >
                  <User className="h-5 w-5" />
                  <span className="hidden sm:inline">{user?.fullName || user?.username}</span>
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-gray-900 rounded-md shadow-lg border border-gray-700 z-50">
                    <div className="py-1">
                      <div className="px-4 py-2 border-b border-gray-800">
                        <p className="text-sm font-medium text-white truncate">{user?.username}</p>
                        <p className="text-xs text-golden-400 capitalize">
                          {user?.is_superuser ? 'Super Admin' : user?.user_type || 'customer'}
                        </p>
                      </div>

                      {isAdmin && (
                        <Link
                          to="/admin"
                          className="flex items-center px-4 py-2 text-sm text-golden-400 hover:bg-gray-800 w-full"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Shield className="h-4 w-4 mr-2" /> Admin Panel
                        </Link>
                      )}

                      {isStaff && (
                        <Link
                          to="/staff"
                          className="flex items-center px-4 py-2 text-sm text-gray-300 hover:bg-gray-800 hover:text-golden-400 w-full"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <LayoutDashboard className="h-4 w-4 mr-2" /> Staff Dashboard
                        </Link>
                      )}

                      <Link
                        to="/settings"
                        className="flex items-center px-4 py-2 text-sm text-gray-300 hover:bg-gray-800 hover:text-golden-400 w-full"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <Settings className="h-4 w-4 mr-2" /> {t('settings')}
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="flex items-center px-4 py-2 text-sm text-gray-300 hover:bg-gray-800 hover:text-golden-400 w-full text-left"
                      >
                        <LogOut className="h-4 w-4 mr-2" /> {t('logout')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => openLoginWithRedirect('/')}
                  className="bg-golden-600 hover:bg-golden-700 text-black px-4 py-2 rounded-md font-medium transition-colors"
                >
                  {t('login')}
                </button>
                <button
                  onClick={openRegisterModal}
                  className="bg-golden-600 hover:bg-golden-700 text-black px-4 py-2 rounded-md font-medium transition-colors"
                >
                  {t('register')}
                </button>
              </div>
            )}

            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="md:hidden text-gray-300 hover:text-golden-400 transition-colors"
              aria-label="Toggle Menu"
            >
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {isMenuOpen && (
          <div className="md:hidden border-t border-gray-700">
            <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
              <Link
                to="/"
                className={`${isActive('/') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} block px-3 py-2 rounded-md text-base font-medium transition-colors`}
                onClick={() => setIsMenuOpen(false)}
              >
                {t('home')}
              </Link>
              <Link
                to="/search"
                className={`${isActive('/search') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} block px-3 py-2 rounded-md text-base font-medium transition-colors`}
                onClick={() => setIsMenuOpen(false)}
              >
                {t('search_buses')}
              </Link>
              <button
                onClick={handleMyBookingsClick}
                className="block w-full text-left px-3 py-2 rounded-md text-base font-medium text-gray-300 hover:text-golden-400 transition-colors"
              >
                {t('my_bookings')}
              </button>
              <Link
                to="/contact"
                className={`${isActive('/contact') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} block px-3 py-2 rounded-md text-base font-medium transition-colors`}
                onClick={() => setIsMenuOpen(false)}
              >
                {t('contact')}
              </Link>
              {isAuthenticated && isStaff && (
                <Link
                  to="/staff"
                  className={`${isActive('/staff') ? 'text-golden-500' : 'text-amber-300 hover:text-golden-400'} block px-3 py-2 rounded-md text-base font-medium transition-colors`}
                  onClick={() => setIsMenuOpen(false)}
                >
                  Staff Dashboard
                </Link>
              )}
              {isAuthenticated && isAdmin && (
                <Link
                  to="/admin"
                  className={`${isActive('/admin') ? 'text-golden-500' : 'text-golden-400 hover:text-golden-300'} block px-3 py-2 rounded-md text-base font-medium transition-colors`}
                  onClick={() => setIsMenuOpen(false)}
                >
                  Admin Panel
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      {showLogin && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="relative bg-gray-900 p-6 rounded-xl shadow-xl w-full max-w-md border border-golden-600 max-h-[90vh] overflow-y-auto">
            <button onClick={closeLoginModal} className="absolute top-3 right-3 text-gray-400 hover:text-golden-400 text-xl">
              ✕
            </button>
            <Login
              onClose={closeLoginModal}
              openRegister={() => {
                closeLoginModal();
                openRegisterModal();
              }}
              redirectTo={loginRedirect}
            />
          </div>
        </div>
      )}

      {showRegister && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="relative bg-gray-900 p-6 rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto border border-golden-600">
            <button
              onClick={closeRegisterModal}
              className="absolute top-3 right-3 text-gray-400 hover:text-golden-400 text-xl"
            >
              ✕
            </button>
            <Register
              onClose={closeRegisterModal}
              openLogin={() => {
                closeRegisterModal();
                openLoginWithRedirect('/');
              }}
            />
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;