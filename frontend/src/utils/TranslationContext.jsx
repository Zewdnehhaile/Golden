import React, { createContext, useContext, useState, useEffect } from 'react';

// COMPREHENSIVE Translation data for all pages
const translations = {
    en: {
        // Header
        home: 'Home',
        search_buses: 'Search Buses',
        my_bookings: 'My Bookings',
        contact: 'Contact',
        login: 'Login',
        register: 'Register',
        settings: 'Settings',
        logout: 'Logout',
        language: 'Language',

        // Home Page
        welcome_title: 'Travel Ethiopia with Golden Bus',
        welcome_subtitle: 'Premium comfort, reliable service, and unforgettable journeys across Ethiopia',
        book_now: 'Book Now',
        view_schedules: 'View Schedules',
        safe_secure: 'Safe & Secure',
        safe_secure_desc: 'Professional drivers and well-maintained buses',
        on_time_service: 'On-Time Service',
        on_time_desc: 'Reliable schedules you can count on',
        premium_comfort: 'Premium Comfort',
        premium_comfort_desc: 'Comfortable seats and modern amenities',
        trusted_service: 'Trusted Service',
        trusted_service_desc: '10+ years of excellence in Ethiopian transport',
        why_choose: 'Why Choose Golden Bus?',
        experience_difference: 'Experience the difference with Ethiopia\'s premium bus service',
        popular_routes: 'Popular Routes',
        discover_destinations: 'Discover the most traveled destinations across Ethiopia',
        ready_journey: 'Ready to Start Your Journey?',
        join_thousands: 'Join thousands of satisfied passengers who choose Golden Bus for their travels',
        search_buses_now: 'Search Buses Now',

        // Search Page
        search_buses_title: 'Search Buses',
        manage_bookings: 'Manage your travel bookings and view your journey history',
        from: 'From',
        to: 'To',
        travel_date: 'Travel Date',
        passengers: 'Passengers',
        advanced_filters: 'Advanced Filters',
        clear: 'Clear',
        filters: 'Filters',
        departure_time: 'Departure Time',
        any_time: 'Any Time',
        morning: 'Morning',
        afternoon: 'Afternoon',
        evening: 'Evening',
        sort_by: 'Sort By',
        price_low_high: 'Price (Low to High)',
        price_high_low: 'Price (High to Low)',
        duration: 'Duration',
        showing: 'Showing',
        available_buses: 'available buses',
        book_seats: 'Book Seats',
        sold_out: 'Sold Out',
        only_seats_left: 'Only {count} seat(s) left',
        seats_will_remain: '{count} seat(s) will remain',
        no_buses_found: 'No available buses found',
        try_tomorrow: 'Try Tomorrow',
        search_for_schedules: 'Search for Bus Schedules',


        // Add these anywhere in the object:
        selected: 'Selected',
        range: 'Range',
        up_to: 'Up to',
        earliest_first: 'Earliest First',
        shortest_first: 'Shortest First',
        direct: 'Direct',
        direct_route: 'Direct route',
        good_availability: 'Good availability',
        limited_seats: 'Limited seats',
        showing_published_schedules: 'Showing published schedules',
        all_with_available_seats: 'All with available seats',
        reset_filters: 'Reset Filters',
        found: 'Found',
        bus: 'bus',
        on: 'on',
        of: 'of',
        seats_available: 'seats available',
        departure_details: 'Departure Details',
        arrival_details: 'Arrival Details',
        bus_information: 'Bus Information',
        journey_information: 'Journey Information',
        total_seats: 'total seats',
        per_passenger: 'per passenger',
        total_for: 'Total for',
        return_to_home: 'Return to Home',
        select_departure_arrival_locations: 'Select departure and arrival locations to search for available Golden Bus schedules',
        no_published_bus_schedules_found: 'No published bus schedules found for this route on the selected date.',
        clear_search: 'Clear Search',
        // Booking Page
        book_journey: 'Book Your Journey',
        back_to_search: 'Back to Search',
        back_to_seats: 'Back to Seats',
        select_seats: 'Select Your Seats',
        refresh_seats: 'Refresh Seats',
        total_seats: 'Total Seats',
        available_now: 'Available Now',
        already_booked: 'Already Booked',
        you_need: 'You Need',
        available: 'Available',
        selected: 'Selected',
        occupied: 'Occupied',
        passenger_info: 'Passenger Information',
        choose_ticket_type: 'Choose Your Ticket Type',
        non_refundable: 'Non-Refundable',
        refundable: 'Refundable',
        payment: 'Payment',
        payment_method: 'Payment Method',
        booking_summary: 'Booking Summary',
        booking_confirmed: 'Booking Confirmed!',

        // City names
        addis_ababa: 'Addis Ababa',
        dire_dawa: 'Dire Dawa',
        adama: 'Adama',
        mekele: 'Mekele',
        gondar: 'Gondar',
        bahir_dar: 'Bahir Dar',
        hawassa: 'Hawassa',
        jimma: 'Jimma',
        harar: 'Harar',
        dessie: 'Dessie',
        asella: 'Asella',
        arba_minch: 'Arba Minch',
        jijiga: 'Jijiga',
        shashamane: 'Shashamane',
        debre_markos: 'Debre Markos',
        sodo: 'Sodo',
        adigrat: 'Adigrat',
        nekemte: 'Nekemte',
        debre_birhan: 'Debre Birhan',
        assosa: 'Assosa',
        // Common
        loading: 'Loading...',
        error: 'Error',
        success: 'Success',
        required: 'Required',
        submit: 'Submit',
        cancel: 'Cancel',
        confirm: 'Confirm',
        save: 'Save',
        edit: 'Edit',
        delete: 'Delete',
        view: 'View',
        download: 'Download',
        search: 'Search',
        filter: 'Filter',
        sort: 'Sort',
        price: 'Price',
        date: 'Date',
        time: 'Time',
        seat: 'Seat',
        seats: 'Seats',
        bus: 'Bus',
        route: 'Route',
        duration_hours: 'Duration',
        total: 'Total',
        amount: 'Amount',
        status: 'Status',
        actions: 'Actions',

        // Contact Page
        contact_us: 'Contact Us',
        get_in_touch: 'Get in Touch',
        send_message: 'Send us a Message',
        quick_help: 'Quick Help',
        operating_hours: 'Operating Hours',

        // My Bookings Page
        my_bookings_title: 'My Bookings',
        upcoming: 'Upcoming',
        completed: 'Completed',
        cancelled: 'Cancelled',
        booking_code: 'Booking Code',
        booked_on: 'Booked On',
        request_refund: 'Request Refund',

        // User Settings
        user_settings: 'User Settings',
        update_name: 'Update Full Name',
        reset_password: 'Reset Password',

        // Footer
        company_info: 'Company Info',
        quick_links: 'Quick Links',
        contact_info: 'Contact Info',
        rights_reserved: 'All rights reserved',
    },

    am: {
        // Header
        home: 'መነሻ',
        search_buses: 'አውቶቡስ ፈልግ',
        my_bookings: 'የእኔ ቅድመ ማስያዣዎች',
        contact: 'አውደ ጥያቄ',
        login: 'ግባ',
        register: 'ተመዝገብ',
        settings: 'ቅንብሮች',
        logout: 'ውጣ',
        language: 'ቋንቋ',

        selected: 'የተመረጠ',
        range: 'የተሻገረ',
        up_to: 'እስከ',
        earliest_first: 'ቀደም ብለው መጀመሪያ',
        shortest_first: 'አጭሩ መጀመሪያ',
        direct: 'ቀጥታ',
        direct_route: 'ቀጥታ መንገድ',
        good_availability: 'ጥሩ መገኘት',
        limited_seats: 'የተገደበ መቀመጫዎች',
        showing_published_schedules: 'የተለጠፉ የጊዜ ሰሌዳዎችን በማሳየት ላይ',
        all_with_available_seats: 'ሁሉም ባሉባቸው መቀመጫዎች',
        reset_filters: 'ማጣሪያዎችን ዳግም አስጀምር',
        found: 'ተገኝተዋል',
        bus: 'አውቶቡስ',
        on: 'በ',
        of: 'ከ',
        seats_available: 'መቀመጫዎች ይገኛሉ',
        departure_details: 'የመነሻ ዝርዝሮች',
        arrival_details: 'የመዳረሻ ዝርዝሮች',
        bus_information: 'የአውቶቡስ መረጃ',
        journey_information: 'የጉዞ መረጃ',
        total_seats: 'ጠቅላላ መቀመጫዎች',
        per_passenger: 'ለአንድ ተሳፋሪ',
        total_for: 'ለ',
        return_to_home: 'ወደ መነሻ ተመለስ',
        select_departure_arrival_locations: 'ከመነሻ እና የመዳረሻ ቦታዎች መምረጥ ወደ ጎልደን አውቶቡስ የሚገኙትን የጊዜ ሰሌዳዎች ለመፈለግ',
        no_published_bus_schedules_found: 'ለዚህ መንገድ በተመረጠው ቀን የተለጠፈ የአውቶቡስ የጊዜ ሰሌዳ አልተገኙም።',
        clear_search: 'ፍለጋ አጽዳ',
        // City names
        addis_ababa: 'አዲስ አበባ',
        dire_dawa: 'ድሬዳዋ',
        adama: 'አዳማ',
        mekele: 'መቀሌ',
        gondar: 'ጎንደር',
        bahir_dar: 'ባሕር ዳር',
        hawassa: 'አዋሳ',
        jimma: 'ጅማ',
        harar: 'ሐረር',
        dessie: 'ደሴ',
        asella: 'አሰላ',
        arba_minch: 'አርባ ምንጭ',
        jijiga: 'ጅጅጋ',
        shashamane: 'ሻሸመኔ',
        debre_markos: 'ደብረ ማርቆስ',
        sodo: 'ሶዶ',
        adigrat: 'ዓዲግራት',
        nekemte: 'ነቀምት',
        debre_birhan: 'ደብረ ብርሃን',
        assosa: 'አሶሳ',
        // Home Page
        welcome_title: 'ወደ ጎልደን አውቶቡስ እንኳን ደህና መጡ',
        welcome_subtitle: 'የላቀ አገልግሎት፣ አስተማማኝ ጉዞ እና የማይረሳ ጉዞዎች በኢትዮጵያ ዙሪያ',
        book_now: 'አሁን ቀድም',
        view_schedules: 'ጊዜ ሰሌዳዎችን ይመልከቱ',
        safe_secure: 'ደህንነቱ የተጠበቀ',
        safe_secure_desc: 'ሙያተኛ አሽከርካሪዎች እና በደንብ የተጠጉ አውቶቡሶች',
        on_time_service: 'በጊዜ አገልግሎት',
        on_time_desc: 'በእርስዎ ላይ ሊቆጠሩ የሚችሉ አስተማማኝ የጊዜ ሰሌዳዎች',
        premium_comfort: 'የላቀ አርአያ',
        premium_comfort_desc: 'ምቹ መቀመጫዎች እና ዘመናዊ አገልግሎቶች',
        trusted_service: 'የታመነ አገልግሎት',
        trusted_service_desc: '10+ ዓመታት በኢትዮጵያ ትራንስፖርት ውስጥ የላቀ አገልግሎት',
        why_choose: 'ለምን ጎልደን አውቶቡስን መምረጥ ይኖርብዎታል?',
        experience_difference: 'በኢትዮጵያ ላቀ የአውቶቡስ አገልግሎት ውስጥ ልዩነቱን ይለማመዱ',
        popular_routes: 'ታዋቂ መንገዶች',
        discover_destinations: 'በኢትዮጵያ ውስጥ በጣም የሚጓዙትን መዳረሻዎች ይፈልጉ',
        ready_journey: 'ጉዞዎን ለመጀመር ዝግጁ ነዎት?',
        join_thousands: 'ለጉዞዎቻቸው ጎልደን አውቶቡስን ለመምረጥ ከሚያምሩት በሺዎች የሚቆጠሩ ተሳፋሪዎች ጋር ይቀላቀሉ',
        search_buses_now: 'አውቶቡስ ፈልግ',

        // Search Page
        search_buses_title: 'አውቶቡስ ፈልግ',
        manage_bookings: 'የጉዞ ቅድመ ማስያዣዎችዎን ያስተዳድሩ እና የጉዞ ታሪክዎን ይመልከቱ',
        from: 'ከ',
        to: 'ወደ',
        travel_date: 'የጉዞ ቀን',
        passengers: 'ተሳፋሪዎች',
        advanced_filters: 'የላቀ ማጣሪያዎች',
        clear: 'አጽዳ',
        filters: 'ማጣሪያዎች',
        departure_time: 'የመነሻ ጊዜ',
        any_time: 'ማንኛውም ጊዜ',
        morning: 'ጠዋት',
        afternoon: 'ከሰዓት በኋላ',
        evening: 'ምሽት',
        sort_by: 'በማደራጀት',
        price_low_high: 'ዋጋ (ከዝቅ ወደ ከፍታ)',
        price_high_low: 'ዋጋ (ከከፍታ ወደ ዝቅ)',
        duration: 'ጊዜ',
        showing: 'የሚታየው',
        available_buses: 'መገኘት ያለባቸው አውቶቡሶች',
        book_seats: 'መቀመጫ ለማስያዝ',
        sold_out: 'ተሽጧል',
        only_seats_left: 'የቀረ {count} መቀመጫ(ዎች) ብቻ',
        seats_will_remain: '{count} መቀመጫ(ዎች) ይቀራሉ',
        no_buses_found: 'መገኘት ያለባቸው አውቶቡሶች አልተገኙም',
        try_tomorrow: 'ነገ ይሞክሩ',
        search_for_schedules: 'የአውቶቡስ ጊዜ ሰሌዳዎችን ፈልግ',

        // Booking Page
        book_journey: 'ጉዞዎን ለማስያዝ',
        back_to_search: 'ወደ ፍለጋ ተመለስ',
        back_to_seats: 'ወደ መቀመጫዎች ተመለስ',
        select_seats: 'መቀመጫዎችዎን ይምረጡ',
        refresh_seats: 'መቀመጫዎችን አድስ',
        total_seats: 'ጠቅላላ መቀመጫዎች',
        available_now: 'አሁን የሚገኝ',
        already_booked: 'ቀድሞ ተያዥቷል',
        you_need: 'የሚፈልጉት',
        available: 'የሚገኝ',
        selected: 'የተመረጠ',
        occupied: 'የተያዘ',
        passenger_info: 'የተሳፋሪ መረጃ',
        choose_ticket_type: 'የትኬት አይነት ይምረጡ',
        non_refundable: 'የማይመለስ',
        refundable: 'የሚመለስ',
        payment: 'ክፍያ',
        payment_method: 'የክፍያ ዘዴ',
        booking_summary: 'የማስያዣ ማጠቃለያ',
        booking_confirmed: 'ማስያዣዎ ተረጋግጧል!',

        // Common
        loading: 'በመጫን ላይ...',
        error: 'ስህተት',
        success: 'ተሳክቷል',
        required: 'የሚፈለግ',
        submit: 'አስገባ',
        cancel: 'ሰርዝ',
        confirm: 'አረጋግጥ',
        save: 'አስቀምጥ',
        edit: 'አርም',
        delete: 'ሰርዝ',
        view: 'ይመልከቱ',
        download: 'ያውርዱ',
        search: 'ፈልግ',
        filter: 'ማጣሪያ',
        sort: 'ማደራጀት',
        price: 'ዋጋ',
        date: 'ቀን',
        time: 'ጊዜ',
        seat: 'መቀመጫ',
        seats: 'መቀመጫዎች',
        bus: 'አውቶቡስ',
        route: 'መንገድ',
        duration_hours: 'ጊዜ',
        total: 'ጠቅላላ',
        amount: 'መጠን',
        status: 'ሁኔታ',
        actions: 'ድርጊቶች',

        // Contact Page
        contact_us: 'አግኙን',
        get_in_touch: 'እንድናገኝዎ',
        send_message: 'መልእክት ይላኩልን',
        quick_help: 'ፈጣን እርዳታ',
        operating_hours: 'የስራ ሰዓቶች',

        // My Bookings Page
        my_bookings_title: 'የእኔ ቅድመ ማስያዣዎች',
        upcoming: 'ቀጠሮ ያለው',
        completed: 'የተጠናቀቀ',
        cancelled: 'የተሰረዘ',
        booking_code: 'የማስያዣ ኮድ',
        booked_on: 'በየትኛው ቀን ተያዥቷል',
        request_refund: 'መመለስ ይጠይቁ',

        // User Settings
        user_settings: 'የተጠቃሚ ቅንብሮች',
        update_name: 'ሙሉ ስም አዘምን',
        reset_password: 'የይለፍ ቃል ዳግም አስጀምር',

        // Footer
        company_info: 'የኩባንያ መረጃ',
        quick_links: 'ፈጣን አገናኞች',
        contact_info: 'የመገኛ መረጃ',
        rights_reserved: 'ሁሉም መብቶች የተጠበቁ ናቸው',
    }
};

