import React, { useState } from 'react';
import { Phone, Mail, MapPin, MessageCircle, Send, Clock } from 'lucide-react';
import { useTranslation } from '../utils/TranslationContext';

const Contact = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    // Simulate form submission
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
      setFormData({name: '', email: '', subject: '', message: ''});
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-black py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">{t('contact_us')}</h1>
          <p className="text-xl text-gray-300 max-w-2xl mx-auto">
            {t('here_to_help')}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Contact Information */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-gray-900 rounded-2xl p-6 border border-gray-700">
              <h2 className="text-xl font-semibold text-white mb-6">{t('get_in_touch')}</h2>
              
              <div className="space-y-4">
                <div className="flex items-start space-x-4">
                  <div className="bg-golden-600 p-3 rounded-lg">
                    <Phone className="h-6 w-6 text-black" />
                  </div>
                  <div>
                    <h3 className="text-white font-medium">{t('phone')}</h3>
                    <p className="text-gray-300">+251 988 28 6610</p>
                    <p className="text-gray-400 text-sm">Mon-Sun, 6:00 AM - 10:00 PM</p>
                  </div>
                </div>

                <div className="flex items-start space-x-4">
                  <div className="bg-golden-600 p-3 rounded-lg">
                    <Mail className="h-6 w-6 text-black" />
                  </div>
                  <div>
                    <h3 className="text-white font-medium">{t('email')}</h3>
                    <p className="text-gray-300">nehzewdd@gmail.com</p>
                    <p className="text-gray-400 text-sm">{t('well_respond_within')}</p>
                  </div>
                </div>

                <div className="flex items-start space-x-4">
                  <div className="bg-golden-600 p-3 rounded-lg">
                    <MessageCircle className="h-6 w-6 text-black" />
                  </div>
                  <div>
                    <h3 className="text-white font-medium">{t('telegram')}</h3>
                    <p className="text-gray-300">@Golden_GroupAdmin</p>
                    <p className="text-gray-400 text-sm">{t('for_urgent_inquiries')}</p>
                  </div>
                </div>

                <div className="flex items-start space-x-4">
                  <div className="bg-golden-600 p-3 rounded-lg">
                    <MapPin className="h-6 w-6 text-black" />
                  </div>
                  <div>
                    <h3 className="text-white font-medium">{t('office')}</h3>
                    <p className="text-gray-300">Addis Ababa, Ethiopia</p>
                    <p className="text-gray-400 text-sm">{t('main_terminal')}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Operating Hours */}
            <div className="bg-gray-900 rounded-2xl p-6 border border-gray-700">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                <Clock className="h-5 w-5 mr-2 text-golden-500" />
                {t('operating_hours')}
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('monday_friday')}</span>
                  <span className="text-white">6:00 AM - 10:00 PM</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('saturday')}</span>
                  <span className="text-white">6:00 AM - 10:00 PM</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('sunday')}</span>
                  <span className="text-white">7:00 AM - 9:00 PM</span>
                </div>
              </div>
            </div>

            {/* FAQ Quick Links */}
            <div className="bg-gray-900 rounded-2xl p-6 border border-gray-700">
              <h3 className="text-lg font-semibold text-white mb-4">{t('quick_help')}</h3>
              <div className="space-y-2">
                <a href="#" className="block text-golden-400 hover:text-golden-300 text-sm">
                  {t('how_to_book')}
                </a>
                <a href="#" className="block text-golden-400 hover:text-golden-300 text-sm">
                  {t('cancellation_policy')}
                </a>
                <a href="#" className="block text-golden-400 hover:text-golden-300 text-sm">
                  {t('payment_methods')}
                </a>
                <a href="#" className="block text-golden-400 hover:text-golden-300 text-sm">
                  {t('baggage_allowance')}
                </a>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-2">
            <div className="bg-gray-900 rounded-2xl p-8 border border-gray-700">
              <h2 className="text-2xl font-semibold text-white mb-6">{t('send_message')}</h2>
              
              {submitted ? (
                <div className="text-center py-8">
                  <div className="bg-green-900/50 border border-green-700 rounded-lg p-6 mb-6">
                    <h3 className="text-green-300 text-lg font-semibold mb-2">{t('message_sent')}</h3>
                    <p className="text-green-400">
                      {t('thank_you_contact')}
                    </p>
                  </div>
                  <button
                    onClick={() => setSubmitted(false)}
                    className="bg-golden-600 hover:bg-golden-700 text-black font-medium py-2 px-6 rounded-lg transition-colors"
                  >
                    {t('send_another_message')}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label htmlFor="name" className="block text-sm font-medium text-gray-300 mb-2">
                        {t('full_name')} *
                      </label>
                      <input
                        type="text"
                        id="name"
                        name="name"
                        required
                        value={formData.name}
                        onChange={handleChange}
                        className="w-full bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-golden-500"
                        placeholder={t('enter_full_name')}
                      />
                    </div>

                    <div>
                      <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-2">
                        {t('email_address')} *
                      </label>
                      <input
                        type="email"
                        id="email"
                        name="email"
                        required
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-golden-500"
                        placeholder={t('enter_email')}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="subject" className="block text-sm font-medium text-gray-300 mb-2">
                      {t('subject')} *
                    </label>
                    <select
                      id="subject"
                      name="subject"
                      required
                      value={formData.subject}
                      onChange={handleChange}
                      className="w-full bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-golden-500"
                    >
                      <option value="">{t('select_subject')}</option>
                      <option value="booking">{t('booking_inquiry')}</option>
                      <option value="cancellation">{t('cancellation_request')}</option>
                      <option value="payment">{t('payment_issue')}</option>
                      <option value="schedule">{t('schedule_information')}</option>
                      <option value="complaint">{t('complaint')}</option>
                      <option value="suggestion">{t('suggestion')}</option>
                      <option value="other">{t('other')}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="message" className="block text-sm font-medium text-gray-300 mb-2">
                      {t('message')} *
                    </label>
                    <textarea
                      id="message"
                      name="message"
                      required
                      rows={6}
                      value={formData.message}
                      onChange={handleChange}
                      className="w-full bg-gray-800 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-golden-500 resize-none"
                      placeholder={t('describe_inquiry')}
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-golden-600 hover:bg-golden-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-black font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center space-x-2"
                  >
                    {loading ? (
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-black"></div>
                    ) : (
                      <>
                        <Send className="h-5 w-5" />
                        <span>{t('send_message_button')}</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Contact;