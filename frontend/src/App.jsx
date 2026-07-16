import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import Header from './components/Layout/Header.jsx';
import Footer from './components/Layout/Footer.jsx';
import ChatWidget from './components/Chatbot/ChatWidget.jsx';
import Home from './pages/Home.jsx';
import Search from './pages/Search.jsx';
import Booking from './pages/Booking.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import MyBookings from './pages/MyBookings.jsx';
import Tickets from './pages/Tickets.jsx';
import UserSettings from "./pages/UserSettings";
import Contact from './pages/Contact.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { useStripeApp } from './context/StripeContext.jsx';
import Staff from './pages/Staff.jsx';
import Admin from './pages/Admin.jsx';
// Protected Route Component
const ProtectedRoute = ({ allowedRoles }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  // Show loading spinner
  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-golden-500 mx-auto"></div>
          <p className="text-white mt-4">Loading...</p>
        </div>
      </div>
    );
  }

  // Check localStorage directly for copied URL access after logout
  const storedUser = localStorage.getItem('golden-bus-user');
  const storedToken = localStorage.getItem('golden-bus-token');

  // If someone tries to access with copied URL but localStorage is cleared
  if (!storedUser || !storedToken) {
    console.log("Blocking copied URL access - no auth in localStorage");

    // Clear any remaining session data
    localStorage.clear();
    sessionStorage.clear();

    // Force redirect to home and prevent back navigation
    window.history.pushState(null, null, '/');
    return <Navigate to="/" replace />;
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    console.log("Not authenticated, redirecting to login");
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check user role
  if (allowedRoles && user && !allowedRoles.includes(user.user_type)) {
    console.log("User type not allowed. User type:", user.user_type, "Allowed:", allowedRoles);
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

// Test component to verify StripeProvider integration
function StripeTest() {
  const { stripePromise } = useStripeApp();
  return (
    <div style={{ padding: '10px', background: '#f0f0f0', margin: '10px' }}>
      StripeProvider Test: {stripePromise ? '✅ Working' : '❌ Not working'}
    </div>
  );
}

const Layout = ({ children }) => {
  const [showLogin, setShowLogin] = React.useState(false);
  const [showRegister, setShowRegister] = React.useState(false);
  const [loginRedirect, setLoginRedirect] = React.useState('/');

  const openRegisterModal = () => setShowRegister(true);
  const closeRegisterModal = () => setShowRegister(false);
  const closeLoginModal = () => setShowLogin(false);

  const openLoginModal = (redirectTo = '/') => {
    console.log("📌 App.jsx - openLoginModal called with:", redirectTo);
    console.log("📌 Is it a booking URL?", redirectTo.includes('/booking/'));
    setLoginRedirect(redirectTo); // <-- this will be used after login
    setShowLogin(true);
  };

  return (
    <div className="min-h-screen bg-black flex flex-col">
      <Header
        showLogin={showLogin}
        setShowLogin={setShowLogin}
        openLoginModal={openLoginModal}
        closeLoginModal={closeLoginModal}
        showRegister={showRegister}
        openRegisterModal={openRegisterModal}
        closeRegisterModal={closeRegisterModal}
        loginRedirect={loginRedirect}
        setLoginRedirect={setLoginRedirect}
      />
      <main className="flex-1">
        {React.Children.map(children, child =>
          React.isValidElement(child)
            ? React.cloneElement(child, { openLoginModal })
            : child
        )}
      </main>
      <Footer />
      <ChatWidget />

      {/* Login Modal */}
      {showLogin && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="relative bg-gray-900 p-6 rounded-xl shadow-xl w-full max-w-md border border-golden-600 max-h-[90vh] overflow-y-auto">
            <button onClick={closeLoginModal} className="absolute top-3 right-3 text-gray-400 hover:text-golden-400 text-xl">✕</button>
            <Login
              onClose={closeLoginModal}
              openRegister={() => { closeLoginModal(); openRegisterModal(); }}
              redirectTo={loginRedirect} // This should now be the correct booking URL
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
              openLogin={() => { closeRegisterModal(); openLoginModal(); }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

function App() {
  return (
    <Router>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Layout><Home /></Layout>} />
        <Route path="/search" element={<Layout><Search /></Layout>} />
        <Route path="/contact" element={<Layout><Contact /></Layout>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/settings" element={<UserSettings />} />
        <Route path="/staff" element={<Staff />} />
        <Route path="/admin" element={<Admin />} />

        {/* Protected routes */}
        <Route element={<ProtectedRoute allowedRoles={['customer', 'staff', 'admin']} />}>
          <Route path="/booking/:busId" element={<Layout><Booking /></Layout>} />
          <Route path="/bookings" element={<Layout><MyBookings /></Layout>} />
          <Route path="/tickets" element={<Layout><Tickets /></Layout>} />
          {/* other protected routes */}
        </Route>

        {/* Catch all route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <div>
        <StripeTest /> {/* Add this line */}
        {/* Your existing routes/components */}
      </div>
    </Router>
  );
}

export default App;