// Create context
const TranslationContext = createContext();

// Custom hook to use translation
export const useTranslation = () => {
    const context = useContext(TranslationContext);
    if (!context) {
        throw new Error('useTranslation must be used within TranslationProvider');
    }
    return context;
};

// Provider component
export const TranslationProvider = ({ children }) => {
    const [language, setLanguage] = useState('en');
    const [isInitialized, setIsInitialized] = useState(false);

    useEffect(() => {
        // Get language from multiple sources
        const getLanguage = () => {
            // 1. Check localStorage
            const localLang = localStorage.getItem('language');

            // 2. Check Django cookie (if available)
            const djangoLang = document.cookie
                .split('; ')
                .find(row => row.startsWith('django_language='))
                ?.split('=')[1];

            // 3. Default to 'en'
            return djangoLang || localLang || 'en';
        };

        const savedLanguage = getLanguage();
        console.log('TranslationContext: Loading language:', savedLanguage);
        setLanguage(savedLanguage);
        setIsInitialized(true);
    }, []);

    // Helper function to replace placeholders like {count}
    const t = (key, replacements = {}) => {
        let text = translations[language]?.[key] || translations.en[key] || key;

        // Replace placeholders
        Object.keys(replacements).forEach(replacementKey => {
            text = text.replace(`{${replacementKey}}`, replacements[replacementKey]);
        });

        return text;
    };

    const changeLanguage = (lang) => {
        console.log('TranslationContext: Changing language to:', lang);
        setLanguage(lang);
        localStorage.setItem('language', lang);
        // No page reload needed - React will re-render all components
    };

    // Don't render children until language is loaded
    if (!isInitialized) {
        return <div className="text-center p-4 text-white">Loading translations...</div>;
    }

    return (
        <TranslationContext.Provider value={{ language, t, changeLanguage }}>
            {children}
        </TranslationContext.Provider>
    );
};