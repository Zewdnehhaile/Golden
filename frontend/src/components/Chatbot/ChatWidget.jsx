import React, { useState } from 'react';
import { MessageCircle, X, Send, Phone, Mail } from 'lucide-react';
import { useTranslation } from '../../utils/TranslationContext';

const ChatWidget = () => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: '1',
      text: t('chat_welcome'),
      isBot: true,
      timestamp: new Date(),
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');

  const botResponses = {
    'schedule': t('bot_schedule_response'),
    'booking': t('bot_booking_response'),
    'payment': t('bot_payment_response'),
    'cancel': t('bot_cancel_response'),
    'contact': t('bot_contact_response'),
    'default': t('bot_default_response'),
  };

  const handleSendMessage = () => {
    if (!inputMessage.trim()) return;

    const userMessage = {
      id: Date.now().toString(),
      text: inputMessage,
      isBot: false,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);

    // Simple bot response logic
    setTimeout(() => {
      let response = botResponses.default;
      const lowerInput = inputMessage.toLowerCase();

      if (lowerInput.includes('schedule') || lowerInput.includes('time')) {
        response = botResponses.schedule;
      } else if (lowerInput.includes('book') || lowerInput.includes('ticket')) {
        response = botResponses.booking;
      } else if (lowerInput.includes('payment') || lowerInput.includes('pay')) {
        response = botResponses.payment;
      } else if (lowerInput.includes('cancel')) {
        response = botResponses.cancel;
      } else if (lowerInput.includes('contact') || lowerInput.includes('help')) {
        response = botResponses.contact;
      }

      const botMessage = {
        id: (Date.now() + 1).toString(),
        text: response,
        isBot: true,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, botMessage]);
    }, 1000);

    setInputMessage('');
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  return (
    <>
      {/* Chat Widget Button */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="bg-golden-600 hover:bg-golden-700 text-black p-3 rounded-full shadow-lg transition-all duration-300 hover:scale-110"
        >
          {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        </button>
      </div>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-20 right-6 w-80 h-96 bg-gray-900 border border-gray-700 rounded-lg shadow-xl z-50 flex flex-col">
          {/* Header */}
          <div className="bg-golden-600 text-black p-4 rounded-t-lg">
            <h3 className="font-semibold">{t('golden_bus_support')}</h3>
            <p className="text-sm opacity-90">{t('here_to_help_chat')}</p>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.isBot ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`max-w-xs px-3 py-2 rounded-lg ${
                    message.isBot
                      ? 'bg-gray-800 text-gray-200'
                      : 'bg-golden-600 text-black'
                  }`}
                >
                  <p className="text-sm">{message.text}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Input */}
          <div className="p-4 border-t border-gray-700">
            <div className="flex space-x-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={t('type_your_message')}
                className="flex-1 bg-gray-800 text-white border border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-golden-500"
              />
              <button
                onClick={handleSendMessage}
                className="bg-golden-600 hover:bg-golden-700 text-black p-2 rounded-lg transition-colors"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            
            {/* Quick Contact */}
            <div className="mt-2 flex space-x-2 text-xs">
              <a
                href="tel:+251988286610"
                className="flex items-center space-x-1 text-golden-400 hover:text-golden-300"
              >
                <Phone className="h-3 w-3" />
                <span>{t('call')}</span>
              </a>
              <a
                href="mailto:busgolden00@gmail.com"
                className="flex items-center space-x-1 text-golden-400 hover:text-golden-300"
              >
                <Mail className="h-3 w-3" />
                <span>{t('email')}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatWidget;