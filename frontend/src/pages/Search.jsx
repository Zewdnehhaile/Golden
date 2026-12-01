import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { MapPin, Calendar, Clock, Users, Filter, ChevronDown, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTranslation } from '../utils/TranslationContext';
import { apiUrl } from '../utils/api';

// SearchableDropdown component - UPDATED FOR BILINGUAL SUPPORT
const SearchableDropdown = ({
  label,
  name,
  value,
  onChange,
  options, // Now expects array of objects: {label, amLabel}
  placeholder,
  required = false,
  disabledOptions = [],
  t,
  language // Add language prop
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const inputRef = useRef(null);

  // Filter options based on search term (in both languages)
  const filteredOptions = options.filter(option => {
    const englishMatch = option.label.toLowerCase().includes(searchTerm.toLowerCase());
    const amharicMatch = option.amLabel.includes(searchTerm);
    return englishMatch || amharicMatch;
  });

  // Handle option selection
  const handleSelect = (option) => {
    onChange({ target: { name, value: option.label } }); // Store English label
    setIsOpen(false);
    setSearchTerm('');
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (inputRef.current && !inputRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Find the selected option object
  const selectedOption = options.find(opt => opt.label === value);

  return (
    <div className="relative" ref={inputRef}>
      <label className="block text-sm font-medium text-gray-300 mb-2">
        {t(label.toLowerCase())} {required && '*'}
      </label>

      {/* Input field that shows selected value and allows typing */}
      <div className="relative">
        <input
          type="text"
          name={name}
          value={isOpen ? searchTerm : language === 'am' && selectedOption ? selectedOption.amLabel : value}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder={placeholder || t(`search_${label.toLowerCase()}`)}
          className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-golden-500 pr-10"
        />
        <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
          <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute z-10 w-full mt-1 bg-gray-800 border border-gray-600 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <button
                key={option.label}
                type="button"
                onClick={() => handleSelect(option)}
                className={`w-full text-left px-3 py-2 hover:bg-gray-700 ${value === option.label ? 'bg-golden-900/30 text-golden-400' : 'text-white'} ${disabledOptions.includes(option.label) ? 'opacity-50 cursor-not-allowed' : ''}`}
                disabled={disabledOptions.includes(option.label)}
              >
                <div className="flex flex-col">
                  <span className={language === 'am' ? 'font-semibold' : ''}>
                    {language === 'am' ? option.amLabel : option.label}
                  </span>
                  <span className="text-xs text-gray-400">
                    {language === 'am' ? option.label : option.amLabel}
                  </span>
                </div>
              </button>
            ))
          ) : (
            <div className="px-3 py-2 text-gray-400 text-sm">
              {t('no_cities_found')}
            </div>
          )}
        </div>
      )}

      {/* Selected value indicator */}
      {value && !isOpen && (
        <div className="text-xs text-green-400 mt-1 flex items-center">
          <MapPin className="h-3 w-3 mr-1" />
          {t('selected')}: {language === 'am' && selectedOption ? selectedOption.amLabel : value}
        </div>
      )}
    </div>
  );
};

