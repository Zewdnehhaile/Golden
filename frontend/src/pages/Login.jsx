import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, Bus, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const Login = ({ onClose, openRegister, redirectTo = '/' }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const { user, login, isAuthenticated, isLoading } = useAuth(); // Add isAuthenticated here
  const navigate = useNavigate();
  const location = useLocation();

  console.log("Login component - redirectTo:", redirectTo);
  console.log("Login component - location.state:", location.state);

  const from = location.state?.from?.pathname + location.state?.from?.search || redirectTo;
  console.log("Login component from:", from);

  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotMessage, setForgotMessage] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // In Login.jsx, update the handleSubmit function:
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    console.log("🔑 LOGIN: Attempting login with:", { email });
    console.log("🔑 LOGIN: redirectTo prop:", redirectTo);

    try {
      // Use the redirectTo prop directly - don't check other sources
      let redirectPath = redirectTo || '/';

      console.log("🔑 LOGIN: Using redirectPath:", redirectPath);

      // Call login with redirect path
      const result = await login(email, password, redirectPath);
      console.log("🔑 LOGIN: Login result:", result);

      if (result?.error) {
        setError(`Login failed: ${result.error}`);
        setLoading(false);
        return;
      }

      // ✅ Show success message
      console.log("🔑 LOGIN: Login successful!");
      setShowSuccessMessage(true);

      // ✅ Wait 1.5 seconds then redirect
      setTimeout(() => {
        onClose();

        // Navigate to the redirect path
        if (redirectPath && redirectPath !== '/') {
          console.log("🔑 LOGIN: Navigating to:", redirectPath);
          navigate(redirectPath, { replace: true });

          // Clear stored redirect from AuthContext (if any)
          localStorage.removeItem('loginRedirect');
          sessionStorage.removeItem('loginRedirect');
        } else {
          // Default to home
          console.log("🔑 LOGIN: No redirect path, going to home");
          navigate('/', { replace: true });
        }
      }, 1500);

    } catch (error) {
      console.error("🔑 LOGIN: Unexpected login error:", error);
      setError(`Unexpected error: ${error.message}`);
      setLoading(false);
    }
  };
  useEffect(() => {
    console.log("Auth state - isAuthenticated:", isAuthenticated);
    console.log("Auth state - user:", user);
    console.log("Auth state - isLoading:", isLoading);
  }, [isAuthenticated, user, isLoading]);

  const handleSendOtp = async () => {
    try {
      console.log("🔧 Sending OTP to:", forgotEmail);

      const res = await fetch('http://localhost:8000/api/send_otp/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
        credentials: 'include',  // ADD THIS LINE
      });

      console.log("🔧 OTP Response status:", res.status);

      const data = await res.json();
      console.log("🔧 OTP Response data:", data);

      if (res.ok) {
        setForgotMessage('OTP sent to your email!');
        setForgotStep(2);
      } else {
        setForgotMessage(data.message || data.error || 'Something went wrong.');
      }
    } catch (error) {
      console.error("🔧 OTP Send error:", error);
      setForgotMessage(`Error: ${error.message}. Check if backend is running.`);
    }
  };

  const handleResetPassword = async () => {
    try {
      console.log("🔧 Resetting password with:", {
        email: forgotEmail,
        otp: otp,
        newPassword: '***' // Don't log actual password
      });

      const res = await fetch('http://localhost:8000/api/reset_password/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail,
          otp: otp,
          new_password: newPassword
        }),
        credentials: 'include'
      });

      console.log("🔧 Reset response status:", res.status);

      const responseText = await res.text();
      console.log("🔧 Reset response text:", responseText);

      let data;
      try {
        data = JSON.parse(responseText);
        console.log("🔧 Reset response data:", data);
      } catch (parseError) {
        console.error("🔧 Failed to parse JSON:", parseError);
        setForgotMessage('Server returned invalid response');
        return;
      }

      if (res.ok && data.success) {
        setForgotMessage('Password reset successfully!');
        setTimeout(() => {
          setShowForgot(false);
          setForgotStep(1);
          setForgotEmail('');
          setOtp('');
          setNewPassword('');
        }, 2500);
      } else {
        setForgotMessage(data.message || data.error || 'Something went wrong.');

        // ADDED: Show resend button for specific error
        if (data.message && data.message.includes('No OTP requested or OTP expired')) {
          // Keep email filled but clear OTP
          setOtp('');
        }
      }
    } catch {
      console.error("🔧 Network error in reset password");
      setForgotMessage('Network error. Check if server is running.');
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center mb-10">
  <div className="flex justify-center items-center space-x-3 mb-4">
    <div className="p-3 bg-gradient-to-br from-golden-300 to-yellow-200 rounded-full shadow-sm">
      <Bus className="h-10 w-10 text-golden-700" />
    </div>
    <h1 className="text-3xl font-bold">
      <span className="text-golden-600">Login</span> 
      <span className="text-golden-500"> • GoldenBus</span>
    </h1>
  </div>
  <div className="h-px w-32 bg-gradient-to-r from-transparent via-golden-300 to-transparent mx-auto mb-3"></div>
  <p className="text-gray-700 font-medium text-base">
    Enter your email and password to continue
  </p>
</div>

        {showSuccessMessage && (
          <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
            <div className="bg-gray-900 p-8 rounded-2xl border border-golden-500 max-w-md w-full mx-4">
              <div className="text-center">
                <div className="w-16 h-16 bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Welcome!</h3>
                <p className="text-golden-400 text-lg mb-4">
                  Hello, {user?.first_name || user?.username || 'User'}!
                </p>
                <p className="text-gray-300 mb-6">
                  You have successfully logged in. Redirecting to home page...
                </p>
                <div className="w-full bg-gray-700 rounded-full h-2">
                  <div className="bg-golden-500 h-2 rounded-full animate-pulse"></div>
                </div>
              </div>
            </div>
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full pl-10 py-3 rounded-lg bg-gray-900 text-white border border-gray-700"
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full pl-10 pr-10 py-3 rounded-lg bg-gray-900 text-white border border-gray-700"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-gray-400"
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </button>

              <p className="text-right text-sm text-gray-400 mt-1">
                <button
                  type="button"
                  onClick={() => setShowForgot(true)}
                  className="text-golden-500 hover:underline"
                >
                  Forgot Password?
                </button>
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-golden-600 rounded-lg text-black"
          >
            {loading ? 'Loading...' : 'Sign In'}
          </button>

          <p className="text-center text-gray-400">
            Don't have an account?{' '}
            <button
              type="button"
              onClick={openRegister} // ✅ opens Register modal
              className="text-golden-500 underline ml-1"
            >
              Register
            </button>
          </p>
        </form>
      </div>

      {showForgot && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="relative bg-gray-900 p-6 rounded-xl shadow-xl w-full max-w-md border border-golden-600 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => {
                setShowForgot(false);
                setForgotStep(1);
                setForgotMessage('');
              }}
              className="absolute top-3 right-3 text-gray-400 hover:text-golden-400 text-xl"
            >
              ✕
            </button>

            {forgotStep === 1 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-white">Forgot Password</h2>
                <input
                  type="email"
                  placeholder="Enter your email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="w-full pl-3 py-2 rounded-lg bg-gray-800 text-white border border-gray-700"
                />
                <button
                  onClick={handleSendOtp}
                  className="w-full py-2 bg-golden-600 text-black rounded-lg"
                >
                  Send OTP
                </button>
                {forgotMessage && (
                  <div className="mt-2">
                    <p className={`${forgotMessage.includes('OTP sent') ? 'text-green-500' : 'text-red-500'}`}>
                      {forgotMessage}
                    </p>
                  </div>
                )}
              </div>
            )}

            {forgotStep === 2 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-white">Reset Password</h2>
                <p className="text-gray-400 text-sm">OTP sent to: {forgotEmail}</p>
                <input
                  type="text"
                  placeholder="Enter OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full pl-3 py-2 rounded-lg bg-gray-800 text-white border border-gray-700"
                />
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="New Password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-3 pr-10 py-2 rounded-lg bg-gray-800 text-white border border-gray-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-2 text-gray-400"
                  >
                    {showNewPassword ? <EyeOff /> : <Eye />}
                  </button>
                </div>
                <button
                  onClick={handleResetPassword}
                  className="w-full py-2 bg-golden-600 text-black rounded-lg font-medium"
                >
                  Reset Password
                </button>

                {forgotMessage && (
                  <div className={`p-3 rounded-lg ${forgotMessage.includes('successfully') ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400'}`}>
                    <p className="text-center">{forgotMessage}</p>

                    {/* Show resend button ONLY for the specific error */}
                    {forgotMessage.includes('No OTP requested or OTP expired') && (
                      <div className="flex justify-center mt-3">
                        <button
                          type="button"
                          onClick={() => {
                            // Go back to step 1 and resend
                            setForgotStep(1);
                            // Clear OTP but keep email
                            setOtp('');
                            setForgotMessage('');
                          }}
                          className="px-4 py-2 bg-golden-700 hover:bg-golden-600 text-white rounded-lg font-medium transition-colors"
                        >
                          Request New OTP
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Only show this resend link if there's NO error message */}
                {!forgotMessage && (
                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep(1);
                        setForgotMessage('');
                      }}
                      className="text-golden-500 hover:text-golden-400 hover:underline text-sm"
                    >
                      Didn't receive OTP? Resend
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;