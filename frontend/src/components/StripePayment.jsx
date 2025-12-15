import React, { useEffect, useState } from 'react';
import { useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js';

const StripePayment = ({ clientSecret, onSuccess, onError }) => {
  const stripe = useStripe();
  const elements = useElements();

  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    console.log('=== STRIPE PAYMENT DEBUG ===');
    console.log('Stripe object:', stripe ? 'Loaded' : 'Not loaded');
    console.log('Client secret exists:', !!clientSecret);
    console.log('Client secret value:', clientSecret);
    console.log('Elements object:', elements ? 'Loaded' : 'Not loaded');
    
    if (clientSecret) {
      if (!clientSecret.startsWith('pi_') || !clientSecret.includes('_secret_')) {
        console.error('INVALID CLIENT_SECRET FORMAT:', clientSecret);
        setMessage('Invalid payment configuration. Please try again.');
        onError('Invalid client_secret format');
      }
    }
  }, [stripe, clientSecret, elements, onError]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!stripe || !elements) {
      setMessage("Payment system is still loading. Please wait...");
      return;
    }

    setIsLoading(true);
    setMessage("Processing payment...");

    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/payment-success`,
        },
        // FIX: Change 'never' to 'if_required' or 'always'
        redirect: 'if_required',
      });

      if (error) {
        console.error('Stripe payment error:', error);
        setMessage(error.message);
        onError(error.message);
      } else {
        console.log('Payment successful, calling onSuccess...');
        setMessage("Payment successful! Creating your ticket...");
        onSuccess();
      }
    } catch (error) {
      console.error('Payment error:', error);
      setMessage("Payment failed. Please try again.");
      onError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <form id="payment-form" onSubmit={handleSubmit}>
        <div className="mb-4">
          <PaymentElement 
            id="payment-element"
            options={{
              layout: "tabs"
            }}
            onReady={() => {
              console.log('✅ Payment Element is ready!');
              setIsReady(true);
              setMessage(null);
            }}
            onLoadError={(error) => {
              console.error('❌ Payment Element failed to load:', error);
              console.error('Error details:', error.error);
              setMessage(`Failed to load payment form: ${error.error?.message || 'Unknown error'}`);
              onError(`Payment form failed: ${JSON.stringify(error)}`);
            }}
          />
        </div>

        <button
          disabled={isLoading || !stripe || !elements || !isReady}
          id="submit"
          className="w-full bg-golden-600 hover:bg-golden-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-black font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center"
        >
          {isLoading ? (
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-black mx-auto"></div>
          ) : (
            "Pay Now"
          )}
        </button>

        {message && (
          <div id="payment-message" className={`mt-4 p-3 rounded-lg text-sm ${
            message.includes('success') ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
          }`}>
            {message}
          </div>
        )}
      </form>

      {/* Debug information */}
      <div className="bg-gray-800 rounded-lg p-4 border border-gray-600">
        <h4 className="text-white font-semibold mb-2">🔧 Debug Information</h4>
        <div className="text-gray-300 text-sm space-y-1">
          <div><strong>Stripe Loaded:</strong> {stripe ? '✅ Yes' : '❌ No'}</div>
          <div><strong>Client Secret:</strong> {clientSecret ? '✅ Received' : '❌ Missing'}</div>
          <div><strong>Elements Ready:</strong> {isReady ? '✅ Yes' : '❌ No'}</div>
          {clientSecret && (
            <div><strong>Secret Format:</strong> {clientSecret.startsWith('pi_') ? '✅ Valid' : '❌ Invalid'}</div>
          )}
        </div>
      </div>

      {/* Test card information */}
      <div className="bg-gray-800 rounded-lg p-4 border border-gray-600">
        <h4 className="text-white font-semibold mb-2">💳 Test Card</h4>
        <div className="text-gray-300 text-sm space-y-1">
          <div><strong>Card:</strong> 4242 4242 4242 4242</div>
          <div><strong>Expiry:</strong> Any future date</div>
          <div><strong>CVC:</strong> Any 3 digits</div>
        </div>
      </div>
    </div>
  );
};

export default StripePayment;