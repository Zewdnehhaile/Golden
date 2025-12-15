import React, { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { MapPin, Calendar, Clock, Users, Filter, ChevronDown, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const Search = ({ openLoginModal }) => {
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  console.log("🔍 Search.jsx - openLoginModal prop received:", typeof openLoginModal);
  console.log("🔍 Search.jsx - openLoginModal is function:", typeof openLoginModal === 'function');
  // State variables
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    from: '',
    to: '',
    date: '',
    passengers: '1'
  });

  // Advanced filters state
  const [filters, setFilters] = useState({
    priceRange: [0, 5000],
    departureTime: 'any',
    sortBy: 'departure_time'
  });

  // Show details state
  const [showDetails, setShowDetails] = useState({});

  // Get search parameters from URL or use defaults
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const today = new Date().toISOString().split('T')[0];
  const date = searchParams.get('date') || today;
  const passengers = searchParams.get('passengers') || '1';

  // Common Ethiopian cities for dropdown
  const commonEthiopianCities = [
    'Addis Ababa',
    'Dire Dawa',
    'Adama',
    'Mekele',
    'Gondar',
    'Bahir Dar',
    'Hawassa',
    'Jimma',
    'Harar',
    'Dessie',
    'Asella',
    'Arba Minch',
    'Jijiga',
    'Shashamane',
    'Debre Markos',
    'Sodo',
    'Adigrat',
    'Nekemte',
    'Debre Birhan',
    'Assosa'
  ];

  // Initialize form data from URL params
  useEffect(() => {
    setFormData({
      from: from,
      to: to,
      date: date,
      passengers: passengers
    });
  }, [from, to, date, passengers]);

  // Convert UTC time from backend to LOCAL Ethiopian time (UTC+3)
  const convertToLocalTime = (utcDateTime) => {
    try {
      const date = new Date(utcDateTime);

      // Ethiopia is UTC+3, so add 3 hours
      const ethiopianTime = new Date(date.getTime() + (3 * 60 * 60 * 1000));

      return ethiopianTime;
    } catch (error) {
      console.error('Error converting time:', error);
      return new Date();
    }
  };

  // Format time to 12-hour format (AM/PM) - LOCAL TIME
  const formatTime = (utcDateTime) => {
    try {
      const localDate = convertToLocalTime(utcDateTime);
      return localDate.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    } catch (error) {
      console.error('Error formatting time:', error);
      return '--:--';
    }
  };

  // Format date - LOCAL TIME
  const formatDate = (utcDateTime) => {
    try {
      const localDate = convertToLocalTime(utcDateTime);
      return localDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return '-- --- --';
    }
  };

  // Calculate duration in hours and minutes
  const calculateDuration = (departureUTC, arrivalUTC) => {
    try {
      const departure = convertToLocalTime(departureUTC);
      const arrival = convertToLocalTime(arrivalUTC);

      const durationMs = arrival - departure;
      const durationHours = Math.floor(durationMs / (1000 * 60 * 60));
      const durationMinutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));

      if (durationHours > 0 && durationMinutes > 0) {
        return `${durationHours}h ${durationMinutes}m`;
      } else if (durationHours > 0) {
        return `${durationHours}h`;
      } else {
        return `${durationMinutes}m`;
      }
    } catch (error) {
      console.error('Error calculating duration:', error);
      return '--';
    }
  };

  // Handle logout with proper redirect
  const handleLogout = () => {
    if (logout) {
      logout();
    }
    navigate('/');
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Fetch published schedules from API
  const fetchSchedules = async () => {
    try {
      console.log('🔍 STARTING fetchSchedules');
      console.log('🔍 Parameters:', { from, to, date });

      setLoading(true);

      // Don't fetch if search parameters are not valid
      if (!from || !to) {
        console.log('🔍 Search parameters missing, not fetching');
        setBuses([]);
        setLoading(false);
        return;
      }

      // Build query parameters based on search
      let apiUrl = "http://localhost:8000/api/schedules/";
      const params = new URLSearchParams();

      // Always filter by published
      params.append('published', 'true');

      // Add search filters
      if (from) params.append('departure', from);
      if (to) params.append('destination', to);

      // Add date parameter for filtering on frontend
      if (date) {
        params.append('date', date);
      }

      if (params.toString()) {
        apiUrl += `?${params.toString()}`;
      }

      console.log('🔍 FETCHING FROM URL:', apiUrl);
      console.log('🔍 Full URL with params:', apiUrl);

      // Create AbortController for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        console.log('🔍 Request timeout after 15 seconds');
        controller.abort();
      }, 15000);

      try {
        console.log('🔍 Making fetch request...');

        const response = await fetch(apiUrl, {
          signal: controller.signal,
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          },
          mode: 'cors',
          credentials: 'same-origin' // Changed from 'include' to 'same-origin'
        });

        clearTimeout(timeoutId);

        console.log('🔍 RESPONSE RECEIVED');
        console.log('🔍 Status:', response.status);
        console.log('🔍 Status Text:', response.statusText);
        console.log('🔍 OK:', response.ok);
        console.log('🔍 Headers:', Object.fromEntries(response.headers.entries()));

        if (!response.ok) {
          console.error('🔍 RESPONSE NOT OK');

          // Try to get error message from response
          let errorMessage = `HTTP error! status: ${response.status}`;
          let errorDetails = '';

          try {
            // First try to parse as JSON
            const errorData = await response.json();
            console.error('🔍 Error data (JSON):', errorData);
            errorMessage = errorData.message || errorMessage;
            errorDetails = JSON.stringify(errorData, null, 2);
          } catch (jsonError) {
            console.error('🔍 Could not parse error as JSON:', jsonError);
            try {
              // Try to get text
              const errorText = await response.text();
              console.error('🔍 Error data (Text):', errorText);
              errorDetails = errorText;
            } catch (textError) {
              console.error('🔍 Could not get error text:', textError);
            }
          }

          console.error('🔍 Full error:', errorMessage);
          console.error('🔍 Error details:', errorDetails);

          // Show user-friendly error
          if (response.status === 500) {
            throw new Error('Server error. Please try again later.');
          } else if (response.status === 404) {
            throw new Error('No schedules found for this route.');
          } else {
            throw new Error(errorMessage);
          }
        }

        // Parse successful response
        console.log('🔍 Parsing response JSON...');
        const data = await response.json();
        console.log('🔍 API RESPONSE DATA:', data);
        console.log('🔍 Success:', data.success);
        console.log('🔍 Count:', data.count);

        // Check if API returned success
        if (!data.success) {
          console.error('🔍 API returned success=false:', data.message);
          setBuses([]);
          setHasSearched(true);
          return;
        }

        // Check if schedules is an array
        if (!Array.isArray(data.schedules)) {
          console.error('🔍 API response schedules is not an array:', data);
          setBuses([]);
          setHasSearched(true);
          return;
        }

        console.log('🔍 Number of schedules from API:', data.schedules.length);

        // Filter schedules that match the selected DATE
        const filteredByDate = data.schedules.filter(schedule => {
          if (!schedule.departure_time) {
            console.warn('🔍 Schedule has no departure_time:', schedule.id);
            return false;
          }

          try {
            const scheduleDate = new Date(schedule.departure_time).toISOString().split('T')[0];
            const searchDate = date;

            console.log('🔍 Comparing dates:', {
              scheduleDate,
              searchDate,
              matches: scheduleDate === searchDate,
              scheduleId: schedule.id
            });

            return scheduleDate === searchDate;
          } catch (error) {
            console.error('🔍 Error parsing date for schedule:', schedule.id, error);
            return false;
          }
        });

        console.log('🔍 After date filtering:', filteredByDate.length, 'schedules');

        // Convert backend schedule format → frontend UI format
        const formatted = filteredByDate.map(item => {
          console.log('🔍 Processing schedule:', item.id);

          // Calculate duration
          const duration = calculateDuration(item.departure_time, item.arrival_time);

          // Get price
          const price = item.price || 1220;

          // Get available seats
          const totalSeats = parseInt(item.bus?.capacity) || 45;
          const availableSeats = item.available_seats !== undefined
            ? parseInt(item.available_seats)
            : totalSeats;

          // Get departure time hour for filtering (LOCAL TIME)
          const localDeparture = convertToLocalTime(item.departure_time);
          const departureHour = localDeparture.getHours();

          const formattedBus = {
            id: item.id,
            scheduleId: item.id,
            busNumber: item.bus?.plate_number || 'GB-0001',
            busName: item.bus?.bus_type || 'Golden Bus',
            route: {
              from: item.route?.departure || from,
              to: item.route?.destination || to,
              distance: item.route?.distance_km || 442,
            },
            departure: {
              time: formatTime(item.departure_time),
              date: formatDate(item.departure_time),
              datetime: item.departure_time,
              hour: departureHour,
              raw: localDeparture
            },
            arrival: {
              time: formatTime(item.arrival_time),
              date: formatDate(item.arrival_time),
              datetime: item.arrival_time,
              raw: convertToLocalTime(item.arrival_time)
            },
            duration: duration,
            price: price,
            availableSeats: availableSeats,
            totalSeats: totalSeats,
            isPublished: item.is_published || true,
            amenities: ['AC', 'WiFi', 'TV', 'Water'],
            publishedAt: item.published_at || new Date().toISOString()
          };

          console.log('🔍 Formatted bus:', formattedBus.id, formattedBus.busNumber);
          return formattedBus;
        });

        console.log('🔍 Final formatted buses:', formatted.length);
        console.log('🔍 Formatted buses details:', formatted);

        setBuses(formatted);
        setHasSearched(true);

        if (formatted.length === 0) {
          console.log('🔍 No buses found after filtering');
        }

      } catch (fetchError) {
        console.error('🔍 FETCH ERROR:', fetchError);
        console.error('🔍 Error name:', fetchError.name);
        console.error('🔍 Error message:', fetchError.message);
        console.error('🔍 Error stack:', fetchError.stack);

        // Show empty results on error
        setBuses([]);
        setHasSearched(true);

        // Show error to user (you can add a state for this)
        console.error('Error loading schedules. Please check the console for details.');

      } finally {
        clearTimeout(timeoutId);
      }

    } catch (error) {
      console.error("🔍 Outer catch error:", error);
      console.error("🔍 Error details:", error.message);

      // Show empty results on error
      setBuses([]);
      setHasSearched(true);

    } finally {
      console.log('🔍 Setting loading to false');
      setLoading(false);
    }
  };

  // Toggle bus details
  const toggleDetails = (busId) => {
    setShowDetails(prev => ({
      ...prev,
      [busId]: !prev[busId]
    }));
  };

  // Handle search form submission
  const handleSearch = (e) => {
    e.preventDefault();

    // Validate required fields
    if (!formData.from || !formData.to) {
      alert('Please select both departure and arrival locations');
      return;
    }

    // Validate date is not in the past
    const selectedDate = new Date(formData.date);
    const todayDate = new Date(today);
    todayDate.setHours(0, 0, 0, 0);

    if (selectedDate < todayDate) {
      alert('Please select a date from today onwards');
      return;
    }

    const newSearchParams = new URLSearchParams();

    newSearchParams.set('from', formData.from);
    newSearchParams.set('to', formData.to);
    newSearchParams.set('date', formData.date || today);
    newSearchParams.set('passengers', formData.passengers || '1');

    setSearchParams(newSearchParams);
  };

  // Clear search
  const clearSearch = () => {
    setSearchParams(new URLSearchParams());
    setFormData({
      from: '',
      to: '',
      date: today,
      passengers: '1'
    });
    setBuses([]);
    setHasSearched(false);
  };

  // Filter buses based on all criteria
  const filteredBuses = buses
    .filter(bus => {
      // Filter by price range
      const priceMatch = bus.price >= filters.priceRange[0] && bus.price <= filters.priceRange[1];

      // Filter by departure time
      let timeMatch = true;
      if (filters.departureTime !== 'any') {
        const hour = bus.departure.hour;
        switch (filters.departureTime) {
          case 'morning': timeMatch = hour >= 6 && hour < 12; break;
          case 'afternoon': timeMatch = hour >= 12 && hour < 18; break;
          case 'evening': timeMatch = hour >= 18 || hour < 6; break;
        }
      }

      // Only show buses with available seats
      const hasSeats = bus.availableSeats > 0;

      return priceMatch && timeMatch && hasSeats;
    })
    .sort((a, b) => {
      // Sort buses
      switch (filters.sortBy) {
        case 'price_low':
          return a.price - b.price;
        case 'price_high':
          return b.price - a.price;
        case 'departure_time':
          return new Date(a.departure.datetime) - new Date(b.departure.datetime);
        case 'duration':
          const durA = new Date(a.arrival.datetime) - new Date(a.departure.datetime);
          const durB = new Date(b.arrival.datetime) - new Date(b.departure.datetime);
          return durA - durB;
        default:
          return new Date(a.departure.datetime) - new Date(b.departure.datetime);
      }
    });

  useEffect(() => {
    // Only fetch schedules if we have search parameters
    if (from && to) {
      fetchSchedules();
    } else {
      setLoading(false);
      setBuses([]);
    }
  }, [searchParams]);

  // Clear search button in header
  const SearchHeader = () => {
    if (!from && !to) return null;

    return (
      <div className="mb-4 flex justify-between items-center bg-gray-800 rounded-lg p-4">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-golden-500">
            <MapPin className="h-5 w-5" />
            <div>
              <span className="font-semibold">{from}</span>
              <span className="mx-2">→</span>
              <span className="font-semibold">{to}</span>
            </div>
          </div>
          <div className="flex items-center space-x-2 text-gray-300">
            <Calendar className="h-4 w-4" />
            <span>{new Date(date).toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}</span>
          </div>
          <div className="flex items-center space-x-2 text-gray-300">
            <Users className="h-4 w-4" />
            <span>{passengers} Passenger{parseInt(passengers) > 1 ? 's' : ''}</span>
          </div>
        </div>
        <button
          onClick={clearSearch}
          className="flex items-center text-gray-400 hover:text-white text-sm"
        >
          <X className="h-4 w-4 mr-1" />
          Clear Search
        </button>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-bounce-subtle text-golden-500 mb-4">
            <div className="w-16 h-16 border-4 border-golden-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          </div>
          <p className="text-white text-lg">Searching for available buses...</p>
          <p className="text-gray-400 text-sm mt-2">Fetching schedules for {date}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Search Header */}
        <SearchHeader />

        {/* Search Form */}
        <div className="bg-gray-900 rounded-2xl p-6 mb-8 border border-gray-700">
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Departure Location - REQUIRED */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Departure From *
                </label>
                <select
                  name="from"
                  value={formData.from}
                  onChange={handleInputChange}
                  required
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-golden-500"
                >
                  <option value="">Select Departure City</option>
                  {commonEthiopianCities.map(city => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
                {formData.from && (
                  <div className="text-xs text-green-400 mt-1 flex items-center">
                    <MapPin className="h-3 w-3 mr-1" />
                    Selected: {formData.from}
                  </div>
                )}
              </div>

              {/* Arrival Location - REQUIRED */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Arrival To *
                </label>
                <select
                  name="to"
                  value={formData.to}
                  onChange={handleInputChange}
                  required
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-golden-500"
                >
                  <option value="">Select Arrival City</option>
                  {commonEthiopianCities.map(city => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
                {formData.to && (
                  <div className="text-xs text-green-400 mt-1 flex items-center">
                    <MapPin className="h-3 w-3 mr-1" />
                    Selected: {formData.to}
                  </div>
                )}
              </div>

              {/* Date Picker - Today to future only */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Travel Date *
                </label>
                <input
                  type="date"
                  name="date"
                  value={formData.date}
                  min={today}
                  onChange={handleInputChange}
                  required
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-golden-500"
                />
                {formData.date && (
                  <div className="text-xs text-blue-400 mt-1 flex items-center">
                    <Calendar className="h-3 w-3 mr-1" />
                    {new Date(formData.date).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </div>
                )}
              </div>

              {/* Passengers - Max 6 */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Passengers *
                </label>
                <select
                  name="passengers"
                  value={formData.passengers}
                  onChange={handleInputChange}
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-golden-500"
                >
                  {[1, 2, 3, 4, 5, 6].map(num => (
                    <option key={num} value={num}>{num} {num === 1 ? 'Passenger' : 'Passengers'}</option>
                  ))}
                </select>
                {formData.passengers && (
                  <div className="text-xs text-purple-400 mt-1 flex items-center">
                    <Users className="h-3 w-3 mr-1" />
                    {formData.passengers} {formData.passengers === '1' ? 'Person' : 'People'}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-between items-center">
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className="text-golden-500 hover:text-golden-400 text-sm flex items-center"
              >
                <Filter className="h-4 w-4 mr-2" />
                Advanced Filters {showFilters ? '(Hide)' : '(Show)'}
              </button>

              <div className="space-x-3">
                <button
                  type="button"
                  onClick={clearSearch}
                  className="bg-gray-800 hover:bg-gray-700 text-white font-medium py-2 px-6 rounded-lg border border-gray-600 transition-colors"
                >
                  Clear
                </button>
                <button
                  type="submit"
                  className="bg-golden-600 hover:bg-golden-700 text-black font-semibold py-2 px-8 rounded-lg transition-colors"
                  disabled={!formData.from || !formData.to || !formData.date}
                >
                  Search Buses
                </button>
              </div>
            </div>

            {/* Advanced Filters */}
            {showFilters && (
              <div className="mt-4 pt-4 border-t border-gray-700 grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Price Range */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Price Range (ETB)
                  </label>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-400">ETB {filters.priceRange[0]}</span>
                    <span className="text-sm text-gray-400">ETB {filters.priceRange[1]}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10000"
                    step="100"
                    value={filters.priceRange[1]}
                    onChange={(e) => setFilters({ ...filters, priceRange: [0, parseInt(e.target.value)] })}
                    className="w-full"
                  />
                  <div className="text-center mt-2">
                    <span className="text-golden-500 text-sm">Up to ETB {filters.priceRange[1]}</span>
                  </div>
                </div>

                {/* Sort By */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Sort By
                  </label>
                  <select
                    value={filters.sortBy}
                    onChange={(e) => setFilters({ ...filters, sortBy: e.target.value })}
                    className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-golden-500"
                  >
                    <option value="departure_time">Departure Time (Earliest First)</option>
                    <option value="price_low">Price (Low to High)</option>
                    <option value="price_high">Price (High to Low)</option>
                    <option value="duration">Journey Duration (Shortest First)</option>
                  </select>
                </div>
              </div>
            )}
          </form>

          {/* Quick Search Suggestions */}
          {!hasSearched && (
            <div className="mt-6 pt-6 border-t border-gray-700">
              <h4 className="text-sm font-medium text-gray-300 mb-3">Popular Routes:</h4>
              <div className="flex flex-wrap gap-2">
                {[
                  { from: 'Addis Ababa', to: 'Dire Dawa' },
                  { from: 'Addis Ababa', to: 'Bahir Dar' },
                  { from: 'Addis Ababa', to: 'Hawassa' },
                  { from: 'Addis Ababa', to: 'Gondar' },
                  { from: 'Dire Dawa', to: 'Addis Ababa' },
                  { from: 'Bahir Dar', to: 'Addis Ababa' }
                ].map((route, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => {
                      setFormData({
                        from: route.from,
                        to: route.to,
                        date: today,
                        passengers: '1'
                      });
                    }}
                    className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-lg border border-gray-600 transition-colors"
                  >
                    {route.from} → {route.to}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Filters Sidebar & Results */}
        {hasSearched && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Filters Sidebar */}
            <div className="lg:col-span-1">
              <div className="bg-gray-900 rounded-2xl p-6 border border-gray-700 sticky top-24">
                <h3 className="text-lg font-semibold text-white mb-4">Filters</h3>

                {/* Departure Time Filter */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Departure Time
                  </label>
                  <div className="space-y-2">
                    {[
                      { value: 'any', label: 'Any Time' },
                      { value: 'morning', label: 'Morning (06:00 - 11:59)' },
                      { value: 'afternoon', label: 'Afternoon (12:00 - 17:59)' },
                      { value: 'evening', label: 'Evening (18:00 - 23:59)' }
                    ].map(option => (
                      <label key={option.value} className="flex items-center">
                        <input
                          type="radio"
                          name="departureTime"
                          value={option.value}
                          checked={filters.departureTime === option.value}
                          onChange={(e) => setFilters({ ...filters, departureTime: e.target.value })}
                          className="mr-2"
                        />
                        <span className="text-gray-300 text-sm">{option.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Available Buses Count */}
                <div className="mb-6 p-3 bg-gray-800 rounded-lg">
                  <div className="text-sm text-gray-400">Showing</div>
                  <div className="text-xl font-bold text-golden-500">{filteredBuses.length}</div>
                  <div className="text-sm text-gray-400">available bus{filteredBuses.length !== 1 ? 'es' : ''}</div>
                  <div className="text-xs text-green-400 mt-1">
                    All with available seats
                  </div>
                </div>

                {/* Reset Filters */}
                <button
                  onClick={() => setFilters({
                    priceRange: [0, 5000],
                    departureTime: 'any',
                    sortBy: 'departure_time'
                  })}
                  className="w-full py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg border border-gray-600 transition-colors text-sm"
                >
                  Reset Filters
                </button>
              </div>
            </div>

            {/* Search Results */}
            <div className="lg:col-span-3">
              <div className="mb-4 flex justify-between items-center">
                <p className="text-gray-300">
                  Found {filteredBuses.length} bus{filteredBuses.length !== 1 ? 'es' : ''} from {from} to {to} on {date}
                </p>
                <div className="text-sm text-gray-400 flex items-center">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                  Showing published schedules with available seats
                </div>
              </div>

              <div className="space-y-4">
                {filteredBuses.map((bus) => (
                  <div key={bus.scheduleId} className="bg-gray-900 rounded-2xl p-6 border border-gray-700 hover:border-golden-600 transition-colors">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                      {/* Bus Info */}
                      <div className="md:col-span-3 space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-xl font-semibold text-white">{bus.busName}</h3>
                            <p className="text-gray-400 text-sm mt-1">{bus.busNumber}</p>
                            <p className="text-xs text-golden-400 mt-1">
                              {bus.amenities?.join(' • ') || 'AC • WiFi • TV • Water'}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className={`text-sm px-2 py-1 rounded ${bus.availableSeats > 10 ? 'bg-green-900/30 text-green-400' :
                              bus.availableSeats > 0 ? 'bg-yellow-900/30 text-yellow-400' :
                                'bg-red-900/30 text-red-400'
                              }`}>
                              {bus.availableSeats} of {bus.totalSeats} seats available
                            </span>
                            <div className="text-xs mt-1">
                              {bus.availableSeats > 10 && <span className="text-green-400">Good availability</span>}
                              {bus.availableSeats <= 10 && bus.availableSeats > 0 && <span className="text-yellow-400">Limited seats</span>}
                            </div>
                          </div>
                        </div>

                        {/* Schedule Times */}
                        <div className="grid grid-cols-3 gap-3">
                          <div className="bg-gray-800 p-3 rounded-lg">
                            <div className="text-xs text-gray-400 mb-1">Departure</div>
                            <div className="text-white">
                              <div className="font-semibold text-lg">{bus.departure.time}</div>
                              <div className="text-xs text-gray-400 mt-1">{bus.departure.date} • {bus.route.from}</div>
                            </div>
                          </div>

                          <div className="bg-gray-800 p-3 rounded-lg">
                            <div className="text-xs text-gray-400 mb-1">Arrival</div>
                            <div className="text-white">
                              <div className="font-semibold text-lg">{bus.arrival.time}</div>
                              <div className="text-xs text-gray-400 mt-1">{bus.arrival.date} • {bus.route.to}</div>
                            </div>
                          </div>

                          <div className="bg-gray-800 p-3 rounded-lg">
                            <div className="text-xs text-gray-400 mb-1">Duration</div>
                            <div className="text-white">
                              <div className="font-semibold text-lg">{bus.duration}</div>
                              <div className="text-xs text-gray-400 mt-1">{bus.route.distance} km • Direct</div>
                            </div>
                          </div>
                        </div>

                        {/* Details Section */}
                        <div className="mt-3">
                          <button
                            onClick={() => toggleDetails(bus.scheduleId)}
                            className="text-golden-500 hover:text-golden-400 text-sm flex items-center"
                          >
                            <span>View Schedule Details</span>
                            <ChevronDown className={`w-4 h-4 ml-1 transition-transform ${showDetails[bus.scheduleId] ? 'rotate-180' : ''}`} />
                          </button>

                          {showDetails[bus.scheduleId] && (
                            <div className="mt-3 bg-gray-800 rounded-lg p-4 border border-gray-700">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <div className="text-xs text-gray-400 mb-1">Departure Details</div>
                                  <div className="text-white text-sm">
                                    {bus.departure.time}<br />
                                    <span className="text-gray-400">{bus.departure.date}<br />{bus.route.from}</span>
                                  </div>
                                </div>
                                <div>
                                  <div className="text-xs text-gray-400 mb-1">Arrival Details</div>
                                  <div className="text-white text-sm">
                                    {bus.arrival.time}<br />
                                    <span className="text-gray-400">{bus.arrival.date}<br />{bus.route.to}</span>
                                  </div>
                                </div>
                                <div>
                                  <div className="text-xs text-gray-400 mb-1">Bus Information</div>
                                  <div className="text-white text-sm">
                                    {bus.busNumber}<br />
                                    <span className="text-gray-400">{bus.busName}<br />{bus.totalSeats} total seats</span>
                                  </div>
                                </div>
                                <div>
                                  <div className="text-xs text-gray-400 mb-1">Journey Information</div>
                                  <div className="text-white text-sm">
                                    {bus.duration}<br />
                                    <span className="text-gray-400">{bus.route.distance} km<br />Direct route</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Pricing & Booking */}
                      <div className="md:col-span-1 flex flex-col justify-between">
                        <div className="text-right">
                          <div className="text-3xl font-bold text-golden-500 mb-1">
                            ETB {bus.price}
                          </div>
                          <div className="text-sm text-gray-400">per passenger</div>
                          <div className="text-xs text-green-400 mt-1">
                            Total for {passengers}: ETB {bus.price * parseInt(passengers)}
                          </div>
                        </div>

                        <button
                          onClick={(e) => {

                            e.preventDefault();
                            console.log("🔍 BOOK BUTTON CLICKED - Details:");
                            console.log("🔍 Bus scheduleId:", bus.scheduleId);

                            console.log("🔍 isAuthenticated:", isAuthenticated);
                            console.log("🔍 openLoginModal function available:", typeof openLoginModal);
                            // Pass passengers parameter to booking page
                            const bookingUrl = `/booking/${bus.scheduleId}?from=${encodeURIComponent(bus.route.from)}&to=${encodeURIComponent(bus.route.to)}&date=${date}&passengers=${passengers}&price=${bus.price}`;
                            console.log("🔍 Constructed bookingUrl:", bookingUrl);
                            if (!isAuthenticated) {
                              console.log("🔍 Calling openLoginModal with URL:", bookingUrl);
                              openLoginModal(bookingUrl);
                            } else {
                              console.log("🔍 Already authenticated, navigating to:", bookingUrl);
                              navigate(bookingUrl);
                            }
                          }}
                          disabled={bus.availableSeats <= 0}
                          className={`${bus.availableSeats <= 0 ? 'bg-gray-700 cursor-not-allowed' : 'bg-golden-600 hover:bg-golden-700'} text-black font-semibold py-3 px-6 rounded-lg transition-colors text-center mt-4`}
                        >
                          {bus.availableSeats <= 0 ? 'Sold Out' : `Book ${passengers} Seat${parseInt(passengers) > 1 ? 's' : ''}`}
                        </button>

                        {/* Show seat availability */}
                        {bus.availableSeats > 0 && bus.availableSeats < parseInt(passengers) && (
                          <div className="mt-2 text-xs text-yellow-400 text-center">
                            Only {bus.availableSeats} seat{bus.availableSeats !== 1 ? 's' : ''} left
                          </div>
                        )}
                        {bus.availableSeats > 0 && bus.availableSeats >= parseInt(passengers) && (
                          <div className="mt-2 text-xs text-green-400 text-center">
                            {bus.availableSeats - parseInt(passengers)} seat{bus.availableSeats - parseInt(passengers) !== 1 ? 's' : ''} will remain
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {filteredBuses.length === 0 && (
                <div className="text-center py-12">
                  <div className="text-gray-400 text-lg mb-4">
                    No available buses found
                  </div>
                  <p className="text-gray-500 mb-6">
                    No published bus schedules found for this route on the selected date.
                  </p>
                  <div className="space-x-4">
                    <button
                      onClick={() => {
                        // Show tomorrow's date
                        const tomorrow = new Date();
                        tomorrow.setDate(tomorrow.getDate() + 1);
                        const tomorrowStr = tomorrow.toISOString().split('T')[0];

                        setFormData(prev => ({
                          ...prev,
                          date: tomorrowStr
                        }));

                        const newSearchParams = new URLSearchParams(searchParams);
                        newSearchParams.set('date', tomorrowStr);
                        setSearchParams(newSearchParams);
                      }}
                      className="text-golden-500 hover:text-golden-400 underline"
                    >
                      Try Tomorrow ({new Date(new Date().setDate(new Date().getDate() + 1)).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric'
                      })})
                    </button>
                    <button
                      onClick={clearSearch}
                      className="text-gray-400 hover:text-white underline"
                    >
                      Clear Search
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Initial State - No search yet */}
        {!hasSearched && (
          <div className="text-center py-12">
            <div className="text-gray-400 text-lg mb-4">
              Search for Bus Schedules
            </div>
            <p className="text-gray-500 mb-6">
              Select departure and arrival locations to search for available Golden Bus schedules
            </p>
            <div className="flex justify-center space-x-4">
              <a
                href="/"
                className="text-golden-500 hover:text-golden-400 underline"
              >
                ← Return to Home
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Search;