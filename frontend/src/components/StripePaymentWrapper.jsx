// src/components/StripePaymentWrapper.jsx
import React from 'react';
import { Elements } from '@stripe/react-stripe-js';
import { useStripeApp } from '../context/StripeContext';
import StripePayment from './StripePayment';
console.log('🔧 StripePaymentWrapper - Stripe available globally?', typeof window.Stripe);
const StripePaymentWrapper = ({ clientSecret, onSuccess, onError }) => {
  // Use the custom hook
  const { stripePromise } = useStripeApp();

  // Options for Stripe Elements
  const options = {
    clientSecret,
    appearance: {
      theme: 'stripe',
      variables: {
        colorPrimary: '#d4af37',
        colorBackground: '#1f2937',
        colorText: '#f9fafb',
        colorDanger: '#ef4444',
        fontFamily: 'system-ui, sans-serif',
      },
    },
  };

  // Show loading state if no clientSecret or stripePromise
  if (!clientSecret) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-golden-500 mx-auto mb-4"></div>
        <p className="text-gray-400">Setting up payment...</p>
      </div>
    );
  }

  if (!stripePromise) {
    return (
      <div className="text-center py-8">
        <div className="text-red-500 mb-4">⚠️ Payment system not available</div>
        <p className="text-gray-400">Please try refreshing the page</p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <Elements stripe={stripePromise} options={options}>
        <StripePayment 
          clientSecret={clientSecret} 
          onSuccess={onSuccess}
          onError={onError}
        />
      </Elements>
    </div>
  );
};

export default StripePaymentWrapper;