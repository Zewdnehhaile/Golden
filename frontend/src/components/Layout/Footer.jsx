import React from 'react';
import { Bus, Phone, Mail, MapPin, Facebook, Twitter, Instagram } from 'lucide-react';
import { useTranslation } from '../../utils/TranslationContext';

const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className="bg-gray-900 border-t border-gray-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Company Info */}
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center space-x-2 mb-4">
              <Bus className="h-8 w-8 text-golden-500" />
              <span className="text-xl font-display font-bold text-golden-500">{t('golden_bus')}</span>
            </div>
            <p className="text-gray-300 mb-4 max-w-md">
              {t('company_description')}
            </p>
            <div className="flex space-x-4">
              <Facebook className="h-5 w-5 text-gray-400 hover:text-golden-400 cursor-pointer transition-colors" />
              <Twitter className="h-5 w-5 text-gray-400 hover:text-golden-400 cursor-pointer transition-colors" />
              <Instagram className="h-5 w-5 text-gray-400 hover:text-golden-400 cursor-pointer transition-colors" />
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-lg font-semibold text-golden-500 mb-4">{t('quick_links')}</h3>
            <ul className="space-y-2">
              <li><a href="/search" className="text-gray-300 hover:text-golden-400 transition-colors">{t('search_buses')}</a></li>
              <li><a href="/about" className="text-gray-300 hover:text-golden-400 transition-colors">{t('about_us')}</a></li>
              <li><a href="/contact" className="text-gray-300 hover:text-golden-400 transition-colors">{t('contact')}</a></li>
              <li><a href="/faq" className="text-gray-300 hover:text-golden-400 transition-colors">{t('faq')}</a></li>
              <li><a href="/terms" className="text-gray-300 hover:text-golden-400 transition-colors">{t('terms_conditions')}</a></li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-lg font-semibold text-golden-500 mb-4">{t('contact_info')}</h3>
            <div className="space-y-2">
              <div className="flex items-center space-x-2 text-gray-300">
                <Phone className="h-4 w-4" />
                <span>+251 988 28 6610</span>
              </div>
              <div className="flex items-center space-x-2 text-gray-300">
                <Mail className="h-4 w-4" />
                <span>busgolden00@gmail.com</span>
              </div>
              <div className="flex items-center space-x-2 text-gray-300">
                <MapPin className="h-4 w-4" />
                <span>Addis Ababa, Ethiopia</span>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-700 mt-8 pt-8 text-center">
          <p className="text-gray-400">
            {t('footer_copyright')}
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;