import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { AuthProvider } from './context/AuthContext.jsx';
import { StripeProvider } from './context/StripeContext.jsx';
import { TranslationProvider } from './utils/TranslationContext';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <StripeProvider>
        <TranslationProvider>
          <Ap p />
        </TranslationProvider>
      </StripeProvider>
    </AuthProvider>
  </StrictMode>
);