const Search = ({ openLoginModal }) => {
  const { t, language } = useTranslation();
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [initialLoading, setInitialLoading] = useState(true);

  // State variables
  const [buses, setBuses] = useState([]);
  const [allPublishedSchedules, setAllPublishedSchedules] = useState([]);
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

 // Update the commonEthiopianCities array to include both English and Amharic
const commonEthiopianCities = [
  // Format: {label: 'English', amLabel: 'Amharic'}
  {label: 'Addis Ababa', amLabel: 'አዲስ አበባ'},
  {label: 'Dire Dawa', amLabel: 'ድሬ ዳዋ'},
  {label: 'Adama', amLabel: 'አዳማ'},
  {label: 'Mekele', amLabel: 'መቀሌ'},
  {label: 'Gondar', amLabel: 'ጎንደር'},
  {label: 'Bahir Dar', amLabel: 'ባሕር ዳር'},
  {label: 'Hawassa', amLabel: 'ሀዋሳ'},
  {label: 'Jimma', amLabel: 'ጅማ'},
  {label: 'Harar', amLabel: 'ሐረር'},
  {label: 'Dessie', amLabel: 'ደሴ'},
  {label: 'Asella', amLabel: 'አሰላ'},
  {label: 'Arba Minch', amLabel: 'አርባ ምንጭ'},
  {label: 'Jijiga', amLabel: 'ጅጅጋ'},
  {label: 'Shashamane', amLabel: 'ሻሸመኔ'},
  {label: 'Debre Markos', amLabel: 'ደብረ ማርቆስ'},
  {label: 'Sodo', amLabel: 'ሶዶ'},
  {label: 'Adigrat', amLabel: 'አዲግራት'},
  {label: 'Nekemte', amLabel: 'ነቀምት'},
  {label: 'Debre Birhan', amLabel: 'ደብረ ብርሃን'},
  {label: 'Assosa', amLabel: 'አሶሳ'}
];

  // City mapping for English to Amharic and vice versa
  // Update the cityMapping to include both spellings
  const cityMapping = {
    // English to Amharic and variations
    'gondar': ['gondar', 'gonder', 'ጎንደር'],
    'gonder': ['gondar', 'gonder', 'ጎንደር'],  // ADD THIS LINE

    'addis ababa': ['addis ababa', 'አዲስ አበባ'],
    'dire dawa': ['dire dawa', 'ድሬ ዳዋ'],
    'adama': ['adama', 'አዳማ', 'nazret', 'ናዝሬት'],
    'mekele': ['mekele', 'መቀሌ'],
    'bahir dar': ['bahir dar', 'ባሕር ዳር'],
    'hawassa': ['hawassa', 'ሀዋሳ'],
    'jimma': ['jimma', 'ጅማ'],
    'harar': ['harar', 'ሐረር'],
    'dessie': ['dessie', 'ደሴ'],
    'asella': ['asella', 'አሰላ'],
    'arba minch': ['arba minch', 'አርባ ምንጭ'],
    'jijiga': ['jijiga', 'ጅጅጋ'],
    'shashamane': ['shashamane', 'ሻሸመኔ'],
    'debre markos': ['debre markos', 'ደብረ ማርቆስ'],
    'sodo': ['sodo', 'ሶዶ'],
    'adigrat': ['adigrat', 'አዲግራት'],
    'nekemte': ['nekemte', 'ነቀምት'],
    'debre birhan': ['debre birhan', 'ደብረ ብርሃን'],
    'assosa': ['assosa', 'አሶሳ'],

    // Amharic to English
    'አዲስ አበባ': 'addis ababa',
    'ድሬ ዳዋ': 'dire dawa',
    'አዳማ': 'adama',
    'ናዝሬት': 'adama',
    'መቀሌ': 'mekele',
    'ጎንደር': 'gondar',  // This will map to 'gondar'
    'ባሕር ዳር': 'bahir dar',
    'ሀዋሳ': 'hawassa',
    'ጅማ': 'jimma',
    'ሐረር': 'harar',
    'ደሴ': 'dessie',
    'አሰላ': 'asella',
    'አርባ ምንጭ': 'arba minch',
    'ጅጅጋ': 'jijiga',
    'ሻሸመኔ': 'shashamane',
    'ደብረ ማርቆስ': 'debre markos',
    'ሶዶ': 'sodo',
    'አዲግራት': 'adigrat',
    'ነቀምት': 'nekemte',
    'ደብረ ብርሃን': 'debre birhan',
    'አሶሳ': 'assosa'
  };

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
      const ethiopiaTime = new Date(date.getTime() + (3 * 60 * 60 * 1000));
      return ethiopiaTime;
    } catch (error) {
      console.error('Error converting time:', error);
      return new Date();
    }
  };

  // Convert international time to Ethiopian time (6-hour difference)
  const convertToEthiopianTime = (internationalHour) => {
    let ethiopianHour = (internationalHour - 6 + 12) % 12;
    if (ethiopianHour === 0) ethiopianHour = 12;
    return ethiopianHour;
  };

  // Get Ethiopian time period (ጥዋት/ቀትር/ምሽት)
  const getEthiopianAmPm = (internationalHour) => {
    if (internationalHour >= 6 && internationalHour < 12) {
      return 'ጥዋት';
    } else if (internationalHour >= 12 && internationalHour < 18) {
      return 'ቀትር';
    } else {
      return 'ምሽት';
    }
  };

  // Format time based on language
  const formatTime = (utcDateTime, lang = 'en') => {
    try {
      const date = new Date(utcDateTime);
      const utcHour = date.getUTCHours();
      const ethiopiaHour = (utcHour + 3) % 24;
      const minute = date.getUTCMinutes().toString().padStart(2, '0');

      if (lang === 'am') {
        const ethiopianHour = convertToEthiopianTime(ethiopiaHour);
        const amPm = getEthiopianAmPm(ethiopiaHour);
        return `${ethiopianHour}:${minute} ${amPm}`;
      } else {
        return `${ethiopiaHour.toString().padStart(2, '0')}:${minute}`;
      }
    } catch (error) {
      console.error('Error formatting time:', error);
      return '--:--';
    }
  };

  // Format Ethiopian date display
  const formatEthiopianDateDisplay = (dateString) => {
    try {
      const date = new Date(dateString);

      const ethiopianMonths = [
        'መስከረም', 'ጥቅምት', 'ህዳር', 'ታህሳስ', 'ጥር', 'የካቲት',
        'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜ'
      ];

      const ethiopianDays = ['እሁድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'];

      const gregorianYear = date.getFullYear();
      const gregorianMonth = date.getMonth() + 1;
      const gregorianDay = date.getDate();
      const dayOfWeek = date.getDay();

      const isGregorianLeapYear = (gregorianYear % 4 === 0 && gregorianYear % 100 !== 0) || (gregorianYear % 400 === 0);
      const ethiopianNewYearDay = isGregorianLeapYear ? 12 : 11;

      let ethiopianYear, ethiopianMonth, ethiopianDay;

      if (gregorianMonth > 9 || (gregorianMonth === 9 && gregorianDay >= ethiopianNewYearDay)) {
        ethiopianYear = gregorianYear - 7;
        const daysSinceNewYear = Math.floor((new Date(gregorianYear, gregorianMonth - 1, gregorianDay) -
          new Date(gregorianYear, 8, ethiopianNewYearDay)) / (1000 * 60 * 60 * 24));
        ethiopianMonth = Math.floor(daysSinceNewYear / 30) + 1;
        ethiopianDay = (daysSinceNewYear % 30) + 1;
      } else {
        ethiopianYear = gregorianYear - 8;
        const prevYear = gregorianYear - 1;
        const isPrevLeapYear = (prevYear % 4 === 0 && prevYear % 100 !== 0) || (prevYear % 400 === 0);
        const prevNewYearDay = isPrevLeapYear ? 12 : 11;

        const daysSincePrevNewYear = Math.floor((new Date(gregorianYear, gregorianMonth - 1, gregorianDay) -
          new Date(prevYear, 8, prevNewYearDay)) / (1000 * 60 * 60 * 24));
        ethiopianMonth = Math.floor(daysSincePrevNewYear / 30) + 1;
        ethiopianDay = (daysSincePrevNewYear % 30) + 1;
      }

      if (ethiopianMonth > 13) {
        ethiopianMonth = 13;
      }

      const dayName = ethiopianDays[dayOfWeek];
      const monthName = ethiopianMonths[ethiopianMonth - 1];

      return `${dayName}፣ ${monthName} ${ethiopianDay}፣ ${ethiopianYear}`;
    } catch (error) {
      console.error('Error formatting date:', error);
      return dateString;
    }
  };

  // Format date based on language
  const formatDate = (utcDateTime, lang = 'en') => {
    try {
      const localDate = convertToLocalTime(utcDateTime);

      if (lang === 'am') {
        const gregorianYear = localDate.getFullYear();
        const gregorianMonth = localDate.getMonth() + 1;
        const gregorianDay = localDate.getDate();

        const isGregorianLeapYear = (gregorianYear % 4 === 0 && gregorianYear % 100 !== 0) || (gregorianYear % 400 === 0);
        const ethiopianNewYearDay = isGregorianLeapYear ? 12 : 11;

        let ethiopianYear, ethiopianMonth, ethiopianDay;

        if (gregorianMonth > 9 || (gregorianMonth === 9 && gregorianDay >= ethiopianNewYearDay)) {
          ethiopianYear = gregorianYear - 7;
          const daysSinceNewYear = Math.floor((new Date(gregorianYear, gregorianMonth - 1, gregorianDay) -
            new Date(gregorianYear, 8, ethiopianNewYearDay)) / (1000 * 60 * 60 * 24));
          ethiopianMonth = Math.floor(daysSinceNewYear / 30) + 1;
          ethiopianDay = (daysSinceNewYear % 30) + 1;
        } else {
          ethiopianYear = gregorianYear - 8;
          const prevYear = gregorianYear - 1;
          const isPrevLeapYear = (prevYear % 4 === 0 && prevYear % 100 !== 0) || (prevYear % 400 === 0);
          const prevNewYearDay = isPrevLeapYear ? 12 : 11;

          const daysSincePrevNewYear = Math.floor((new Date(gregorianYear, gregorianMonth - 1, gregorianDay) -
            new Date(prevYear, 8, prevNewYearDay)) / (1000 * 60 * 60 * 24));
          ethiopianMonth = Math.floor(daysSincePrevNewYear / 30) + 1;
          ethiopianDay = (daysSincePrevNewYear % 30) + 1;
        }

        if (ethiopianMonth > 13) {
          ethiopianMonth = 13;
        }

        const ethiopianDays = ['እሁድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'];
        const ethiopianMonths = [
          'መስከረም', 'ጥቅምት', 'ህዳር', 'ታህሳስ', 'ጥር', 'የካቲት',
          'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜ'
        ];

        const dayOfWeek = localDate.getDay();
        const dayName = ethiopianDays[dayOfWeek];
        const monthName = ethiopianMonths[ethiopianMonth - 1];

        return `${dayName}, ${monthName} ${ethiopianDay}`;
      } else {
        const options = { weekday: 'short', month: 'short', day: 'numeric' };
        return localDate.toLocaleDateString('en-US', options);
      }
    } catch (error) {
      console.error('Error formatting date:', error);
      return '-- --- --';
    }
  };

  // Calculate duration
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

  // Handle logout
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

  // Normalize city name for search (handles English and Amharic)
  // Normalize city name for search (handles English and Amharic)
