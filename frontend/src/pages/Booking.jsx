import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, User, CreditCard, CheckCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import StripePaymentWrapper from '../components/StripePaymentWrapper';

const Booking = () => {
  const { busId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, token } = useAuth();
  const [availableSeatsCount, setAvailableSeatsCount] = useState(0);
  const [step, setStep] = useState(1);
  const [seats, setSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [passengerInfo, setPassengerInfo] = useState({
    fullName: '',
    email: '',
    phone: '',
    countryCode: '+251',
  });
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

  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const date = searchParams.get('date') || '';
  const passengers = parseInt(searchParams.get('passengers') || '1');
  const basePrice = selectedSeats.length * (busData?.price || 0);
  const totalPrice = ticketType === 'refundable'
    ? Math.round(basePrice * 1.15)
    : basePrice;
  const priceParam = searchParams.get('price') || '0';
  const priceFromUrl = parseFloat(priceParam);
  useEffect(() => {
    const fetchScheduleData = async () => {
      try {
        console.log(`📡 ========== BOOKING.JSX - START FETCH ==========`);
        console.log(`📡 Booking.jsx: Starting fetch for busId: ${busId}`);
        console.log(`📡 Booking.jsx: Full URL: http://127.0.0.1:8000/api/schedules/${busId}/`);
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

        // Make the API call
        const response = await fetch(`http://127.0.0.1:8000/api/schedules/${busId}/`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          },
        });

        console.log("📡 Booking.jsx: Response received");
        console.log("📡 Booking.jsx: Response status:", response.status);
        console.log("📡 Booking.jsx: Response status text:", response.statusText);
        console.log("📡 Booking.jsx: Response OK:", response.ok);

        // Log headers
        const headers = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        console.log("📡 Booking.jsx: Response headers:", headers);

        if (!response.ok) {
          // Try to get error message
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

        // Parse successful response
        const data = await response.json();
        console.log("📡 Booking.jsx: Full API response object:", data);
        console.log("📡 Booking.jsx: Response success:", data.success);

        if (!data.success) {
          console.error("📡 Booking.jsx: API returned success=false:", data.message);
          throw new Error(data.message || "API returned failure");
        }

        const schedule = data.schedule;
        console.log("📡 Booking.jsx: Schedule data:", schedule);
        console.log("📡 Booking.jsx: Schedule ID in response:", schedule?.id);
        console.log("📡 Booking.jsx: Expected busId:", busId);
        console.log("📡 Booking.jsx: IDs match:", schedule?.id == busId);

        if (!schedule || !schedule.id) {
          console.error("📡 Booking.jsx: No schedule data in response");
          throw new Error("No schedule data received");
        }

        // Log schedule details
        console.log("📡 Booking.jsx: Schedule route:", schedule.route);
        console.log("📡 Booking.jsx: Schedule bus:", schedule.bus);
        console.log("📡 Booking.jsx: Schedule price:", schedule.price);
        console.log("📡 Booking.jsx: Price from URL (fallback):", priceFromUrl);
        console.log("📡 Booking.jsx: Available seats:", schedule.available_seats);
        console.log("📡 Booking.jsx: Departure time:", schedule.departure_time);
        console.log("📡 Booking.jsx: Arrival time:", schedule.arrival_time);

        // Process the schedule data
        setScheduleId(schedule.id);

        const departureTime = formatTimeFromDateTime(schedule.departure_time);
        const arrivalTime = formatTimeFromDateTime(schedule.arrival_time);
        const scheduleDate = new Date(schedule.departure_time).toISOString().split('T')[0];

        console.log("📡 Booking.jsx: Formatted times - Departure:", departureTime, "Arrival:", arrivalTime);
        console.log("📡 Booking.jsx: Schedule date:", scheduleDate);

        setBusData({
          id: schedule.id,
          busId: schedule.bus.id,
          busName: schedule.bus.bus_type || 'Golden Bus',
          busNumber: schedule.bus.plate_number,
          route: {
            from: schedule.route.departure || from, // Fallback to URL params
            to: schedule.route.destination || to,   // Fallback to URL params
            duration: calculateDuration(schedule.departure_time, schedule.arrival_time)
          },
          departureTime: departureTime,
          arrivalTime: arrivalTime,
          departureDateTime: schedule.departure_time,
          price: schedule.price || priceFromUrl || 300, // Use schedule price first, then URL param, then default
          capacity: schedule.bus.capacity || 45,
          scheduleDate: scheduleDate
        });

        console.log("📡 Booking.jsx: BusData set:", {
          id: schedule.id,
          busId: schedule.bus.id,
          price: schedule.price || priceFromUrl || 300,
          capacity: schedule.bus.capacity || 45
        });

        // Fetch seat availability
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
        console.error("📡 Booking.jsx: Fetch error stack:", error.stack);
        console.error(`📡 ========== END ERROR ==========`);

        // Try fallback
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
        console.log(`🔍 Token value: ${token ? `${token.substring(0, 10)}...` : 'NO TOKEN'}`);
        console.log(`🔍 isAuthenticated: ${isAuthenticated}`);
        console.log(`🔍 Full URL: http://localhost:8000/api/schedules/${scheduleId}/user-ticket-count/`);

        if (!token) {
          console.error("❌ No token available, skipping user ticket count check");
          setUserTicketsCount(0);
          return;
        }

        const response = await fetch(`http://localhost:8000/api/schedules/${scheduleId}/user-ticket-count/`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`
          }
        });

        console.log(`🔍 Response status: ${response.status}`);
        console.log(`🔍 Response status text: ${response.statusText}`);

        // Check for 401 Unauthorized
        if (response.status === 401) {
          console.error("❌ 401 Unauthorized - Token might be invalid or expired");
          console.error("❌ Check if token is correct:", token);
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
          // Try to get error details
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
        console.error("❌ Error details:", error.message);
        setUserTicketsCount(0);
      }
    };
    const fetchUserTicketsFallback = async (scheduleId) => {
      try {
        const ticketsResponse = await fetch(`http://localhost:8000/api/tickets/?schedule_id=${scheduleId}`, {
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
        const response = await fetch('http://127.0.0.1:8000/api/schedules/');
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

      const response = await fetch(`http://127.0.0.1:8000/api/schedules/${scheduleId}/seats/`);

      if (response.ok) {
        const seatData = await response.json();
        console.log("✅ REAL Seat data from API:", seatData);

        let occupiedSeats = [];
        let availableSeats = 0;

        if (seatData.occupied_seats) {
          occupiedSeats = seatData.occupied_seats.map(seat => parseInt(seat));
          availableSeats = seatData.available_seats || (capacity - occupiedSeats.length);
        } else {
          console.log("⚠️ Unexpected seat data format, using default");
          occupiedSeats = [];
          availableSeats = capacity;
        }

        console.log(`📊 Occupied seats (as numbers): ${occupiedSeats.length} (${occupiedSeats.join(', ')})`);
        console.log(`📊 Available seats: ${availableSeats}`);
        console.log(`📊 Bus capacity: ${capacity}`);

        console.log(`🔍 Is seat 39 in occupiedSeats? ${occupiedSeats.includes(39)}`);
        console.log(`🔍 Is seat 40 in occupiedSeats? ${occupiedSeats.includes(40)}`);

        let debugText = `Occupied seats from API: [${occupiedSeats.join(', ')}]\n`;
        debugText += `Bus capacity: ${capacity}\n`;
        debugText += `Seats that should be RED:\n`;
        occupiedSeats.forEach(seatNum => {
          const row = Math.ceil(seatNum / 4);
          const letter = String.fromCharCode(65 + ((seatNum - 1) % 4));
          debugText += `  - Seat ${seatNum} (${row}${letter}) - ${occupiedSeats.includes(seatNum) ? 'RED' : 'GREEN'}\n`;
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

          if (i === 39 || i === 40) {
            console.log(`🔍 Created seat ${seatNumber} (${i}): isOccupied=${isOccupied}, isAvailable=${!isOccupied}`);
          }
        }

        setSeats(seatLayout);
        setAvailableSeatsCount(availableSeats);

        console.log("🔍 DEBUG - First 12 seats:");
        seatLayout.slice(0, 12).forEach(seat => {
          console.log(`Seat ${seat.number} (${seat.seatNumber}): isAvailable=${seat.isAvailable}`);
        });

        const seat39 = seatLayout.find(s => s.seatNumber === 39);
        const seat40 = seatLayout.find(s => s.seatNumber === 40);
        if (seat39) {
          console.log(`Seat 39 (${seat39.number}): isAvailable=${seat39.isAvailable}, isOccupied=${!seat39.isAvailable}`);
          console.log(`  - occupiedSeats.includes(39) = ${occupiedSeats.includes(39)}`);
        }
        if (seat40) {
          console.log(`Seat 40 (${seat40.number}): isAvailable=${seat40.isAvailable}, isOccupied=${!seat40.isAvailable}`);
          console.log(`  - occupiedSeats.includes(40) = ${occupiedSeats.includes(40)}`);
        }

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
      alert(`Seat ${seat?.number} is already booked! Please select an available seat.`);
      return;
    }

    const remainingSlots = 6 - userTicketsCount;
    if (selectedSeats.length >= remainingSlots) {
      alert(`You can only book ${remainingSlots} more seat(s) for this schedule. You already have ${userTicketsCount} ticket(s).`);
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

    if (seat.seatNumber === 39 || seat.seatNumber === 40) {
      console.log(`🎨 DEBUG Seat ${seat.number} (${seat.seatNumber}):`);
      console.log(`  - isAvailable: ${seat.isAvailable}`);
      console.log(`  - Should be: ${seat.isAvailable ? 'GREEN (Available)' : 'RED (Occupied)'}`);
      console.log(`  - Type: ${seat.type}`);
    }

    if (!seat.isAvailable) {
      if (seat.seatNumber === 39 || seat.seatNumber === 40) {
        console.log(`✅ Seat ${seat.number} is correctly marked as RED`);
      }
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
        return `Please select exactly ${passengers} seat${passengers > 1 ? 's' : ''} for your journey.`;
      }
      return null;
    }

    if (step === 2) {
      if (!passengerInfo.fullName?.trim()) {
        return "Full name is required.";
      }
      if (passengerInfo.fullName.trim().length < 2) {
        return "Full name must be at least 2 characters long.";
      }
      if (!/^[a-zA-Z\s\-']+$/.test(passengerInfo.fullName.trim())) {
        return "Full name can only contain letters, spaces, hyphens, and apostrophes.";
      }

      if (!passengerInfo.email?.trim()) {
        return "Email address is required.";
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(passengerInfo.email.trim())) {
        return "Please enter a valid email address (e.g., example@email.com).";
      }

      if (!passengerInfo.phone?.trim()) {
        return "Phone number is required.";
      }

      const cleanPhone = passengerInfo.phone.replace(/[\s\-]/g, '');

      if (!/^\d+$/.test(cleanPhone)) {
        return "Phone number can only contain numbers, spaces, or hyphens.";
      }

      if (passengerInfo.countryCode === '+251') {
        if (cleanPhone.length !== 9) {
          return "Ethiopian phone number must be 9 digits (excluding country code).";
        }
        if (!/^9\d{8}$/.test(cleanPhone)) {
          return "Ethiopian phone number must start with 9.";
        }
      }

      return null;
    }

    return null;
  };

  const handleNextStep = () => {
    const validationError = validateStep();

    if (validationError) {
      alert(`❌ ${validationError}`);
      return;
    }

    setStep(step + 1);
  };

  const handleBackStep = () => {
    if (step === 1) {
      if (selectedSeats.length > 0) {
        const confirmLeave = window.confirm(
          "You have selected seats. Are you sure you want to go back to search? Your seat selection will be lost."
        );
        if (confirmLeave) {
          navigate('/search');
        }
      } else {
        navigate('/search');
      }
    } else if (step === 3) {
      setShowStripeForm(false);
      setPaymentIntentId(null);
      setClientSecret(null);
      setStep(step - 1);
    } else {
      setStep(step - 1);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !token) {
      alert('Please log in to book tickets');
      navigate('/login');
      return;
    }
  }, [isAuthenticated, token, navigate]);

  const handlePayment = async () => {
    setLoading(true);

    try {
      const authToken = token;

      if (!authToken) {
        alert('Please log in to make a payment');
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
        const pingResponse = await fetch('http://localhost:8000/', {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
          }
        });
        console.log("✅ Backend is reachable");
      } catch (pingError) {
        console.error("❌ Cannot reach backend:", pingError);
        alert('❌ Cannot connect to payment server.\n\nPlease make sure:\n1. Backend server is running\n2. Run this command: python manage.py runserver\n3. Check the Django terminal for errors');
        setLoading(false);
        return;
      }

      const paymentResponse = await fetch('http://localhost:8000/api/create-booking-payment/', {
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
          throw new Error(`Payment endpoint not found (404). The API route may be missing.`);
        } else if (paymentResponse.status === 500) {
          throw new Error(`Server error (500). Check Django terminal for details.`);
        } else if (paymentResponse.status === 403) {
          throw new Error(`Authentication error (403). Please log in again.`);
        } else {
          throw new Error(`Server returned: ${paymentResponse.status}`);
        }
      }

      const paymentData = await paymentResponse.json();
      console.log("✅ Payment response data:", paymentData);

      if (paymentData.status === 'success' && paymentData.client_secret) {
        setPaymentIntentId(paymentData.payment_intent_id);
        setClientSecret(paymentData.client_secret);
        setShowStripeForm(true);
      } else {
        alert(`Payment Error: ${paymentData.message || paymentData.error || 'Unknown error'}`);
        setShowStripeForm(false);
        setPaymentIntentId(null);
        setClientSecret(null);
      }
    } catch (error) {
      console.error('❌ Payment error details:', error);

      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        alert(`❌ Network Error: Cannot connect to payment server.\n\nTroubleshooting steps:\n1. Make sure Django server is running: python manage.py runserver\n2. Check that port 8000 is not blocked\n3. Look at Django terminal for any error messages`);
      } else if (error.message.includes('endpoint not found')) {
        alert(`❌ API Error: ${error.message}\n\nMake sure you have these API endpoints in urls.py:\n- /api/create-booking-payment/\n- /api/confirm-payment/`);
      } else if (error.message.includes('Authentication error')) {
        alert(`❌ Session Expired: ${error.message}\n\nPlease log in again.`);
        navigate('/login');
      } else {
        alert(`❌ Payment failed: ${error.message}`);
      }

      setShowStripeForm(false);
      setPaymentIntentId(null);
      setClientSecret(null);
    } finally {
      setLoading(false);
    }
  };

  // Add this function before handlePaymentSuccess
  const checkSeatAvailability = async (scheduleId, seatNumbers) => {
    try {
      const response = await fetch(`http://localhost:8000/api/schedules/${scheduleId}/seats/`);
      if (!response.ok) throw new Error('Failed to fetch seat data');

      const data = await response.json();
      if (!data.success) throw new Error(data.message);

      // Check if our selected seats are still available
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
          ? `Seats ${unavailableSeats.join(', ')} are no longer available`
          : 'All seats available'
      };
    } catch (error) {
      console.error('Seat check error:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to check seat availability'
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

      // 🔥 NEW: Check seats before confirming payment
      console.log("🔍 Checking seat availability before confirmation...");
      const seatCheck = await checkSeatAvailability(scheduleIdToUse, seatNumbers);

      if (!seatCheck.success) {
        console.error("❌ Seat conflict detected:", seatCheck.message);
        alert(`❌ Seat conflict!\n\n${seatCheck.message}\n\nPlease select different seats.`);
        // Refresh the page to show updated seat map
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

      const confirmResponse = await fetch('http://localhost:8000/api/confirm-payment/', {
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
          throw new Error(`Confirmation endpoint not found (404). Make sure /api/confirm-payment/ exists.`);
        }
        try {
          const errorData = JSON.parse(responseText);
          throw new Error(errorData.message || errorData.error || `Booking failed: ${confirmResponse.status}`);
        } catch (parseError) {
          throw new Error(`Booking failed: ${responseText.substring(0, 200)}`);
        }
      }

      const confirmData = JSON.parse(responseText);
      console.log("✅ Booking confirmed:", confirmData);

      if (confirmData.status === 'success') {
        setBookingConfirmation(confirmData);
        setStep(4);
      } else {
        throw new Error(confirmData.message || 'Booking confirmation failed');
      }

    } catch (error) {
      console.error('❌ Confirmation error:', error);

      if (error.message.includes('Failed to fetch') ||
        error.message.includes('NetworkError') ||
        error.message.includes('cannot connect')) {
        alert(`❌ Network Error: ${error.message}\n\nCheck Django server is running: python manage.py runserver`);
      }
      else if (error.message && error.message.includes('stripe_transaction_id')) {
        alert(`❌ Database Error: Please contact support with payment reference: ${paymentIntentId}`);
      }
      else if (error.message && error.message.includes('Maximum 6 tickets')) {
        alert(`❌ Booking Limit: ${error.message}`);
        navigate('/bookings');
      }
      else if (error.message && (error.message.includes('Seat') || error.message.includes('already taken') || error.message.includes('already booked') || error.message.includes('Duplicate entry'))) {
        alert(`❌ Seat Conflict: ${error.message}\n\nPlease refresh the page and select different seats.`);
        window.location.reload();
      }
      else if (error.message && error.message.includes('unpublished schedule')) {
        alert(`❌ Schedule Error: ${error.message}`);
        navigate('/search');
      }
      else {
        alert(`❌ Booking Error: ${error.message}`);
      }
    }
  };

  const handlePaymentError = (errorMessage) => {
    alert(`Payment Error: ${errorMessage}`);
    setShowStripeForm(false);
  };

  const refreshSeats = async () => {
    if (busData && scheduleId) {
      console.log("🔄 Manually refreshing seats...");
      await fetchSeatAvailability(busData.capacity, scheduleId);
    }
  };

  if (loading && !busData) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-golden-500 mx-auto"></div>
          <p className="text-white mt-4">Loading bus information...</p>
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
              {step === 1 ? "Back to Search" :
                step === 2 ? "Back to Seats" :
                  step === 3 ? "Back to Passenger Info" :
                    "Back"}
            </span>
          </button>
          <h1 className="text-2xl font-bold text-white">Book Your Journey</h1>
        </div>

        {busData && (
          <div className="bg-gray-900 rounded-2xl p-6 mb-8 border border-gray-700">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <span className="text-gray-400 text-sm">Bus</span>
                <p className="text-white font-semibold">{busData.busName}</p>
                <p className="text-gray-400 text-sm">{busData.busNumber}</p>
              </div>
              <div>
                <span className="text-gray-400 text-sm">Route</span>
                <p className="text-white font-semibold">{busData.route.from} → {busData.route.to}</p>
                <p className="text-gray-400 text-sm">{busData.route.duration}</p>
              </div>
              <div>
                <span className="text-gray-400 text-sm">Date & Time</span>
                <p className="text-white font-semibold">{date} at {busData.departureTime}</p>
                <p className="text-gray-400 text-xs">Arrival: {busData.arrivalTime}</p>
              </div>
              <div>
                <span className="text-gray-400 text-sm">Passengers</span>
                <p className="text-white font-semibold">{passengers}</p>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center space-x-4">
            {[1, 2, 3, 4].map((stepNum) => (
              <div key={stepNum} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step >= stepNum ? 'bg-golden-500 text-black' : 'bg-gray-700 text-gray-400'
                  }`}>
                  {step > stepNum ? <CheckCircle className="h-5 w-5" /> : stepNum}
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
                <h2 className="text-xl font-semibold text-white">Select Your Seats</h2>
                <button
                  onClick={refreshSeats}
                  disabled={isFetchingSeats}
                  className="flex items-center space-x-2 text-golden-400 hover:text-golden-300 disabled:text-gray-500"
                >
                  <RefreshCw className={`w-4 h-4 ${isFetchingSeats ? 'animate-spin' : ''}`} />
                  <span>{isFetchingSeats ? 'Refreshing...' : 'Refresh Seats'}</span>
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
                    <p className="text-gray-400 text-sm">Total Seats</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-green-400">{availableSeatsCount}</p>
                    <p className="text-gray-400 text-sm">Available Now</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-red-400">{(busData?.capacity || 45) - (availableSeatsCount || 0)}</p>
                    <p className="text-gray-400 text-sm">Already Booked</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-golden-500">{passengers}</p>
                    <p className="text-gray-400 text-sm">You Need</p>
                  </div>
                </div>
              </div>

              {userTicketsCount > 0 && (
                <div className="bg-yellow-500/10 border border-yellow-500 rounded-lg p-3 mb-6">
                  <p className="text-yellow-400 text-sm">
                    ⚠️ You already have {userTicketsCount} ticket(s) for this schedule.
                    You can book up to {6 - userTicketsCount} more seat(s).
                  </p>
                </div>
              )}

              <div className="flex items-center space-x-6 mb-6">
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-green-500 rounded border-2 border-green-700"></div>
                  <span className="text-gray-400 text-sm">Available</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-yellow-500 rounded border-2 border-yellow-700"></div>
                  <span className="text-gray-400 text-sm">Selected</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-red-500 rounded border-2 border-red-700"></div>
                  <span className="text-gray-400 text-sm">Occupied</span>
                </div>
              </div>

              <div className="bg-gray-800 rounded-xl p-6 mb-6">
                <div className="text-center mb-6">
                  <div className="inline-block bg-blue-600 px-6 py-3 rounded-lg text-white text-sm font-semibold border-2 border-blue-400">
                    🚌 Driver & Entrance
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
                                title={`Seat ${seat.number} - ${seat.type} - ${seat.isAvailable ? 'Available' : 'Occupied'}`}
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
                                title={`Seat ${seat.number} - ${seat.type} - ${seat.isAvailable ? 'Available' : 'Occupied'}`}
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
                      🚪 Back Door & Luggage
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-center">
                <div className="bg-gray-800 rounded-lg p-4 mb-4">
                  <p className="text-gray-300">
                    <span className="text-golden-400 font-semibold">{selectedSeats.length}</span> of
                    <span className="text-green-400 font-semibold"> {passengers}</span> seats selected
                  </p>
                  {availableSeatsCount < passengers && (
                    <p className="text-red-400 text-sm mt-1">
                      ⚠️ Only {availableSeatsCount} seats available - you may need to adjust your selection
                    </p>
                  )}
                  {userTicketsCount > 0 && selectedSeats.length > (6 - userTicketsCount) && (
                    <p className="text-red-400 text-sm mt-1">
                      ⚠️ You can only select {6 - userTicketsCount} more seat(s)
                    </p>
                  )}
                </div>

                <button
                  onClick={handleNextStep}
                  disabled={selectedSeats.length !== passengers}
                  className="bg-golden-600 hover:bg-golden-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-black font-semibold py-3 px-8 rounded-lg transition-colors"
                >
                  Continue to Passenger Info →
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-xl font-semibold text-white mb-6">Passenger Information</h2>

              <div className="mb-8 p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
                <h3 className="text-lg font-semibold text-white mb-4">Choose Your Ticket Type</h3>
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
                        <span className="font-semibold text-white">Non-Refundable</span>
                        <span className="text-white font-bold">{busData?.price} ETB</span>
                      </div>
                      <p className="text-gray-400 text-sm">
                        Standard price • No refunds if you cancel
                      </p>
                      <div className="mt-3 flex items-center text-red-400 text-sm">
                        <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                        Save 15% • Cannot cancel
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
                        <span className="font-semibold text-white">Refundable</span>
                        <span className="text-green-400 font-bold">
                          {Math.round(busData?.price * 1.15)} ETB
                        </span>
                      </div>
                      <p className="text-gray-400 text-sm">
                        Get money back if plans change
                      </p>
                      <div className="mt-3 flex items-center text-green-400 text-sm">
                        <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        {'+15% • 80% refund >6h • 50% refund <6h'}
                      </div>
                    </div>
                  </button>
                </div>

                <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500 rounded-lg">
                  <p className="text-blue-400 text-sm">
                    💡 <strong>Refund Policy:</strong> Refundable tickets get 80% back if cancelled more than 6 hours before departure, 50% if less than 6 hours. Non-refundable tickets only refunded if WE cancel the schedule.
                  </p>
                  <p className="text-blue-400 text-xs mt-1">
                    📅 <strong>Holiday Policy:</strong> 100% refund during Ethiopian holidays for all ticket types.
                  </p>
                </div>
              </div>

              <div className="max-w-md mx-auto space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={passengerInfo.fullName}
                    onChange={(e) => setPassengerInfo({ ...passengerInfo, fullName: e.target.value })}
                    className="w-full bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-golden-500"
                    placeholder="Enter your full name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={passengerInfo.email}
                    onChange={(e) => setPassengerInfo({ ...passengerInfo, email: e.target.value })}
                    className="w-full bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-golden-500"
                    placeholder="Enter your email"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Phone Number *
                  </label>
                  <div className="flex space-x-2">
                    <div className="w-2/5">
                      <select
                        value={passengerInfo.countryCode || '+251'}
                        onChange={(e) => setPassengerInfo({ ...passengerInfo, countryCode: e.target.value })}
                        className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-3 text-white focus:outline-none focus:border-golden-500 appearance-none cursor-pointer"
                      >
                        <option value="+251">🇪🇹 Ethiopia +251</option>
                        <option value="+1">🇺🇸 USA +1</option>
                        <option value="+44">🇬🇧 UK +44</option>
                        <option value="+91">🇮🇳 India +91</option>
                        <option value="+86">🇨🇳 China +86</option>
                        <option value="+81">🇯🇵 Japan +81</option>
                        <option value="+49">🇩🇪 Germany +49</option>
                        <option value="+33">🇫🇷 France +33</option>
                        <option value="+39">🇮🇹 Italy +39</option>
                        <option value="+34">🇪🇸 Spain +34</option>
                        <option value="+7">🇷🇺 Russia +7</option>
                        <option value="+55">🇧🇷 Brazil +55</option>
                        <option value="+52">🇲🇽 Mexico +52</option>
                        <option value="+61">🇦🇺 Australia +61</option>
                        <option value="+64">🇳🇿 New Zealand +64</option>
                        <option value="+82">🇰🇷 South Korea +82</option>
                        <option value="+65">🇸🇬 Singapore +65</option>
                        <option value="+60">🇲🇾 Malaysia +60</option>
                        <option value="+62">🇮🇩 Indonesia +62</option>
                        <option value="+63">🇵🇭 Philippines +63</option>
                        <option value="+66">🇹🇭 Thailand +66</option>
                        <option value="+84">🇻🇳 Vietnam +84</option>
                        <option value="+90">🇹🇷 Turkey +90</option>
                        <option value="+20">🇪🇬 Egypt +20</option>
                        <option value="+27">🇿🇦 South Africa +27</option>
                        <option value="+234">🇳🇬 Nigeria +234</option>
                        <option value="+254">🇰🇪 Kenya +254</option>
                        <option value="+255">🇹🇿 Tanzania +255</option>
                        <option value="+256">🇺🇬 Uganda +256</option>
                        <option value="+971">🇦🇪 UAE +971</option>
                        <option value="+966">🇸🇦 Saudi Arabia +966</option>
                        <option value="+974">🇶🇦 Qatar +974</option>
                        <option value="+965">🇰🇼 Kuwait +965</option>
                        <option value="+973">🇧🇭 Bahrain +973</option>
                        <option value="+968">🇴🇲 Oman +968</option>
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
                        title="Please enter only numbers, spaces, or hyphens"
                      />
                    </div>
                  </div>
                  {passengerInfo.phone && (
                    <p className="text-xs text-golden-400 mt-1">
                      📞 Full number: {passengerInfo.countryCode || '+251'} {passengerInfo.phone}
                    </p>
                  )}
                </div>

                <div className="flex justify-center pt-4">
                  <button
                    onClick={handleNextStep}
                    className="bg-golden-600 hover:bg-golden-700 text-black font-semibold py-3 px-8 rounded-lg transition-colors"
                  >
                    Continue to Payment →
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="text-xl font-semibold text-white mb-6">Payment</h2>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Payment Method</h3>

                  <div className="bg-blue-500/10 border border-blue-500 rounded-lg p-4 mb-4">
                    <p className="text-blue-400 text-sm">
                      💰 Total Amount: {totalPrice} ETB ≈ ${(totalPrice * 0.0065).toFixed(2)} USD
                    </p>
                    <p className="text-blue-400 text-xs mt-1">
                      Exchange rate: 1 ETB = $0.0065 USD
                    </p>
                    <p className="text-blue-400 text-xs mt-1">
                      Ticket Type: <span className={ticketType === 'refundable' ? 'text-green-400' : 'text-red-400'}>
                        {ticketType === 'refundable' ? 'Refundable (+15%)' : 'Non-Refundable'}
                      </span>
                    </p>
                  </div>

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
                        <span className="text-white">Credit/Debit Card (Stripe)</span>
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
                          Back to payment methods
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
                        onClick={handlePayment}
                        disabled={loading}
                        className="w-full bg-golden-600 hover:bg-golden-700 disabled:bg-gray-600 text-black font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center"
                      >
                        {loading ? (
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-black"></div>
                        ) : (
                          `Pay ${totalPrice} ETB`
                        )}
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Booking Summary</h3>
                  <div className="bg-gray-800 rounded-lg p-4 space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Route</span>
                      <span className="text-white">{busData?.route.from || from} → {busData?.route.to || to}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Date</span>
                      <span className="text-white">{date}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Time</span>
                      <span className="text-white">{busData?.departureTime}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Seats</span>
                      <span className="text-white">
                        {selectedSeats.map(id => {
                          const seat = seats.find(s => s.id === id);
                          return seat ? seat.number : id;
                        }).join(', ')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Ticket Type</span>
                      <span className={`font-semibold ${ticketType === 'refundable' ? 'text-green-500' : 'text-red-500'}`}>
                        {ticketType === 'refundable' ? 'Refundable' : 'Non-Refundable'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Price per seat</span>
                      <span className="text-white">{busData?.price} ETB</span>
                    </div>
                    <div className="border-t border-gray-700 pt-3">
                      <div className="flex justify-between font-semibold">
                        <span className="text-white">Total</span>
                        <span className="text-golden-500">{totalPrice} ETB</span>
                      </div>
                      <div className="flex justify-between text-sm text-blue-400 mt-1">
                        <span>Amount in USD:</span>
                        <span>${(totalPrice * 0.0065).toFixed(2)} USD</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 4 && bookingConfirmation && (
            <div className="text-center py-8">
              <CheckCircle className="h-16 w-16 text-golden-500 mx-auto mb-6" />
              <h2 className="text-2xl font-semibold text-white mb-4">Booking Confirmed!</h2>
              <p className="text-gray-300 mb-6">
                Your booking has been successfully confirmed. You will receive a confirmation email shortly.
              </p>

              <div className="bg-gray-800 rounded-lg p-6 max-w-md mx-auto mb-6">
                <div className="space-y-4 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">Booking ID</span>
                    <span className="text-white font-mono text-lg font-bold">
                      {bookingConfirmation?.booking?.booking_reference ||
                        bookingConfirmation?.booking_reference ||
                        `GB${Date.now().toString().slice(-6)}`}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">Ticket Type</span>
                    <span className={`font-semibold ${ticketType === 'refundable' ? 'text-green-500' : 'text-red-500'}`}>
                      {ticketType === 'refundable' ? 'Refundable (+15%)' : 'Non-Refundable'}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">Route</span>
                    <span className="text-white font-semibold">
                      {bookingConfirmation?.route ||
                        bookingConfirmation?.booking_details?.route ||
                        `${from} → ${to}`}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">Travel Date</span>
                    <span className="text-white">
                      {bookingConfirmation?.travel_date ?
                        new Date(bookingConfirmation.travel_date).toLocaleDateString() :
                        bookingConfirmation?.booking_details?.travel_date ?
                          new Date(bookingConfirmation.booking_details.travel_date).toLocaleDateString() :
                          date || busData?.scheduleDate}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">Departure Time</span>
                    <span className="text-white">
                      {bookingConfirmation?.departure_time ?
                        formatTimeFromDateTime(bookingConfirmation.departure_time) :
                        bookingConfirmation?.booking_details?.departure_time ?
                          formatTimeFromDateTime(bookingConfirmation.booking_details.departure_time) :
                          busData?.departureTime}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">Bus</span>
                    <span className="text-white">
                      {bookingConfirmation?.booking_details?.bus_number || busData?.busNumber}
                      ({bookingConfirmation?.booking_details?.bus_type || busData?.busName})
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-400">Seats</span>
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
                      <span className="text-white">Total Paid</span>
                      <span className="text-golden-500">
                        {bookingConfirmation?.amount_paid_etb || totalPrice} ETB
                      </span>
                    </div>
                    <div className="flex justify-between text-sm text-blue-400 mt-1">
                      <span>Equivalent in USD:</span>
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
                  View My Bookings
                </button>
                <button
                  onClick={() => navigate('/search')}
                  className="bg-gray-600 hover:bg-gray-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                  Book Another Trip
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