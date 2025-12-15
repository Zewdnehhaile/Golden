import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { AuthProvider } from './context/AuthContext.jsx';
import { StripeProvider } from './context/StripeContext.jsx';
createRoot(document.getElementById('root')).render(
  <StrictMode>
     <AuthProvider>
      <StripeProvider>  
        <App />
      </StripeProvider> 
    </AuthProvider>
  </StrictMode>
);
