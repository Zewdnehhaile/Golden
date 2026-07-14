import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, User, CreditCard, CheckCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import StripePaymentWrapper from '../components/StripePaymentWrapper';
import { useTranslation } from '../utils/TranslationContext';

// Add these helper functions
const formatTime = (utcDateTime, lang = 'en') => {
  try {
    // If utcDateTime is undefined, null, or empty, return default
    if (!utcDateTime) {
      console.log('formatTime: No datetime provided, returning default');
      return lang === 'am' ? '--:--' : '--:--';
    }

    const date = new Date(utcDateTime);

    // Check if date is valid
    if (isNaN(date.getTime())) {
      console.log('formatTime: Invalid date', utcDateTime);
      return lang === 'am' ? '--:--' : '--:--';
    }

    // Get UTC hour and add 3 for Ethiopia time (since backend stores UTC)
    const utcHour = date.getUTCHours();
    const ethiopiaHour = (utcHour + 3) % 24;
    const minute = date.getUTCMinutes().toString().padStart(2, '0');

    console.log('formatTime debug:', {
      input: utcDateTime,
      utcHour,
      ethiopiaHour,
      minute,
      lang
    });

    if (lang === 'am') {
      // Convert to Ethiopian 12-hour format
      const convertToEthiopianTime = (internationalHour) => {
        let ethiopianHour = (internationalHour - 6 + 12) % 12;
        if (ethiopianHour === 0) ethiopianHour = 12;
        return ethiopianHour;
      };

      const getEthiopianAmPm = (internationalHour) => {
        if (internationalHour >= 6 && internationalHour < 12) {
          return 'ጥዋት';
        } else if (internationalHour >= 12 && internationalHour < 18) {
          return 'ቀትር';
        } else {
          return 'ምሽት';
        }
      };

      const ethiopianHour = convertToEthiopianTime(ethiopiaHour);
      const amPm = getEthiopianAmPm(ethiopiaHour);
      return `${ethiopianHour}:${minute} ${amPm}`;
    } else {
      // International 24-hour format for English
      return `${ethiopiaHour.toString().padStart(2, '0')}:${minute}`;
    }
  } catch (error) {
    console.error('Error in formatTime:', error, utcDateTime);
    return lang === 'am' ? '--:--' : '--:--';
  }
};


const formatDate = (dateString, lang = 'en') => {
  try {
    const date = new Date(dateString);

    if (lang === 'am') {
      // Ethiopian date formatting
      const ethiopianMonths = [
        'መስከረም', 'ጥቅምት', 'ህዳር', 'ታህሳስ', 'ጥር', 'የካቲት',
        'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜ'
      ];

      const ethiopianDays = ['እሁድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'];

      const gregorianYear = date.getFullYear();
      const gregorianMonth = date.getMonth() + 1;
      const gregorianDay = date.getDate();
      const dayOfWeek = date.getDay();

      // Convert Gregorian to Ethiopian date
      const isGregorianLeapYear = (gregorianYear % 4 === 0 && gregorianYear % 100 !== 0) || (gregorianYear % 400 === 0);
      const ethiopianNewYearDay = isGregorianLeapYear ? 12 : 11;

      let ethiopianYear, ethiopianMonth, ethiopianDay;

      if (gregorianMonth > 9 || (gregorianMonth === 9 && gregorianDay >= ethiopianNewYearDay)) {
        // After Ethiopian New Year
        ethiopianYear = gregorianYear - 7;
        const daysSinceNewYear = Math.floor((new Date(gregorianYear, gregorianMonth - 1, gregorianDay) -
          new Date(gregorianYear, 8, ethiopianNewYearDay)) / (1000 * 60 * 60 * 24));
        ethiopianMonth = Math.floor(daysSinceNewYear / 30) + 1;
        ethiopianDay = (daysSinceNewYear % 30) + 1;
      } else {
        // Before Ethiopian New Year (previous Ethiopian year)
        ethiopianYear = gregorianYear - 8;
        const prevYear = gregorianYear - 1;
        const isPrevLeapYear = (prevYear % 4 === 0 && prevYear % 100 !== 0) || (prevYear % 400 === 0);
        const prevNewYearDay = isPrevLeapYear ? 12 : 11;

        const daysSincePrevNewYear = Math.floor((new Date(gregorianYear, gregorianMonth - 1, gregorianDay) -
          new Date(prevYear, 8, prevNewYearDay)) / (1000 * 60 * 60 * 24));
        ethiopianMonth = Math.floor(daysSincePrevNewYear / 30) + 1;
        ethiopianDay = (daysSincePrevNewYear % 30) + 1;
      }

      // Handle Pagume (13th month)
      if (ethiopianMonth > 13) {
        ethiopianMonth = 13;
      }

      const dayName = ethiopianDays[dayOfWeek];
      const monthName = ethiopianMonths[ethiopianMonth - 1];

      return `${dayName}, ${monthName} ${ethiopianDay}`;
    } else {
      // English date format
      const options = { weekday: 'short', month: 'short', day: 'numeric' };
      return date.toLocaleDateString('en-US', options);
    }
  } catch (error) {
    console.error('Error formatting date:', error);
    return dateString;
  }
};

