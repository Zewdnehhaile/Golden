import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bus, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const Register = ({ onClose, openLogin }) => {
  const [formData, setFormData] = useState({ fullName: '', username: '', email: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { register: registerUser } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (formData.password !== formData.confirmPassword) {
      return setError("Passwords do not match");
    }

    setLoading(true);
    const result = await registerUser(formData);

    if (result === true) {
      // 🔥 Show success for 1 sec then switch to login modal
      setError("REGISTERED SUCCESSFULLY! PLEASE LOGIN.");

      setTimeout(() => {
        onClose?.();       // close register popup
        openLogin?.();     // open login popup
      }, 1200);
    } else if (typeof result === "object") {
      const messages = Object.values(result).flat().join(" | ");
      setError(messages);
    } else {
      setError("Registration failed. Try again.");
    }

    setLoading(false);
  };


  return (
    <div className="min-h-screen bg-black flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="flex justify-center space-x-2">
          <Bus className="h-12 w-12 text-golden-500" />
          <span className="text-2xl font-bold text-golden-500">Golden Bus</span>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div
              className={`px-4 py-3 rounded-lg border 
      ${error.includes("SUCCESSFULLY")
                  ? "bg-green-900/40 border-green-600 text-green-300"
                  : "bg-red-900/50 border-red-700 text-red-300"
                }`}
            >
              {error}
            </div>
          )}


          <input type="text" name="fullName" placeholder="Full Name" value={formData.fullName} onChange={handleChange} className="w-full p-3 rounded-lg bg-gray-900 text-white border border-gray-700" required />
          <input type="text" name="username" placeholder="Username" value={formData.username} onChange={handleChange} className="w-full p-3 rounded-lg bg-gray-900 text-white border border-gray-700" required />
          <input type="email" name="email" placeholder="Email" value={formData.email} onChange={handleChange} className="w-full p-3 rounded-lg bg-gray-900 text-white border border-gray-700" required />

          <div className="relative">
            <input type={showPassword ? 'text' : 'password'} name="password" placeholder="Password" value={formData.password} onChange={handleChange} className="w-full p-3 rounded-lg bg-gray-900 text-white border border-gray-700" required />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-gray-400">{showPassword ? <EyeOff /> : <Eye />}</button>
          </div>

          <div className="relative">
            <input type={showConfirm ? 'text' : 'password'} name="confirmPassword" placeholder="Confirm Password" value={formData.confirmPassword} onChange={handleChange} className="w-full p-3 rounded-lg bg-gray-900 text-white border border-gray-700" required />
            <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3 top-3 text-gray-400">{showConfirm ? <EyeOff /> : <Eye />}</button>
          </div>

          <button type="submit" disabled={loading} className="w-full py-3 bg-golden-600 rounded-lg text-black">{loading ? 'Loading...' : 'Create Account'}</button>

          <p className="text-center text-gray-400">
            Already have an account?{' '}
            <button type="button" onClick={openLogin} className="text-golden-500 ml-1 underline">
              Login
            </button>
          </p>
        </form>
      </div>
    </div>
  );
};

export default Register;
