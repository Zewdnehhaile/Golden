// src/context/StripeContext.jsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';

// Create the context
const StripeContext = createContext();

// Custom hook to use the Stripe context
export const useStripeApp = () => {
    const context = useContext(StripeContext);
    if (!context) {
        throw new Error('useStripeApp must be used within a StripeProvider');
    }
    return context;
};

// Provider component
export const StripeProvider = ({ children }) => {
    const [stripePromise, setStripePromise] = useState(null);

    useEffect(() => {
        // Replace with your actual Stripe publishable key
        const publishableKey = 'pk_test_51SXc6sRySvnbq0OE8KD8ClmGXVq57YZZtsxddyllr8meFDZjjh2JWBjgdAJQ3UIHO3yfkeCOanLA9HKXUsa1UMbA00Cihu5ePO'; // MAKE SURE THIS IS CORRECT

        if (!publishableKey || !publishableKey.startsWith('pk_test_')) {
            console.error('Invalid Stripe publishable key:', publishableKey);
            return;
        }

        console.log('Loading Stripe with key:', publishableKey);
        const stripe = loadStripe(publishableKey);

        stripe.then(stripeInstance => {
            if (stripeInstance) {
                console.log('✅ Stripe loaded successfully');
            } else {
                console.error('❌ Failed to load Stripe');
            }
        }).catch(error => {
            console.error('❌ Error loading Stripe:', error);
        });

        setStripePromise(stripe);
    }, []);

    const value = {
        stripePromise
    };

    return (
        <StripeContext.Provider value={value}>
            {children}
        </StripeContext.Provider>
    );
};