// src/context/StripeContext.jsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';

const StripeContext = createContext();

export const useStripeApp = () => {
  const context = useContext(StripeContext);
  if (!context) {
    throw new Error('useStripeApp must be used within a StripeProvider');
  }
  return context;
};

export const StripeProvider = ({ children }) => {
  const [stripePromise, setStripePromise] = useState(null);

  useEffect(() => {
    const publishableKey = (import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || '').trim();

    if (!publishableKey || !publishableKey.startsWith('pk_')) {
      setStripePromise(null);
      return;
    }

    const stripe = loadStripe(publishableKey);
    setStripePromise(stripe);
  }, []);

  return (
    <StripeContext.Provider value={{ stripePromise }}>
      {children}
    </StripeContext.Provider>
  );
};