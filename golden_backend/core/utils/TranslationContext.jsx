// src/utils/TranslationContext.jsx
import React, { createContext, useContext, useState, useEffect } from 'react';

// Translation data
const translations = {
  en: {
    home: 'Home',
    search_buses: 'Search Buses',
    my_bookings: 'My Bookings',
    contact: 'Contact',
    login: 'Login',
    register: 'Register',
    settings: 'Settings',
    logout: 'Logout',
    language: 'Language',
  },
  am: {
    home: 'መነሻ',
    search_buses: 'አውቶቡስ ፈልግ',
    my_bookings: 'የእኔ ቅድመ ማስያዣዎች',
    contact: 'አውደ ጥያቄ',
    login: 'ግባ',
    register: 'ተመዝገብ',
    settings: 'ቅንብሮች',
    logout: 'ውጣ',
    language: 'ቋንቋ',
  }
};

// Create context
const TranslationContext = createContext();

// Custom hook to use translation
export const useTranslation = () => {
  const context = useContext(TranslationContext);
  if (!context) {
    throw new Error('useTranslation must be used within TranslationProvider');
  }
  return context;
};

// Provider component
export const TranslationProvider = ({ children }) => {
  const [language, setLanguage] = useState('en');

  useEffect(() => {
    // Get language from localStorage or default to 'en'
    const savedLanguage = localStorage.getItem('language') || 'en';
    setLanguage(savedLanguage);
  }, []);

  const t = (key) => {
    return translations[language]?.[key] || translations.en[key] || key;
  };

  const changeLanguage = (lang) => {
    setLanguage(lang);
    localStorage.setItem('language', lang);
  };

  return (
    <TranslationContext.Provider value={{ language, t, changeLanguage }}>
      {children}
    </TranslationContext.Provider>
  );
};