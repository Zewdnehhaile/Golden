import React, { useState } from "react";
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
  const { t,language } = useTranslation();
  const [searchForm, setSearchForm] = useState({
    from: "",
    to: "",
    date: "",
    passengers: "1",
  });

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    // Navigate to search results with query params
    const searchParams = new URLSearchParams(searchForm);
    window.location.href = `/search?${searchParams.toString()}`;
  };

  const featuredRoutes = [
    {
      from: t('addis_ababa'),
      to: t('bahir_dar'),
      price: 450,
      duration: "8h 30m",
      image:
        "https://images.pexels.com/photos/3935702/pexels-photo-3935702.jpeg?auto=compress&cs=tinysrgb&w=400",
    },
    {
      from: t('addis_ababa'),
      to: t('dire_dawa'),
      price: 380,
      duration: "7h 15m",
      image:
        "https://images.pexels.com/photos/1078958/pexels-photo-1078958.jpeg?auto=compress&cs=tinysrgb&w=400",
    },
    {
      from: t('bahir_dar'),
      to: t('gondar'),
      price: 180,
      duration: "3h 45m",
      image:
        "https://images.pexels.com/photos/3935710/pexels-photo-3935710.jpeg?auto=compress&cs=tinysrgb&w=400",
    },
  ];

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
                <select
                  value={searchForm.from}
                  onChange={(e) =>
                    setSearchForm({ ...searchForm, from: e.target.value })
                  }
                  className="w-full pl-10 pr-4 py-3 bg-white text-gray-800 border border-gray-300 rounded-lg focus:outline-none focus:border-golden-500"
                  required
                >
                  <option value="">{t('from')}</option>
                  <option value="Addis Ababa">{t('addis_ababa')}</option>
                  <option value="Bahir Dar">{t('bahir_dar')}</option>
                  <option value="Dire Dawa">{t('dire_dawa')}</option>
                  <option value="Gondar">{t('gondar')}</option>
                  <option value="Hawassa">{t('hawassa')}</option>
                </select>
              </div>

              <div className="relative">
                <MapPin className="absolute left-3 top-3 h-5 w-5 text-golden-500" />
                <select
                  value={searchForm.to}
                  onChange={(e) =>
                    setSearchForm({ ...searchForm, to: e.target.value })
                  }
                  className="w-full pl-10 pr-4 py-3 bg-white text-gray-800 border border-gray-300 rounded-lg focus:outline-none focus:border-golden-500"
                  required
                >
                  <option value="">{t('to')}</option>
                  <option value="Addis Ababa">{t('addis_ababa')}</option>
                  <option value="Bahir Dar">{t('bahir_dar')}</option>
                  <option value="Dire Dawa">{t('dire_dawa')}</option>
                  <option value="Gondar">{t('gondar')}</option>
                  <option value="Hawassa">{t('hawassa')}</option>
                </select>
              </div>

              <div className="relative">
                <Calendar className="absolute left-3 top-3 h-5 w-5 text-golden-500" />
                <input
                  type="date"
                  value={searchForm.date}
                  onChange={(e) =>
                    setSearchForm({ ...searchForm, date: e.target.value })
                  }
                  className="w-full pl-10 pr-4 py-3 bg-white/20 border border-white/30 rounded-lg text-white placeholder-gray-300 focus:outline-none focus:border-golden-500"
                  placeholder={t('travel_date')}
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
            {featuredRoutes.map((route, index) => (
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
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-gray-300">{route.duration}</span>
                    <span className="text-2xl font-bold text-golden-500">
                      {route.price} ETB
                    </span>
                  </div>
                  <Link
                    to={`/search?from=${route.from}&to=${route.to}`}
                    className="w-full bg-golden-600 hover:bg-golden-700 text-black font-semibold py-2 px-4 rounded-lg transition-colors block text-center"
                  >
                    {t('book_now')}
                  </Link>
                </div>
              </div>
            ))}
          </div>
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