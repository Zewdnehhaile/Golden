import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  MapPin,
  Calendar,
  Users,
  Star,
  Shield,
  Clock,
  Award,
} from "lucide-react";
import { useTranslation } from '../utils/TranslationContext';

const Home = () => {
  const { t, language } = useTranslation();
  const [hasVisitedBefore, setHasVisitedBefore] = useState(false);
  useEffect(() => {
    // Check if user has visited before using sessionStorage
    const visited = sessionStorage.getItem('goldenBusVisited');
    if (!visited) {
      // First visit - set session flag
      sessionStorage.setItem('goldenBusVisited', 'true');
      setHasVisitedBefore(false);

      // You could show a welcome message here if needed
      if (language === 'en') {
        console.log('Welcome to Golden Bus!');
      } else {
        console.log('ወደ ጎልደን አውቶቡስ እንኳን ደህና መጡ!');
      }
    } else {
      setHasVisitedBefore(true);
    }
  }, [language]);

  const [searchForm, setSearchForm] = useState({
    from: "",
    to: "",
    date: new Date().toISOString().split('T')[0], // Add this
    passengers: "1",
  });
  const [popularRoutes, setPopularRoutes] = useState([]);
  const [loadingRoutes, setLoadingRoutes] = useState(true);
  const [filteredFromCities, setFilteredFromCities] = useState([]);
  const [filteredToCities, setFilteredToCities] = useState([]);
  const [showFromDropdown, setShowFromDropdown] = useState(false);
  const [showToDropdown, setShowToDropdown] = useState(false);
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
  // Fetch popular routes on component mount
  const getFeaturedRoutes = () => {
    return [
      {
        from: t('addis_ababa'),
        to: t('bahir_dar'),
        distance: "485 km", // Updated from 450 to 485
        duration: "11h 18m",
        price: null, // No price until staff sets it
        hasSchedule: false, // Added duration
        image: "https://images.pexels.com/photos/3935702/pexels-photo-3935702.jpeg?auto=compress&cs=tinysrgb&w=400",
        available_seats: 0
      },
      {
        from: t('addis_ababa'),
        to: t('dire_dawa'),
        distance: "452 km", // Updated from 380 to 452
        duration: "9h 10m",
        price: null, // No price until staff sets it
        hasSchedule: false, // Added duration
        image: "https://images.pexels.com/photos/1078958/pexels-photo-1078958.jpeg?auto=compress&cs=tinysrgb&w=400",
        available_seats: 0
      },
      {
        from: t('bahir_dar'),
        to: t('gondar'),
        distance: "168 km", // Updated from 180 to 168
        duration: "3h 45m",
        price: null, // No price until staff sets it
        hasSchedule: false, // Added duration
        image: "https://images.pexels.com/photos/3935710/pexels-photo-3935710.jpeg?auto=compress&cs=tinysrgb&w=400",
        available_seats: 0
      },
    ];
  };

  useEffect(() => {
    const fetchPopularRoutes = async () => {
      try {
        setLoadingRoutes(true);
        console.log('🔍 Fetching popular routes from API...');
        const response = await fetch('http://localhost:8000/api/popular-routes/');

        if (response.ok) {
          const data = await response.json();
          console.log('🔍 API Response:', data);

          if (data.success && data.routes) {
            // Transform API data to match our format
            const transformedRoutes = data.routes.map(route => {
              // Use translation for city names
              const fromCity = t(route.from?.toLowerCase().replace(/ /g, '_') || route.from);
              const toCity = t(route.to?.toLowerCase().replace(/ /g, '_') || route.to);

              return {
                from: fromCity,
                to: toCity,
                distance: route.distance_km ? `${route.distance_km} km` : 'N/A',
                duration: route.duration || '', // Show duration if available
                price: route.price ? `${route.price} ETB` : null, // Show price if staff set it
                hasSchedule: route.has_schedule || false,
                image: getRouteImage(route.from, route.to), // Helper function for images
                schedule_id: route.schedule_id, // For direct booking
                available_seats: route.available_seats || 0
              };
            });

            console.log('🔍 Transformed Routes:', transformedRoutes);
            setPopularRoutes(transformedRoutes);
          } else {
            console.log('🔍 API returned success:false, using featured routes');
            setPopularRoutes(getFeaturedRoutes());
          }
        } else {
          console.log('🔍 API response not OK, using featured routes');
          setPopularRoutes(getFeaturedRoutes());
        }
      } catch (error) {
        console.error('❌ Error fetching popular routes:', error);
        setPopularRoutes(getFeaturedRoutes());
      } finally {
        setLoadingRoutes(false);
      }
    };

    fetchPopularRoutes();
  }, [t]); // Add t as dependency
  const getRouteImage = (from, to) => {
    const routeKey = `${from}-${to}`.toLowerCase();

    // Match specific routes with appropriate images
    if (routeKey.includes('addis') && routeKey.includes('bahir')) {
      return "https://images.pexels.com/photos/3935702/pexels-photo-3935702.jpeg?auto=compress&cs=tinysrgb&w=400";
    } else if (routeKey.includes('addis') && routeKey.includes('dire')) {
      return "https://images.pexels.com/photos/1078958/pexels-photo-1078958.jpeg?auto=compress&cs=tinysrgb&w=400";
    } else if (routeKey.includes('bahir') && routeKey.includes('gondar')) {
      return "https://images.pexels.com/photos/3935710/pexels-photo-3935710.jpeg?auto=compress&cs=tinysrgb&w=400";
    } else {
      // Default bus/travel image
      return "https://images.pexels.com/photos/1319515/pexels-photo-1319515.jpeg?auto=compress&cs=tinysrgb&w=400";
    }
  };
  const filterFromCities = (input) => {
    const filtered = commonEthiopianCities.filter(city =>
      city.toLowerCase().includes(input.toLowerCase()) &&
      city !== searchForm.to // Don't show "to" city in "from" dropdown
    );
    setFilteredFromCities(filtered);
  };

  const filterToCities = (input) => {
    const filtered = commonEthiopianCities.filter(city =>
      city.toLowerCase().includes(input.toLowerCase()) &&
      city !== searchForm.from // Don't show "from" city in "to" dropdown
    );
    setFilteredToCities(filtered);
  };
  const handleSearchSubmit = (e) => {
    e.preventDefault();

    // Validation: Check if from and to are the same
    if (searchForm.from === searchForm.to && searchForm.from !== "") {
      alert(language === 'en'
        ? "Departure and arrival cities cannot be the same. Please select different cities."
        : "የመነሻ እና የመዳረሻ ከተሞች አንድ አይነት ሊሆኑ አይችሉም። እባክዎ የተለያዩ ከተሞችን ይምረጡ።"
      );
      return;
    }

    // Validation: Check if date is in the past
    const selectedDate = new Date(searchForm.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (selectedDate < today) {
      alert(language === 'en'
        ? "Please select a date from today onwards."
        : "እባክዎ ከዛሬ ጀምሮ የሚጀመረውን ቀን ይምረጡ።"
      );
      return;
    }

    // Navigate to search results with query params
    const searchParams = new URLSearchParams(searchForm);
    window.location.href = `/search?${searchParams.toString()}`;
  };

  const featuredRoutes = getFeaturedRoutes();

  const features = [
    {
      icon: Shield,
      title: t('safe_secure'),
      description: t('safe_secure_desc'),
    },
    {
      icon: Clock,
      title: t('on_time_service'),
      description: t('on_time_desc'),
    },
    {
      icon: Star,
      title: t('premium_comfort'),
      description: t('premium_comfort_desc'),
    },
    {
      icon: Award,
      title: t('trusted_service'),
      description: t('trusted_service_desc'),
    },
  ];

  return (
    <div className="min-h-screen bg-black">
      {/* Hero Section */}
      {!hasVisitedBefore && (
        <div className="mb-6 animate-fade-in">
          <p className="text-lg text-golden-400 font-medium">
            {language === 'en'
              ? '✨ Welcome to Golden Bus - Your journey begins here!'
              : '✨ ወደ ጎልደን አውቶቡስ እንኳን ደህና መጡ - ጉዞዎ እዚህ ይጀምራል!'
            }
          </p>
        </div>
      )}
      <section className="relative h-screen flex items-center justify-center">
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-transparent z-10"></div>
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              'url("https://images.pexels.com/photos/1078958/pexels-photo-1078958.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=2")',
          }}
        ></div>

        <div className="relative z-20 text-center max-w-4xl mx-auto px-4">
          <h1 className="text-5xl md:text-7xl font-display font-bold text-white mb-6 animate-fade-in">
            {language === 'en' ? (
              <>
                Travel Ethiopia with
                <span className="text-golden-500"> Golden Bus</span>
              </>
            ) : (
              <>
                ወደ
                <span className="text-golden-500"> ጎልደን አውቶቡስ</span>
                እንኳን ደህና መጡ
              </>
            )}
          </h1>
          <p className="text-xl md:text-2xl text-gray-300 mb-8 animate-slide-up">
            {t('welcome_subtitle')}
          </p>

          {/* Search Form */}
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-8 max-w-4xl mx-auto animate-slide-up">
            <form
              onSubmit={handleSearchSubmit}
              className="grid grid-cols-1 md:grid-cols-5 gap-4"
            >
              <div className="relative">
                <MapPin className="absolute left-3 top-3 h-5 w-5 text-golden-500" />
                <input
                  type="text"
                  value={searchForm.from}
                  onChange={(e) => {
                    const value = e.target.value;
                    // Allow only letters, spaces, and Amharic characters
                    const lettersOnly = value.replace(/[^a-zA-Z\s\u1200-\u137F]/g, '');
                    setSearchForm({ ...searchForm, from: lettersOnly });
                    filterFromCities(lettersOnly);
                    setShowFromDropdown(lettersOnly.length > 0);
                  }}
                  onFocus={() => {
                    if (searchForm.from) {
                      filterFromCities(searchForm.from);
                      setShowFromDropdown(true);
                    }
                  }}
                  onBlur={() => setTimeout(() => setShowFromDropdown(false), 200)}
                  className="w-full pl-10 pr-4 py-3 bg-white text-gray-800 border border-gray-300 rounded-lg focus:outline-none focus:border-golden-500"
                  placeholder={t('from')}
                  required
                />

                {/* Dropdown for From cities */}
                {showFromDropdown && filteredFromCities.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {filteredFromCities.map((city) => (
                      <div
                        key={city}
                        className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-gray-800"
                        onMouseDown={() => {
                          setSearchForm({ ...searchForm, from: city });
                          setShowFromDropdown(false);
                        }}
                      >
                        {t(city.toLowerCase().replace(/ /g, '_'))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative">
                <MapPin className="absolute left-3 top-3 h-5 w-5 text-golden-500" />
                <input
                  type="text"
                  value={searchForm.to}
                  onChange={(e) => {
                    const value = e.target.value;
                    // Allow only letters, spaces, and Amharic characters
                    const lettersOnly = value.replace(/[^a-zA-Z\s\u1200-\u137F]/g, '');
                    setSearchForm({ ...searchForm, to: lettersOnly });
                    filterToCities(lettersOnly);
                    setShowToDropdown(lettersOnly.length > 0);
                  }}
                  onFocus={() => {
                    if (searchForm.to) {
                      filterToCities(searchForm.to);
                      setShowToDropdown(true);
                    }
                  }}
                  onBlur={() => setTimeout(() => setShowToDropdown(false), 200)}
                  className="w-full pl-10 pr-4 py-3 bg-white text-gray-800 border border-gray-300 rounded-lg focus:outline-none focus:border-golden-500"
                  placeholder={t('to')}
                  required
                />

                {/* Dropdown for To cities */}
                {showToDropdown && filteredToCities.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {filteredToCities.map((city) => (
                      <div
                        key={city}
                        className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-gray-800"
                        onMouseDown={() => {
                          setSearchForm({ ...searchForm, to: city });
                          setShowToDropdown(false);
                        }}
                      >
                        {t(city.toLowerCase().replace(/ /g, '_'))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative">
                <Calendar className="absolute left-3 top-3 h-5 w-5 text-golden-500" />
                <input
                  type="date"
                  value={searchForm.date}
                  onChange={(e) =>
                    setSearchForm({ ...searchForm, date: e.target.value })
                  }
                  min={new Date().toISOString().split('T')[0]}
                  className="w-full pl-10 pr-4 py-3 bg-white text-gray-800 border border-gray-300 rounded-lg focus:outline-none focus:border-golden-500" // Changed from bg-white/20 to bg-white
                  required
                />
              </div>

              <div className="relative">
                <Users className="absolute left-3 top-3 h-5 w-5 text-golden-500" />
                <select
                  value={searchForm.passengers}
                  onChange={(e) =>
                    setSearchForm({ ...searchForm, passengers: e.target.value })
                  }
                  className="w-full pl-10 pr-4 py-3 bg-white text-gray-800 border border-gray-300 rounded-lg focus:outline-none focus:border-golden-500"
                >
                  <option value="">{t('passengers')}</option>
                  {[1, 2, 3, 4, 5, 6].map((num) => (
                    <option key={num} value={num}>
                      {num} {t('passengers')}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="bg-golden-600 hover:bg-golden-700 text-black font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center space-x-2"
              >
                <Search className="h-5 w-5" />
                <span>{t('search')}</span>
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-display font-bold text-white mb-4">
              {t('why_choose')}
            </h2>
            <p className="text-xl text-gray-300">
              {t('experience_difference')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <div key={index} className="text-center group">
                <div className="bg-golden-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-golden-700 transition-colors">
                  <feature.icon className="h-8 w-8 text-black" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-300">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Routes */}
      <section className="py-20 bg-black">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-display font-bold text-white mb-4">
              {t('popular_routes')}
            </h2>
            <p className="text-xl text-gray-300">
              {t('discover_destinations')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {loadingRoutes ? (
              // Loading skeleton
              Array(3).fill(0).map((_, index) => (
                <div key={index} className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-700 animate-pulse">
                  <div className="h-48 bg-gray-800"></div>
                  <div className="p-6">
                    <div className="h-6 bg-gray-800 rounded mb-2"></div>
                    <div className="h-4 bg-gray-800 rounded mb-4"></div>
                    <div className="h-10 bg-gray-800 rounded"></div>
                  </div>
                </div>
              ))
            ) : popularRoutes.map((route, index) => (
              <div
                key={index}
                className="bg-gray-900 rounded-2xl overflow-hidden hover:transform hover:scale-105 transition-all duration-300 border border-gray-700 hover:border-golden-600"
              >
                <div
                  className="h-48 bg-cover bg-center"
                  style={{ backgroundImage: `url(${route.image})` }}
                ></div>
                <div className="p-6">
                  <h3 className="text-xl font-semibold text-white mb-2">
                    {route.from} → {route.to}
                  </h3>

                  {/* Show duration and distance */}
                  <div className="flex flex-col space-y-1 mb-3">
                    {route.duration && (
                      <div className="flex items-center text-sm text-gray-400">
                        <Clock className="h-4 w-4 mr-1" />
                        <span>{route.duration}</span>
                      </div>
                    )}
                    <div className="flex items-center text-sm text-gray-400">
                      <MapPin className="h-4 w-4 mr-1" />
                      <span>{route.distance}</span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center mb-4">
                    {/* Show price if available, otherwise show message */}
                    {route.price ? (
                      <>
                        <span className="text-2xl font-bold text-golden-500">
                          {route.price}
                        </span>
                        {route.available_seats > 0 && (
                          <span className="text-sm text-green-400">
                            {route.available_seats} seats available
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-sm text-yellow-400">
                        Check price on booking
                      </span>
                    )}
                  </div>

                  <Link
                    to={route.hasSchedule && route.schedule_id
                      ? `/booking/${route.schedule_id}`
                      : `/search?from=${encodeURIComponent(route.from)}&to=${encodeURIComponent(route.to)}`}
                    className="w-full bg-golden-600 hover:bg-golden-700 text-black font-semibold py-2 px-4 rounded-lg transition-colors block text-center"
                  >
                    {route.hasSchedule ? t('book_now') : 'Check Schedule'}
                  </Link>
                </div>
              </div>
            ))}        </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-golden-900 to-golden-700">
        <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
          <h2 className="text-4xl font-display font-bold text-black mb-4">
            {t('ready_journey')}
          </h2>
          <p className="text-xl text-black/80 mb-8">
            {t('join_thousands')}
          </p>
          <Link
            to="/search"
            className="bg-black hover:bg-gray-800 text-golden-500 font-semibold py-4 px-8 rounded-lg transition-colors inline-flex items-center space-x-2"
          >
            <Search className="h-5 w-5" />
            <span>{t('search_buses_now')}</span>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Home;