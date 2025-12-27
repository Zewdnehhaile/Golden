import React, { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { MapPin, Calendar, Clock, Users, Filter, ChevronDown, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTranslation } from '../utils/TranslationContext';

const Search = ({ openLoginModal }) => {
  const { t } = useTranslation();
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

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
      setLoading(true);

      // Don't fetch if search parameters are not valid
      if (!from || !to) {
        setBuses([]);
        setLoading(false);
        return;
      }

      // Build query parameters based on search
      let apiUrl = "http://localhost:8000/api/schedules/";
      const params = new URLSearchParams();
      params.append('published', 'true');
      if (from) params.append('departure', from);
      if (to) params.append('destination', to);
      if (date) params.append('date', date);

      if (params.toString()) {
        apiUrl += `?${params.toString()}`;
      }

      // Create AbortController for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, 15000);

      try {
        const response = await fetch(apiUrl, {
          signal: controller.signal,
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          },
          mode: 'cors',
          credentials: 'same-origin'
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          let errorMessage = `HTTP error! status: ${response.status}`;
          try {
            const errorData = await response.json();
            errorMessage = errorData.message || errorMessage;
          } catch (jsonError) {
            try {
              await response.text();
            } catch (textError) {}
          }

          if (response.status === 500) {
            throw new Error('Server error. Please try again later.');
          } else if (response.status === 404) {
            throw new Error('No schedules found for this route.');
          } else {
            throw new Error(errorMessage);
          }
        }

        const data = await response.json();

        // Check if API returned success
        if (!data.success) {
          setBuses([]);
          setHasSearched(true);
          return;
        }

        // Check if schedules is an array
        if (!Array.isArray(data.schedules)) {
          setBuses([]);
          setHasSearched(true);
          return;
        }

        // Filter schedules that match the selected DATE
        const filteredByDate = data.schedules.filter(schedule => {
          if (!schedule.departure_time) return false;
          try {
            const scheduleDate = new Date(schedule.departure_time).toISOString().split('T')[0];
            const searchDate = date;
            return scheduleDate === searchDate;
          } catch (error) {
            return false;
          }
        });

        // Convert backend schedule format → frontend UI format
        const formatted = filteredByDate.map(item => {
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

          return formattedBus;
        });

        setBuses(formatted);
        setHasSearched(true);

      } catch (fetchError) {
        // Show empty results on error
        setBuses([]);
        setHasSearched(true);
      } finally {
        clearTimeout(timeoutId);
      }

    } catch (error) {
      // Show empty results on error
      setBuses([]);
      setHasSearched(true);
    } finally {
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
            <span>{passengers} {t('passengers')}</span>
          </div>
        </div>
        <button
          onClick={clearSearch}
          className="flex items-center text-gray-400 hover:text-white text-sm"
        >
          <X className="h-4 w-4 mr-1" />
          {t('clear')}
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
          <p className="text-white text-lg">{t('loading')}</p>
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
                  {t('from')} *
                </label>
                <select
                  name="from"
                  value={formData.from}
                  onChange={handleInputChange}
                  required
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-golden-500"
                >
                  <option value="">{t('from')}</option>
                  {commonEthiopianCities.map(city => (
                    <option key={city} value={city}>
                      {t(city.toLowerCase().replace(/ /g, '_'))}
                    </option>
                  ))}
                </select>
                {formData.from && (
                  <div className="text-xs text-green-400 mt-1 flex items-center">
                    <MapPin className="h-3 w-3 mr-1" />
                    {t('selected')}: {t(formData.from.toLowerCase().replace(/ /g, '_'))}
                  </div>
                )}
              </div>

              {/* Arrival Location - REQUIRED */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  {t('to')} *
                </label>
                <select
                  name="to"
                  value={formData.to}
                  onChange={handleInputChange}
                  required
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-golden-500"
                >
                  <option value="">{t('to')}</option>
                  {commonEthiopianCities.map(city => (
                    <option key={city} value={city}>
                      {t(city.toLowerCase().replace(/ /g, '_'))}
                    </option>
                  ))}
                </select>
                {formData.to && (
                  <div className="text-xs text-green-400 mt-1 flex items-center">
                    <MapPin className="h-3 w-3 mr-1" />
                    {t('selected')}: {t(formData.to.toLowerCase().replace(/ /g, '_'))}
                  </div>
                )}
              </div>

              {/* Date Picker - Today to future only */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  {t('travel_date')} *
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
                  {t('passengers')} *
                </label>
                <select
                  name="passengers"
                  value={formData.passengers}
                  onChange={handleInputChange}
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-golden-500"
                >
                  {[1, 2, 3, 4, 5, 6].map(num => (
                    <option key={num} value={num}>{num} {t('passengers')}</option>
                  ))}
                </select>
                {formData.passengers && (
                  <div className="text-xs text-purple-400 mt-1 flex items-center">
                    <Users className="h-3 w-3 mr-1" />
                    {formData.passengers} {t('passengers')}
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
                {t('advanced_filters')} {showFilters ? `(${t('hide')})` : `(${t('show')})`}
              </button>

              <div className="space-x-3">
                <button
                  type="button"
                  onClick={clearSearch}
                  className="bg-gray-800 hover:bg-gray-700 text-white font-medium py-2 px-6 rounded-lg border border-gray-600 transition-colors"
                >
                  {t('clear')}
                </button>
                <button
                  type="submit"
                  className="bg-golden-600 hover:bg-golden-700 text-black font-semibold py-2 px-8 rounded-lg transition-colors"
                  disabled={!formData.from || !formData.to || !formData.date}
                >
                  {t('search_buses')}
                </button>
              </div>
            </div>

            {/* Advanced Filters */}
            {showFilters && (
              <div className="mt-4 pt-4 border-t border-gray-700 grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Price Range */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    {t('price')} {t('range')} (ETB)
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
                    <span className="text-golden-500 text-sm">{t('up_to')} ETB {filters.priceRange[1]}</span>
                  </div>
                </div>

                {/* Sort By */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    {t('sort_by')}
                  </label>
                  <select
                    value={filters.sortBy}
                    onChange={(e) => setFilters({ ...filters, sortBy: e.target.value })}
                    className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-golden-500"
                  >
                    <option value="departure_time">{t('departure_time')} ({t('earliest_first')})</option>
                    <option value="price_low">{t('price_low_high')}</option>
                    <option value="price_high">{t('price_high_low')}</option>
                    <option value="duration">{t('duration')} ({t('shortest_first')})</option>
                  </select>
                </div>
              </div>
            )}
          </form>

          {/* Quick Search Suggestions */}
          {!hasSearched && (
            <div className="mt-6 pt-6 border-t border-gray-700">
              <h4 className="text-sm font-medium text-gray-300 mb-3">{t('popular_routes')}:</h4>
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
                    {t(route.from.toLowerCase().replace(/ /g, '_'))} → {t(route.to.toLowerCase().replace(/ /g, '_'))}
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
                <h3 className="text-lg font-semibold text-white mb-4">{t('filters')}</h3>

                {/* Departure Time Filter */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    {t('departure_time')}
                  </label>
                  <div className="space-y-2">
                    {[
                      { value: 'any', label: t('any_time') },
                      { value: 'morning', label: `${t('morning')} (06:00 - 11:59)` },
                      { value: 'afternoon', label: `${t('afternoon')} (12:00 - 17:59)` },
                      { value: 'evening', label: `${t('evening')} (18:00 - 23:59)` }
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
                  <div className="text-sm text-gray-400">{t('showing')}</div>
                  <div className="text-xl font-bold text-golden-500">{filteredBuses.length}</div>
                  <div className="text-sm text-gray-400">{t('available_buses')}</div>
                  <div className="text-xs text-green-400 mt-1">
                    {t('all_with_available_seats')}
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
                  {t('reset_filters')}
                </button>
              </div>
            </div>

            {/* Search Results */}
            <div className="lg:col-span-3">
              <div className="mb-4 flex justify-between items-center">
                <p className="text-gray-300">
                  {t('found')} {filteredBuses.length} {t('bus')}{filteredBuses.length !== 1 ? 'es' : ''} {t('from')} {t(from.toLowerCase().replace(/ /g, '_'))} {t('to')} {t(to.toLowerCase().replace(/ /g, '_'))} {t('on')} {date}
                </p>
                <div className="text-sm text-gray-400 flex items-center">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                  {t('showing_published_schedules')}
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
                              {bus.availableSeats} {t('of')} {bus.totalSeats} {t('seats_available')}
                            </span>
                            <div className="text-xs mt-1">
                              {bus.availableSeats > 10 && <span className="text-green-400">{t('good_availability')}</span>}
                              {bus.availableSeats <= 10 && bus.availableSeats > 0 && <span className="text-yellow-400">{t('limited_seats')}</span>}
                            </div>
                          </div>
                        </div>

                        {/* Schedule Times */}
                        <div className="grid grid-cols-3 gap-3">
                          <div className="bg-gray-800 p-3 rounded-lg">
                            <div className="text-xs text-gray-400 mb-1">{t('departure')}</div>
                            <div className="text-white">
                              <div className="font-semibold text-lg">{bus.departure.time}</div>
                              <div className="text-xs text-gray-400 mt-1">{bus.departure.date} • {t(bus.route.from.toLowerCase().replace(/ /g, '_'))}</div>
                            </div>
                          </div>

                          <div className="bg-gray-800 p-3 rounded-lg">
                            <div className="text-xs text-gray-400 mb-1">{t('arrival')}</div>
                            <div className="text-white">
                              <div className="font-semibold text-lg">{bus.arrival.time}</div>
                              <div className="text-xs text-gray-400 mt-1">{bus.arrival.date} • {t(bus.route.to.toLowerCase().replace(/ /g, '_'))}</div>
                            </div>
                          </div>

                          <div className="bg-gray-800 p-3 rounded-lg">
                            <div className="text-xs text-gray-400 mb-1">{t('duration')}</div>
                            <div className="text-white">
                              <div className="font-semibold text-lg">{bus.duration}</div>
                              <div className="text-xs text-gray-400 mt-1">{bus.route.distance} km • {t('direct')}</div>
                            </div>
                          </div>
                        </div>

                        {/* Details Section */}
                        <div className="mt-3">
                          <button
                            onClick={() => toggleDetails(bus.scheduleId)}
                            className="text-golden-500 hover:text-golden-400 text-sm flex items-center"
                          >
                            <span>{t('view_schedule_details')}</span>
                            <ChevronDown className={`w-4 h-4 ml-1 transition-transform ${showDetails[bus.scheduleId] ? 'rotate-180' : ''}`} />
                          </button>

                          {showDetails[bus.scheduleId] && (
                            <div className="mt-3 bg-gray-800 rounded-lg p-4 border border-gray-700">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <div className="text-xs text-gray-400 mb-1">{t('departure_details')}</div>
                                  <div className="text-white text-sm">
                                    {bus.departure.time}<br />
                                    <span className="text-gray-400">{bus.departure.date}<br />{t(bus.route.from.toLowerCase().replace(/ /g, '_'))}</span>
                                  </div>
                                </div>
                                <div>
                                  <div className="text-xs text-gray-400 mb-1">{t('arrival_details')}</div>
                                  <div className="text-white text-sm">
                                    {bus.arrival.time}<br />
                                    <span className="text-gray-400">{bus.arrival.date}<br />{t(bus.route.to.toLowerCase().replace(/ /g, '_'))}</span>
                                  </div>
                                </div>
                                <div>
                                  <div className="text-xs text-gray-400 mb-1">{t('bus_information')}</div>
                                  <div className="text-white text-sm">
                                    {bus.busNumber}<br />
                                    <span className="text-gray-400">{bus.busName}<br />{bus.totalSeats} {t('total_seats')}</span>
                                  </div>
                                </div>
                                <div>
                                  <div className="text-xs text-gray-400 mb-1">{t('journey_information')}</div>
                                  <div className="text-white text-sm">
                                    {bus.duration}<br />
                                    <span className="text-gray-400">{bus.route.distance} km<br />{t('direct_route')}</span>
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
                          <div className="text-sm text-gray-400">{t('per_passenger')}</div>
                          <div className="text-xs text-green-400 mt-1">
                            {t('total_for')} {passengers}: ETB {bus.price * parseInt(passengers)}
                          </div>
                        </div>

                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            const bookingUrl = `/booking/${bus.scheduleId}?from=${encodeURIComponent(bus.route.from)}&to=${encodeURIComponent(bus.route.to)}&date=${date}&passengers=${passengers}&price=${bus.price}`;
                            if (!isAuthenticated) {
                              openLoginModal(bookingUrl);
                            } else {
                              navigate(bookingUrl);
                            }
                          }}
                          disabled={bus.availableSeats <= 0}
                          className={`${bus.availableSeats <= 0 ? 'bg-gray-700 cursor-not-allowed' : 'bg-golden-600 hover:bg-golden-700'} text-black font-semibold py-3 px-6 rounded-lg transition-colors text-center mt-4`}
                        >
                          {bus.availableSeats <= 0 ? t('sold_out') : `${t('book')} ${passengers} ${t('seat')}${parseInt(passengers) > 1 ? 's' : ''}`}
                        </button>

                        {/* Show seat availability */}
                        {bus.availableSeats > 0 && bus.availableSeats < parseInt(passengers) && (
                          <div className="mt-2 text-xs text-yellow-400 text-center">
                            {t('only_seats_left', { count: bus.availableSeats })}
                          </div>
                        )}
                        {bus.availableSeats > 0 && bus.availableSeats >= parseInt(passengers) && (
                          <div className="mt-2 text-xs text-green-400 text-center">
                            {t('seats_will_remain', { count: bus.availableSeats - parseInt(passengers) })}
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
                    {t('no_buses_found')}
                  </div>
                  <p className="text-gray-500 mb-6">
                    {t('no_published_bus_schedules_found')}
                  </p>
                  <div className="space-x-4">
                    <button
                      onClick={() => {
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
                      {t('try_tomorrow')} ({new Date(new Date().setDate(new Date().getDate() + 1)).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric'
                      })})
                    </button>
                    <button
                      onClick={clearSearch}
                      className="text-gray-400 hover:text-white underline"
                    >
                      {t('clear_search')}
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
              {t('search_for_schedules')}
            </div>
            <p className="text-gray-500 mb-6">
              {t('select_departure_arrival_locations')}
            </p>
            <div className="flex justify-center space-x-4">
              <a
                href="/"
                className="text-golden-500 hover:text-golden-400 underline"
              >
                ← {t('return_to_home')}
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Search;