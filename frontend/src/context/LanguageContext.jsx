import React, { createContext, useState, useContext, useEffect } from 'react';

const LanguageContext = createContext();

export const useLanguage = () => useContext(LanguageContext);

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState('en');

  useEffect(() => {
    // Get language from localStorage or cookie on initial load
    const savedLanguage = localStorage.getItem('language') || 'en';
    setLanguage(savedLanguage);
    
    // Also set it in document for CSS or other uses
    document.documentElement.lang = savedLanguage;
  }, []);

  const changeLanguage = async (langCode) => {
    try {
      // Call Django API to set language
      const response = await fetch('/api/set-language/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken'),
        },
        body: JSON.stringify({ language: langCode }),
      });

      if (response.ok) {
        setLanguage(langCode);
        localStorage.setItem('language', langCode);
        document.documentElement.lang = langCode;
        
        // Reload the page to apply language changes (or update translations dynamically)
        window.location.reload();
      }
    } catch (error) {
      console.error('Error changing language:', error);
    }
  };

  // Helper function to get CSRF token
  const getCookie = (name) => {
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
    <LanguageContext.Provider value={{ language, changeLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
};