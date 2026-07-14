import React, { useState, useEffect } from 'react';
import { Calendar, MapPin, Clock, Users, AlertCircle, CheckCircle, XCircle, Download, Eye, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTranslation } from '../utils/TranslationContext';

const MyBookings = () => {
  const { user, token } = useAuth();
  const { t } = useTranslation();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('upcoming');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [refundOptions, setRefundOptions] = useState([]);
  const [selectedReason, setSelectedReason] = useState('');
  const [refundLoading, setRefundLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [refundSuccessData, setRefundSuccessData] = useState(null);
  const [medicalCertificate, setMedicalCertificate] = useState(null);
  const [idProofFront, setIdProofFront] = useState(null);
  const [idProofBack, setIdProofBack] = useState(null);
  const [idProofType, setIdProofType] = useState('');

  useEffect(() => {
    const fetchBookings = async () => {
      try {
        setLoading(true);

        // Check if user is logged in
        const isLoggedIn = user && token;

        if (!isLoggedIn) {
          console.log("⚠️ User not logged in - showing empty bookings");
          setBookings([]);
          setLoading(false);
          return;
        }

        console.log("🔍 Fetching bookings with token:", token.substring(0, 10) + '...');

        const response = await fetch('https://golden-bus-backend.onrender.com/api/my-bookings/', {
          headers: {
            'Authorization': `Token ${token}`,
            'Content-Type': 'application/json'
          }
        });

        console.log("📊 Response status:", response.status);

        if (response.ok) {
          const data = await response.json();
          console.log("✅ Fetched bookings data:", data);

          if (data.success === true) {
            // Transform API data to match component structure
            const transformedBookings = data.bookings.map(booking => {
              console.log("🔍 Raw booking data from API:", booking);
              console.log("🔍 Full booking keys:", Object.keys(booking));
              console.log("🔍 refund_request value:", booking.refund_request);
              
              // Calculate refunded amount based on actual refund data
              let refundedAmount = 0;
              let refundedPercentage = 0;
              let refundReason = null;
              let expectedPercentage = 0;
              
              if (booking.refund_request) {
                console.log("📋 Refund request data:", booking.refund_request);
                
                // Get the actual refunded amount from API
                if (booking.refund_request.refund_amount) {
                  refundedAmount = parseFloat(booking.refund_request.refund_amount);
                  if (booking.price && booking.price > 0) {
                    refundedPercentage = Math.round((refundedAmount / booking.price) * 100);
                  }
                } else if (booking.refund_request.refund_percentage) {
                  refundedPercentage = booking.refund_request.refund_percentage;
                  refundedAmount = booking.price ? (booking.price * refundedPercentage / 100) : 0;
                }
                
                // Get refund reason
                refundReason = booking.refund_request.reason;
                
                // Set expected percentage based on reason
                if (refundReason === 'medical') {
                  expectedPercentage = 80; // Medical gets 80%
                } else if (refundReason === 'change_of_plans' || 
                          refundReason === 'schedule_conflict' || 
                          refundReason === 'other') {
                  expectedPercentage = 70; // Other reasons get 70%
                } else if (refundReason === 'company_cancelled') {
                  expectedPercentage = 100; // Company cancellation gets 100%
                }
                
                console.log("📊 Refund calculation:", {
                  price: booking.price,
                  refundAmount: refundedAmount,
                  refundPercentage: refundedPercentage,
                  reason: refundReason,
                  expectedPercentage: expectedPercentage
                });
              }

              return {
                id: booking.schedule_id?.toString() || booking.id?.toString(),
                ticket_id: booking.ticket_id,
                bookingCode:
                  booking.booking_reference ||
                  `GB${booking.ticket_id?.toString().padStart(6, "0")}`,
                route: booking.route || { from: booking.from, to: booking.to },
                date: booking.departure_time ? new Date(booking.departure_time).toLocaleDateString() : 'N/A',
                time: booking.departure_time ? new Date(new Date(booking.departure_time).getTime() + 3 * 60 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A',
                seats: booking.seat_display ? [booking.seat_display] : ['N/A'],
                status: booking.status?.toLowerCase() || "confirmed",
                paymentStatus: booking.payment_status?.toLowerCase() || "paid",
                busName: booking.bus_name || "Bus",
                busNumber: booking.bus_number || "N/A",
                totalAmount: booking.price || 0,
                passengers: booking.passengers || 1,
                scheduleId: booking.schedule_id,
                bookingDate: booking.booking_date || booking.created_at,
                tickets: booking.tickets || [],
                refund_request: booking.refund_request,
                departureTime:
                  booking.date && booking.time
                    ? `${booking.date}T${booking.time}`
                    : null,
                // Refund data
                refundedAmount: refundedAmount,
                refundedPercentage: refundedPercentage,
                refundStatus: booking.refund_request?.refund_status || null,
                refundRequestId: booking.refund_request?.id || null,
                refundReason: refundReason,
                expectedRefundPercentage: expectedPercentage,
                expectedRefundAmount: booking.price ? (booking.price * expectedPercentage / 100) : 0,
                notes: booking.refund_request?.notes || '',
              };
            });

            console.log("📋 Transformed bookings:", transformedBookings);
            setBookings(transformedBookings);
          }
          else {
            console.error("❌ API returned error:", data.message);
            setBookings([]);
          }
        } else {
          console.error("❌ Failed to fetch bookings:", response.status, response.statusText);
          const errorText = await response.text();
          console.error("Error response:", errorText);
          setBookings([]);
        }
      } catch (error) {
        console.error("❌ Error fetching bookings:", error);
        setBookings([]);
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, [user, token]);

  const handleCancelBooking = async (bookingId) => {
    if (!user || !token) {
      alert(t('please_login_to_cancel'));
      return;
    }

    if (window.confirm(t('confirm_cancel_booking'))) {
      try {
        const response = await fetch(`https://golden-bus-backend.onrender.com/api/cancel-booking/${bookingId}/`, {
          method: 'POST',
          headers: {
            'Authorization': `Token ${token}`,
            'Content-Type': 'application/json'
          }
        });

        const data = await response.json();

        if (response.ok) {
          alert(t('booking_cancelled_success'));
          await refreshBookings();
        } else {
          alert(`${t('failed_cancel_booking')}: ${data.message}`);
        }
      } catch (error) {
        console.error('Error cancelling booking:', error);
        alert(t('error_cancelling_booking'));
      }
    }
  };

  const getDepartureStatus = (booking) => {
    if (!booking.departureTime) return 'unknown';

    const departureDate = new Date(booking.departureTime);
    const now = new Date();

    if (departureTime < now) {
      return 'departed';
    } else {
      const hoursUntilDeparture = (departureDate - now) / (1000 * 60 * 60);
      if (hoursUntilDeparture < 6) {
        return 'departing-soon';
      } else {
        return 'future';
      }
    }
  };

  const hasRefundRequest = (booking) => {
    return booking.refundStatus && 
           ['pending', 'requested', 'approved', 'rejected', 'processed'].includes(booking.refundStatus);
  };

  const getRefundDetails = (booking) => {
    if (!booking.refund_request && !booking.refundStatus) return null;

    // Determine expected percentage based on reason
    let expectedPercentage = booking.expectedRefundPercentage || 0;
    if (!expectedPercentage && booking.refundReason) {
      if (booking.refundReason === 'medical') {
        expectedPercentage = 80;
      } else if (booking.refundReason === 'change_of_plans' || 
                booking.refundReason === 'schedule_conflict' || 
                booking.refundReason === 'other') {
        expectedPercentage = 70;
      } else if (booking.refundReason === 'company_cancelled') {
        expectedPercentage = 100;
      }
    }

    // Calculate expected amount if not already calculated
    const expectedAmount = booking.expectedRefundAmount || 
                          (booking.totalAmount ? (booking.totalAmount * expectedPercentage / 100) : 0);

    // Determine reason display text
    let reasonDisplay = '';
    if (booking.refundReason === 'medical') {
      reasonDisplay = t('medical_reason');
    } else if (booking.refundReason === 'change_of_plans') {
      reasonDisplay = t('change_of_plans');
    } else if (booking.refundReason === 'schedule_conflict') {
      reasonDisplay = t('schedule_conflict');
    } else if (booking.refundReason === 'company_cancelled') {
      reasonDisplay = t('company_cancelled');
    } else if (booking.refundReason === 'other') {
      reasonDisplay = t('other_reason');
    }

    return {
      status: booking.refundStatus || booking.refund_request?.refund_status || 'pending',
      amount: booking.refundedAmount || 
             (booking.refund_request?.refund_amount ? parseFloat(booking.refund_request.refund_amount) : 0),
      ticketId: booking.ticket_id,
      seat: booking.seats?.[0] || 'N/A',
      percentage: booking.refundedPercentage || booking.refund_request?.refund_percentage || 0,
      requestId: booking.refundRequestId || booking.refund_request?.id,
      processedDate: booking.refund_request?.processed_date,
      notes: booking.refund_request?.notes || booking.notes || '',
      isFullyRefunded: booking.refundedPercentage >= 100,
      reason: booking.refundReason,
      reasonDisplay: reasonDisplay,
      expectedPercentage: expectedPercentage,
      expectedAmount: expectedAmount,
      // Medical refunds show 80%, others show 70%
      isMedical: booking.refundReason === 'medical',
      isCompanyCancelled: booking.refundReason === 'company_cancelled'
    };
  };

  const handleRequestRefund = async (booking) => {
    if (!user || !token) {
      alert(t('please_login_to_request_refund'));
      return;
    }

    console.log("🔍 Checking refund options for booking:", booking);

    if (!booking.tickets || booking.tickets.length === 0) {
      alert(t('no_tickets_found'));
      return;
    }

    if (booking.departureTime) {
      const departureDate = new Date(booking.departureTime);
      const now = new Date();

      if (departureDate < now) {
        alert(t('cannot_refund_departed'));
        return;
      }
    }

    const firstTicket = booking.tickets[0];
    setSelectedTicket(firstTicket);

    try {
      console.log(`📡 Fetching refund options for ticket ${firstTicket.id}...`);

      const response = await fetch(`https://golden-bus-backend.onrender.com/api/tickets/${firstTicket.id}/refund-options/`, {
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        console.log("✅ Refund options received:", data);

        if (data.status === 'success' && data.eligible) {
          const filteredOptions = (data.options || []).filter(
            option => option.reason_code !== 'company_cancelled'
          );
          setRefundOptions(filteredOptions);

          if (filteredOptions.length > 0) {
            setSelectedReason(filteredOptions[0].reason_code);
            setShowRefundModal(true);
          } else {
            alert(t('no_refund_options'));
          }
        } else {
          const errorMsg = data.message || t('not_eligible_refund');
          alert(`${t('cannot_request_refund')}\n\n${errorMsg}\n\n${t('check_refund_policy')}`);
        }
      } else {
        const errorText = await response.text();
        console.error('❌ Failed to fetch refund options:', response.status, errorText);

        try {
          const errorData = JSON.parse(errorText);
          if (errorData.message && errorData.message.includes('Departure time has already passed')) {
            alert(t('cannot_refund_departed_short'));
          } else {
            alert(`${t('error_fetching_options')}: ${errorData.message || t('unknown_error')}`);
          }
        } catch {
          alert(`${t('error_fetching_options')}: ${response.status}`);
        }
      }
    } catch (error) {
      console.error('❌ Error in refund request:', error);
      alert(t('error_checking_options'));
    }
  };

  const handleSubmitRefund = async () => {
    if (!user || !token) {
      alert(t('please_login_to_submit_refund'));
      return;
    }

    if (!selectedTicket || !selectedReason) {
      alert(t('select_refund_reason'));
      return;
    }

    const selectedOption = refundOptions.find(opt => opt.reason_code === selectedReason);
    if (!selectedOption) {
      alert(t('invalid_refund_option'));
      return;
    }

    if (selectedReason === 'medical') {
      if (!medicalCertificate) {
        alert(t('upload_medical_certificate'));
        return;
      }

      if (!idProofType) {
        alert(t('select_id_type'));
        return;
      }

      if (!idProofFront) {
        const docName = idProofType === 'national_id' ? t('national_id_front') :
          idProofType === 'passport' ? t('passport_main_page') : t('drivers_license');
        alert(`${t('please_upload')} ${docName}`);
        return;
      }

      if (idProofType === 'national_id' && !idProofBack) {
        alert(t('upload_national_id_back'));
        return;
      }

      const files = [medicalCertificate, idProofFront];
      if (idProofBack) files.push(idProofBack);

      for (const file of files) {
        if (file && file.size > 5 * 1024 * 1024) {
          alert(`${file.name} ${t('file_too_large')}`);
          return;
        }
      }
    }

    setRefundLoading(true);

    try {
      console.log("📤 Submitting refund request...");
      console.log("Reason:", selectedReason);

      let response;

      if (selectedReason === 'medical') {
        const formData = new FormData();
        formData.append('ticket_id', selectedTicket.id);
        formData.append('reason', selectedReason);
        formData.append('notes', t('medical_refund_notes'));
        formData.append('id_proof_type', idProofType);
        formData.append('medical_certificate', medicalCertificate);
        formData.append('id_proof_front', idProofFront);

        if (idProofType === 'national_id' && idProofBack) {
          formData.append('id_proof_back', idProofBack);
        }

        console.log("📁 Medical files:", {
          medicalCertificate: medicalCertificate?.name,
          idProofFront: idProofFront?.name,
          idProofBack: idProofBack?.name,
          idProofType
        });

        response = await fetch('https://golden-bus-backend.onrender.com/api/request-refund/', {
          method: 'POST',
          headers: {
            'Authorization': `Token ${token}`,
          },
          body: formData
        });
      } else {
        response = await fetch('https://golden-bus-backend.onrender.com/api/request-refund/', {
          method: 'POST',
          headers: {
            'Authorization': `Token ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            ticket_id: selectedTicket.id,
            reason: selectedReason,
            notes: `${t('refund_requested')}: ${selectedOption.reason_display}. ${t('expected')}: ${selectedOption.amount} ETB (${selectedOption.percentage}%)`
          })
        });
      }

      const data = await response.json();

      if (response.ok) {
        console.log("✅ Refund request submitted:", data);

        setRefundSuccessData({
          ...data,
          ticketId: selectedTicket.id,
          seat: selectedTicket.seat_display,
          amount: selectedOption.amount,
          percentage: selectedOption.percentage,
          isMedical: selectedReason === 'medical',
          refund_request_id: data.refund_request_id || data.id
        });

        setShowRefundModal(false);
        setSelectedTicket(null);
        setRefundOptions([]);
        setSelectedReason('');
        setMedicalCertificate(null);
        setIdProofFront(null);
        setIdProofBack(null);
        setIdProofType('');

        setShowSuccessModal(true);

      } else {
        console.error('❌ Failed to submit refund request:', data);

        if (data.message && data.message.includes('already requested')) {
          alert(t('refund_already_requested'));
        } else if (data.message && data.message.includes('Medical certificate')) {
          alert(`${t('medical_proof_required')}\n\n${data.message}`);
        } else if (data.message && data.message.includes('National ID')) {
          alert(`${t('id_proof_required')}\n\n${data.message}`);
        } else {
          alert(`${t('failed_submit_refund')}: ${data.message || t('unknown_error')}`);
        }
      }
    } catch (error) {
      console.error('❌ Error submitting refund request:', error);
      alert(t('error_submitting_refund'));
    } finally {
      setRefundLoading(false);
    }
  };

  const handleCloseRefundModal = () => {
    setShowRefundModal(false);
    setSelectedTicket(null);
    setRefundOptions([]);
    setSelectedReason('');
    setMedicalCertificate(null);
    setIdProofFront(null);
    setIdProofBack(null);
    setIdProofType('');
  };

  const refreshBookings = async () => {
    console.log("🔄 Refreshing bookings...");

    try {
      if (!user || !token) {
        console.log("⚠️ Not logged in, cannot refresh");
        return;
      }

      const response = await fetch('https://golden-bus-backend.onrender.com/api/my-bookings/', {
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success === true) {
          const transformedBookings = data.bookings.map(booking => {
            // Calculate refunded amount based on actual refund data
            let refundedAmount = 0;
            let refundedPercentage = 0;
            let refundReason = null;
            let expectedPercentage = 0;
            
            if (booking.refund_request) {
              console.log("📋 Refund request data:", booking.refund_request);
              
              // Get the actual refunded amount from API
              if (booking.refund_request.refund_amount) {
                refundedAmount = parseFloat(booking.refund_request.refund_amount);
                if (booking.price && booking.price > 0) {
                  refundedPercentage = Math.round((refundedAmount / booking.price) * 100);
                }
              } else if (booking.refund_request.refund_percentage) {
                refundedPercentage = booking.refund_request.refund_percentage;
                refundedAmount = booking.price ? (booking.price * refundedPercentage / 100) : 0;
              }
              
              // Get refund reason
              refundReason = booking.refund_request.reason;
              
              // Set expected percentage based on reason
              if (refundReason === 'medical') {
                expectedPercentage = 80; // Medical gets 80%
              } else if (refundReason === 'change_of_plans' || 
                        refundReason === 'schedule_conflict' || 
                        refundReason === 'other') {
                expectedPercentage = 70; // Other reasons get 70%
              } else if (refundReason === 'company_cancelled') {
                expectedPercentage = 100; // Company cancellation gets 100%
              }
            }

            return {
              id: booking.schedule_id?.toString() || booking.id?.toString(),
              ticket_id: booking.ticket_id,
              bookingCode: booking.booking_reference || `GB${booking.ticket_id.toString().padStart(6, '0')}`,
              route: booking.route || { from: booking.from, to: booking.to },
              date: booking.departure_time ? new Date(booking.departure_time).toLocaleDateString() : 'N/A',
              time: booking.departure_time ? new Date(new Date(booking.departure_time).getTime() + 3 * 60 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A',
              seats: booking.seat_display ? [booking.seat_display] : ['N/A'],
              status: booking.status?.toLowerCase() || 'confirmed',
              paymentStatus: booking.payment_status?.toLowerCase() || 'paid',
              busName: booking.bus_name || 'Bus',
              busNumber: booking.bus_number || 'N/A',
              totalAmount: booking.price || 0,
              passengers: booking.passengers || 1,
              scheduleId: booking.schedule_id,
              bookingDate: booking.booking_date || booking.created_at,
              tickets: booking.tickets || [],
              refund_request: booking.refund_request,
              departureTime: booking.date && booking.time ? `${booking.date}T${booking.time}` : null,
              // Refund data
              refundedAmount: refundedAmount,
              refundedPercentage: refundedPercentage,
              refundStatus: booking.refund_request?.refund_status || null,
              refundRequestId: booking.refund_request?.id || null,
              refundReason: refundReason,
              expectedRefundPercentage: expectedPercentage,
              expectedRefundAmount: booking.price ? (booking.price * expectedPercentage / 100) : 0,
              notes: booking.refund_request?.notes || '',
            };
          });

          setBookings(transformedBookings);
          console.log("✅ Bookings refreshed");
        }
      }
    } catch (error) {
      console.error("❌ Error refreshing bookings:", error);
    }
  };

  const handleDownloadTicket = async (booking) => {
    if (!user || !token) {
      alert(t('please_login_to_download'));
      return;
    }

    if (booking.tickets && booking.tickets.length > 0) {
      const ticketId = booking.tickets[0].id;
      try {
        const response = await fetch(`https://golden-bus-backend.onrender.com/api/download/ticket/${ticketId}/`, {
          headers: {
            'Authorization': `Token ${token}`,
          }
        });

        if (response.ok) {
          const blob = await response.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${t('golden_bus_ticket')}_${booking.tickets[0].seat_display}_${booking.bookingCode}.pdf`;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
        } else {
          alert(t('failed_download_ticket'));
        }
      } catch (error) {
        console.error('Download error:', error);
        alert(t('error_downloading_ticket'));
      }
    }
  };

  const handleViewDetails = async (booking) => {
    setSelectedBooking(booking);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'confirmed':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'cancelled':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-blue-500" />;
      default:
        return <AlertCircle className="h-5 w-5 text-yellow-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed':
        return 'text-green-500';
      case 'cancelled':
        return 'text-red-500';
      case 'completed':
        return 'text-blue-500';
      default:
        return 'text-yellow-500';
    }
  };

  const filteredBookings = bookings.filter(booking => {
    switch (activeTab) {
      case 'upcoming':
        return booking.status === 'confirmed';
      case 'completed':
        return booking.status === 'completed';
      case 'cancelled':
        return booking.status === 'cancelled';
      default:
        return true;
    }
  });

  const RefundInfoDisplay = ({ refundDetails }) => {
    let statusColor = 'text-yellow-400';
    let statusMessage = t('pending_review');
    let statusIcon = '⏰';

    if (refundDetails.status === 'approved') {
      statusColor = 'text-green-400';
      statusMessage = t('approved');
      statusIcon = '✅';
    } else if (refundDetails.status === 'rejected') {
      statusColor = 'text-red-400';
      statusMessage = t('rejected');
      statusIcon = '❌';
    } else if (refundDetails.status === 'processed') {
      statusColor = 'text-blue-400';
      statusMessage = t('processed');
      statusIcon = '💳';
    }

    // Determine expected percentage message
    let expectedMessage = '';
    if (refundDetails.isMedical) {
      expectedMessage = t('medical_refund_note');
    } else if (refundDetails.isCompanyCancelled) {
      expectedMessage = t('company_cancellation_note');
    } else {
      expectedMessage = t('standard_refund_note');
    }

    return (
      <div className="border-t border-gray-700 pt-4">
        <h3 className="text-lg font-semibold text-white mb-3 flex items-center">
          <svg className="w-5 h-5 mr-2 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5 2a2 2 0 00-2 2v14l3.5-2 3.5 2 3.5-2 3.5 2V4a2 2 0 00-2-2H5zm4.707 3.707a1 1 0 00-1.414-1.414l-3 3a1 1 0 000 1.414l3 3a1 1 0 001.414-1.414L8.414 9H10a3 3 0 013 3v1a1 1 0 102 0v-1a5 5 0 00-5-5H8.414l1.293-1.293z" clipRule="evenodd" />
          </svg>
          {t('refund_information')}
        </h3>

        <div className="bg-gray-800 rounded-lg p-4">
          <div className="grid grid-cols-2 gap-4 mb-3">
            <div>
              <p className="text-gray-400 text-sm">{t('ticket')}</p>
              <p className="text-white">#{refundDetails.ticketId} ({t('seat')} {refundDetails.seat})</p>
              {refundDetails.reasonDisplay && (
                <p className="text-gray-400 text-sm mt-1">
                  {t('reason')}: {refundDetails.reasonDisplay}
                </p>
              )}
            </div>
            <div>
              <p className="text-gray-400 text-sm">{t('refund_status')}</p>
              <p className={`font-semibold capitalize ${statusColor}`}>
                {statusIcon} {statusMessage}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <p className="text-gray-400 text-sm">
                {refundDetails.status === 'processed' ? t('refunded_amount') : t('expected_refund')}
              </p>
              <p className="text-golden-500 font-bold text-lg">
                {refundDetails.status === 'processed' ? refundDetails.amount : refundDetails.expectedAmount} ETB
              </p>
              {(refundDetails.status === 'processed' ? refundDetails.percentage : refundDetails.expectedPercentage) > 0 && (
                <p className="text-gray-400 text-sm">
                  ({refundDetails.status === 'processed' ? refundDetails.percentage : refundDetails.expectedPercentage}% {t('of_total')})
                </p>
              )}
            </div>
            <div>
              <p className="text-gray-400 text-sm">{t('status_details')}</p>
              <p className="text-gray-300 text-sm capitalize">{refundDetails.status}</p>
            </div>
          </div>

          {refundDetails.processedDate && (
            <div className="mb-3">
              <p className="text-gray-400 text-sm">{t('processed_on')}</p>
              <p className="text-gray-300 text-sm">
                {new Date(refundDetails.processedDate).toLocaleDateString()}
              </p>
            </div>
          )}

          {refundDetails.notes && (
            <div className="mb-3">
              <p className="text-gray-400 text-sm">{t('notes')}</p>
              <p className="text-gray-300 text-sm">{refundDetails.notes}</p>
            </div>
          )}

          <div className="text-sm text-gray-300 space-y-2 pt-3 border-t border-gray-700">
            {refundDetails.status === 'requested' || refundDetails.status === 'pending' ? (
              <>
                <p className="flex items-center">
                  <span className="mr-2">✅</span>
                  {t('refund_request_submitted')}
                </p>
                <p className="flex items-center">
                  <span className="mr-2">📋</span>
                  {expectedMessage}
                </p>
                <p className="flex items-center">
                  <span className="mr-2">⏰</span>
                  {t('admin_review_24_hours')}
                </p>
                <p className="flex items-center">
                  <span className="mr-2">📧</span>
                  {t('email_updates')}
                </p>
              </>
            ) : refundDetails.status === 'approved' ? (
              <>
                <p className="flex items-center text-green-400">
                  <span className="mr-2">✅</span>
                  {t('refund_approved_processing')}
                </p>
                <p className="flex items-center">
                  <span className="mr-2">💰</span>
                  {refundDetails.isMedical 
                    ? t('medical_refund_approved_note') 
                    : t('standard_refund_approved_note')}
                </p>
              </>
            ) : refundDetails.status === 'rejected' ? (
              <p className="flex items-center text-red-400">
                <span className="mr-2">❌</span>
                {t('refund_not_approved')}
              </p>
            ) : refundDetails.status === 'processed' && (
              <p className="flex items-center text-blue-400">
                <span className="mr-2">💳</span>
                {refundDetails.isFullyRefunded 
                  ? t('fully_refunded_credited') 
                  : t('partially_refunded_credited')}
              </p>
            )}

            <p className="text-blue-300 mt-2">
              {t('need_check_status')} busgolden@gmail.com
            </p>
          </div>
        </div>
      </div>
    );
  };

  // Not logged in state
  if (!user || !token) {
    return (
      <div className="min-h-screen bg-black py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-white mb-2">{t('my_bookings_title')}</h1>
            <p className="text-gray-400">{t('manage_bookings')}</p>
          </div>

          <div className="bg-gray-900 rounded-2xl border border-gray-700 p-8 text-center">
            <div className="max-w-md mx-auto">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gray-800 flex items-center justify-center">
                <Eye className="h-10 w-10 text-gray-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-4">{t('login_to_view_bookings')}</h2>
              <p className="text-gray-400 mb-6">
                {t('please_login_to_view_manage')}
              </p>
              <button
                onClick={() => window.location.href = '/login'}
                className="px-6 py-3 bg-golden-600 text-black font-medium rounded-lg hover:bg-golden-700 transition-colors"
              >
                {t('login_now')}
              </button>
              <p className="text-gray-500 text-sm mt-4">
                {t('no_account')} <a href="/register" className="text-golden-500 hover:underline">{t('sign_up_here')}</a>
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-golden-500 mx-auto mb-4"></div>
          <p className="text-white text-lg">{t('loading_your_bookings')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">{t('my_bookings_title')}</h1>
          <p className="text-gray-400">{t('manage_bookings')}</p>
          <p className="text-gray-500 text-sm mt-1">
            {t('found')} {bookings.length} {t('total_bookings')} • {t('showing')} {filteredBookings.length} {t(activeTab)} {t('bookings')}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex space-x-1 mb-8">
          <button
            onClick={() => setActiveTab('upcoming')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${activeTab === 'upcoming'
              ? 'bg-golden-600 text-black'
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
          >
            {t('upcoming')} ({bookings.filter(b => b.status === 'confirmed').length})
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${activeTab === 'completed'
              ? 'bg-golden-600 text-black'
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
          >
            {t('completed')} ({bookings.filter(b => b.status === 'completed').length})
          </button>
          <button
            onClick={() => setActiveTab('cancelled')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${activeTab === 'cancelled'
              ? 'bg-golden-600 text-black'
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
          >
            {t('cancelled')} ({bookings.filter(b => b.status === 'cancelled').length})
          </button>
        </div>

        {/* Bookings List */}
        <div className="space-y-6">
          {filteredBookings.length === 0 ? (
            <div className="text-center py-12 bg-gray-900 rounded-2xl border border-gray-700">
              <div className="text-gray-400 text-lg mb-4">
                {t('no_bookings_found')} {t(activeTab)}
              </div>
              <p className="text-gray-500">
                {activeTab === 'upcoming'
                  ? t('book_next_journey')
                  : `${t('no')} ${t(activeTab)} ${t('bookings_yet')}`
                }
              </p>
            </div>
          ) : (
            filteredBookings.map((booking) => {
              const refundDetails = getRefundDetails(booking);
              const hasRefund = hasRefundRequest(booking);
              
              return (
                <div key={booking.ticket_id || `${booking.schedule_id}-${booking.id}`} className="bg-gray-900 rounded-2xl p-6 border border-gray-700 hover:border-golden-500/50 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex-1 mb-6 lg:mb-0">
                      <div className="flex items-center space-x-3 mb-4">
                        <div className="flex items-center space-x-2">
                          {getStatusIcon(booking.status)}
                          <span className={`font-semibold ${getStatusColor(booking.status)}`}>
                            {t(booking.status)}
                          </span>
                        </div>
                        <div className="text-gray-400">•</div>
                        <span className="text-gray-300 font-mono text-sm">
                          {booking.bookingCode}
                        </span>
                        <div className="text-gray-400">•</div>
                        <span className="text-gray-400 text-sm">
                          {t('booked')}: {new Date(booking.bookingDate).toLocaleDateString()}
                        </span>
                        {hasRefund && refundDetails && (
                          <>
                            <div className="text-gray-400">•</div>
                            <span className={`text-xs px-2 py-1 rounded-full border ${
                              refundDetails.status === 'approved' || refundDetails.status === 'processed' 
                                ? 'bg-green-900/50 text-green-300 border-green-700'
                                : refundDetails.status === 'rejected'
                                ? 'bg-red-900/50 text-red-300 border-red-700'
                                : 'bg-blue-900/50 text-blue-300 border-blue-700'
                            }`}>
                              {refundDetails.status === 'processed' 
                                ? t('refunded') 
                                : t('refund_requested')}
                              {refundDetails.status === 'processed' && refundDetails.amount > 0 && (
                                <span className="ml-1 font-bold">({refundDetails.amount} ETB)</span>
                              )}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="flex items-center space-x-2">
                          <MapPin className="h-5 w-5 text-golden-500" />
                          <div>
                            <p className="text-white font-medium">
                              {booking.route.from} → {booking.route.to}
                            </p>
                            <p className="text-gray-400 text-sm">{booking.busName} ({booking.busNumber})</p>
                            {booking.departureTime && (() => {
                              const status = getDepartureStatus(booking);
                              let text = '';
                              let color = '';

                              if (status === 'departed') {
                                text = t('trip_completed');
                                color = 'text-gray-500';
                              } else if (status === 'departing-soon') {
                                text = t('departing_soon');
                                color = 'text-yellow-500';
                              } else if (status === 'future') {
                                text = t('upcoming');
                                color = 'text-green-500';
                              }

                              return text && <p className={`text-xs ${color} mt-1`}>• {text}</p>;
                            })()}
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Calendar className="h-5 w-5 text-golden-500" />
                          <div>
                            <p className="text-white font-medium">{booking.date}</p>
                            <p className="text-gray-400 text-sm">{t('departure')}</p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Clock className="h-5 w-5 text-golden-500" />
                          <div>
                            <p className="text-white font-medium">{booking.time}</p>
                            <p className="text-gray-400 text-sm">{t('departure_time')}</p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Users className="h-5 w-5 text-golden-500" />
                          <div>
                            <p className="text-white font-medium">
                              {t('seats')}: {booking.seats.join(', ')}
                            </p>
                            <p className="text-gray-400 text-sm">
                              {booking.passengers} {t('passenger')}{booking.passengers > 1 ? 's' : ''}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Refund amount display */}
                      {hasRefund && refundDetails && refundDetails.amount > 0 && (
                        <div className="mt-4 pt-4 border-t border-gray-700">
                          <div className="flex items-center">
                            <svg className="w-5 h-5 mr-2 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2H4z" clipRule="evenodd" />
                              <path d="M3 8v7a2 2 0 002 2h10a2 2 0 002-2V8H3z" />
                            </svg>
                            <p className="text-gray-300">
                              <span className="font-semibold">{t('refunded_amount')}: </span>
                              <span className="text-green-400 font-bold">{refundDetails.amount} ETB</span>
                              {refundDetails.percentage > 0 && (
                                <span className="text-gray-400 text-sm ml-2">
                                  ({refundDetails.percentage}% {t('of_total')})
                                  {refundDetails.isMedical && (
                                    <span className="text-blue-400 ml-1">({t('medical_refund')})</span>
                                  )}
                                  {!refundDetails.isMedical && refundDetails.reasonDisplay && (
                                    <span className="text-gray-400 ml-1">({refundDetails.reasonDisplay})</span>
                                  )}
                                </span>
                              )}
                              {refundDetails.status === 'processed' && (
                                <span className="text-blue-400 text-sm ml-2">
                                  • {t('credited_to_account')}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-start lg:items-end space-y-4">
                      <div className="text-right">
                        <p className="text-2xl font-bold text-golden-500">
                          {booking.totalAmount} ETB
                        </p>
                        <p className="text-gray-400 text-sm capitalize">
                          {t(booking.paymentStatus)}
                        </p>
                        {hasRefund && refundDetails && refundDetails.amount > 0 && (
                          <p className="text-green-400 text-sm mt-1">
                            -{refundDetails.amount} ETB {t('refunded')}
                          </p>
                        )}
                      </div>

                      <div className="flex space-x-3">
                        <button
                          onClick={() => handleViewDetails(booking)}
                          className="px-4 py-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors flex items-center space-x-2"
                        >
                          <Eye className="h-4 w-4" />
                          <span>{t('view_details')}</span>
                        </button>

                        {booking.status === 'confirmed' && (
                          <>
                            <button
                              onClick={() => handleCancelBooking(booking.id)}
                              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                            >
                              {t('cancel')}
                            </button>

                            {!hasRefund && (
                              <button
                                onClick={() => handleRequestRefund(booking)}
                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                              >
                                {t('request_refund')}
                              </button>
                            )}

                            {hasRefund && refundDetails && refundDetails.status !== 'processed' && (
                              <span className={`px-3 py-2 text-sm rounded-lg border flex items-center ${
                                refundDetails.status === 'approved' 
                                  ? 'bg-green-900/50 text-green-300 border-green-700'
                                  : refundDetails.status === 'rejected'
                                  ? 'bg-red-900/50 text-red-300 border-red-700'
                                  : 'bg-blue-900/50 text-blue-300 border-blue-700'
                              }`}>
                                <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                                {refundDetails.status === 'approved' 
                                  ? t('refund_approved') 
                                  : refundDetails.status === 'rejected'
                                  ? t('refund_rejected')
                                  : t('refund_requested')}
                              </span>
                            )}

                            <button
                              onClick={() => handleDownloadTicket(booking)}
                              className="px-4 py-2 bg-golden-600 text-black rounded-lg hover:bg-golden-700 transition-colors flex items-center space-x-2"
                            >
                              <Download className="h-4 w-4" />
                              <span>{t('ticket')}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Details Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-white">{t('booking_details')}</h2>
                <button
                  onClick={() => setSelectedBooking(null)}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-gray-400 text-sm">{t('booking_code')}</p>
                    <p className="text-white font-semibold">{selectedBooking.bookingCode}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">{t('status')}</p>
                    <p className={`font-semibold ${getStatusColor(selectedBooking.status)}`}>
                      {t(selectedBooking.status)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">{t('route')}</p>
                    <p className="text-white font-semibold">{selectedBooking.route.from} → {selectedBooking.route.to}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">{t('bus')}</p>
                    <p className="text-white">{selectedBooking.busName} ({selectedBooking.busNumber})</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">{t('departure')}</p>
                    <p className="text-white">{selectedBooking.date} {t('at')} {selectedBooking.time}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">{t('total_amount')}</p>
                    <p className="text-golden-500 font-bold">{selectedBooking.totalAmount} ETB</p>
                  </div>
                </div>

                {/* Refunded amount section */}
                {selectedBooking.refundedAmount > 0 && (
                  <div className="bg-green-900/20 border border-green-700 rounded-lg p-4">
                    <div className="flex items-center mb-2">
                      <svg className="w-5 h-5 mr-2 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                      <h3 className="text-lg font-semibold text-green-400">{t('refund_completed')}</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-gray-400 text-sm">{t('refunded_amount')}</p>
                        <p className="text-green-400 font-bold text-xl">
                          {selectedBooking.refundedAmount} ETB
                        </p>
                        {selectedBooking.refundedPercentage > 0 && (
                          <p className="text-gray-300 text-sm">
                            {selectedBooking.refundedPercentage}% {t('of_total_amount')}
                            {selectedBooking.refundReason === 'medical' && (
                              <span className="text-blue-400 ml-1">({t('medical_refund')})</span>
                            )}
                            {selectedBooking.refundReason === 'change_of_plans' && (
                              <span className="text-gray-400 ml-1">({t('change_of_plans')})</span>
                            )}
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="text-gray-400 text-sm">{t('remaining_amount')}</p>
                        <p className="text-white font-bold">
                          {selectedBooking.totalAmount - selectedBooking.refundedAmount} ETB
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="border-t border-gray-700 pt-4">
                  <h3 className="text-lg font-semibold text-white mb-3">{t('tickets')} ({selectedBooking.tickets?.length || 0})</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {selectedBooking.tickets?.map(ticket => (
                      <div key={ticket.id} className="bg-gray-800 rounded-lg p-3">
                        <p className="text-white font-semibold">{t('seat')} {ticket.seat_display}</p>
                        <p className="text-gray-400 text-sm">{t('ticket')} #{ticket.id}</p>
                        <p className="text-gray-400 text-sm">{t('seat_number')}: {ticket.seat_number}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-gray-700 pt-4">
                  <h3 className="text-lg font-semibold text-white mb-3">{t('payment_information')}</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-gray-400 text-sm">{t('payment_status')}</p>
                      <p className="text-white capitalize">{t(selectedBooking.paymentStatus)}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 text-sm">{t('booked_on')}</p>
                      <p className="text-white">{new Date(selectedBooking.bookingDate).toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                {hasRefundRequest(selectedBooking) && (() => {
                  const refundDetails = getRefundDetails(selectedBooking);
                  return refundDetails ? <RefundInfoDisplay refundDetails={refundDetails} /> : null;
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Refund Request Modal */}
      {showRefundModal && selectedTicket && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-white">{t('request_refund')}</h2>
                <button
                  onClick={handleCloseRefundModal}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              {refundOptions.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-300">{t('loading_refund_options')}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-gray-800 rounded-lg p-4">
                    <p className="text-gray-400 text-sm">{t('ticket_details')}</p>
                    <p className="text-white">{t('ticket')} #{selectedTicket.id}</p>
                    <p className="text-gray-300">{t('seat')}: {selectedTicket.seat_display}</p>
                  </div>

                  <div className="bg-yellow-900/30 border border-yellow-700 rounded-lg p-3">
                    <p className="text-yellow-300 text-sm">
                      💡 <span className="font-medium">{t('note')}:</span> {t('company_cancellation_note')}
                    </p>
                  </div>

                  <div>
                    <label className="block text-gray-300 mb-2">{t('select_refund_reason')}</label>
                    <div className="space-y-3">
                      {refundOptions.map((option) => {
                        let icon = '💼';
                        if (option.reason_code === 'medical') icon = '🏥';
                        if (option.reason_code === 'change_of_plans') icon = '📅';
                        if (option.reason_code === 'schedule_conflict') icon = '⏰';
                        if (option.reason_code === 'other') icon = '❓';

                        // Show correct percentage based on reason
                        const percentage = option.reason_code === 'medical' ? 80 : 70;

                        return (
                          <div
                            key={option.reason_code}
                            className={`p-3 rounded-lg cursor-pointer transition-colors ${selectedReason === option.reason_code
                              ? 'bg-blue-600 border border-blue-500'
                              : 'bg-gray-800 hover:bg-gray-700 border border-gray-700'
                              }`}
                            onClick={() => setSelectedReason(option.reason_code)}
                          >
                            <div className="flex justify-between items-start">
                              <div>
                                <div className="flex items-center space-x-2">
                                  <span className="text-xl">{icon}</span>
                                  <p className="text-white font-medium">{option.reason_display}</p>
                                </div>
                                <p className="text-gray-300 text-sm mt-1">{option.message}</p>
                                {option.requires_proof && (
                                  <p className="text-yellow-400 text-sm mt-1 flex items-center">
                                    <span className="mr-1">📄</span> {t('medical_proof_required_label')}
                                  </p>
                                )}
                              </div>
                              <div className="text-right">
                                <p className="text-golden-500 font-bold text-lg">{option.amount} ETB</p>
                                <p className="text-gray-400 text-sm">
                                  {percentage}% {t('refund')}
                                  {option.reason_code === 'medical' && (
                                    <span className="text-blue-300 ml-1">({t('medical_benefit')})</span>
                                  )}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {selectedReason === 'medical' && (
                    <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <div className="flex items-center mb-3">
                        <i className="fas fa-file-medical-alt text-yellow-600 mr-2"></i>
                        <h4 className="text-yellow-800 font-medium">{t('medical_proof_required')} (2-3 {t('documents')})</h4>
                      </div>

                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          <span className="text-red-500">*</span> 1. {t('medical_certificate')}
                        </label>
                        <div className="flex items-center justify-center w-full">
                          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                            <div className="flex flex-col items-center justify-center pt-5 pb-6">
                              <i className="fas fa-file-medical text-gray-400 text-2xl mb-2"></i>
                              <p className="mb-1 text-sm text-gray-500">
                                <span className="font-semibold">{t('click_to_upload')}</span> {t('or_drag_drop')}
                              </p>
                              <p className="text-xs text-gray-500">PDF, JPG, PNG, DOC ({t('max_5mb')})</p>
                            </div>
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => setMedicalCertificate(e.target.files[0])}
                              accept=".pdf,.jpg,.jpeg,.png,.gif,.doc,.docx"
                              required
                            />
                          </label>
                        </div>

                        {medicalCertificate && (
                          <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center">
                                <i className="fas fa-check-circle text-green-500 mr-2"></i>
                                <div>
                                  <span className="text-sm font-medium text-green-700">
                                    {medicalCertificate.name}
                                  </span>
                                  <p className="text-xs text-green-600">
                                    {Math.round(medicalCertificate.size / 1024)} KB • {t('medical_certificate')}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setMedicalCertificate(null)}
                                className="text-red-500 hover:text-red-700"
                              >
                                <i className="fas fa-times"></i>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="mb-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          <span className="text-red-500">*</span> 2. {t('select_id_type')}
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIdProofType('national_id');
                              setIdProofFront(null);
                              setIdProofBack(null);
                            }}
                            className={`p-3 border rounded-lg text-center ${idProofType === 'national_id' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
                          >
                            <i className="fas fa-id-card text-lg mb-1"></i>
                            <p className="text-sm font-medium">{t('national_id')}</p>
                            <p className="text-xs text-gray-500">{t('front_back')}</p>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIdProofType('passport');
                              setIdProofFront(null);
                              setIdProofBack(null);
                            }}
                            className={`p-3 border rounded-lg text-center ${idProofType === 'passport' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
                          >
                            <i className="fas fa-passport text-lg mb-1"></i>
                            <p className="text-sm font-medium">{t('passport')}</p>
                            <p className="text-xs text-gray-500">{t('main_page')}</p>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIdProofType('drivers_license');
                              setIdProofFront(null);
                              setIdProofBack(null);
                            }}
                            className={`p-3 border rounded-lg text-center ${idProofType === 'drivers_license' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
                          >
                            <i className="fas fa-id-card-alt text-lg mb-1"></i>
                            <p className="text-sm font-medium">{t('drivers_license')}</p>
                            <p className="text-xs text-gray-500">{t('front_only')}</p>
                          </button>
                        </div>
                      </div>

                      {idProofType && (
                        <div className="mb-4">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            <span className="text-red-500">*</span> 3. {t('upload')} {idProofType === 'national_id' ? t('national_id') : t(idProofType)}
                          </label>

                          {idProofType === 'national_id' ? (
                            <div className="space-y-3">
                              <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">
                                  {t('front_side')}
                                </label>
                                <div className="flex items-center justify-center w-full">
                                  <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                                    <div className="flex flex-col items-center justify-center pt-3 pb-4">
                                      <i className="fas fa-id-card text-gray-400 mb-1"></i>
                                      <p className="text-xs text-gray-500">{t('front_national_id')}</p>
                                    </div>
                                    <input
                                      type="file"
                                      className="hidden"
                                      onChange={(e) => setIdProofFront(e.target.files[0])}
                                      accept=".jpg,.jpeg,.png,.pdf"
                                      required
                                    />
                                  </label>
                                </div>
                                {idProofFront && (
                                  <div className="mt-1 p-2 bg-blue-50 border border-blue-200 rounded">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center">
                                        <i className="fas fa-check text-blue-500 mr-2"></i>
                                        <span className="text-xs text-blue-700">{idProofFront.name}</span>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">
                                  {t('back_side')}
                                </label>
                                <div className="flex items-center justify-center w-full">
                                  <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                                    <div className="flex flex-col items-center justify-center pt-3 pb-4">
                                      <i className="fas fa-id-card text-gray-400 mb-1"></i>
                                      <p className="text-xs text-gray-500">{t('back_national_id')}</p>
                                    </div>
                                    <input
                                      type="file"
                                      className="hidden"
                                      onChange={(e) => setIdProofBack(e.target.files[0])}
                                      accept=".jpg,.jpeg,.png,.pdf"
                                      required
                                    />
                                  </label>
                                </div>
                                {idProofBack && (
                                  <div className="mt-1 p-2 bg-blue-50 border border-blue-200 rounded">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center">
                                        <i className="fas fa-check text-blue-500 mr-2"></i>
                                        <span className="text-xs text-blue-700">{idProofBack.name}</span>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="flex items-center justify-center w-full">
                                <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                                  <div className="flex flex-col items-center justify-center pt-3 pb-4">
                                    <i className="fas fa-id-card text-gray-400 mb-1"></i>
                                    <p className="text-xs text-gray-500">
                                      {idProofType === 'passport' ? t('passport_main_page') : t('drivers_license')}
                                    </p>
                                  </div>
                                  <input
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => setIdProofFront(e.target.files[0])}
                                    accept=".jpg,.jpeg,.png,.pdf"
                                    required
                                  />
                                </label>
                              </div>
                              {idProofFront && (
                                <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center">
                                      <i className="fas fa-check-circle text-green-500 mr-2"></i>
                                      <div>
                                        <span className="text-sm font-medium text-green-700">
                                          {idProofFront.name}
                                        </span>
                                        <p className="text-xs text-green-600">
                                          {Math.round(idProofFront.size / 1024)} KB • {t(idProofType)}
                                        </p>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setIdProofFront(null)}
                                      className="text-red-500 hover:text-red-700"
                                    >
                                      <i className="fas fa-times"></i>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="p-3 bg-gray-50 rounded border border-gray-200">
                        <p className="text-xs text-gray-600 mb-1">
                          <i className="fas fa-info-circle text-blue-500 mr-1"></i>
                          <strong>{t('required_medical_refund')}:</strong>
                        </p>
                        <ul className="text-xs text-gray-600 space-y-1">
                          <li className="flex items-center">
                            <i className="fas fa-check text-green-500 mr-2 text-xs"></i>
                            {t('medical_certificate_from_doctor')}
                          </li>
                          <li className="flex items-center">
                            <i className="fas fa-check text-green-500 mr-2 text-xs"></i>
                            {t('valid_id_proof')}
                          </li>
                          {idProofType === 'national_id' && (
                            <li className="flex items-center">
                              <i className="fas fa-check text-green-500 mr-2 text-xs"></i>
                              {t('national_id_both_sides')}
                            </li>
                          )}
                        </ul>
                        <p className="text-xs text-blue-600 mt-2">
                          <i className="fas fa-star text-yellow-500 mr-1"></i>
                          {t('medical_refund_benefit')}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex space-x-3 pt-4">
                    <button
                      onClick={handleCloseRefundModal}
                      className="flex-1 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
                    >
                      {t('cancel')}
                    </button>
                    <button
                      onClick={handleSubmitRefund}
                      disabled={refundLoading}
                      className={`flex-1 px-4 py-2 ${refundLoading ? 'bg-blue-800' : 'bg-blue-600'} text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center`}
                    >
                      {refundLoading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          {t('processing')}...
                        </>
                      ) : (
                        t('submit_refund_request')
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {showSuccessModal && refundSuccessData && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 rounded-2xl max-w-md w-full">
            <div className="p-6">
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-900 mb-4">
                  <CheckCircle className="h-10 w-10 text-green-500" />
                </div>

                <h2 className="text-2xl font-bold text-white mb-2">{t('refund_request_submitted_title')}!</h2>
                <p className="text-gray-300 mb-6">
                  {t('refund_request_submitted_desc')}
                </p>
              </div>

              <div className="bg-gray-800 rounded-lg p-4 mb-6">
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('ticket')}</span>
                    <span className="text-white">#{refundSuccessData.ticketId} ({t('seat')} {refundSuccessData.seat})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('refund_amount')}</span>
                    <span className="text-golden-500 font-bold">{refundSuccessData.amount} ETB</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('percentage')}</span>
                    <span className="text-white">{refundSuccessData.percentage}%</span>
                    {refundSuccessData.isMedical && (
                      <span className="text-blue-300 text-sm">({t('medical_refund_benefit')})</span>
                    )}
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('status')}</span>
                    <span className="text-yellow-400 capitalize">{refundSuccessData.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">{t('request_id')}</span>
                    <span className="text-white font-mono">{refundSuccessData.refund_request_id}</span>
                  </div>
                </div>
              </div>

              <div className="bg-blue-900/30 border border-blue-700 rounded-lg p-4 mb-6">
                <h3 className="text-white font-semibold mb-2">📋 {t('what_happens_next')}</h3>
                <ul className="text-gray-300 text-sm space-y-1">
                  <li>• ✅ {t('refund_approved')}</li>
                  <li>• {t('refund_amount')}: <span className="text-golden-500 font-bold">{refundSuccessData.amount} ETB</span></li>
                  <li>• {t('refund_credited')}</li>
                  <li>• {t('contact_support_questions')}</li>
                </ul>
              </div>

              <button
                onClick={async () => {
                  setShowSuccessModal(false);
                  setRefundSuccessData(null);
                  await refreshBookings();
                }}
                className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                {t('got_it_thanks')}!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyBookings;