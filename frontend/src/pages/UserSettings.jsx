import React, { useState, useEffect } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from '../utils/TranslationContext';

const UserSettings = () => {
    const { t } = useTranslation();
    const [user, setUser] = useState(null);
    const [fullName, setFullName] = useState(user?.full_name || "");

    const [otpSent, setOtpSent] = useState(false);
    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [popup, setPopup] = useState({ show: false, message: "", type: "" });

    // Load user from localStorage
    useEffect(() => {
        const storedUser = JSON.parse(localStorage.getItem("golden-bus-user"));
        if (storedUser) {
            setUser(storedUser);
            setFullName(storedUser.fullName || storedUser.username || "");
        }
    }, []);

    if (!user) return null; // user not logged in

    const token = localStorage.getItem("golden-bus-token");

    // Centered popup
    const showPopup = (message, type = "success") => {
        setPopup({ show: true, message, type });
        setTimeout(() => setPopup({ show: false }), 3000);
    };

    // Update Name
    const handleNameUpdate = async () => {
        try {
            const res = await fetch("https://golden-bus-backend.onrender.com/api/update_name/", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Token ${token}`,
                },
                body: JSON.stringify({ fullName }),
            });
            const data = await res.json();
            if (res.ok) {
                showPopup(t('name_update_success'));
                const updatedUser = { ...user, fullName };
                setUser(updatedUser);
                localStorage.setItem("golden-bus-user", JSON.stringify(updatedUser));
            } else {
                showPopup(data.error || t('name_update_failed'), "error");
            }
        } catch (err) {
            showPopup(t('network_error'), "error");
        }
    };

    // Send OTP
    const handleSendOtp = async () => {
        try {
            const res = await fetch("http://127.0.0.1:8000/api/send_otp/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: user.email }),
            });
            const data = await res.json();
            if (data.success) {
                setOtpSent(true);
                showPopup(t('otp_sent'));
            } else {
                showPopup(data.error || t('otp_failed'), "error");
            }
        } catch (err) {
            showPopup(t('network_error'), "error");
        }
    };

    // Reset Password
    const handleResetPassword = async () => {
        try {
            const res = await fetch("http://127.0.0.1:8000/api/reset_password/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: user.email, otp, new_password: newPassword }),
            });
            const data = await res.json();
            if (data.success) {
                showPopup(t('password_update_success'));
                setOtpSent(false);
                setOtp("");
                setNewPassword("");
                setShowPassword(false);
            } else {
                showPopup(data.message || t('password_reset_failed'), "error");
            }
        } catch (err) {
            showPopup(t('network_error'), "error");
        }
    };
    
    return (
        <div className="min-h-screen bg-black py-12">
            <div className="max-w-2xl mx-auto p-6">
                {/* Centered Popup */}
                {popup.show && (
                    <div
                        className={`fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 px-6 py-3 rounded-lg shadow-lg text-white z-50 ${popup.type === "error" ? "bg-red-500" : "bg-green-500"
                            }`}
                    >
                        {popup.message}
                    </div>
                )}

                {/* Back to Home   */}
                <div className="mb-4">
                    <Link
                        to="/"
                        className="text-golden-500 hover:text-golden-400 font-medium"
                    >
                        &larr; {t('back_to_home')}
                    </Link>
                </div>
                
                <h2 className="text-3xl font-bold mb-6 text-center text-white">
                    {t('user_settings')}
                </h2>

                {/* Update Name */}
                <div className="bg-gray-900 shadow-md rounded-lg p-5 mb-6 border border-golden-600">
                    <h3 className="text-xl font-semibold mb-3 text-golden-500">
                        {t('update_name')}
                    </h3>
                    <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="border w-full p-2 rounded mb-3 bg-gray-800 text-white border-gray-700"
                        placeholder={t('enter_new_full_name')}
                    />
                    <button
                        onClick={handleNameUpdate}
                        className="bg-golden-600 hover:bg-golden-700 text-black px-4 py-2 rounded w-full font-medium"
                    >
                        {t('save_name')}
                    </button>
                </div>

                {/* Password Reset */}
                <div className="bg-gray-900 shadow-md rounded-lg p-5 border border-golden-600">
                    <h3 className="text-xl font-semibold mb-3 text-golden-500">
                        {t('reset_password')}
                    </h3>
                    {!otpSent && (
                        <button
                            onClick={handleSendOtp}
                            className="bg-yellow-600 hover:bg-yellow-700 text-black px-4 py-2 rounded w-full font-medium"
                        >
                            {t('send_otp')}
                        </button>
                    )}

                    {otpSent && (
                        <>
                            <input
                                type="text"
                                value={otp}
                                onChange={(e) => setOtp(e.target.value)}
                                className="border w-full p-2 rounded mb-3 mt-3 bg-gray-800 text-white border-gray-700"
                                placeholder={t('enter_otp')}
                            />
                            <div className="relative">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="border w-full p-2 rounded mb-3 bg-gray-800 text-white border-gray-700 pr-10"
                                    placeholder={t('enter_new_password')}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400"
                                >
                                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                                </button>
                            </div>
                            <button
                                onClick={handleResetPassword}
                                className="bg-green-600 hover:bg-green-700 text-black px-4 py-2 rounded w-full font-medium"
                            >
                                {t('reset_password_button')}
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default UserSettings;