const Booking = () => {
  const { t, language } = useTranslation();
  const { busId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, token } = useAuth();
  const [availableSeatsCount, setAvailableSeatsCount] = useState(0);
  const [step, setStep] = useState(1);
  const [seats, setSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [passengerInfo, setPassengerInfo] = useState({
    fullName: user?.fullName ||
      (user?.first_name + ' ' + user?.last_name).trim() ||
      user?.username ||
      user?.email ||
      '',
    email: user?.email || '',
    phone: user?.phone || '',
    countryCode: '+251',
  });
  // Add this useEffect near your other useEffects
  useEffect(() => {
    if (user && isAuthenticated) {
      const userName = user.fullName ||
        (user.first_name + ' ' + user.last_name).trim() ||
        user.username ||
        user.email;

      setPassengerInfo(prev => ({
        ...prev,
        fullName: userName,
        email: user.email || prev.email,
        phone: user.phone || prev.phone,
      }));
    }
  }, [user, isAuthenticated]);
  const [fieldErrors, setFieldErrors] = useState({
    fanNumber: '',
    finNumber: ''
  });
  // Add to your existing state declarations
  const [bookingReference, setBookingReference] = useState('');
  const [bookingConfirmation, setBookingConfirmation] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('stripe');
  const [loading, setLoading] = useState(false);
  const [busData, setBusData] = useState(null);
  const [isFetchingSeats, setIsFetchingSeats] = useState(false);
  const [scheduleId, setScheduleId] = useState(null);
  const [userTicketsCount, setUserTicketsCount] = useState(0);
  const [seatError, setSeatError] = useState('');
  const [seatDebugInfo, setSeatDebugInfo] = useState('');
  const [ticketType, setTicketType] = useState('non_refundable');
  const [paymentIntentId, setPaymentIntentId] = useState(null);
  const [clientSecret, setClientSecret] = useState(null);
  const [showStripeForm, setShowStripeForm] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [showAppealForm, setShowAppealForm] = useState(false);
  const [appealData, setAppealData] = useState({
    email: '',
    appealText: ''
  });
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const date = searchParams.get('date') || '';
  const passengers = parseInt(searchParams.get('passengers') || '1');
  const basePrice = selectedSeats.length * (busData?.price || 0);
  const totalPrice = ticketType === 'refundable'
    ? Math.round(basePrice * 1.15)
    : basePrice;
  const priceParam = searchParams.get('price') || '0';

  const [idVerification, setIdVerification] = useState({
    idType: 'national_id',
    fanNumber: '',
    finNumber: '',
    idNumber: '',
    idDocument: null,
    idFrontImage: null,
    idBackImage: null,
    isVerified: false
  });

  const [showIdUpload, setShowIdUpload] = useState(false);
  const [idFilePreview, setIdFilePreview] = useState(null);
  const [scanningId, setScanningId] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const priceFromUrl = parseFloat(priceParam);
  // Simple ID Verification Form Component
  const SimpleIDVerificationForm = ({ onComplete, onBack }) => {
    const { t } = useTranslation();
    const [formData, setFormData] = useState({
      // Basic ID Info
      idType: 'national_id',

      // National ID Specific
      fanNumber: '',
      finNumber: '',

      // Personal Information
      fullName: '',
      dateOfBirth: '',
      sex: '',
      nationality: 'Ethiopian',
      phoneNumber: '',
      email: '',

      // Document Info
      expiryDate: '',
      issueDate: '',

      // Files
      idFrontImage: null,
      idBackImage: null,
      idDocument: null,
    });

    const handleSubmit = async () => {
      // Validate required fields based on ID type
      if (formData.idType === 'national_id') {
        if (!formData.fanNumber || !formData.finNumber) {
          alert(t('fan_fin_required'));
          return;
        }

        // Validate FAN (16 digits)
        const cleanFan = formData.fanNumber.replace(/[^0-9]/g, '');
        if (cleanFan.length !== 16) {
          alert(t('fan_must_be_16_digits'));
          return;
        }

        // Validate FIN (12 digits)
        const cleanFin = formData.finNumber.replace(/[^0-9]/g, '');
        if (cleanFin.length !== 12) {
          alert(t('fin_must_be_12_digits'));
          return;
        }

        if (!formData.idFrontImage || !formData.idBackImage) {
          alert(t('national_id_requires_both_sides'));
          return;
        }
      }

      if (!formData.fullName) {
        alert(t('full_name_required'));
        return;
      }

      // Submit to backend
      try {
        const formDataToSend = new FormData();

        // Add all form data
        Object.keys(formData).forEach(key => {
          if (formData[key] !== null && formData[key] !== undefined) {
            if (key.includes('Image') || key === 'idDocument') {
              if (formData[key]) {
                formDataToSend.append(key, formData[key]);
              }
            } else {
              formDataToSend.append(key, formData[key]);
            }
          }
        });

        const response = await fetch('https://golden-bus-backend.onrender.com/api/verify-id/', {
          method: 'POST',
          headers: {
            'Authorization': `Token ${localStorage.getItem('token')}`,
          },
          body: formDataToSend,
        });

        const data = await response.json();

        if (data.success) {
          alert('✅ ID verified successfully!');
          onComplete(data);
        } else {
          alert(`❌ ${data.message}`);
        }
      } catch (error) {
        console.error('Error submitting ID:', error);
        alert('Failed to submit ID verification');
      }
    };

    return (
      <div className="max-w-2xl mx-auto p-6 bg-gray-900 rounded-lg">
        <h2 className="text-2xl font-bold text-white mb-6">{t('complete_id_verification')}</h2>

        {/* ID Type Selection */}
        <div className="mb-6">
          <label className="block text-white mb-2">{t('id_type')} *</label>
          <select
            value={formData.idType}
            onChange={(e) => setFormData({ ...formData, idType: e.target.value })}
            className="w-full p-3 bg-gray-800 text-white rounded border border-gray-700"
          >
            <option value="national_id">{t('national_id')}</option>
            <option value="passport">{t('passport')}</option>
            <option value="driver_license">{t('drivers_license')}</option>
          </select>
        </div>

        {/* National ID Fields */}
        {formData.idType === 'national_id' && (
          <div className="mb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-white mb-2">FAN Number (16 digits) *</label>
                <input
                  type="text"
                  value={formData.fanNumber}
                  onChange={(e) => setFormData({ ...formData, fanNumber: e.target.value })}
                  placeholder="1234-5678-9012-3456"
                  className="w-full p-3 bg-gray-800 text-white rounded border border-gray-700"
                />
              </div>
              <div>
                <label className="block text-white mb-2">FIN Number (12 digits) *</label>
                <input
                  type="text"
                  value={formData.finNumber}
                  onChange={(e) => setFormData({ ...formData, finNumber: e.target.value })}
                  placeholder="1234-5678-9012"
                  className="w-full p-3 bg-gray-800 text-white rounded border border-gray-700"
                />
              </div>
            </div>
          </div>
        )}

        {/* Personal Information */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-white mb-4">{t('personal_information')}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-white mb-2">{t('full_name')} *</label>
              <input
                type="text"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder={t('enter_full_name')}
                className="w-full p-3 bg-gray-800 text-white rounded border border-gray-700"
              />
            </div>
            <div>
              <label className="block text-white mb-2">{t('date_of_birth')}</label>
              <input
                type="date"
                value={formData.dateOfBirth}
                onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                className="w-full p-3 bg-gray-800 text-white rounded border border-gray-700"
              />
            </div>
            <div>
              <label className="block text-white mb-2">{t('sex')}</label>
              <select
                value={formData.sex}
                onChange={(e) => setFormData({ ...formData, sex: e.target.value })}
                className="w-full p-3 bg-gray-800 text-white rounded border border-gray-700"
              >
                <option value="">Select</option>
                <option value="male">{t('male')}</option>
                <option value="female">{t('female')}</option>
              </select>
            </div>
            <div>
              <label className="block text-white mb-2">{t('nationality')}</label>
              <input
                type="text"
                value={formData.nationality}
                onChange={(e) => setFormData({ ...formData, nationality: e.target.value })}
                placeholder="Ethiopian"
                className="w-full p-3 bg-gray-800 text-white rounded border border-gray-700"
              />
            </div>
          </div>
        </div>

        {/* Contact Information */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-white mb-4">{t('contact_information')}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-white mb-2">{t('phone_number')}</label>
              <input
                type="tel"
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                placeholder="+251 9XX XXX XXX"
                className="w-full p-3 bg-gray-800 text-white rounded border border-gray-700"
              />
            </div>
            <div>
              <label className="block text-white mb-2">{t('email')}</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="optional@email.com"
                className="w-full p-3 bg-gray-800 text-white rounded border border-gray-700"
              />
            </div>
          </div>
        </div>

        {/* Document Upload */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-white mb-4">
            {formData.idType === 'national_id'
              ? t('upload_national_id_both_sides')
              : t('upload_id_document')}
          </h3>

          {formData.idType === 'national_id' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-white mb-2">{t('front_side')} *</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setFormData({ ...formData, idFrontImage: e.target.files[0] })}
                  className="w-full p-2 bg-gray-800 text-white rounded border border-gray-700"
                />
              </div>
              <div>
                <label className="block text-white mb-2">{t('back_side')} *</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setFormData({ ...formData, idBackImage: e.target.files[0] })}
                  className="w-full p-2 bg-gray-800 text-white rounded border border-gray-700"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-white mb-2">{t('id_document')} *</label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setFormData({ ...formData, idDocument: e.target.files[0] })}
                className="w-full p-2 bg-gray-800 text-white rounded border border-gray-700"
              />
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-between mt-8">
          <button
            onClick={onBack}
            className="px-6 py-3 bg-gray-700 text-white rounded hover:bg-gray-600"
          >
            {t('back')}
          </button>
          <button
            onClick={handleSubmit}
            className="px-6 py-3 bg-golden-600 text-black font-semibold rounded hover:bg-golden-700"
          >
            {t('verify_and_continue')}
          </button>
        </div>
      </div>
    );
  };
  const submitAppeal = async () => {
    // Use the user's email directly from auth context
    const emailToUse = user?.email || '';
    const appealText = appealData.appealText.trim();

    if (!appealText) {
      alert('Please provide an explanation for your appeal.');
      return;
    }

    if (!emailToUse) {
      alert('Cannot determine your email address. Please contact support directly.');
      return;
    }

    try {
      console.log('📤 Submitting appeal for:', emailToUse);

      // Remove the timeout and connection test - backend IS working
      const response = await fetch('https://golden-bus-backend.onrender.com/api/submit-unblock-appeal/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: emailToUse,
          appeal_text: appealText
        })
      });

      console.log('📤 Response status:', response.status);

      const responseText = await response.text();
      console.log('📤 Raw response:', responseText);

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('❌ Failed to parse JSON:', parseError, responseText);
        alert('Server returned unexpected response. Please contact support.');
        return;
      }

      if (response.ok && data.success) {
        alert('✅ ' + data.message);
        setShowAppealForm(false);
        setAppealData({ appealText: '' });
        // Redirect to home with replace
        setTimeout(() => {
          navigate('/', { replace: true });
        }, 2000);
      } else {
        console.error('❌ Appeal failed:', data);
        alert(`❌ ${data.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('❌ Network error:', error);

      if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
        alert('🌐 Cannot connect to server. Please:\n1. Refresh the page\n2. Check if backend is running\n\nOr email busgolden00@gmail.com directly.');
      } else {
        alert(`Error: ${error.message}. Please email busgolden00@gmail.com.`);
      }
    }
  };
  // Then in your booking component, modify the blocked user check to show appeal form:
  if (!isAuthenticated || !token) {
    // ... existing redirect logic
  }

  // Add appeal form UI when user is blocked

  const validateIdVerification = () => {
    const { idType, fanNumber, finNumber, idNumber, idFrontImage, idBackImage, idDocument } = idVerification;

    if (idType === 'national_id') {
      // Validate FAN number (16 digits)
      const cleanFan = fanNumber?.replace(/[^0-9]/g, '') || '';
      if (!cleanFan) {
        return t('fan_number_required');
      }
      if (cleanFan.length !== 16) {
        return t('fan_must_be_16_digits');
      }

      // Validate FIN number (12 digits)
      const cleanFin = finNumber?.replace(/[^0-9]/g, '') || '';
      if (!cleanFin) {
        return t('fin_number_required');
      }
      if (cleanFin.length !== 12) {
        return t('fin_must_be_12_digits');
      }

      // Check if both images are uploaded for National ID
      if (!idFrontImage || !idBackImage) {
        return t('national_id_requires_both_sides');
      }
      return null;
    }

    // For passport and driver's license
    const cleanIdNumber = idNumber?.replace(/[^A-Z0-9]/g, '') || '';
    if (!cleanIdNumber) {
      return t('id_number_required');
    }

    if (idType === 'passport') {
      if (!/^[A-Z]{2}\d{7}$/.test(cleanIdNumber)) {
        return t('passport_format_invalid');
      }
      if (!idDocument) {
        return t('passport_image_required');
      }
    }

    if (idType === 'driver_license') {
      if (cleanIdNumber.length < 5 || cleanIdNumber.length > 15) {
        return t('drivers_license_format_invalid');
      }
      if (!idDocument) {
        return t('drivers_license_image_required');
      }
    }

    return null;
  };
  const checkIdStatus = async () => {
    try {
      console.log('🔍 Checking ID status with booking ref:', bookingReference);

      // Build query parameters
      const params = new URLSearchParams();
      if (bookingReference) {
        params.append('booking_reference', bookingReference);
      }
      if (passengerInfo.fullName) {
        params.append('passenger_name', passengerInfo.fullName);
      }

      const url = `https://golden-bus-backend.onrender.com/api/check-id-status/?${params.toString()}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json',
        },
      });

      console.log('🔍 ID status response status:', response.status);

      if (response.ok) {
        const data = await response.json();
        console.log('🔍 ID Status data:', data);

        if (data.id_verified === true) {
          console.log('✅ User has verified ID');

          // Check if it's session-based verification
          if (data.verification_type === 'session_based' && data.booking_reference === bookingReference) {
            console.log('✅ Valid session-based verification found');
            setIdVerification(prev => ({
              ...prev,
              idType: data.id_type || 'national_id',
              idNumber: data.id_number || '',
              fanNumber: data.fan_number || '',
              finNumber: data.fin_number || '',
              passengerName: data.passenger_name || passengerInfo.fullName,
              isVerified: true,
              verificationId: data.verification_id,
              validUntil: data.valid_until
            }));
            return true;
          } else {
            console.log('⚠️ General verification found, but session verification required');
            // Show message that new verification is needed
            alert(t('session_verification_required'));
            setIdVerification(prev => ({ ...prev, isVerified: false }));
            return false;
          }
        } else {
          console.log('❌ User does not have verified ID for this session');
          setIdVerification(prev => ({ ...prev, isVerified: false }));
          return false;
        }
      } else {
        console.log('❌ Failed to check ID status');
        return false;
      }
    } catch (error) {
      console.error('❌ Error checking ID status:', error);
      return false;
    }
  };
  const uploadIdDocument = async () => {
    try {
      const { idType, fanNumber, finNumber } = idVerification;

      if (!idType) {
        alert(t('id_type_required'));
        return false;
      }

      // Generate booking reference if not exists
      if (!bookingReference) {
        const timestamp = Date.now().toString(36);
        const randomStr = Math.random().toString(36).substring(2, 8);
        const ref = `GB-${timestamp}-${randomStr}`.toUpperCase();
        setBookingReference(ref);
      }

      const formData = new FormData();
      formData.append('id_type', idType);
      formData.append('schedule_id', scheduleId || busId);
      formData.append('passenger_name', passengerInfo.fullName);
      formData.append('booking_reference', bookingReference);

      console.log('📤 Sending ID verification request for booking:', bookingReference);
      console.log('📤 Form data being sent:');
      console.log('- ID Type:', idType);
      console.log('- Passenger Name:', passengerInfo.fullName);
      console.log('- Booking Reference:', bookingReference);

      // For National ID
      if (idType === 'national_id') {
        if (!fanNumber || !finNumber) {
          alert(t('fan_fin_required'));
          return false;
        }

        const cleanFan = fanNumber.replace(/[^0-9]/g, '');
        const cleanFin = finNumber.replace(/[^0-9]/g, '');

        formData.append('fan_number', cleanFan);
        formData.append('fin_number', cleanFin);
        formData.append('id_number', `FAN${cleanFan}FIN${cleanFin}`);

        if (!idVerification.idFrontImage || !idVerification.idBackImage) {
          alert(t('national_id_requires_both_sides'));
          return false;
        }
        formData.append('id_front', idVerification.idFrontImage);
        formData.append('id_back', idVerification.idBackImage);

        console.log('- FAN:', cleanFan);
        console.log('- FIN:', cleanFin);
        console.log('- Front Image:', idVerification.idFrontImage?.name);
        console.log('- Back Image:', idVerification.idBackImage?.name);
      } else {
        // For passport and driver's license
        if (!idVerification.idNumber) {
          alert(t('id_number_required'));
          return false;
        }

        const cleanIdNumber = idVerification.idNumber.replace(/[^A-Z0-9]/g, '');
        formData.append('id_number', cleanIdNumber);

        if (!idVerification.idDocument) {
          alert(t('id_document_required'));
          return false;
        }
        formData.append('id_front', idVerification.idDocument);

        console.log('- ID Number:', cleanIdNumber);
        console.log('- Document:', idVerification.idDocument?.name);
      }

      console.log('📤 Sending ID verification request...');
      const response = await fetch('https://golden-bus-backend.onrender.com/api/verify-id/', {
        method: 'POST',
        headers: {
          'Authorization': `Token ${token}`,
          // Note: DO NOT set Content-Type for FormData - let browser set it
        },
        body: formData,
      });

      console.log('📊 Response status:', response.status);
      console.log('📊 Response headers:', response.headers);

      if (!response.ok) {
        let errorMessage = `Server error: ${response.status}`;
        try {
          const errorData = await response.json();
          console.error('❌ Error response data:', errorData);

          // Handle specific error types
          if (errorData.error_type === 'database') {
            errorMessage = 'This ID number is already registered in our system.';
          } else if (errorData.error_type === 'image_format') {
            errorMessage = 'Invalid image format. Please upload JPG, PNG, or PDF files.';
          } else if (errorData.error_type === 'authentication') {
            errorMessage = 'Your session has expired. Please log in again.';
            // Redirect to login
            setTimeout(() => navigate('/login'), 2000);
          } else {
            errorMessage = errorData.message || `Error ${response.status}: ${response.statusText}`;
          }
        } catch (jsonError) {
          const errorText = await response.text();
          console.error('❌ Error response text:', errorText.substring(0, 500));
          errorMessage = `Server returned: ${response.status} - ${response.statusText}`;
        }

        alert(`❌ ${errorMessage}`);
        return false;
      }

      const data = await response.json();
      console.log('✅ ID verification response:', data);

      if (data.verification_status === 'verified') {
        // Clear any field errors
        setFieldErrors({ fanNumber: '', finNumber: '' });

        setIdVerification(prev => ({
          ...prev,
          isVerified: true,
          verificationId: data.verification_id,
          validUntil: data.valid_until
        }));

        // Show success message
        alert('✅ ID verified successfully! You can now proceed to payment.');
        return true;
      } else {
        // Handle pending or rejected verification
        const notes = data.verification_notes || [];
        console.log('⚠️ Verification notes:', notes);

        // Set field-specific errors
        const newErrors = { fanNumber: '', finNumber: '' };

        if (notes.some(note => note.includes('FAN number does not match'))) {
          newErrors.fanNumber = 'FAN number does not match the ID document';
        }
        if (notes.some(note => note.includes('FIN number does not match'))) {
          newErrors.finNumber = 'FIN number does not match the ID document';
        }

        setFieldErrors(newErrors);

        if (newErrors.fanNumber || newErrors.finNumber) {
          // Show error next to fields instead of alert
          console.log('ID verification failed with field errors');
        } else {
          alert(`⚠️ ${data.message || 'ID verification requires manual review'}`);
        }

        setIdVerification(prev => ({ ...prev, isVerified: false }));
        return false;
      }
    } catch (error) {
      console.error('❌ ID upload error:', error);

      let errorMessage = 'Failed to upload ID. ';
      if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
        errorMessage += 'Cannot connect to server. Please check your internet connection and try again.';
      } else if (error.message.includes('network')) {
        errorMessage += 'Network error. Please check your connection.';
      } else {
        errorMessage += error.message;
      }

      alert(`❌ ${errorMessage}`);
      return false;
    }
  };
  // ========== SEPARATE USEFFECT HOOKS ==========
  // Effect 1: Check user status - UPDATED for staff handling
  useEffect(() => {
    const checkUserStatus = async () => {
      // Only check if user is authenticated
      if (!isAuthenticated || !token) {
        console.log('⚠️ Not authenticated, skipping user status check');
        setIsBlocked(false);
        return;
      }

      try {
        const response = await fetch('https://golden-bus-backend.onrender.com/api/auth/user-status/', {
          method: 'GET',
          headers: {
            'Authorization': `Token ${token}`,
            'Content-Type': 'application/json',
          },
        });

        // Handle 403 response (user blocked)
        if (response.status === 403) {
          const data = await response.json();
          console.log('🚫 User blocked from API:', data);
          setIsBlocked(true);
          return;
        }

        // Handle other errors
        if (!response.ok) {
          console.log('⚠️ User status check failed, assuming not blocked');
          setIsBlocked(false);
          return;
        }

        const data = await response.json();
        console.log('👤 User status data:', {
          is_blocked: data.is_blocked,
          is_active: data.is_active,
          is_staff: data.is_staff || user?.is_staff,
          user_type: data.user_type,
          email: user?.email
        });

        // Use the API's is_blocked flag directly
        setIsBlocked(data.is_blocked || false);

      } catch (error) {
        console.error('❌ Error checking user status:', error);
        // Don't block user on network errors
        setIsBlocked(false);
      }
    };

    if (isAuthenticated && token) {
      checkUserStatus();
    } else {
      // If not authenticated, definitely not blocked
      setIsBlocked(false);
    }
  }, [isAuthenticated, token, user?.email]);

  // Add this useEffect to handle browser back/forward buttons
  useEffect(() => {
    const handlePopState = (event) => {
      if (isBlocked) {
        console.log('🚫 Blocked user trying to navigate back, preventing...');

        // Replace history again to keep them on blocked page
        window.history.replaceState(null, '', window.location.pathname + '?blocked=true');

        // Show a message
        alert('Your account is blocked. You cannot access the booking page.');

        // Optional: Force refresh to blocked state
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    };

    // Listen for back/forward button clicks
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isBlocked]);

  // This check MUST come BEFORE your other effects
  if (isBlocked) {
    // Add useEffect to replace history when component mounts
    useEffect(() => {
      // Replace history to prevent back navigation to booking
      window.history.replaceState(null, '', '/blocked-access');

      // Add beforeunload to prevent navigation away
      const handleBeforeUnload = (e) => {
        e.preventDefault();
        e.returnValue = 'Your account is blocked. You will be redirected.';
        return 'Your account is blocked. You will be redirected.';
      };

      window.addEventListener('beforeunload', handleBeforeUnload);

      return () => {
        window.removeEventListener('beforeunload', handleBeforeUnload);
      };
    }, []);

    // Return the blocked page immediately - don't render ANY booking UI
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="bg-gray-900 p-8 rounded-xl border border-red-700 max-w-md w-full mx-4">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-red-500 text-2xl">🚫</span>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Account Blocked</h1>
            <p className="text-gray-300 mb-4">
              Your account has been suspended due to security violations.
            </p>
            <div className="bg-red-500/10 border border-red-500 rounded-lg p-3 mb-6">
              <p className="text-red-300 text-sm">
                <strong>Reason:</strong> Multiple failed ID verification attempts detected.
                This includes FAN/FIN mismatches or using someone else's ID.
              </p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => navigate('/contact', { replace: true })}
                className="w-full bg-golden-600 hover:bg-golden-700 text-black font-semibold py-3 rounded-lg transition-colors"
              >
                Contact Support
              </button>
              <button
                onClick={() => navigate('/', { replace: true })}
                className="w-full bg-gray-700 hover:bg-gray-600 text-white font-semibold py-3 rounded-lg transition-colors"
              >
                Return to Home
              </button>
            </div>

            {/* Optional: Show message about back button */}
            <div className="mt-6 pt-4 border-t border-gray-700">
              <p className="text-gray-400 text-xs">
                ⚠️ You cannot access the booking system until your account is unblocked.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Only continue with booking flow if user is NOT blocked
  // ... rest of your component
  // Effect 1: Check ID status on authentication change
  useEffect(() => {
    if (isAuthenticated && token) {
      checkIdStatus();
    }
  }, [isAuthenticated, token]);

  // Effect 2: Prevent browser navigation after logout
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (!isAuthenticated) {
        e.preventDefault();
        e.returnValue = t('session_expired_redirecting');
        return t('session_expired_redirecting');
      }
    };

    const handlePopState = (e) => {
      if (!isAuthenticated) {
        console.log('Blocking back/forward navigation after logout');
        window.history.pushState(null, '', window.location.pathname);
        alert(t('session_expired_please_login_again'));
        navigate('/login', { replace: true });
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);
    window.history.pushState(null, '', window.location.pathname);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isAuthenticated, navigate, t]);

  // Effect 3: Handle browser back/forward buttons when logged out
  useEffect(() => {
    if (!isAuthenticated) {
      console.log('🚫 User logged out, blocking booking page access');
      window.history.pushState(null, '', window.location.pathname);

      const handlePopState = () => {
        console.log('🚫 Attempted to navigate back/forward to booking page');
        window.history.pushState(null, '', window.location.pathname);
        setTimeout(() => {
          navigate('/', { replace: true });
        }, 0);
      };

      window.addEventListener('popstate', handlePopState);

      return () => {
        window.removeEventListener('popstate', handlePopState);
      };
    }
  }, [isAuthenticated, navigate]);

  // Effect 4: Check session expiration
  useEffect(() => {
    const checkAuth = () => {
      console.log('🔐 Checking authentication for booking...');

      if (!isAuthenticated || !token) {
        console.log('❌ User not authenticated, preventing access');
        const bookingUrl = `/booking/${busId}${window.location.search}`;
        sessionStorage.setItem('bookingRedirectUrl', bookingUrl);
        alert(t('please_login_to_continue_booking'));
        navigate('/login', {
          replace: true,
          state: {
            from: 'booking',
            redirectTo: bookingUrl
          }
        });
        return false;
      }
      return true;
    };

    if (!checkAuth()) {
      return;
    }

    const authCheckInterval = setInterval(() => {
      if (!isAuthenticated || !token) {
        clearInterval(authCheckInterval);
        checkAuth();
      }
    }, 30000);

    return () => {
      clearInterval(authCheckInterval);
    };
  }, [isAuthenticated, token, navigate, t, busId]);

  // Effect 5: SIMPLE authentication check - FIXED for all users
  useEffect(() => {
    console.log('🔐 BOOKING AUTH CHECK - START', {
      isAuthenticated,
      hasToken: !!token,
      user: user?.email,
      isStaff: user?.is_staff,
      userType: user?.user_type,
      pathname: window.location.pathname,
      isBlocked
    });

    // CRITICAL: Check if user is blocked FIRST
    if (isBlocked) {
      console.log('🚫 User is blocked, skipping authentication check');
      setAuthChecked(true); // Still mark as checked
      return;
    }

    // Only redirect if completely unauthenticated
    if (!isAuthenticated || !token) {
      console.log('❌ User not authenticated, redirecting to login...');
      console.log('❌ isAuthenticated:', isAuthenticated);
      console.log('❌ token exists:', !!token);
      console.log('❌ user object:', user);

      const currentUrl = `/booking/${busId}${window.location.search}`;
      sessionStorage.setItem('redirectAfterLogin', currentUrl);

      navigate('/login', {
        replace: true,
        state: {
          from: 'booking',
          message: t('please_login_to_book')
        }
      });
      return; // Stop further execution
    }

    // If we reach here, user IS authenticated and NOT blocked
    console.log('✅ User authenticated, proceeding to booking...');
    console.log('✅ User details:', {
      email: user?.email,
      is_staff: user?.is_staff,
      user_type: user?.user_type,
      is_active: user?.is_active
    });

    // IMPORTANT: Set authChecked AFTER confirming user is authenticated
    setAuthChecked(true);
    console.log('✅ authChecked set to true');

  }, [isAuthenticated, token, navigate, t, busId, isBlocked]);
  // Effect 6: Main data fetching
  useEffect(() => {
    const fetchScheduleData = async () => {
      try {
        console.log(`📡 ========== BOOKING.JSX - START FETCH ==========`);
        console.log(`📡 Booking.jsx: Starting fetch for busId: ${busId}`);
        console.log(`📡 Booking.jsx: Full URL: https://golden-bus-backend.onrender.com/api/schedules/${busId}/`);
        console.log(`📡 Booking.jsx: URL parameters from search:`, {
          from,
          to,
          date,
          passengers: parseInt(passengers),
          price: priceFromUrl
        });
        console.log(`📡 Booking.jsx: User authenticated: ${isAuthenticated}`);
        console.log(`📡 Booking.jsx: Has token: ${!!token}`);

        setLoading(true);

        const response = await fetch(`https://golden-bus-backend.onrender.com/api/schedules/${busId}/`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          },
        });

        console.log("📡 Booking.jsx: Response received");
        console.log("📡 Booking.jsx: Response status:", response.status);

        if (!response.ok) {
          let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
          try {
            const errorData = await response.json();
            console.error("📡 Booking.jsx: Error response JSON:", errorData);
            errorMessage = errorData.message || errorData.detail || errorMessage;
          } catch (jsonError) {
            try {
              const errorText = await response.text();
              console.error("📡 Booking.jsx: Error response text:", errorText);
              errorMessage = errorText || errorMessage;
            } catch (textError) {
              console.error("📡 Booking.jsx: Could not read error response:", textError);
            }
          }

          console.error("📡 Booking.jsx: Throwing error:", errorMessage);
          throw new Error(errorMessage);
        }

        const data = await response.json();
        console.log("📡 Booking.jsx: Full API response object:", data);

        if (!data.success) {
          console.error("📡 Booking.jsx: API returned success=false:", data.message);
          throw new Error(data.message || "API returned failure");
        }

        const schedule = data.schedule;
        console.log("📡 Booking.jsx: Schedule data:", schedule);

        if (!schedule || !schedule.id) {
          console.error("📡 Booking.jsx: No schedule data in response");
          throw new Error("No schedule data received");
        }

        setScheduleId(schedule.id);

        const departureTime = formatTimeFromDateTime(schedule.departure_time);
        const arrivalTime = formatTimeFromDateTime(schedule.arrival_time);
        const scheduleDate = new Date(schedule.departure_time).toISOString().split('T')[0];

        setBusData({
          id: schedule.id,
          busId: schedule.bus.id,
          busName: schedule.bus.bus_type || 'Golden Bus',
          busNumber: schedule.bus.plate_number,
          route: {
            from: schedule.route.departure || from,
            to: schedule.route.destination || to,
            duration: calculateDuration(schedule.departure_time, schedule.arrival_time)
          },
          departureDateTime: schedule.departure_time,
          arrivalDateTime: schedule.arrival_time,
          departure_time: schedule.departure_time,
          arrival_time: schedule.arrival_time,
          departureTime: departureTime,
          arrivalTime: arrivalTime,
          price: schedule.price || priceFromUrl || 300,
          capacity: schedule.bus.capacity || 45,
          scheduleDate: scheduleDate
        });

        console.log(`📡 Booking.jsx: Fetching seat availability for capacity ${schedule.bus.capacity || 45}`);
        await fetchSeatAvailability(schedule.bus.capacity || 45, schedule.id);

        if (token && isAuthenticated) {
          console.log(`📡 Booking.jsx: Checking user ticket count for schedule ${schedule.id}`);
          await checkUserTicketCount(schedule.id);
        }

        console.log(`📡 ========== BOOKING.JSX - FETCH SUCCESS ==========`);

      } catch (error) {
        console.error(`📡 ========== BOOKING.JSX - FETCH ERROR ==========`);
        console.error("📡 Booking.jsx: Fetch error name:", error.name);
        console.error("📡 Booking.jsx: Fetch error message:", error.message);
        console.error(`📡 ========== END ERROR ==========`);

        console.log("📡 Booking.jsx: Trying fallback to all schedules...");
        await fetchFromAllSchedules();
      } finally {
        console.log("📡 Booking.jsx: Setting loading to false");
        setLoading(false);
      }
    };

    const checkUserTicketCount = async (scheduleId) => {
      try {
        console.log(`🔍 ========== CHECK USER TICKET COUNT ==========`);
        console.log(`🔍 Schedule ID: ${scheduleId}`);
        console.log(`🔍 Token exists: ${!!token}`);

        if (!token) {
          console.error("❌ No token available, skipping user ticket count check");
          setUserTicketsCount(0);
          return;
        }

        const response = await fetch(`https://golden-bus-backend.onrender.com/api/schedules/${scheduleId}/user-ticket-count/`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`
          }
        });

        console.log(`🔍 Response status: ${response.status}`);

        if (response.status === 401) {
          console.error("❌ 401 Unauthorized - Token might be invalid or expired");
          setUserTicketsCount(0);
          return;
        }

        if (response.ok) {
          const data = await response.json();
          console.log("✅ User ticket count response:", data);

          if (data.success && data.user_tickets_count !== undefined) {
            setUserTicketsCount(data.user_tickets_count || 0);
            console.log(`✅ Set user ticket count to: ${data.user_tickets_count}`);
          }
        } else {
          try {
            const errorData = await response.json();
            console.error(`❌ Error response JSON:`, errorData);
          } catch (e) {
            const errorText = await response.text();
            console.error(`❌ Error response text:`, errorText);
          }
          console.log(`❌ Failed to get ticket count, status: ${response.status}`);
          setUserTicketsCount(0);
        }

        console.log(`🔍 ========== END CHECK ==========`);
      } catch (error) {
        console.error("❌ Network error checking user tickets:", error);
        setUserTicketsCount(0);
      }
    };

    const fetchUserTicketsFallback = async (scheduleId) => {
      try {
        const ticketsResponse = await fetch(`https://golden-bus-backend.onrender.com/api/tickets/?schedule_id=${scheduleId}`, {
          headers: {
            'Authorization': `Token ${token}`
          }
        });

        if (ticketsResponse.ok) {
          const ticketsData = await ticketsResponse.json();
          if (Array.isArray(ticketsData)) {
            setUserTicketsCount(ticketsData.length);
          } else {
            setUserTicketsCount(0);
          }
        } else {
          setUserTicketsCount(0);
        }
      } catch (error) {
        console.error("Fallback ticket count error:", error);
        setUserTicketsCount(0);
      }
    };

    const fetchFromAllSchedules = async () => {
      try {
        const response = await fetch('https://golden-bus-backend.onrender.com/api/schedules/');
        const allSchedules = await response.json();
        const schedule = allSchedules.find(s => s.id === parseInt(busId));

        if (schedule) {
          const scheduleDate = new Date(schedule.departure_time).toISOString().split('T')[0];
          const departureTime = formatTimeFromDateTime(schedule.departure_time);

          setScheduleId(schedule.id);
          setBusData({
            id: schedule.id,
            busId: schedule.bus.id,
            busName: schedule.bus.bus_type || 'Golden Bus',
            busNumber: schedule.bus.plate_number,
            route: {
              from: schedule.route.departure,
              to: schedule.route.destination,
              duration: calculateDuration(schedule.departure_time, schedule.arrival_time)
            },
            departureTime: departureTime,
            arrivalTime: formatTimeFromDateTime(schedule.arrival_time),
            departureDateTime: schedule.departure_time,
            price: schedule.price || 300,
            capacity: schedule.bus.capacity || 45,
            scheduleDate: scheduleDate
          });
          await fetchSeatAvailability(schedule.bus.capacity || 45, schedule.id);
        } else {
          useMockData();
        }
      } catch (error) {
        useMockData();
      }
    };

    const useMockData = () => {
      console.log("⚠️ Using mock data");
      setBusData({
        id: busId,
        busId: busId,
        busName: 'Golden Express',
        busNumber: 'GB-001',
        route: { from, to, duration: '8h 30m' },
        departureTime: '06:00',
        arrivalTime: '14:30',
        departureDateTime: new Date().toISOString(),
        price: 450,
        capacity: 45,
        scheduleDate: date || new Date().toISOString().split('T')[0]
      });
      generateFallbackSeatLayout(45);
    };

    fetchScheduleData();

    if (user && isAuthenticated) {
      setPassengerInfo({
        fullName: user.fullName || user.first_name + ' ' + user.last_name || '',
        email: user.email,
        phone: user.phone || '',
        countryCode: '+251',
      });
    }
  }, [busId, user, from, to, token, isAuthenticated]);
  //use effect 
  // Add this useEffect near your other useEffects
  useEffect(() => {
    // Generate unique booking reference when component mounts
    const generateBookingRef = () => {
      const timestamp = Date.now().toString(36);
      const randomStr = Math.random().toString(36).substring(2, 8);
      const ref = `GB-${timestamp}-${randomStr}`.toUpperCase();
      setBookingReference(ref);
      console.log("📋 Generated booking reference:", ref);
    };

    if (!bookingReference) {
      generateBookingRef();
    }
  }, [bookingReference]);
  const calculateDuration = (departure, arrival) => {
    try {
      const dep = new Date(departure);
      const arr = new Date(arrival);
      const diff = arr - dep;
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      return `${hours}h ${minutes}m`;
    } catch (error) {
      console.error("Error calculating duration:", error);
      return "8h 0m";
    }
  };

  const formatTimeFromDateTime = (datetime) => {
    try {
      if (!datetime) return "00:00";

      let date;
      if (typeof datetime === 'string') {
        if (datetime.includes('T')) {
          date = new Date(datetime);
        } else if (datetime.includes(':')) {
          return datetime;
        } else {
          date = new Date(datetime + 'T00:00:00');
        }
      } else if (datetime instanceof Date) {
        date = datetime;
      } else {
        return "00:00";
      }

      if (isNaN(date.getTime())) {
        return "00:00";
      }

      const hours = date.getHours().toString().padStart(2, '0');
      const minutes = date.getMinutes().toString().padStart(2, '0');
      return `${hours}:${minutes}`;

    } catch (error) {
      console.error("Error formatting time:", error, datetime);
      return "00:00";
    }
  };

  const fetchSeatAvailability = async (capacity, scheduleId) => {
    try {
      setIsFetchingSeats(true);
      setSeatError('');
      setSeatDebugInfo('');
      console.log(`🔄 Fetching seat data for schedule ${scheduleId}...`);

      const response = await fetch(`https://golden-bus-backend.onrender.com/api/schedules/${scheduleId}/seats/`);

      if (response.ok) {
        const seatData = await response.json();
        console.log("✅ REAL Seat data from API:", seatData);

        let occupiedSeats = [];
        let availableSeats = 0;

        if (seatData.occupied_seats) {
          occupiedSeats = seatData.occupied_seats.map(seat => parseInt(seat));
          availableSeats = seatData.available_seats || (capacity - occupiedSeats.length);
        } else if (Array.isArray(seatData.seats)) {
          occupiedSeats = seatData.seats
            .filter(seat => seat.is_booked === true || seat.is_booked === 1)
            .map(seat => parseInt(seat.seat_number));
          availableSeats = capacity - occupiedSeats.length;
        } else {
          console.log("⚠️ Unexpected seat data format, using default");
          occupiedSeats = [];
          availableSeats = capacity;
        }

        console.log(`📊 Occupied seats (as numbers): ${occupiedSeats.length} (${occupiedSeats.join(', ')})`);
        console.log(`📊 Available seats: ${availableSeats}`);

        let debugText = `Occupied seats from API: [${occupiedSeats.join(', ')}]\n`;
        debugText += `Bus capacity: ${capacity}\n`;
        debugText += `Seats that should be RED:\n`;
        occupiedSeats.forEach(seatNum => {
          const row = Math.ceil(seatNum / 4);
          const letter = String.fromCharCode(65 + ((seatNum - 1) % 4));
          debugText += `  - Seat ${seatNum} (${row}${letter}) - RED\n`;
        });
        setSeatDebugInfo(debugText);

        const seatLayout = [];

        for (let i = 1; i <= capacity; i++) {
          const seatNumber = `${Math.ceil(i / 4)}${String.fromCharCode(65 + ((i - 1) % 4))}`;
          const isWindow = (i - 1) % 4 === 0 || (i - 1) % 4 === 3;
          const isAisle = (i - 1) % 4 === 1 || (i - 1) % 4 === 2;

          const isOccupied = occupiedSeats.includes(i);
          const isSelected = selectedSeats.includes(i.toString());

          seatLayout.push({
            id: i.toString(),
            number: seatNumber,
            isAvailable: !isOccupied,
            isSelected: isSelected,
            type: isWindow ? 'window' : isAisle ? 'aisle' : 'middle',
            seatNumber: i
          });

          if (isOccupied) {
            console.log(`🔴 Created seat ${seatNumber} (${i}): isOccupied=true, isAvailable=false`);
          }
        }

        setSeats(seatLayout);
        setAvailableSeatsCount(availableSeats);

        console.log("🔍 First 12 seats status:");
        seatLayout.slice(0, 12).forEach(seat => {
          console.log(`Seat ${seat.number} (${seat.seatNumber}): isAvailable=${seat.isAvailable}, isOccupied=${!seat.isAvailable}`);
        });

      } else {
        console.error(`❌ Seat API returned ${response.status}`);
        const errorText = await response.text();
        console.error(`❌ Error response: ${errorText}`);
        setSeatError(`Failed to load seat data: ${response.status} - ${errorText}`);
        generateFallbackSeatLayout(capacity);
      }

    } catch (error) {
      console.error("❌ Error fetching seat data:", error);
      setSeatError(`Error: ${error.message}`);
      generateFallbackSeatLayout(capacity);
    } finally {
      setIsFetchingSeats(false);
    }
  };

  const generateFallbackSeatLayout = (capacity) => {
    console.log("⚠️ Using fallback seat layout");
    const occupiedCount = Math.floor(capacity * 0.3);
    const occupiedSeats = new Set();

    for (let i = 0; i < occupiedCount; i++) {
      occupiedSeats.add(Math.floor(Math.random() * capacity) + 1);
    }

    const seatLayout = [];
    for (let i = 1; i <= capacity; i++) {
      const seatNumber = `${Math.ceil(i / 4)}${String.fromCharCode(65 + ((i - 1) % 4))}`;
      const isWindow = (i - 1) % 4 === 0 || (i - 1) % 4 === 3;
      const isAisle = (i - 1) % 4 === 1 || (i - 1) % 4 === 2;

      seatLayout.push({
        id: i.toString(),
        number: seatNumber,
        isAvailable: !occupiedSeats.has(i),
        isSelected: false,
        type: isWindow ? 'window' : isAisle ? 'aisle' : 'middle',
        seatNumber: i
      });
    }
    setSeats(seatLayout);
    setAvailableSeatsCount(capacity - occupiedCount);
  };

  const handleSeatClick = (seatId) => {
    const seat = seats.find(s => s.id === seatId);

    console.log("🎯 SEAT CLICK DEBUG:");
    console.log("Clicked seat:", seat);
    console.log("Seat isAvailable:", seat?.isAvailable);
    console.log("Current selected seats:", selectedSeats);

    if (!seat?.isAvailable) {
      console.log("❌ Seat not available - should show RED");
      alert(`${t('seat')} ${seat?.number} ${t('is_already_booked')}! ${t('please_select_available_seat')}`);
      return;
    }

    const remainingSlots = 6 - userTicketsCount;
    if (selectedSeats.length >= remainingSlots) {
      alert(`${t('you_can_only_book')} ${remainingSlots} ${t('more_seat_s_for_this_schedule')}. ${t('you_already_have')} ${userTicketsCount} ${t('ticket_s')}.`);
      return;
    }

    if (selectedSeats.includes(seatId)) {
      console.log("Deselecting seat");
      setSeats(prev => prev.map(s =>
        s.id === seatId ? { ...s, isSelected: false } : s
      ));
      setSelectedSeats(prev => prev.filter(id => id !== seatId));
      return;
    }

    if (selectedSeats.length < passengers) {
      console.log("Selecting seat");
      setSeats(prev => prev.map(s =>
        s.id === seatId ? { ...s, isSelected: true } : s
      ));
      setSelectedSeats(prev => [...prev, seatId]);
      return;
    }

    if (selectedSeats.length === passengers) {
      console.log("Replacing seat");
      const firstSelectedSeatId = selectedSeats[0];

      setSeats(prev => prev.map(s =>
        s.id === firstSelectedSeatId ? { ...s, isSelected: false } :
          s.id === seatId ? { ...s, isSelected: true } : s
      ));

      setSelectedSeats(prev => {
        const newSelection = [...prev.slice(1), seatId];
        console.log("New selection:", newSelection);
        return newSelection;
      });
    }
  };

  const getSeatColor = (seat) => {
    const baseClasses = 'w-10 h-10 rounded-lg text-xs font-semibold transition-colors relative flex items-center justify-center border-2';

    if (!seat.isAvailable) {
      console.log(`✅ Seat ${seat.number} is correctly marked as RED (isAvailable=false)`);
      return `${baseClasses} bg-red-500 text-white cursor-not-allowed border-red-700`;
    }
    if (seat.isSelected) {
      return `${baseClasses} bg-yellow-500 text-black cursor-pointer border-yellow-700`;
    }
    return `${baseClasses} bg-green-500 hover:bg-green-600 text-white cursor-pointer border-green-700`;
  };

  const validateStep = () => {
    if (step === 1) {
      if (selectedSeats.length !== passengers) {
        return `${t('please_select_exactly')} ${passengers} ${t('seat')}${passengers > 1 ? 's' : ''} ${t('for_your_journey')}.`;
      }
      return null;
    }

    if (step === 2) {
      //if (!passengerInfo.fullName?.trim()) {
      //return t('full_name_required');
      // }
      //if (passengerInfo.fullName.trim().length < 2) {
      // return t('full_name_min_length');
      //}
      //if (!/^[a-zA-Z\s\-']+$/.test(passengerInfo.fullName.trim())) {
      // return t('full_name_characters_only');
      //}
      const userName = user?.fullName ||
        (user?.first_name + ' ' + user?.last_name).trim() ||
        user?.username ||
        user?.email;

      if (!userName || !userName.trim()) {
        return t('user_data_not_loaded_please_refresh');
      }
      if (!passengerInfo.email?.trim()) {
        return t('email_required');
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(passengerInfo.email.trim())) {
        return t('valid_email_required');
      }

      if (!passengerInfo.phone?.trim()) {
        return t('phone_number_required');
      }

      const cleanPhone = passengerInfo.phone.replace(/[\s\-]/g, '');

      if (!/^\d+$/.test(cleanPhone)) {
        return t('phone_numbers_only');
      }

      if (passengerInfo.countryCode === '+251') {
        if (cleanPhone.length !== 9) {
          return t('ethiopian_phone_9_digits');
        }
        if (!/^9\d{8}$/.test(cleanPhone)) {
          return t('ethiopian_phone_start_with_9');
        }
      }

      return null;
    }
    if (step === 2.5) {
      return validateIdVerification();
    }

    return null;
  };

  const handleNextStep = () => {
    const validationError = validateStep();

    if (validationError) {
      alert(`❌ ${validationError}`);
      return;
    }

    if (step === 2) {
      if (idVerification.isVerified) {
        setStep(3);
      } else {
        setStep(2.5);
      }
    } else if (step === 2.5) {
      const idValidation = validateIdVerification();
      if (idValidation) {
        alert(`❌ ${idValidation}`);
        return;
      }

      uploadIdDocument();
      setStep(3);
    } else {
      setStep(step + 1);
    }
  };

  const handleBackStep = () => {
    if (step === 1) {
      if (selectedSeats.length > 0) {
        const confirmLeave = window.confirm(
          t('confirm_leave_seat_selection')
        );
        if (confirmLeave) {
          navigate('/search');
        }
      } else {
        navigate('/search');
      }
    } else if (step === 2.5) {
      setStep(2);
    } else if (step === 3) {
      setShowStripeForm(false);
      setPaymentIntentId(null);
      setClientSecret(null);
      setStep(step - 1);
    } else {
      setStep(step - 1);
    }
  };

  const handlePayment = async () => {
    // First check if ID is verified
    if (!idVerification.isVerified) {
      alert(t('id_verification_required_before_payment'));
      // Go back to ID verification step
      setStep(2.5);
      return;
    }

    setLoading(true);

    try {
      const authToken = token;

      if (!authToken) {
        alert(t('please_login_to_make_payment'));
        navigate('/login');
        return;
      }

      const seatNumbers = selectedSeats.map(seatId => {
        const seat = seats.find(s => s.id === seatId);
        return seat ? seat.seatNumber : parseInt(seatId);
      });

      console.log("🔄 Creating payment for:", {
        schedule_id: scheduleId || parseInt(busId),
        seats: seatNumbers,
        amount: totalPrice,
        ticket_type: ticketType,
        user: user?.email
      });

      console.log("🔍 Checking if backend is reachable...");
      try {
        const pingResponse = await fetch('https://golden-bus-backend.onrender.com/', {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
          }
        });
        console.log("✅ Backend is reachable");
      } catch (pingError) {
        console.error("❌ Cannot reach backend:", pingError);
        alert(t('cannot_connect_payment_server'));
        setLoading(false);
        return;
      }

      const paymentResponse = await fetch('https://golden-bus-backend.onrender.com/api/create-booking-payment/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Token ${authToken}`
        },
        body: JSON.stringify({
          schedule_id: scheduleId || parseInt(busId),
          seat_numbers: seatNumbers,
          total_amount: totalPrice,
          ticket_type: ticketType,
          passenger_name: passengerInfo.fullName,
          passenger_email: passengerInfo.email,
          passenger_phone: passengerInfo.countryCode + passengerInfo.phone.replace(/[\s\-]/g, '')
        })
      });

      console.log("📊 Payment response status:", paymentResponse.status);

      const contentType = paymentResponse.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const textResponse = await paymentResponse.text();
        console.error("❌ Server returned non-JSON response:", textResponse.substring(0, 500));

        if (paymentResponse.status === 404) {
          throw new Error(t('payment_endpoint_not_found'));
        } else if (paymentResponse.status === 500) {
          throw new Error(t('server_error_500'));
        } else if (paymentResponse.status === 403) {
          throw new Error(t('authentication_error_403'));
        } else {
          throw new Error(`${t('server_returned')}: ${paymentResponse.status}`);
        }
      }

      const paymentData = await paymentResponse.json();
      console.log("✅ Payment response data:", paymentData);

      if (paymentData.status === 'success' && paymentData.client_secret) {
        setPaymentIntentId(paymentData.payment_intent_id);
        setClientSecret(paymentData.client_secret);
        setShowStripeForm(true);
      } else {
        alert(`${t('payment_error')}: ${paymentData.message || paymentData.error || t('unknown_error')}`);
        setShowStripeForm(false);
        setPaymentIntentId(null);
        setClientSecret(null);
      }
    } catch (error) {
      console.error('❌ Payment error details:', error);

      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        alert(t('network_error_troubleshooting'));
      } else if (error.message.includes('endpoint not found')) {
        alert(`${t('api_error')}: ${error.message}\n\n${t('make_sure_api_endpoints')}`);
      } else if (error.message.includes('Authentication error')) {
        alert(`${t('session_expired')}: ${error.message}\n\n${t('please_login_again')}`);
        navigate('/login');
      } else {
        alert(`${t('payment_failed')}: ${error.message}`);
      }

      setShowStripeForm(false);
      setPaymentIntentId(null);
      setClientSecret(null);
    } finally {
      setLoading(false);
    }
  };

  const checkSeatAvailability = async (scheduleId, seatNumbers) => {
    try {
      const response = await fetch(`https://golden-bus-backend.onrender.com/api/schedules/${scheduleId}/seats/`);
      if (!response.ok) throw new Error(t('failed_to_fetch_seat_data'));

      const data = await response.json();
      if (!data.success) throw new Error(data.message);

      const unavailableSeats = [];
      seatNumbers.forEach(seatNum => {
        const seat = data.seats.find(s => s.seat_number === seatNum);
        if (seat && seat.is_booked) {
          unavailableSeats.push(seatNum);
        }
      });

      return {
        success: unavailableSeats.length === 0,
        unavailableSeats: unavailableSeats,
        message: unavailableSeats.length > 0
          ? `${t('seats')} ${unavailableSeats.join(', ')} ${t('no_longer_available')}`
          : t('all_seats_available')
      };
    } catch (error) {
      console.error('Seat check error:', error);
      return {
        success: false,
        error: error.message,
        message: t('failed_to_check_seat_availability')
      };
    }
  };

  const handlePaymentSuccess = async () => {
    try {
      console.log("✅ Payment successful, confirming with backend...");

      const seatNumbers = selectedSeats.map(seatId => {
        const seat = seats.find(s => s.id === seatId);
        return seat ? seat.seatNumber : parseInt(seatId);
      });

      const scheduleIdToUse = scheduleId || parseInt(busId);

      console.log("🔍 Checking seat availability before confirmation...");
      const seatCheck = await checkSeatAvailability(scheduleIdToUse, seatNumbers);

      if (!seatCheck.success) {
        console.error("❌ Seat conflict detected:", seatCheck.message);
        alert(`❌ ${t('seat_conflict')}!\n\n${seatCheck.message}\n\n${t('please_select_different_seats')}`);
        window.location.reload();
        return;
      }

      console.log("✅ Seats confirmed available:", seatNumbers);

      console.log("📤 Confirming booking with:", {
        payment_intent_id: paymentIntentId,
        schedule_id: scheduleIdToUse,
        seat_numbers: seatNumbers,
        ticket_type: ticketType
      });

      const confirmResponse = await fetch('https://golden-bus-backend.onrender.com/api/confirm-payment/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Token ${token}`
        },
        body: JSON.stringify({
          payment_intent_id: paymentIntentId,
          schedule_id: scheduleIdToUse,
          seat_numbers: seatNumbers,
          ticket_type: ticketType
        })
      });

      console.log("📊 Confirmation response status:", confirmResponse.status);

      const responseText = await confirmResponse.text();
      console.log("📋 Raw server response:", responseText);

      if (!confirmResponse.ok) {
        if (confirmResponse.status === 404) {
          throw new Error(t('confirmation_endpoint_not_found'));
        }
        try {
          const errorData = JSON.parse(responseText);
          throw new Error(errorData.message || errorData.error || `${t('booking_failed')}: ${confirmResponse.status}`);
        } catch (parseError) {
          throw new Error(`${t('booking_failed')}: ${responseText.substring(0, 200)}`);
        }
      }

      const confirmData = JSON.parse(responseText);
      console.log("✅ Booking confirmed:", confirmData);

      if (confirmData.status === 'success') {
        setBookingConfirmation(confirmData);
        setStep(4);
      } else {
        throw new Error(confirmData.message || t('booking_confirmation_failed'));
      }

    } catch (error) {
      console.error('❌ Confirmation error:', error);

      if (error.message.includes('Failed to fetch') ||
        error.message.includes('NetworkError') ||
        error.message.includes('cannot connect')) {
        alert(`${t('network_error')}: ${error.message}\n\n${t('check_django_server_running')}`);
      }
      else if (error.message && error.message.includes('stripe_transaction_id')) {
        alert(`${t('database_error')}: ${t('contact_support_with_reference')} ${paymentIntentId}`);
      }
      else if (error.message && error.message.includes('Maximum 6 tickets')) {
        alert(`❌ ${t('booking_limit')}: ${error.message}`);
        navigate('/bookings');
      }
      else if (error.message && (error.message.includes('Seat') || error.message.includes('already taken') || error.message.includes('already booked') || error.message.includes('Duplicate entry'))) {
        alert(`❌ ${t('seat_conflict')}: ${error.message}\n\n${t('refresh_and_select_different_seats')}`);
        window.location.reload();
      }
      else if (error.message && error.message.includes('unpublished schedule')) {
        alert(`❌ ${t('schedule_error')}: ${error.message}`);
        navigate('/search');
      }
      else {
        alert(`❌ ${t('booking_error')}: ${error.message}`);
      }
    }
  };

  const handlePaymentError = (errorMessage) => {
    alert(`${t('payment_error')}: ${errorMessage}`);
    setShowStripeForm(false);
  };

  const refreshSeats = async () => {
    if (busData && scheduleId) {
      console.log("🔄 Manually refreshing seats...");
      await fetchSeatAvailability(busData.capacity, scheduleId);
    }
  };

  if (!authChecked && isAuthenticated && token) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-golden-500 mx-auto"></div>
          <p className="text-white mt-4">{t('checking_account_status')}...</p>
        </div>
      </div>
    );

  }

  if (loading && !busData) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-golden-500 mx-auto"></div>
          <p className="text-white mt-4">{t('loading_bus_information')}...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center space-x-4 mb-8">
          <button
            onClick={handleBackStep}
            className="flex items-center space-x-2 text-gray-300 hover:text-golden-400 transition-colors group"
          >
            <ArrowLeft className="h-5 w-5 group-hover:scale-110 transition-transform" />
            <span className="font-medium">
              {step === 1 ? t('back_to_search') :
                step === 2 ? t('back_to_seats') :
                  step === 3 ? t('back_to_passenger_info') :
                    t('back')}
            </span>
          </button>
          <h1 className="text-2xl font-bold text-white">{t('book_journey')}</h1>
        </div>

        {busData && (
          <div className="bg-gray-900 rounded-2xl p-6 mb-8 border border-gray-700">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <span className="text-gray-400 text-sm">{t('bus')}</span>
                <p className="text-white font-semibold">{t(busData.busName.toLowerCase().replace(/ /g, '_'), busData.busName)}</p>
                <p className="text-gray-400 text-sm">{busData.busNumber}</p>
              </div>
              <div>
                <span className="text-gray-400 text-sm">{t('route')}</span>
                <p className="text-white font-semibold">
                  {t(busData.route.from.toLowerCase().replace(/ /g, '_'), busData.route.from)} →
                  {t(busData.route.to.toLowerCase().replace(/ /g, '_'), busData.route.to)}
                </p>
                <p className="text-gray-400 text-sm">{busData.route.duration}</p>
              </div>
              <div>
                <span className="text-gray-400 text-sm">{t('date_time')}</span>
                <p className="text-white font-semibold">
                  {formatDate(busData.departureDateTime || date, language)} {t('at')} {formatTime(busData.departureDateTime, language)}
                </p>
              </div>
              <div>
                <span className="text-gray-400 text-sm">{t('passengers')}</span>
                <p className="text-white font-semibold">{passengers}</p>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center space-x-4">
            {[1, 2, 2.5, 3, 4].map((stepNum) => (
              <div key={stepNum} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step >= stepNum ? 'bg-golden-500 text-black' : 'bg-gray-700 text-gray-400'
                  }`}>
                  {step > stepNum ? <CheckCircle className="h-5 w-5" /> :
                    stepNum === 2.5 ? '2.5' : stepNum}
                </div>
                {stepNum < 4 && (
                  <div className={`w-12 h-1 ${step > stepNum ? 'bg-golden-500' : 'bg-gray-700'
                    }`}></div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-700">
          {step === 1 && (
            <div>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold text-white">{t('select_seats')}</h2>
                <button
                  onClick={refreshSeats}
                  disabled={isFetchingSeats}
                  className="flex items-center space-x-2 text-golden-400 hover:text-golden-300 disabled:text-gray-500"
                >
                  <RefreshCw className={`w-4 h-4 ${isFetchingSeats ? 'animate-spin' : ''}`} />
                  <span>{isFetchingSeats ? t('refreshing') + '...' : t('refresh_seats')}</span>
                </button>
              </div>

              {seatDebugInfo && (
                <div className="mb-4 p-3 bg-blue-500/10 border border-blue-500 rounded-lg">
                  <pre className="text-blue-400 text-xs whitespace-pre-wrap">{seatDebugInfo}</pre>
                </div>
              )}

              {seatError && (
                <div className="mb-4 p-3 bg-red-500/10 border border-red-500 rounded-lg">
                  <p className="text-red-400 text-sm">{seatError}</p>
                </div>
              )}

              <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 mb-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-white">{busData?.capacity || 45}</p>
                    <p className="text-gray-400 text-sm">{t('total_seats')}</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-green-400">{availableSeatsCount}</p>
                    <p className="text-gray-400 text-sm">{t('available_now')}</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-red-400">{(busData?.capacity || 45) - (availableSeatsCount || 0)}</p>
                    <p className="text-gray-400 text-sm">{t('already_booked')}</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-golden-500">{passengers}</p>
                    <p className="text-gray-400 text-sm">{t('you_need')}</p>
                  </div>
                </div>
              </div>

              {userTicketsCount > 0 && (
                <div className="bg-yellow-500/10 border border-yellow-500 rounded-lg p-3 mb-6">
                  <p className="text-yellow-400 text-sm">
                    ⚠️ {t('you_already_have')} {userTicketsCount} {t('ticket_s_for_this_schedule')}.
                    {t('you_can_book_up_to')} {6 - userTicketsCount} {t('more_seat_s')}.
                  </p>
                </div>
              )}

              <div className="flex items-center space-x-6 mb-6">
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-green-500 rounded border-2 border-green-700"></div>
                  <span className="text-gray-400 text-sm">{t('available')}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-yellow-500 rounded border-2 border-yellow-700"></div>
                  <span className="text-gray-400 text-sm">{t('selected')}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-red-500 rounded border-2 border-red-700"></div>
                  <span className="text-gray-400 text-sm">{t('occupied')}</span>
                </div>
              </div>

              <div className="bg-gray-800 rounded-xl p-6 mb-6">
                <div className="text-center mb-6">
                  <div className="inline-block bg-blue-600 px-6 py-3 rounded-lg text-white text-sm font-semibold border-2 border-blue-400">
                    🚌 {t('driver_entrance')}
                  </div>
                  <div className="w-32 h-2 bg-yellow-400 mx-auto mt-2 rounded-full"></div>
                </div>

                <div className="max-w-md mx-auto">
                  <div className="flex justify-center mb-4">
                    <div className="w-24 h-3 bg-yellow-500 rounded-full"></div>
                  </div>

                  <div className="space-y-3">
                    {Array.from({ length: Math.ceil(seats.length / 4) }, (_, rowIndex) => {
                      const rowSeats = seats.slice(rowIndex * 4, (rowIndex + 1) * 4);
                      return (
                        <div key={rowIndex} className="flex items-center justify-center space-x-8">
                          <div className="flex space-x-2">
                            {rowSeats.slice(0, 2).map((seat, index) => (
                              <button
                                key={seat.id}
                                onClick={() => handleSeatClick(seat.id)}
                                disabled={!seat.isAvailable}
                                className={getSeatColor(seat)}
                                title={`${t('seat')} ${seat.number} - ${seat.type} - ${seat.isAvailable ? t('available') : t('occupied')}`}
                              >
                                {seat.number}
                                {!seat.isAvailable && (
                                  <div className="absolute top-0 right-0 w-3 h-3 bg-red-700 rounded-full"></div>
                                )}
                              </button>
                            ))}
                          </div>

                          <div className="w-12 h-3 bg-yellow-500 rounded-full"></div>

                          <div className="flex space-x-2">
                            {rowSeats.slice(2, 4).map((seat, index) => (
                              <button
                                key={seat.id}
                                onClick={() => handleSeatClick(seat.id)}
                                disabled={!seat.isAvailable}
                                className={getSeatColor(seat)}
                                title={`${t('seat')} ${seat.number} - ${seat.type} - ${seat.isAvailable ? t('available') : t('occupied')}`}
                              >
                                {seat.number}
                                {!seat.isAvailable && (
                                  <div className="absolute top-0 right-0 w-3 h-3 bg-red-700 rounded-full"></div>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="text-center mt-6">
                    <div className="inline-block bg-gray-700 px-4 py-2 rounded-lg text-white text-sm">
                      🚪 {t('back_door_luggage')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-center">
                <div className="bg-gray-800 rounded-lg p-4 mb-4">
                  <p className="text-gray-300">
                    <span className="text-golden-400 font-semibold">{selectedSeats.length}</span> {t('of')}
                    <span className="text-green-400 font-semibold"> {passengers}</span> {t('seats_selected')}
                  </p>
                  {availableSeatsCount < passengers && (
                    <p className="text-red-400 text-sm mt-1">
                      ⚠️ {t('only')} {availableSeatsCount} {t('seats_available_adjust_selection')}
                    </p>
                  )}
                  {userTicketsCount > 0 && selectedSeats.length > (6 - userTicketsCount) && (
                    <p className="text-red-400 text-sm mt-1">
                      ⚠️ {t('you_can_only_select')} {6 - userTicketsCount} {t('more_seat_s')}
                    </p>
                  )}
                </div>

                <button
                  onClick={handleNextStep}
                  disabled={selectedSeats.length !== passengers}
                  className="bg-golden-600 hover:bg-golden-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-black font-semibold py-3 px-8 rounded-lg transition-colors"
                >
                  {t('continue_to_passenger_info')} →
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-xl font-semibold text-white mb-6">{t('passenger_info')}</h2>

              <div className="mb-8 p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
                <h3 className="text-lg font-semibold text-white mb-4">{t('choose_ticket_type')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setTicketType('non_refundable')}
                    className={`p-4 rounded-lg border-2 transition-all ${ticketType === 'non_refundable'
                      ? 'border-red-500 bg-red-500/10'
                      : 'border-gray-600 hover:border-gray-500 bg-gray-800'
                      }`}
                  >
                    <div className="text-left">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-semibold text-white">{t('non_refundable')}</span>
                        <span className="text-white font-bold">{busData?.price} ETB</span>
                      </div>
                      <p className="text-gray-400 text-sm">
                        {t('standard_price_no_refunds')}
                      </p>
                      <div className="mt-3 flex items-center text-red-400 text-sm">
                        <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                        {t('save_15_cannot_cancel')}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTicketType('refundable')}
                    className={`p-4 rounded-lg border-2 transition-all ${ticketType === 'refundable'
                      ? 'border-green-500 bg-green-500/10'
                      : 'border-gray-600 hover:border-gray-500 bg-gray-800'
                      }`}
                  >
                    <div className="text-left">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-semibold text-white">{t('refundable')}</span>
                        <span className="text-green-400 font-bold">
                          {Math.round(busData?.price * 1.15)} ETB
                        </span>
                      </div>
                      <p className="text-gray-400 text-sm">
                        {t('get_money_back_if_plans_change')}
                      </p>
                      <div className="mt-3 flex items-center text-green-400 text-sm">
                        <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        {t('plus_15_refund_policy')}
                      </div>
                    </div>
                  </button>
                </div>

                <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500 rounded-lg">
                  <p className="text-blue-400 text-sm">
                    💡 <strong>{t('refund_policy')}:</strong> {t('refundable_tickets_get_80_back')}
                  </p>
                  <p className="text-blue-400 text-xs mt-1">
                    📅 <strong>{t('holiday_policy')}:</strong> {t('holiday_policy_description')}
                  </p>
                </div>
              </div>

              <div className="max-w-md mx-auto space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    {t('passenger')} *
                  </label>
                  <div className={`w-full border rounded-lg px-4 py-3 text-white ${idVerification.isVerified
                    ? 'bg-green-500/10 border-green-500'
                    : 'bg-gray-800 border-gray-700'
                    }`}>
                    <div className="flex items-center justify-between">
                      <span className="font-medium">
                        {user?.fullName || (user?.first_name + ' ' + user?.last_name).trim() || user?.email}
                      </span>
                      {idVerification.isVerified ? (
                        <span className="flex items-center text-green-400 text-sm">
                          ✓ Verified ID
                        </span>
                      ) : (
                        <span className="text-yellow-400 text-sm">ID Verification Required →</span>
                      )}
                    </div>
                    <p className="text-gray-400 text-xs mt-2">
                      {idVerification.isVerified
                        ? 'All tickets will be issued under your verified name'
                        : 'You must verify your ID in the next step. All tickets will be issued under your name.'}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    {t('email')} *
                  </label>
                  <input
                    type="email"
                    value={passengerInfo.email}
                    onChange={(e) => setPassengerInfo({ ...passengerInfo, email: e.target.value })}
                    className="w-full bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-golden-500"
                    placeholder={t('enter_your_email')}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    {t('phone_number')} *
                  </label>
                  <div className="flex space-x-2">
                    <div className="w-2/5">
                      <select
                        value={passengerInfo.countryCode || '+251'}
                        onChange={(e) => setPassengerInfo({ ...passengerInfo, countryCode: e.target.value })}
                        className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-3 text-white focus:outline-none focus:border-golden-500 appearance-none cursor-pointer"
                      >
                        <option value="+251">🇪🇹 {t('ethiopia')} +251</option>
                        <option value="+1">🇺🇸 USA +1</option>
                        <option value="+44">🇬🇧 UK +44</option>
                        <option value="+91">🇮🇳 {t('india')} +91</option>
                        <option value="+86">🇨🇳 {t('china')} +86</option>
                        <option value="+81">🇯🇵 {t('japan')} +81</option>
                        <option value="+49">🇩🇪 {t('germany')} +49</option>
                        <option value="+33">🇫🇷 {t('france')} +33</option>
                        <option value="+39">🇮🇹 {t('italy')} +39</option>
                        <option value="+34">🇪🇸 {t('spain')} +34</option>
                        <option value="+7">🇷🇺 {t('russia')} +7</option>
                        <option value="+55">🇧🇷 {t('brazil')} +55</option>
                        <option value="+52">🇲🇽 {t('mexico')} +52</option>
                        <option value="+61">🇦🇺 {t('australia')} +61</option>
                        <option value="+64">🇳🇿 {t('new_zealand')} +64</option>
                        <option value="+82">🇰🇷 {t('south_korea')} +82</option>
                        <option value="+65">🇸🇬 {t('singapore')} +65</option>
                        <option value="+60">🇲🇾 {t('malaysia')} +60</option>
                        <option value="+62">🇮🇩 {t('indonesia')} +62</option>
                        <option value="+63">🇵🇭 {t('philippines')} +63</option>
                        <option value="+66">🇹🇭 {t('thailand')} +66</option>
                        <option value="+84">🇻🇳 {t('vietnam')} +84</option>
                        <option value="+90">🇹🇷 {t('turkey')} +90</option>
                        <option value="+20">🇪🇬 {t('egypt')} +20</option>
                        <option value="+27">🇿🇦 {t('south_africa')} +27</option>
                        <option value="+234">🇳🇬 {t('nigeria')} +234</option>
                        <option value="+254">🇰🇪 {t('kenya')} +254</option>
                        <option value="+255">🇹🇿 {t('tanzania')} +255</option>
                        <option value="+256">🇺🇬 {t('uganda')} +256</option>
                        <option value="+971">🇦🇪 {t('uae')} +971</option>
                        <option value="+966">🇸🇦 {t('saudi_arabia')} +966</option>
                        <option value="+974">🇶🇦 {t('qatar')} +974</option>
                        <option value="+965">🇰🇼 {t('kuwait')} +965</option>
                        <option value="+973">🇧🇭 {t('bahrain')} +973</option>
                        <option value="+968">🇴🇲 {t('oman')} +968</option>
                      </select>
                    </div>

                    <div className="flex-1">
                      <input
                        type="tel"
                        value={passengerInfo.phone}
                        onChange={(e) => setPassengerInfo({ ...passengerInfo, phone: e.target.value })}
                        className="w-full bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-golden-500"
                        placeholder="9XX XXX XXX"
                        pattern="[0-9\s\-]+"
                        title={t('enter_numbers_spaces_hyphens')}
                      />
                    </div>
                  </div>
                  {passengerInfo.phone && (
                    <p className="text-xs text-golden-400 mt-1">
                      📞 {t('full_number')}: {passengerInfo.countryCode || '+251'} {passengerInfo.phone}
                    </p>
                  )}
                </div>

                <div className="flex justify-center pt-4">
                  <button
                    onClick={handleNextStep}
                    className="bg-golden-600 hover:bg-golden-700 text-black font-semibold py-3 px-8 rounded-lg transition-colors"
                  >
                    {t('continue_to_payment')} →
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 2.5 && (
            <div className="max-w-2xl mx-auto">
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-white mb-3">{t('identity_verification')}</h2>
                <p className="text-gray-300 mb-2">{t('id_verification_required_for_booking')}</p>
                <p className="text-gray-400 text-sm">{t('id_info_encrypted_secure')}</p>
              </div>

              <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                {/* ID Type Selection */}
                <div className="mb-8">
                  <div className="mb-4">
                    <h3 className="text-lg font-semibold text-white">
                      {t('select_id_type')} <span className="text-red-500">*</span>
                    </h3>
                    <p className="text-gray-400 text-sm mt-1">Select the type of ID you want to verify</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { type: 'national_id', label: t('national_id') },
                      { type: 'passport', label: t('passport') },
                      { type: 'driver_license', label: t('drivers_license') }
                    ].map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => setIdVerification(prev => ({
                          ...prev,
                          idType: item.type,
                          fanNumber: '',
                          finNumber: '',
                          idNumber: '',
                          idDocument: null,
                          idFrontImage: null,
                          idBackImage: null
                        }))}
                        className={`p-4 rounded-lg border-2 transition-all ${idVerification.idType === item.type
                          ? 'border-blue-500 bg-blue-500/10'
                          : 'border-gray-700 bg-gray-900 hover:border-gray-600'
                          }`}
                      >
                        <div className="text-center">
                          <span className={`font-medium ${idVerification.idType === item.type ? 'text-white' : 'text-gray-300'}`}>
                            {item.label}
                          </span>
                          {idVerification.idType === item.type && (
                            <div className="mt-2 text-blue-400 text-sm">Selected</div>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* ID Number Input - Different for each ID type */}
                <div className="mb-8">
                  <div className="mb-4">
                    <h3 className="text-lg font-semibold text-white">
                      {idVerification.idType === 'national_id' ? t('national_id_details') : t('id_number')}
                      <span className="text-red-500">*</span>
                    </h3>
                    <p className="text-gray-400 text-sm mt-1">
                      Enter your ID information exactly as it appears on your document
                    </p>
                  </div>

                  {/* National ID - FAN & FIN Fields */}
                  {idVerification.idType === 'national_id' && (
                    <div className="space-y-6">
                      {/* FAN Number Field */}
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          FAN Number (16 digits) <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={idVerification.fanNumber || ''}
                          onChange={(e) => {
                            const value = e.target.value.replace(/[^\d]/g, '');
                            let formatted = '';
                            for (let i = 0; i < value.length; i++) {
                              if (i > 0 && i % 4 === 0) formatted += '-';
                              formatted += value[i];
                            }
                            setIdVerification(prev => ({ ...prev, fanNumber: formatted }));
                            if (fieldErrors.fanNumber) {
                              setFieldErrors(prev => ({ ...prev, fanNumber: '' }));
                            }
                          }}
                          maxLength={19}
                          className={`w-full bg-gray-900 border-2 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-1 transition-all placeholder-gray-500 font-mono ${fieldErrors.fanNumber
                            ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                            : 'border-gray-700 focus:border-blue-500 focus:ring-blue-500'
                            }`}
                          placeholder="1234-5678-9012-3456"
                        />
                        {fieldErrors.fanNumber ? (
                          <p className="text-red-400 text-sm mt-2">{fieldErrors.fanNumber}</p>
                        ) : (
                          <p className="text-gray-400 text-xs mt-2">FAN (Family Access Number) - Enter 16 digits from your National ID</p>
                        )}
                        <div className="text-right text-gray-400 text-xs mt-1">
                          {idVerification.fanNumber?.replace(/[^0-9]/g, '').length || 0}/16 digits
                        </div>
                      </div>

                      {/* FIN Number Field */}
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          FIN Number (12 digits) <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={idVerification.finNumber || ''}
                          onChange={(e) => {
                            const value = e.target.value.replace(/[^\d]/g, '');
                            let formatted = '';
                            for (let i = 0; i < value.length; i++) {
                              if (i > 0 && i % 4 === 0) formatted += '-';
                              formatted += value[i];
                            }
                            setIdVerification(prev => ({ ...prev, finNumber: formatted }));
                            if (fieldErrors.finNumber) {
                              setFieldErrors(prev => ({ ...prev, finNumber: '' }));
                            }
                          }}
                          maxLength={14}
                          className={`w-full bg-gray-900 border-2 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-1 transition-all placeholder-gray-500 font-mono ${fieldErrors.finNumber
                            ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                            : 'border-gray-700 focus:border-blue-500 focus:ring-blue-500'
                            }`}
                          placeholder="1234-5678-9012"
                        />
                        {fieldErrors.finNumber ? (
                          <p className="text-red-400 text-sm mt-2">{fieldErrors.finNumber}</p>
                        ) : (
                          <p className="text-gray-400 text-xs mt-2">FIN (File Identification Number) - Enter 12 digits from your National ID</p>
                        )}
                        <div className="text-right text-gray-400 text-xs mt-1">
                          {idVerification.finNumber?.replace(/[^0-9]/g, '').length || 0}/12 digits
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Passport Number Field */}
                  {idVerification.idType === 'passport' && (
                    <div>
                      <div className="relative">
                        <input
                          type="text"
                          value={idVerification.idNumber || ''}
                          onChange={(e) => {
                            const value = e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                            let formatted = '';
                            for (let i = 0; i < value.length; i++) {
                              if (i === 2) formatted += ' ';
                              formatted += value[i];
                            }
                            setIdVerification(prev => ({ ...prev, idNumber: formatted }));
                          }}
                          maxLength={10}
                          className="w-full bg-gray-900 border-2 border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder-gray-500 font-mono"
                          placeholder="ET 1234567"
                        />
                      </div>
                      <p className="text-gray-400 text-xs mt-2">Ethiopian passport format: 2 letters followed by 7 digits (e.g., ET1234567)</p>
                      <div className="text-right text-gray-400 text-xs mt-1">
                        {idVerification.idNumber?.replace(/[^A-Z0-9]/g, '').length || 0}/9 characters
                      </div>
                    </div>
                  )}

                  {/* Driver's License Number Field */}
                  {idVerification.idType === 'driver_license' && (
                    <div>
                      <div className="relative">
                        <input
                          type="text"
                          value={idVerification.idNumber || ''}
                          onChange={(e) => {
                            const value = e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                            setIdVerification(prev => ({ ...prev, idNumber: value }));
                          }}
                          maxLength={15}
                          className="w-full bg-gray-900 border-2 border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder-gray-500 font-mono"
                          placeholder="Enter license number"
                        />
                      </div>
                      <p className="text-gray-400 text-xs mt-2">Driver's license number: 5-15 alphanumeric characters</p>
                      <div className="text-right text-gray-400 text-xs mt-1">
                        {idVerification.idNumber?.length || 0}/15 characters
                      </div>
                    </div>
                  )}
                </div>

                {/* File Upload Section */}
                <div className="mb-8">
                  <div className="mb-4">
                    <h3 className="text-lg font-semibold text-white">
                      {idVerification.idType === 'national_id' ?
                        'Upload National ID (Front & Back)' :
                        'Upload ID Document'}
                      <span className="text-red-500">*</span>
                    </h3>
                    <p className="text-gray-400 text-sm mt-1">
                      Upload clear images of your ID document
                    </p>
                  </div>

                  {idVerification.idType === 'national_id' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Front Side Upload */}
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          Front Side <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf,.heic"
                            onChange={(e) => {
                              const file = e.target.files[0];
                              if (file) {
                                setIdVerification(prev => ({ ...prev, idFrontImage: file }));
                              }
                            }}
                            className="w-full"
                          />
                        </div>
                        {idVerification.idFrontImage && (
                          <p className="text-green-400 text-sm mt-1">Selected: {idVerification.idFrontImage.name}</p>
                        )}
                      </div>

                      {/* Back Side Upload */}
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          Back Side <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf,.heic"
                            onChange={(e) => {
                              const file = e.target.files[0];
                              if (file) {
                                setIdVerification(prev => ({ ...prev, idBackImage: file }));
                              }
                            }}
                            className="w-full"
                          />
                        </div>
                        {idVerification.idBackImage && (
                          <p className="text-green-400 text-sm mt-1">Selected: {idVerification.idBackImage.name}</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        {idVerification.idType === 'passport' ? 'Passport Document' : "Driver's License Document"}
                        <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.pdf,.heic"
                          onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) {
                              setIdVerification(prev => ({ ...prev, idDocument: file }));
                            }
                          }}
                          className="w-full"
                        />
                      </div>
                      {idVerification.idDocument && (
                        <p className="text-green-400 text-sm mt-1">Selected: {idVerification.idDocument.name}</p>
                      )}
                    </div>
                  )}

                  <div className="mt-4 p-3 bg-gray-900 border border-gray-700 rounded-lg">
                    <p className="text-gray-400 text-sm font-medium">Supported formats:</p>
                    <div className="flex items-center space-x-2 mt-2">
                      <span className="px-2 py-1 bg-gray-800 rounded text-xs text-gray-300">PDF</span>
                      <span className="px-2 py-1 bg-gray-800 rounded text-xs text-gray-300">JPG</span>
                      <span className="px-2 py-1 bg-gray-800 rounded text-xs text-gray-300">PNG</span>
                      <span className="px-2 py-1 bg-gray-800 rounded text-xs text-gray-300">HEIC</span>
                      <span className="text-red-400 text-xs font-medium ml-auto">Max 5MB</span>
                    </div>
                  </div>
                </div>

                {/* Terms and Conditions */}
                <div className="mb-8 p-4 bg-gray-900 border border-gray-700 rounded-lg">
                  <div className="flex items-start space-x-3">
                    <input
                      type="checkbox"
                      id="idTerms"
                      checked={idVerification.isVerified}
                      onChange={(e) => setIdVerification(prev => ({ ...prev, isVerified: e.target.checked }))}
                      className="mt-1"
                    />
                    <div>
                      <label htmlFor="idTerms" className="text-white font-medium cursor-pointer">
                        I verify that the ID information provided is accurate and belongs to me
                        <span className="text-red-500">*</span>
                      </label>
                      <p className="text-gray-400 text-sm mt-1">
                        Providing false information may result in booking cancellation without refund
                      </p>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row justify-between space-y-4 sm:space-y-0 sm:space-x-4">
                  <button
                    onClick={() => setStep(2)}
                    className="px-6 py-3 border-2 border-gray-700 text-gray-300 hover:text-white hover:border-gray-600 rounded-lg transition-all duration-300 hover:bg-gray-800"
                  >
                    Back to Passenger Info
                  </button>

                  <button
                    onClick={() => {
                      const idValidation = validateIdVerification();
                      if (idValidation) {
                        alert(idValidation);
                        return;
                      }
                      uploadIdDocument().then((success) => {
                        if (success) {
                          setStep(3);
                        }
                      });
                    }}
                    className="px-8 py-3 bg-golden-600 hover:bg-golden-700 text-black font-semibold rounded-lg transition-all duration-300"
                  >
                    Continue to Payment
                  </button>
                </div>
              </div>

              {/* Security Notice */}
              <div className="mt-6 text-center">
                <p className="text-gray-400 text-sm">
                  SSL Secured • End-to-end encryption • Data protected
                </p>
              </div>
            </div>
          )}
          {step === 3 && (
            <div className="relative">
              <h2 className="text-xl font-semibold text-white mb-6">{t('payment')}</h2>

              {/* ID Verification Status Banner */}
              {!idVerification.isVerified && (
                <div className="mb-6 p-4 bg-red-500/10 border border-red-500 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                      <span className="text-red-400">❌</span>
                    </div>
                    <div>
                      <p className="text-red-400 font-semibold">ID Verification Required</p>
                      <p className="text-red-300 text-sm">You must complete ID verification before payment</p>
                      <button
                        onClick={() => setStep(2.5)}
                        className="mt-2 text-sm text-white underline hover:text-golden-400"
                      >
                        Complete ID Verification Now →
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Payment form - DISABLED if ID not verified */}
              <div className={!idVerification.isVerified ? 'opacity-50 pointer-events-none' : ''}>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div>
                    <h3 className="text-lg font-semibold text-white mb-4">{t('payment_method')}</h3>

                    <div className="bg-blue-500/10 border border-blue-500 rounded-lg p-4 mb-4">
                      <p className="text-blue-400 text-sm">
                        💰 {t('total_amount')}: {totalPrice} ETB ≈ ${(totalPrice * 0.0065).toFixed(2)} USD
                      </p>
                      <p className="text-blue-400 text-xs mt-1">
                        {t('exchange_rate')}: 1 ETB = $0.0065 USD
                      </p>
                      <p className="text-blue-400 text-xs mt-1">
                        {t('ticket_type')}: <span className={ticketType === 'refundable' ? 'text-green-400' : 'text-red-400'}>
                          {ticketType === 'refundable' ? t('refundable_plus_15') : t('non_refundable')}
                        </span>
                      </p>
                    </div>

                    {idVerification.isVerified && (
                      <div className="p-3 bg-green-500/10 border border-green-500 rounded-lg mb-4">
                        <div className="flex items-center space-x-2">
                          <CheckCircle className="h-5 w-5 text-green-400" />
                          <p className="text-green-400 text-sm">
                            ✅ ID Verified - Ready for payment
                          </p>
                        </div>
                      </div>
                    )}

                    {!showStripeForm ? (
                      <div className="space-y-3">
                        <label className="flex items-center p-4 bg-gray-800 rounded-lg border-2 border-gray-700 hover:border-golden-500 cursor-pointer transition-all">
                          <input
                            type="radio"
                            name="payment"
                            value="stripe"
                            checked={paymentMethod === 'stripe'}
                            onChange={(e) => setPaymentMethod(e.target.value)}
                            className="mr-3"
                          />
                          <CreditCard className="h-5 w-5 text-golden-500 mr-2" />
                          <span className="text-white">{t('credit_debit_card_stripe')}</span>
                        </label>
                      </div>
                    ) : (
                      <div>
                        <div className="mb-4">
                          <button
                            onClick={() => {
                              setShowStripeForm(false);
                              setPaymentIntentId(null);
                              setClientSecret(null);
                            }}
                            className="text-gray-400 hover:text-white transition-colors flex items-center"
                          >
                            <ArrowLeft className="h-4 w-4 mr-1" />
                            {t('back_to_payment_methods')}
                          </button>
                        </div>

                        <StripePaymentWrapper
                          clientSecret={clientSecret}
                          onSuccess={handlePaymentSuccess}
                          onError={handlePaymentError}
                        />
                      </div>
                    )}

                    {!showStripeForm && (
                      <div className="mt-6">
                        <button
                          onClick={() => {
                            // Check ID verification before payment
                            if (!idVerification.isVerified) {
                              alert(t('id_verification_required_before_payment'));
                              return;
                            }
                            handlePayment();
                          }}
                          disabled={loading || !idVerification.isVerified}
                          className="w-full bg-golden-600 hover:bg-golden-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-black font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center"
                        >
                          {loading ? (
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-black"></div>
                          ) : (
                            `${t('pay')} ${totalPrice} ETB`
                          )}
                        </button>

                        {/* Warning if trying to pay without verification */}
                        {!idVerification.isVerified && (
                          <p className="text-red-400 text-sm mt-2 text-center">
                            ❌ Complete ID verification first
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-white mb-4">{t('booking_summary')}</h3>
                    <div className="bg-gray-800 rounded-lg p-4 space-y-3">
                      <div className="flex justify-between">
                        <span className="text-gray-400">{t('route')}</span>
                        <span className="text-white">{busData?.route.from || from} → {busData?.route.to || to}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">{t('date')}</span>
                        <span className="text-white">{date}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">{t('time')}</span>
                        <span className="text-white">{busData?.departureTime}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">{t('seats')}</span>
                        <span className="text-white">
                          {selectedSeats.map(id => {
                            const seat = seats.find(s => s.id === id);
                            return seat ? seat.number : id;
                          }).join(', ')}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">{t('ticket_type')}</span>
                        <span className={`font-semibold ${ticketType === 'refundable' ? 'text-green-500' : 'text-red-500'}`}>
                          {ticketType === 'refundable' ? t('refundable') : t('non_refundable')}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">{t('price_per_seat')}</span>
                        <span className="text-white">{busData?.price} ETB</span>
                      </div>
                      <div className="border-t border-gray-700 pt-3">
                        <div className="flex justify-between">
                          <span className="text-gray-400">{t('id_verification')}</span>
                          <span className={`font-semibold ${idVerification.isVerified ? 'text-green-500' : 'text-red-500'}`}>
                            {idVerification.isVerified ?
                              t('verified') + ' ✓' :
                              t('pending_verification')}
                          </span>
                        </div>
                        <div className="flex justify-between font-semibold">
                          <span className="text-white">{t('total')}</span>
                          <span className="text-golden-500">{totalPrice} ETB</span>
                        </div>
                        <div className="flex justify-between text-sm text-blue-400 mt-1">
                          <span>{t('amount_in_usd')}:</span>
                          <span>${(totalPrice * 0.0065).toFixed(2)} USD</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Overlay when ID not verified */}
              {!idVerification.isVerified && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/70 rounded-xl z-10">
                  <div className="bg-gray-800 p-6 rounded-lg border border-red-500 max-w-md mx-4">
                    <div className="flex items-center space-x-3 mb-4">
                      <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center">
                        <span className="text-red-400 text-2xl">❌</span>
                      </div>
                      <div>
                        <h3 className="text-white font-semibold text-lg">ID Verification Required</h3>
                        <p className="text-gray-300 text-sm mt-1">You must verify your ID before making payment</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <button
                        onClick={() => setStep(2.5)}
                        className="w-full bg-golden-600 hover:bg-golden-700 text-black font-semibold py-3 rounded-lg transition-colors"
                      >
                        Go to ID Verification
                      </button>
                      <button
                        onClick={() => setStep(2)}
                        className="w-full bg-gray-700 hover:bg-gray-600 text-white font-semibold py-3 rounded-lg transition-colors"
                      >
                        Back to Passenger Info
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 4 && bookingConfirmation && (
            <div className="text-center py-8">
              <CheckCircle className="h-16 w-16 text-golden-500 mx-auto mb-6" />
              <h2 className="text-2xl font-semibold text-white mb-4">{t('booking_confirmed')}!</h2>
              <p className="text-gray-300 mb-6">
                {t('booking_success_confirmation_email')}
              </p>

              <div className="bg-gray-800 rounded-lg p-6 max-w-md mx-auto mb-6">
                <div className="space-y-4 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">{t('booking_id')}</span>
                    <span className="text-white font-mono text-lg font-bold">
                      {bookingConfirmation?.booking?.booking_reference ||
                        bookingConfirmation?.booking_reference ||
                        `GB${Date.now().toString().slice(-6)}`}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('ticket_type')}</span>
                    <span className={`font-semibold ${ticketType === 'refundable' ? 'text-green-500' : 'text-red-500'}`}>
                      {ticketType === 'refundable' ? t('refundable_plus_15') : t('non_refundable')}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('route')}</span>
                    <span className="text-white font-semibold">
                      {bookingConfirmation?.route ||
                        bookingConfirmation?.booking_details?.route ||
                        `${from} → ${to}`}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('travel_date')}</span>
                    <span className="text-white">
                      {bookingConfirmation?.travel_date ?
                        new Date(bookingConfirmation.travel_date).toLocaleDateString() :
                        bookingConfirmation?.booking_details?.travel_date ?
                          new Date(bookingConfirmation.booking_details.travel_date).toLocaleDateString() :
                          date || busData?.scheduleDate}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('departure_time')}</span>
                    <span className="text-white">
                      {bookingConfirmation?.departure_time ?
                        formatTimeFromDateTime(bookingConfirmation.departure_time) :
                        bookingConfirmation?.booking_details?.departure_time ?
                          formatTimeFromDateTime(bookingConfirmation.booking_details.departure_time) :
                          busData?.departureTime}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('bus')}</span>
                    <span className="text-white">
                      {bookingConfirmation?.booking_details?.bus_number || busData?.busNumber}
                      ({bookingConfirmation?.booking_details?.bus_type || busData?.busName})
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('seats')}</span>
                    <span className="text-white font-semibold">
                      {bookingConfirmation?.tickets ?
                        bookingConfirmation.tickets.map(ticket => ticket.seat_display).join(', ') :
                        selectedSeats.map(id => {
                          const seat = seats.find(s => s.id === id);
                          return seat ? seat.number : id;
                        }).join(', ')}
                    </span>
                  </div>

                  <div className="border-t border-gray-700 pt-3 mt-3">
                    <div className="flex justify-between font-semibold">
                      <span className="text-white">{t('total_paid')}</span>
                      <span className="text-golden-500">
                        {bookingConfirmation?.amount_paid_etb || totalPrice} ETB
                      </span>
                    </div>
                    <div className="flex justify-between text-sm text-blue-400 mt-1">
                      <span>{t('equivalent_in_usd')}:</span>
                      <span>${(bookingConfirmation?.amount_paid_usd || (totalPrice * 0.0065)).toFixed(2)} USD</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-center space-x-4">
                <button
                  onClick={() => navigate('/bookings')}
                  className="bg-golden-600 hover:bg-golden-700 text-black font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                  {t('view_my_bookings')}
                </button>
                <button
                  onClick={() => navigate('/search')}
                  className="bg-gray-600 hover:bg-gray-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                  {t('book_another_trip')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Booking;