const normalizeCityName = (cityName) => {
  if (!cityName) return '';
  
  const normalized = cityName.toLowerCase().trim();
  
  // Check direct mapping first
  if (cityMapping[normalized]) {
    if (Array.isArray(cityMapping[normalized])) {
      // Return the primary English name (first element in array)
      return cityMapping[normalized][0];
    } else {
      // Direct mapping
      return cityMapping[normalized];
    }
  }
  
  // Check if it's in any of the city arrays
  for (const [englishName, variations] of Object.entries(cityMapping)) {
    if (Array.isArray(variations) && variations.includes(normalized)) {
      return englishName;
    }
  }
  
  // Try partial matching for typos
  for (const [englishName, variations] of Object.entries(cityMapping)) {
    if (Array.isArray(variations)) {
      for (const variation of variations) {
        // Check if it's a close match (e.g., "gondar" vs "gonder")
        if (variation.includes(normalized) || normalized.includes(variation)) {
          return englishName;
        }
      }
    }
  }
  
  return normalized;
};

  // Fetch ALL published schedules
  const fetchAllPublishedSchedules = async () => {
  try {
    console.log("🔄 Fetching ALL published schedules...");
    // Add show_past=true to get ALL schedules including past ones
    const response = await fetch(apiUrl('/api/schedules/?published=true&show_past=true'), {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    console.log("🔍 API RESPONSE DATA:", data);
    console.log("📊 Total schedules found:", data.schedules?.length || 0);
    
    if (data.schedules && data.schedules.length > 0) {
      console.log("📍 Available routes:");
      data.schedules.forEach((s, i) => {
        console.log(`${i+1}. ID: ${s.id}`);
        console.log(`   Route: ${s.route?.departure || 'N/A'} → ${s.route?.destination || 'N/A'}`);
        console.log(`   Date: ${s.departure_time || 'N/A'}`);
        console.log(`   Published: ${s.is_published}`);
        console.log(`   Available seats: ${s.available_seats}`);
        console.log(`   Price: ${s.price}`);
        console.log(`---`);
      });
    } else {
      console.log("❌ No schedules returned from API");
    }

    if (data.success && Array.isArray(data.schedules)) {
      setAllPublishedSchedules(data.schedules);
      console.log("✅ Stored ALL schedules for search");
      return data.schedules;
    } else {
      console.log("❌ No schedules or invalid data format");
      setAllPublishedSchedules([]);
      return [];
    }
  } catch (error) {
    console.error("❌ Error fetching all schedules:", error);
    setAllPublishedSchedules([]);
    return [];
  }
};

  // Filter schedules based on search criteria
  // Update the filterSchedules function to handle timezone differences
const filterSchedules = (schedules, searchFrom, searchTo, searchDate) => {
  if (!searchFrom || !searchTo) {
    return [];
  }

  console.log(`🔍 Filtering schedules for: ${searchFrom} → ${searchTo} on ${searchDate}`);
  console.log(`📊 Total schedules to filter: ${schedules.length}`);

  // Normalize search terms
  const normalizedFrom = normalizeCityName(searchFrom);
  const normalizedTo = normalizeCityName(searchTo);

  console.log(`🔤 Normalized search: ${normalizedFrom} → ${normalizedTo}`);

  const filtered = schedules.filter(schedule => {
    try {
      if (!schedule.route) {
        console.log("❌ No route data for schedule:", schedule.id);
        return false;
      }

      const routeFrom = normalizeCityName(schedule.route.departure);
      const routeTo = normalizeCityName(schedule.route.destination);

      console.log(`📍 Route check: ${routeFrom} -> ${routeTo} | Search: ${normalizedFrom} -> ${normalizedTo} | Schedule ID: ${schedule.id}`);

      // Check if cities match
      const fromMatches = routeFrom === normalizedFrom;
      const toMatches = routeTo === normalizedTo;

      console.log(`✅ From match: ${fromMatches}, To match: ${toMatches}`);

      if (!fromMatches || !toMatches) {
        return false;
      }

      // Check date match - FIXED TIMEZONE ISSUE
      if (searchDate) {
        try {
          // Parse schedule date (UTC from backend)
          const scheduleDate = new Date(schedule.departure_time);
          
          // Parse search date (local user date)
          const searchDateObj = new Date(searchDate);
          
          // Convert both to Ethiopian time (UTC+3) and get YYYY-MM-DD
          const scheduleEthiopiaDate = new Date(scheduleDate.getTime() + (3 * 60 * 60 * 1000));
          const searchEthiopiaDate = new Date(searchDateObj.getTime() + (3 * 60 * 60 * 1000));
          
          const scheduleDateStr = scheduleEthiopiaDate.toISOString().split('T')[0];
          const searchDateStr = searchEthiopiaDate.toISOString().split('T')[0];
          
          console.log(`📅 Date check - Schedule UTC: ${schedule.departure_time}`);
          console.log(`📅 Date check - Schedule Ethiopia: ${scheduleDateStr}`);
          console.log(`📅 Date check - Search Ethiopia: ${searchDateStr}`);
          
          const dateMatches = scheduleDateStr === searchDateStr;
          console.log(`✅ Date match: ${dateMatches}`);
          
          return dateMatches;
        } catch (dateError) {
          console.error('Error comparing dates:', dateError);
          console.error('Schedule departure_time:', schedule.departure_time);
          console.error('Search date:', searchDate);
          return false;
        }
      }

      return true;
    } catch (error) {
      console.error('Error filtering schedule:', error, schedule);
      return false;
    }
  });

  console.log(`🎯 Found ${filtered.length} matching schedules`);
  
  // Debug: Show what was found
  filtered.forEach((schedule, index) => {
    console.log(`🚌 Match ${index + 1}: ID ${schedule.id}, Route: ${schedule.route?.departure} → ${schedule.route?.destination}, Date: ${schedule.departure_time}`);
  });
  
  return filtered;
};

  // Main search function
  const searchSchedules = async () => {
  try {
    setLoading(true);
    console.log(`🔍 === STARTING SEARCH ===`);
    console.log(`🔍 Searching: ${from} → ${to} on ${date}`);
    console.log(`🔍 Today's date (frontend): ${today}`);
    console.log(`🔍 Search date: ${date}`);

    // If we don't have all schedules yet, fetch them first
    if (allPublishedSchedules.length === 0) {
      console.log("🔄 No schedules in memory, fetching...");
      await fetchAllPublishedSchedules();
    } else {
      console.log(`📊 Using ${allPublishedSchedules.length} schedules from memory`);
    }

    // Debug: Show all schedules we have
    console.log(`📋 ALL SCHEDULES AVAILABLE:`);
    allPublishedSchedules.forEach((s, i) => {
      console.log(`${i+1}. ID: ${s.id}, Route: ${s.route?.departure} → ${s.route?.destination}, Date: ${s.departure_time}, Published: ${s.is_published}`);
    });

    // Filter the schedules based on search criteria
    const filtered = filterSchedules(allPublishedSchedules, from, to, date);
    console.log(`✅ Found ${filtered.length} schedules for ${from} → ${to}`);

    // Convert backend schedule format → frontend UI format
    const formatted = filtered.map(item => {
      console.log(`🔄 Formatting schedule ${item.id}:`, {
        departure: item.departure_time,
        arrival: item.arrival_time,
        route: `${item.route?.departure} → ${item.route?.destination}`
      });

      const duration = calculateDuration(item.departure_time, item.arrival_time);
      const price = item.price || 1220;
      const totalSeats = parseInt(item.bus?.capacity) || 45;
      const availableSeats = item.available_seats !== undefined
        ? parseInt(item.available_seats)
        : totalSeats;

      const localDeparture = convertToLocalTime(item.departure_time);
      const departureHour = localDeparture.getHours();
      const localArrival = convertToLocalTime(item.arrival_time);

      return {
        id: item.id,
        scheduleId: item.id,
        busNumber: item.bus?.plate_number || t('default_bus_number'),
        busName: item.bus?.bus_type || t('default_bus_name'),
        route: {
          from: item.route?.departure || from,
          to: item.route?.destination || to,
          distance: item.route?.distance_km || 442,
        },
        departure: {
          time: formatTime(item.departure_time, language),
          date: formatDate(item.departure_time, language),
          datetime: item.departure_time,
          hour: departureHour,
          raw: localDeparture
        },
        arrival: {
          time: formatTime(item.arrival_time, language),
          date: formatDate(item.arrival_time, language),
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
    });

    setBuses(formatted);
    setHasSearched(true);
    console.log(`🎯 Displaying ${formatted.length} buses`);
    console.log(`🔍 === SEARCH COMPLETE ===`);

  } catch (error) {
    console.error("❌ Error searching schedules:", error);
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

  // Format date for display based on language
  const formatDateDisplay = (dateString, lang = 'en') => {
    if (lang === 'am') {
      return formatEthiopianDateDisplay(dateString);
    } else {
      try {
        const date = new Date(dateString);
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        return date.toLocaleDateString('en-US', options);
      } catch (error) {
        console.error('Error formatting English date:', error);
        return dateString;
      }
    }
  };

  // Handle search form submission
  const handleSearch = (e) => {
    e.preventDefault();

    if (!formData.from || !formData.to) {
      alert(t('please_select_both_cities'));
      return;
    }

    const selectedDate = new Date(formData.date);
    const todayDate = new Date(today);
    todayDate.setHours(0, 0, 0, 0);

    if (selectedDate < todayDate) {
      alert(t('please_select_future_date'));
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
      const priceMatch = bus.price >= filters.priceRange[0] && bus.price <= filters.priceRange[1];
      let timeMatch = true;

      if (filters.departureTime !== 'any') {
        const hour = bus.departure.hour;
        switch (filters.departureTime) {
          case 'morning': timeMatch = hour >= 6 && hour < 12; break;
          case 'afternoon': timeMatch = hour >= 12 && hour < 18; break;
          case 'evening': timeMatch = hour >= 18 || hour < 6; break;
        }
      }

      const hasSeats = bus.availableSeats > 0;
      return priceMatch && timeMatch && hasSeats;
    })
    .sort((a, b) => {
      switch (filters.sortBy) {
        case 'price_low': return a.price - b.price;
        case 'price_high': return b.price - a.price;
        case 'departure_time': return new Date(a.departure.datetime) - new Date(b.departure.datetime);
        case 'duration':
          const durA = new Date(a.arrival.datetime) - new Date(a.departure.datetime);
          const durB = new Date(b.arrival.datetime) - new Date(b.departure.datetime);
          return durA - durB;
        default: return new Date(a.departure.datetime) - new Date(b.departure.datetime);
      }
    });

  // Load all schedules on component mount
  useEffect(() => {
    fetchAllPublishedSchedules();

    const timer = setTimeout(() => {
      setInitialLoading(false);
    }, 500);

    return () => clearTimeout(timer);
  }, []);

  // Perform search when URL params change
  useEffect(() => {
    if (from && to) {
      searchSchedules();
    } else {
      setLoading(false);
    }
  }, [searchParams, language]);

  // Clear search button in header
  const SearchHeader = ({ language }) => {
    if (!from && !to) return null;

    return (
      <div className="mb-4 flex justify-between items-center bg-gray-800 rounded-lg p-4">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-golden-500">
            <MapPin className="h-5 w-5" />
            <div>
              <span className="font-semibold">{t(from.toLowerCase().replace(/ /g, '_'), from)}</span>
              <span className="mx-2">→</span>
              <span className="font-semibold">{t(to.toLowerCase().replace(/ /g, '_'), to)}</span>
            </div>
          </div>
          <div className="flex items-center space-x-2 text-gray-300">
            <Calendar className="h-4 w-4" />
            <span>{formatDateDisplay(date, language)}</span>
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

  if (initialLoading || loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center fixed inset-0 z-50">
        <div className="text-center">
          <div className="animate-bounce-subtle text-golden-500 mb-4">
            <div className="w-16 h-16 border-4 border-golden-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          </div>
          <p className="text-white text-lg">{t('loading')}</p>
          {loading && (
            <p className="text-gray-400 text-sm mt-2">{t('fetching_schedules_for')} {date}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-black py-8 transition-opacity duration-500 ${!initialLoading ? 'opacity-100' : 'opacity-0'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SearchHeader language={language} />

        {/* Search Form */}
        <div className="bg-gray-900 rounded-2xl p-6 mb-8 border border-gray-700">
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Departure Location */}
              <div>
                <SearchableDropdown
                  label={t('from')}
                  name="from"
                  value={formData.from}
                  onChange={handleInputChange}
                  options={commonEthiopianCities}
                  placeholder={t('from')}
                  required={true}
                  disabledOptions={formData.to ? [formData.to] : []}
                  t={t}
                />
              </div>

              {/* Arrival Location */}
              <div>
                <SearchableDropdown
                  label={t('to')}
                  name="to"
                  value={formData.to}
                  onChange={handleInputChange}
                  options={commonEthiopianCities}
                  placeholder={t('to')}
                  required={true}
                  disabledOptions={formData.from ? [formData.from] : []}
                  t={t}
                />
              </div>

              {/* Date Picker */}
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
                    {language === 'am'
                      ? formatEthiopianDateDisplay(formData.date)
                      : new Date(formData.date).toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })
                    }
                  </div>
                )}
              </div>

              {/* Passengers */}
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
                  className="bg-golden-600 hover:bg-golden-700 text-black font-semibold py-2 px-8 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={!formData.from || !formData.to || !formData.date}
                >
                  {t('search_buses')}
                </button>
              </div>
            </div>

            {/* Advanced Filters */}
            {showFilters && (
              <div className="mt-4 pt-4 border-t border-gray-700 grid grid-cols-1 md:grid-cols-2 gap-4">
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
                      { value: 'morning', label: t('morning_time_range') },
                      { value: 'afternoon', label: t('afternoon_time_range') },
                      { value: 'evening', label: t('evening_time_range') }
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
                  {t('showing_x_buses_from_to_on', {
                    count: filteredBuses.length,
                    from: t(from.toLowerCase().replace(/ /g, '_')),
                    to: t(to.toLowerCase().replace(/ /g, '_')),
                    date: date
                  })}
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
                      <div className="md:col-span-3 space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-xl font-semibold text-white">{t('golden_bus')}</h3>
                            <p className="text-gray-400 text-sm mt-1">{bus.busNumber}</p>
                            <p className="text-xs text-golden-400 mt-1">
                              {t('ac_wifi_tv_water')}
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