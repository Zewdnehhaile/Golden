import React, { useState, useEffect } from 'react';
import { Calendar, MapPin, Clock, Users, AlertCircle, CheckCircle, XCircle, Download, Eye, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const MyBookings = () => {
  const { user, token } = useAuth(); // Make sure token is available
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

        if (!user || !token) {
          console.log("User not authenticated");
          setBookings([]);
          setLoading(false);
          return;
        }

        console.log("🔍 Fetching bookings with token:", token.substring(0, 10) + '...');

        const response = await fetch('http://localhost:8000/api/my-bookings/', {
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
    if (window.confirm('Are you sure you want to cancel this booking?')) {
      try {
        const response = await fetch(`http://localhost:8000/api/cancel-booking/${bookingId}/`, {
          method: 'POST',
          headers: {
            'Authorization': `Token ${token}`,
            'Content-Type': 'application/json'
          }
        });

        const data = await response.json();

        if (response.ok) {
          alert('Booking cancelled successfully! Refund request submitted.');
          // Refresh bookings
          await refreshBookings();
        } else {
          alert(`Failed to cancel booking: ${data.message}`);
        }
      } catch (error) {
        console.error('Error cancelling booking:', error);
        alert('Error cancelling booking. Please try again.');
      }
    }
  };

  // Determine if departure time has passed or is within 6 hours
  const getDepartureStatus = (booking) => {
    if (!booking.departureTime) return 'unknown';

    const departureDate = new Date(booking.departureTime);
    const now = new Date();

    if (departureDate < now) {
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

  // Check if booking has refund request
  const hasRefundRequest = (booking) => {
    if (!booking.tickets || booking.tickets.length === 0) return false;

    // Check if any ticket has refund status
    return booking.tickets.some(ticket =>
      ticket.refund_status &&
      ['pending', 'requested', 'approved', 'rejected'].includes(ticket.refund_status)
    );
  };

  // Get refund details for a booking
  // Get refund details for a booking
  // Get refund details for a booking
  // Get refund details for a booking
  const getRefundDetails = (booking) => {
    console.log("🔍 DEBUG booking.refund_request:", booking.refund_request);

    if (!booking.tickets || booking.tickets.length === 0) return null;

    // Find first ticket with refund status
    const refundTicket = booking.tickets.find(ticket =>
      ticket.refund_status &&
      ['pending', 'requested', 'approved', 'rejected'].includes(ticket.refund_status)
    );

    if (!refundTicket) return null;

    // Use refund request data if available (from backend)
    if (booking.refund_request) {
      console.log("🔍 Using refund_request data:", booking.refund_request);

      // Ensure amount is a valid number
      const refundAmount = parseFloat(booking.refund_request.refund_amount) ||
        (booking.price * (booking.refund_request.refund_percentage || 70) / 100);

      return {
        status: booking.refund_request.refund_status || 'pending',
        amount: refundAmount,
        ticketId: refundTicket.id,
        seat: refundTicket.seat_display,
        percentage: booking.refund_request.refund_percentage || 70
      };
    }

    // Fallback: Calculate based on ticket price (70% for change of plans)
    const refundAmount = booking.price * 0.7;

    return {
      status: refundTicket.refund_status || 'pending',
      amount: refundAmount,
      ticketId: refundTicket.id,
      seat: refundTicket.seat_display,
      percentage: 70
    };
  };

  // Handle refund request
  const handleRequestRefund = async (booking) => {
    console.log("🔍 Checking refund options for booking:", booking);

    if (!booking.tickets || booking.tickets.length === 0) {
      alert('No tickets found for this booking');
      return;
    }

    // Check if departure has already passed
    if (booking.departureTime) {
      const departureDate = new Date(booking.departureTime);
      const now = new Date();

      if (departureDate < now) {
        alert(`❌ Cannot Request Refund\n\nThis trip has already departed on ${departureDate.toLocaleDateString()} at ${departureDate.toLocaleTimeString()}.\n\nRefunds are only available before departure time.`);
        return;
      }
    }

    // For now, let's use the first ticket
    const firstTicket = booking.tickets[0];
    setSelectedTicket(firstTicket);

    try {
      console.log(`📡 Fetching refund options for ticket ${firstTicket.id}...`);

      const response = await fetch(`http://localhost:8000/api/tickets/${firstTicket.id}/refund-options/`, {
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        console.log("✅ Refund options received:", data);

        if (data.status === 'success' && data.eligible) {
          // Filter out company_cancelled option - users shouldn't select this
          const filteredOptions = (data.options || []).filter(
            option => option.reason_code !== 'company_cancelled'
          );
          setRefundOptions(filteredOptions);

          if (filteredOptions.length > 0) {
            setSelectedReason(filteredOptions[0].reason_code); // Default to first filtered option
            setShowRefundModal(true);
          } else {
            alert('No refund options available for this ticket.');
          }
        } else {
          // Show specific error message
          const errorMsg = data.message || 'Not eligible for refund';
          alert(`❌ Cannot Request Refund\n\n${errorMsg}\n\nPlease check our refund policy for details.`);
        }
      } else {
        const errorText = await response.text();
        console.error('❌ Failed to fetch refund options:', response.status, errorText);

        // Try to parse error message
        try {
          const errorData = JSON.parse(errorText);
          if (errorData.message && errorData.message.includes('Departure time has already passed')) {
            alert(`❌ Cannot Request Refund\n\nThis trip has already departed.\n\nRefunds are only available before departure time.`);
          } else {
            alert(`Error fetching refund options: ${errorData.message || 'Unknown error'}`);
          }
        } catch {
          alert(`Error fetching refund options: ${response.status}`);
        }
      }
    } catch (error) {
      console.error('❌ Error in refund request:', error);
      alert('Error checking refund options. Please try again.');
    }
  };

  const handleSubmitRefund = async () => {
    if (!selectedTicket || !selectedReason) {
      alert('Please select a refund reason');
      return;
    }

    // Find the selected option to get the details
    const selectedOption = refundOptions.find(opt => opt.reason_code === selectedReason);
    if (!selectedOption) {
      alert('Invalid refund option selected');
      return;
    }

    // Medical specific validation
    if (selectedReason === 'medical') {
      if (!medicalCertificate) {
        alert('Please upload medical certificate from doctor/hospital');
        return;
      }

      if (!idProofType) {
        alert('Please select ID type (National ID, Passport, or Driver\'s License)');
        return;
      }

      if (!idProofFront) {
        const docName = idProofType === 'national_id' ? 'National ID Front Side' :
          idProofType === 'passport' ? 'Passport Main Page' : 'Driver\'s License';
        alert(`Please upload ${docName}`);
        return;
      }

      if (idProofType === 'national_id' && !idProofBack) {
        alert('Please upload National ID Back Side');
        return;
      }

      // Validate file sizes (max 5MB each)
      const files = [medicalCertificate, idProofFront];
      if (idProofBack) files.push(idProofBack);

      for (const file of files) {
        if (file && file.size > 5 * 1024 * 1024) {
          alert(`${file.name} is too large. Maximum size is 5MB`);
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
        // Use FormData for medical refunds (with multiple file uploads)
        const formData = new FormData();
        formData.append('ticket_id', selectedTicket.id);
        formData.append('reason', selectedReason);
        formData.append('notes', `Medical refund with ${idProofType} proof`);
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

        response = await fetch('http://localhost:8000/api/request-refund/', {
          method: 'POST',
          headers: {
            'Authorization': `Token ${token}`,
            // NO Content-Type header for FormData - browser sets it automatically
          },
          body: formData
        });
      } else {
        // Use JSON for non-medical refunds
        response = await fetch('http://localhost:8000/api/request-refund/', {
          method: 'POST',
          headers: {
            'Authorization': `Token ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            ticket_id: selectedTicket.id,
            reason: selectedReason,
            notes: `Refund requested: ${selectedOption.reason_display}. Expected: ${selectedOption.amount} ETB (${selectedOption.percentage}%)`
          })
        });
      }

      const data = await response.json();

      if (response.ok) {
        console.log("✅ Refund request submitted:", data);

        // Store success data and show success modal
        setRefundSuccessData({
          ...data,
          ticketId: selectedTicket.id,
          seat: selectedTicket.seat_display,
          amount: selectedOption.amount,
          percentage: selectedOption.percentage,
          isMedical: selectedReason === 'medical'
        });

        // Close refund modal and reset state
        setShowRefundModal(false);
        setSelectedTicket(null);
        setRefundOptions([]);
        setSelectedReason('');
        setMedicalCertificate(null);
        setIdProofFront(null);
        setIdProofBack(null);
        setIdProofType('');

        // Show success modal
        setShowSuccessModal(true);

      } else {
        console.error('❌ Failed to submit refund request:', data);

        // Show error in a nice way
        if (data.message && data.message.includes('already requested')) {
          alert(`⚠️ Refund Already Requested\n\nA refund request for this ticket is already pending review.`);
        } else if (data.message && data.message.includes('Medical certificate')) {
          alert(`⚠️ Medical Proof Required\n\n${data.message}`);
        } else if (data.message && data.message.includes('National ID')) {
          alert(`⚠️ ID Proof Required\n\n${data.message}`);
        } else {
          alert(`Failed to submit refund request: ${data.message || 'Unknown error'}`);
        }
      }
    } catch (error) {
      console.error('❌ Error submitting refund request:', error);
      alert('Error submitting refund request. Please try again.');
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

  // Refresh bookings list
  const refreshBookings = async () => {
    console.log("🔄 Refreshing bookings...");

    try {
      if (!user || !token) return;

      const response = await fetch('http://localhost:8000/api/my-bookings/', {
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success === true) {
          const transformedBookings = data.bookings.map(booking => ({
            id: booking.schedule_id?.toString() || booking.id?.toString(),
            ticket_id: booking.ticket_id,
            bookingCode: booking.booking_reference || `GB${booking.ticket_id.toString().padStart(6, '0')}`,
            route: booking.route || { from: booking.from, to: booking.to },
            date: booking.departure_time ? new Date(booking.departure_time).toLocaleDateString() : 'N/A',
            time: booking.departure_time ? new Date(new Date(booking.departure_time).getTime() + 3 * 60 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A', seats: booking.seat_display ? [booking.seat_display] : ['N/A'],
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
          }));

          setBookings(transformedBookings);
          console.log("✅ Bookings refreshed");
        }
      }
    } catch (error) {
      console.error("❌ Error refreshing bookings:", error);
    }
  };

  // Download ticket PDF
  const handleDownloadTicket = async (booking) => {
    if (booking.tickets && booking.tickets.length > 0) {
      // Download first ticket as example
      const ticketId = booking.tickets[0].id;
      try {
        const response = await fetch(`http://localhost:8000/api/download/ticket/${ticketId}/`, {
          headers: {
            'Authorization': `Token ${token}`,
          }
        });

        if (response.ok) {
          const blob = await response.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `GoldenBus_Ticket_${booking.tickets[0].seat_display}_${booking.bookingCode}.pdf`;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
        } else {
          alert('Failed to download ticket');
        }
      } catch (error) {
        console.error('Download error:', error);
        alert('Error downloading ticket');
      }
    }
  };

  // View booking details
  const handleViewDetails = async (booking) => {
    setSelectedBooking(booking);
  };

  // Get status icon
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

  // Get status color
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

  // Filter bookings based on active tab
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

  // Component to display refund information
  const RefundInfoDisplay = ({ refundDetails }) => {
    // Determine status color and message
    let statusColor = 'text-yellow-400';
    let statusMessage = 'Pending Review';
    let statusIcon = '⏰';

    if (refundDetails.status === 'approved') {
      statusColor = 'text-green-400';
      statusMessage = 'Approved';
      statusIcon = '✅';
    } else if (refundDetails.status === 'rejected') {
      statusColor = 'text-red-400';
      statusMessage = 'Rejected';
      statusIcon = '❌';
    } else if (refundDetails.status === 'processed') {
      statusColor = 'text-blue-400';
      statusMessage = 'Processed';
      statusIcon = '💳';
    }

    return (
      <div className="border-t border-gray-700 pt-4">
        <h3 className="text-lg font-semibold text-white mb-3 flex items-center">
          <svg className="w-5 h-5 mr-2 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5 2a2 2 0 00-2 2v14l3.5-2 3.5 2 3.5-2 3.5 2V4a2 2 0 00-2-2H5zm4.707 3.707a1 1 0 00-1.414-1.414l-3 3a1 1 0 000 1.414l3 3a1 1 0 001.414-1.414L8.414 9H10a3 3 0 013 3v1a1 1 0 102 0v-1a5 5 0 00-5-5H8.414l1.293-1.293z" clipRule="evenodd" />
          </svg>
          Refund Information
        </h3>

        <div className="bg-gray-800 rounded-lg p-4">
          <div className="grid grid-cols-2 gap-4 mb-3">
            <div>
              <p className="text-gray-400 text-sm">Ticket</p>
              <p className="text-white">#{refundDetails.ticketId} (Seat {refundDetails.seat})</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Refund Status</p>
              <p className={`font-semibold capitalize ${statusColor}`}>
                {statusIcon} {statusMessage}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <p className="text-gray-400 text-sm">Requested Amount</p>
              <p className="text-golden-500 font-bold text-lg">
                {refundDetails.amount} ETB
              </p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Status Details</p>
              <p className="text-gray-300 text-sm capitalize">{refundDetails.status}</p>
            </div>
          </div>

          <div className="text-sm text-gray-300 space-y-2 pt-3 border-t border-gray-700">
            {refundDetails.status === 'requested' || refundDetails.status === 'pending' ? (
              <>
                <p className="flex items-center">
                  <span className="mr-2">✅</span>
                  Refund request submitted and under review
                </p>
                <p className="flex items-center">
                  <span className="mr-2">⏰</span>
                  Admin will review within 24 hours
                </p>
                <p className="flex items-center">
                  <span className="mr-2">📧</span>
                  You will receive email updates
                </p>
              </>
            ) : refundDetails.status === 'approved' ? (
              <p className="flex items-center text-green-400">
                <span className="mr-2">✅</span>
                Refund approved! Processing to your original payment method.
              </p>
            ) : refundDetails.status === 'rejected' ? (
              <p className="flex items-center text-red-400">
                <span className="mr-2">❌</span>
                Refund request was not approved. Contact support for details.
              </p>
            ) : null}

            <p className="text-blue-300 mt-2">
              Need to check status? Contact busgolden@gmail.com
            </p>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-golden-500 mx-auto mb-4"></div>
          <p className="text-white text-lg">Loading your bookings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">My Bookings</h1>
          <p className="text-gray-400">Manage your travel bookings and view your journey history</p>
          <p className="text-gray-500 text-sm mt-1">
            Found {bookings.length} total bookings • Showing {filteredBookings.length} {activeTab} bookings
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
            Upcoming ({bookings.filter(b => b.status === 'confirmed').length})
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${activeTab === 'completed'
              ? 'bg-golden-600 text-black'
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
          >
            Completed ({bookings.filter(b => b.status === 'completed').length})
          </button>
          <button
            onClick={() => setActiveTab('cancelled')}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${activeTab === 'cancelled'
              ? 'bg-golden-600 text-black'
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
          >
            Cancelled ({bookings.filter(b => b.status === 'cancelled').length})
          </button>
        </div>

        {/* Bookings List */}
        <div className="space-y-6">
          {filteredBookings.length === 0 ? (
            <div className="text-center py-12 bg-gray-900 rounded-2xl border border-gray-700">
              <div className="text-gray-400 text-lg mb-4">
                No {activeTab} bookings found
              </div>
              <p className="text-gray-500">
                {activeTab === 'upcoming'
                  ? 'Book your next journey to see it here'
                  : `You don't have any ${activeTab} bookings yet`
                }
              </p>
            </div>
          ) : (
            filteredBookings.map((booking) => (
              <div key={booking.ticket_id || `${booking.schedule_id}-${booking.id}`} className="bg-gray-900 rounded-2xl p-6 border border-gray-700 hover:border-golden-500/50 transition-colors">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex-1 mb-6 lg:mb-0">
                    <div className="flex items-center space-x-3 mb-4">
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(booking.status)}
                        <span className={`font-semibold ${getStatusColor(booking.status)}`}>
                          {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                        </span>
                      </div>
                      <div className="text-gray-400">•</div>
                      <span className="text-gray-300 font-mono text-sm">
                        {booking.bookingCode}
                      </span>
                      <div className="text-gray-400">•</div>
                      <span className="text-gray-400 text-sm">
                        Booked: {new Date(booking.bookingDate).toLocaleDateString()}
                      </span>
                      {/* Refund Requested badge */}
                      {hasRefundRequest(booking) && (
                        <>
                          <div className="text-gray-400">•</div>
                          <span className="bg-blue-900/50 text-blue-300 text-xs px-2 py-1 rounded-full border border-blue-700">
                            Refund Requested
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
                              text = 'Trip completed';
                              color = 'text-gray-500';
                            } else if (status === 'departing-soon') {
                              text = 'Departing soon';
                              color = 'text-yellow-500';
                            } else if (status === 'future') {
                              text = 'Upcoming';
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
                          <p className="text-gray-400 text-sm">Departure</p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Clock className="h-5 w-5 text-golden-500" />
                        <div>
                          <p className="text-white font-medium">{booking.time}</p>
                          <p className="text-gray-400 text-sm">Departure Time</p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Users className="h-5 w-5 text-golden-500" />
                        <div>
                          <p className="text-white font-medium">
                            Seats: {booking.seats.join(', ')}
                          </p>
                          <p className="text-gray-400 text-sm">
                            {booking.passengers} Passenger{booking.passengers > 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-start lg:items-end space-y-4">
                    <div className="text-right">
                      <p className="text-2xl font-bold text-golden-500">
                        {booking.totalAmount} ETB
                      </p>
                      <p className="text-gray-400 text-sm capitalize">
                        {booking.paymentStatus}
                      </p>
                    </div>

                    <div className="flex space-x-3">
                      <button
                        onClick={() => handleViewDetails(booking)}
                        className="px-4 py-2 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors flex items-center space-x-2"
                      >
                        <Eye className="h-4 w-4" />
                        <span>View Details</span>
                      </button>

                      {booking.status === 'confirmed' && (
                        <>
                          <button
                            onClick={() => handleCancelBooking(booking.id)}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                          >
                            Cancel
                          </button>

                          {/* Show Request Refund button only if NO refund requested */}
                          {!hasRefundRequest(booking) && (
                            <button
                              onClick={() => handleRequestRefund(booking)}
                              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                            >
                              Request Refund
                            </button>
                          )}

                          {/* Show Refund Requested badge if refund WAS requested */}
                          {hasRefundRequest(booking) && (
                            <span className="px-3 py-2 bg-blue-900/50 text-blue-300 text-sm rounded-lg border border-blue-700 flex items-center">
                              <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                              Refund Requested
                            </span>
                          )}

                          <button
                            onClick={() => handleDownloadTicket(booking)}
                            className="px-4 py-2 bg-golden-600 text-black rounded-lg hover:bg-golden-700 transition-colors flex items-center space-x-2"
                          >
                            <Download className="h-4 w-4" />
                            <span>Ticket</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Details Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-white">Booking Details</h2>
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
                    <p className="text-gray-400 text-sm">Booking Code</p>
                    <p className="text-white font-semibold">{selectedBooking.bookingCode}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">Status</p>
                    <p className={`font-semibold ${getStatusColor(selectedBooking.status)}`}>
                      {selectedBooking.status.charAt(0).toUpperCase() + selectedBooking.status.slice(1)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">Route</p>
                    <p className="text-white font-semibold">{selectedBooking.route.from} → {selectedBooking.route.to}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">Bus</p>
                    <p className="text-white">{selectedBooking.busName} ({selectedBooking.busNumber})</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">Departure</p>
                    <p className="text-white">{selectedBooking.date} at {selectedBooking.time}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-sm">Total Amount</p>
                    <p className="text-golden-500 font-bold">{selectedBooking.totalAmount} ETB</p>
                  </div>
                </div>

                <div className="border-t border-gray-700 pt-4">
                  <h3 className="text-lg font-semibold text-white mb-3">Tickets ({selectedBooking.tickets?.length || 0})</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {selectedBooking.tickets?.map(ticket => (
                      <div key={ticket.id} className="bg-gray-800 rounded-lg p-3">
                        <p className="text-white font-semibold">Seat {ticket.seat_display}</p>
                        <p className="text-gray-400 text-sm">Ticket #{ticket.id}</p>
                        <p className="text-gray-400 text-sm">Seat number: {ticket.seat_number}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-gray-700 pt-4">
                  <h3 className="text-lg font-semibold text-white mb-3">Payment Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-gray-400 text-sm">Payment Status</p>
                      <p className="text-white capitalize">{selectedBooking.paymentStatus}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 text-sm">Booked On</p>
                      <p className="text-white">{new Date(selectedBooking.bookingDate).toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                {/* Refund Information Section */}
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
                <h2 className="text-2xl font-bold text-white">Request Refund</h2>
                <button
                  onClick={() => {
                    setShowRefundModal(false);
                    setSelectedTicket(null);
                    setRefundOptions([]);
                  }}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              {refundOptions.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-300">Loading refund options...</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-gray-800 rounded-lg p-4">
                    <p className="text-gray-400 text-sm">Ticket Details</p>
                    <p className="text-white">Ticket #{selectedTicket.id}</p>
                    <p className="text-gray-300">Seat: {selectedTicket.seat_display}</p>
                  </div>

                  {/* Note about company cancellations */}
                  <div className="bg-yellow-900/30 border border-yellow-700 rounded-lg p-3">
                    <p className="text-yellow-300 text-sm">
                      💡 <span className="font-medium">Note:</span> If the company cancels your trip,
                      you will be notified and automatically refunded 100%.
                    </p>
                  </div>

                  <div>
                    <label className="block text-gray-300 mb-2">Select Refund Reason</label>
                    <div className="space-y-3">
                      {refundOptions.map((option) => {
                        // Add appropriate icon for each reason
                        let icon = '💼';
                        if (option.reason_code === 'medical') icon = '🏥';
                        if (option.reason_code === 'change_of_plans') icon = '📅';
                        if (option.reason_code === 'schedule_conflict') icon = '⏰';
                        if (option.reason_code === 'other') icon = '❓';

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
                                    <span className="mr-1">📄</span> Medical proof required
                                  </p>
                                )}
                              </div>
                              <div className="text-right">
                                <p className="text-golden-500 font-bold text-lg">{option.amount} ETB</p>
                                <p className="text-gray-400 text-sm">{option.percentage}% refund</p>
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
                        <h4 className="text-yellow-800 font-medium">Medical Proof Required (2-3 Documents)</h4>
                      </div>

                      {/* Document 1: Medical Certificate (REQUIRED) */}
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          <span className="text-red-500">*</span> 1. Medical Certificate
                        </label>
                        <div className="flex items-center justify-center w-full">
                          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                            <div className="flex flex-col items-center justify-center pt-5 pb-6">
                              <i className="fas fa-file-medical text-gray-400 text-2xl mb-2"></i>
                              <p className="mb-1 text-sm text-gray-500">
                                <span className="font-semibold">Click to upload</span> or drag and drop
                              </p>
                              <p className="text-xs text-gray-500">PDF, JPG, PNG, DOC (Max 5MB)</p>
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
                                    {Math.round(medicalCertificate.size / 1024)} KB • Medical Certificate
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

                      {/* Document 2: ID Proof Type Selection */}
                      <div className="mb-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          <span className="text-red-500">*</span> 2. Select ID Type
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
                            <p className="text-sm font-medium">National ID</p>
                            <p className="text-xs text-gray-500">Front & Back</p>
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
                            <p className="text-sm font-medium">Passport</p>
                            <p className="text-xs text-gray-500">Main Page</p>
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
                            <p className="text-sm font-medium">Driver's License</p>
                            <p className="text-xs text-gray-500">Front Only</p>
                          </button>
                        </div>
                      </div>

                      {/* Document 3: ID Proof Uploads (Conditional) */}
                      {idProofType && (
                        <div className="mb-4">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            <span className="text-red-500">*</span> 3. Upload {idProofType === 'national_id' ? 'National ID' : idProofType.replace('_', ' ').toUpperCase()}
                          </label>

                          {idProofType === 'national_id' ? (
                            <div className="space-y-3">
                              {/* Front Side */}
                              <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">
                                  Front Side
                                </label>
                                <div className="flex items-center justify-center w-full">
                                  <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                                    <div className="flex flex-col items-center justify-center pt-3 pb-4">
                                      <i className="fas fa-id-card text-gray-400 mb-1"></i>
                                      <p className="text-xs text-gray-500">Front of National ID</p>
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

                              {/* Back Side */}
                              <div>
                                <label className="block text-xs font-medium text-gray-600 mb-1">
                                  Back Side
                                </label>
                                <div className="flex items-center justify-center w-full">
                                  <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                                    <div className="flex flex-col items-center justify-center pt-3 pb-4">
                                      <i className="fas fa-id-card text-gray-400 mb-1"></i>
                                      <p className="text-xs text-gray-500">Back of National ID</p>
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
                                      {idProofType === 'passport' ? 'Passport Main Page' : "Driver's License"}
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
                                          {Math.round(idProofFront.size / 1024)} KB • {idProofType.replace('_', ' ').toUpperCase()}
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

                      {/* Requirements summary */}
                      <div className="p-3 bg-gray-50 rounded border border-gray-200">
                        <p className="text-xs text-gray-600 mb-1">
                          <i className="fas fa-info-circle text-blue-500 mr-1"></i>
                          <strong>Required for medical refund:</strong>
                        </p>
                        <ul className="text-xs text-gray-600 space-y-1">
                          <li className="flex items-center">
                            <i className="fas fa-check text-green-500 mr-2 text-xs"></i>
                            Medical certificate from doctor/hospital
                          </li>
                          <li className="flex items-center">
                            <i className="fas fa-check text-green-500 mr-2 text-xs"></i>
                            Valid ID proof (National ID, Passport, or Driver's License)
                          </li>
                          {idProofType === 'national_id' && (
                            <li className="flex items-center">
                              <i className="fas fa-check text-green-500 mr-2 text-xs"></i>
                              National ID requires both front and back sides
                            </li>
                          )}
                        </ul>
                      </div>
                    </div>
                  )}
                  <div className="flex space-x-3 pt-4">
                    <button
                      onClick={() => {
                        setShowRefundModal(false);
                        setSelectedTicket(null);
                        setRefundOptions([]);
                      }}
                      className="flex-1 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSubmitRefund}
                      disabled={refundLoading}
                      className={`flex-1 px-4 py-2 ${refundLoading ? 'bg-blue-800' : 'bg-blue-600'} text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center`}
                    >
                      {refundLoading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          Processing...
                        </>
                      ) : (
                        'Submit Refund Request'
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

                <h2 className="text-2xl font-bold text-white mb-2">Refund Request Submitted!</h2>
                <p className="text-gray-300 mb-6">
                  Your refund request has been submitted for review.
                </p>
              </div>

              <div className="bg-gray-800 rounded-lg p-4 mb-6">
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Ticket</span>
                    <span className="text-white">#{refundSuccessData.ticketId} (Seat {refundSuccessData.seat})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Refund Amount</span>
                    <span className="text-golden-500 font-bold">{refundSuccessData.amount} ETB</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Percentage</span>
                    <span className="text-white">{refundSuccessData.percentage}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Status</span>
                    <span className="text-yellow-400 capitalize">{refundSuccessData.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Request ID</span>
                    <span className="text-white font-mono">{refundSuccessData.refund_request_id}</span>
                  </div>
                </div>
              </div>

              <div className="bg-blue-900/30 border border-blue-700 rounded-lg p-4 mb-6">
                <h3 className="text-white font-semibold mb-2">📋 What happens next?</h3>
                <ul className="text-gray-300 text-sm space-y-1">
                  <li>• ✅ Your refund has been approved</li>
                  <li>• Refund amount: <span className="text-golden-500 font-bold">{refundSuccessData.amount} ETB</span></li>
                  <li>• Refund will be credited to your original payment method</li>
                  <li>• Contact support if you have any questions</li>
                </ul>
              </div>

              <button
                onClick={async () => {
                  setShowSuccessModal(false);
                  setRefundSuccessData(null);
                  // Refresh bookings to show updated status
                  await refreshBookings();
                }}
                className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                Got it, thanks!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyBookings;