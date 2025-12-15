import React, { useState } from 'react';
import { MessageCircle, X, Send, Phone, Mail } from 'lucide-react';

const ChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: '1',
      text: 'Hello! I\'m your Golden Bus assistant. How can I help you today?',
      isBot: true,
      timestamp: new Date(),
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');

  const botResponses = {
    'schedule': 'Our buses run daily from 6:00 AM to 10:00 PM. You can search for specific routes and times on our booking page.',
    'booking': 'To book a ticket, search for your route, select your preferred time, choose your seats, and complete payment. You\'ll receive a confirmation email.',
    'payment': 'We accept payments through Stripe (credit/debit cards). All transactions are secure and encrypted.',
    'cancel': 'You can cancel your booking up to 2 hours before departure. Cancellation fees may apply depending on the fare type.',
    'contact': 'You can reach us at +251 88 28 66 10 or email busgolden00@gmail.com. For urgent matters, contact @Golden_GroupAdmin on Telegram.',
    'default': 'I\'m here to help with schedules, bookings, payments, and general inquiries. For complex issues, I can connect you with our human support team.',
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
            <h3 className="font-semibold">Golden Bus Support</h3>
            <p className="text-sm opacity-90">We're here to help!</p>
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
                placeholder="Type your message..."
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
                <span>Call</span>
              </a>
              <a
                href="mailto:busgolden00@gmail.com"
                className="flex items-center space-x-1 text-golden-400 hover:text-golden-300"
              >
                <Mail className="h-3 w-3" />
                <span>Email</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatWidget;