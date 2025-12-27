import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bus, Menu, X, User, LogOut, Settings, BookOpen, Globe } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTranslation } from '../../utils/TranslationContext';
import Login from "../../pages/Login.jsx";
import Register from "../../pages/Register.jsx";

const Header = ({
  showLogin, closeLoginModal,
  showRegister, openRegisterModal, closeRegisterModal,
  loginRedirect, setLoginRedirect, setShowLogin
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const { user, logout, isAuthenticated } = useAuth();
  const { t, language, changeLanguage } = useTranslation();
  const location = useLocation();
  const isActive = (path) => location.pathname === path;

  const handleLogout = () => {
    logout();
    setIsUserMenuOpen(false);
  };
  // Add click outside handler for language menu
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isLangMenuOpen && !event.target.closest('.language-menu-container')) {
        setIsLangMenuOpen(false);
      }

    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isLangMenuOpen]);

  // Add click outside handler for user menu
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isUserMenuOpen && !event.target.closest('.user-menu-container')) {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isUserMenuOpen]);

  useEffect(() => {
    console.log('Current language in Header:', language);
    console.log('Current translation of "home":', t('home'));
  }, [language, t]);

  // helper to open login modal with redirect
  const openLoginWithRedirect = (redirectTo = '/') => {
    setLoginRedirect(redirectTo);
    closeLoginModal(); // ensures modal state is consistent
    setShowLogin(true);
  };

  const handleLanguageChange = async (langCode) => {
    setIsLangMenuOpen(false);

    try {
      console.log('Changing language to:', langCode);

      const response = await fetch('http://127.0.0.1:8000/api/set-language/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCsrfToken(),
        },
        credentials: 'include',
        body: JSON.stringify({ language: langCode }),
      });

      console.log('Response status:', response.status);

      const data = await response.json();
      console.log('API Response:', data);

      if (data.success) {
        console.log('Language changed successfully:', data);
        // Update React context - this will trigger re-render of all components
        changeLanguage(langCode);
        // Store in localStorage
        localStorage.setItem('language', langCode);
        // Show success message
        alert(`Language changed to ${langCode === 'en' ? 'English' : 'Amharic'}`);
        // NO PAGE RELOAD - React will update everything
      } else {
        console.error('Language change failed:', data.error);
        alert('Failed to change language: ' + data.error);
      }
    } catch (error) {
      console.error('Error changing language:', error);
      alert('Error: ' + error.message);
    }
  };

  // Helper function to get CSRF token
  const getCsrfToken = () => {
    const name = 'csrftoken';
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
      const cookies = document.cookie.split(';');
      for (let i = 0; i < cookies.length; i++) {
        const cookie = cookies[i].trim();
        if (cookie.substring(0, name.length + 1) === (name + '=')) {
          cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
          break;
        }
      }
    }
    return cookieValue;
  };

  return (
    <header className="bg-black border-b border-golden-600 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2 group">
            <Bus className="h-8 w-8 text-golden-500 group-hover:text-golden-400 transition-colors" />
            <span className="text-xl font-display font-bold text-golden-500 group-hover:text-golden-400 transition-colors">
              Golden Bus
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex space-x-8">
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

            {/* My Bookings link - always rendered */}
            {isAuthenticated && user?.role === 'customer' ? (
              <Link
                to="/bookings"
                className={`${isActive('/bookings') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} transition-colors font-medium`}
              >
                {t('my_bookings')}
              </Link>
            ) : (
              <button
                onClick={() => openLoginWithRedirect('/bookings')}
                className="text-gray-300 hover:text-golden-400 transition-colors font-medium"
              >
                {t('my_bookings')}
              </button>
            )}

            <Link
              to="/contact"
              className={`${isActive('/contact') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} transition-colors font-medium`}
            >
              {t('contact')}
            </Link>
          </nav>

          {/* User Menu & Language Switcher */}
          <div className="flex items-center space-x-4">
            {/* Language Switcher */}
            <div className="relative language-menu-container">
              <button
                onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
                className="flex items-center space-x-1 text-gray-300 hover:text-golden-400 transition-colors p-2 rounded-full hover:bg-gray-800"
                title={t('language')}
              >
                <Globe className="h-5 w-5" />
              </button>

              {isLangMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-gray-900 rounded-lg shadow-lg border border-gray-700 z-50">
                  <div className="py-1">
                    <button
                      onClick={() => handleLanguageChange('en')}
                      className="flex items-center w-full px-4 py-3 text-sm text-gray-300 hover:bg-gray-800 hover:text-golden-400"
                    >
                      <span className="mr-3">🇺🇸</span>
                      English
                    </button>

                    <button
                      onClick={() => handleLanguageChange('am')}
                      className="flex items-center w-full px-4 py-3 text-sm text-gray-300 hover:bg-gray-800 hover:text-golden-400"
                    >
                      <span className="mr-3">🇪🇹</span>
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
                  <div className="absolute right-0 mt-2 w-48 bg-gray-900 rounded-md shadow-lg border border-gray-700">
                    <div className="py-1">
                      <div className="px-4 py-1 text-sm text-gray-400">{user?.username}</div>
                      <Link
                        to="/settings"
                        className="flex items-center px-4 py-2 text-sm text-gray-300 hover:bg-gray-800 hover:text-golden-400 w-full"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <Settings className="h-4 w-4 mr-2" /> {t('settings')}
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="flex items-center px-4 py-2 text-sm text-gray-300 hover:bg-gray-800 hover:text-golden-400 w-full"
                      >
                        <LogOut className="h-4 w-4 mr-2" /> {t('logout')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-4">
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

            {/* Mobile menu button */}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="md:hidden text-gray-300 hover:text-golden-400 transition-colors"
            >
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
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

              {isAuthenticated && user?.role === 'customer' ? (
                <Link
                  to="/bookings"
                  className={`${isActive('/bookings') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} block px-3 py-2 rounded-md text-base font-medium transition-colors`}
                  onClick={() => setIsMenuOpen(false)}
                >
                  {t('my_bookings')}
                </Link>
              ) : (
                <button
                  onClick={() => { setIsMenuOpen(false); openLoginWithRedirect('/bookings'); }}
                  className="block w-full text-left px-3 py-2 rounded-md text-base font-medium text-gray-300 hover:text-golden-400 transition-colors"
                >
                  {t('my_bookings')}
                </button>
              )}

              <Link
                to="/contact"
                className={`${isActive('/contact') ? 'text-golden-500' : 'text-gray-300 hover:text-golden-400'} block px-3 py-2 rounded-md text-base font-medium transition-colors`}
                onClick={() => setIsMenuOpen(false)}
              >
                {t('contact')}
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Login Modal */}
      {showLogin && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="relative bg-gray-900 p-6 rounded-xl shadow-xl w-full max-w-md border border-golden-600 max-h-[90vh] overflow-y-auto">
            <button onClick={closeLoginModal} className="absolute top-3 right-3 text-gray-400 hover:text-golden-400 text-xl">✕</button>
            <Login
              onClose={closeLoginModal}
              openRegister={() => { closeLoginModal(); openRegisterModal(); }}
              redirectTo={loginRedirect}
            />
          </div>
        </div>
      )}

      {/* Register Modal */}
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
              openLogin={() => { closeRegisterModal(); openLoginWithRedirect('/'); }}
            />
          </div>
        </div>
      )}

    </header>
  );
};

export default Header;