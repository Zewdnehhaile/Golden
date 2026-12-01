import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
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
import UserSettings from './pages/UserSettings.jsx';
import Contact from './pages/Contact.jsx';
import ProtectedRoute from './pages/ProtectedRoute.jsx';
import Staff from './pages/Staff.jsx';
import Admin from './pages/Admin.jsx';

const Layout = ({ children }) => {
  const [showLogin, setShowLogin] = React.useState(false);
  const [showRegister, setShowRegister] = React.useState(false);
  const [loginRedirect, setLoginRedirect] = React.useState('/');

  const openRegisterModal = () => setShowRegister(true);
  const closeRegisterModal = () => setShowRegister(false);
  const closeLoginModal = () => setShowLogin(false);

  const openLoginModal = (redirectTo = '/') => {
    setLoginRedirect(redirectTo);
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
        {React.Children.map(children, (child) =>
          React.isValidElement(child) ? React.cloneElement(child, { openLoginModal }) : child
        )}
      </main>
      <Footer />
      <ChatWidget />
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

        {/* Authenticated user routes */}
        <Route element={<ProtectedRoute allowedRoles={['customer', 'staff', 'admin']} />}>
          <Route path="/booking/:busId" element={<Layout><Booking /></Layout>} />
          <Route path="/bookings" element={<Layout><MyBookings /></Layout>} />
          <Route path="/tickets" element={<Layout><Tickets /></Layout>} />
          <Route path="/settings" element={<Layout><UserSettings /></Layout>} />
        </Route>

        {/* Staff & Admin routes */}
        <Route element={<ProtectedRoute allowedRoles={['staff', 'admin']} />}>
          <Route path="/staff" element={<Layout><Staff /></Layout>} />
        </Route>

        {/* Admin & Super Admin routes */}
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route path="/admin" element={<Layout><Admin /></Layout>} />
        </Route>

        {/* Catch all route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;