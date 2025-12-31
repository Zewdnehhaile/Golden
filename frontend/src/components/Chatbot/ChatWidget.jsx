import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Phone, Mail, AlertCircle } from 'lucide-react';
import { useTranslation } from '../../utils/TranslationContext';

const ChatWidget = () => {
  const { t, language } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: '1',
      text: t('chat_welcome') || 'Welcome! How can I help you today?',
      isBot: true,
      timestamp: new Date(),
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const [suggestedQuestions, setSuggestedQuestions] = useState([]);

  // Common questions in both languages
  const commonQuestions = language === 'am' ? [
    { id: 'q1', text: 'ሰሌዳዎችን እንዴት ማግኘት እችላለሁ?', keywords: ['ሰሌዳ', 'ጊዜ', 'ቀን'] },
    { id: 'q2', text: 'ቲኬት እንዴት ማስያዝ እችላለሁ?', keywords: ['ቲኬት', 'ማስያዝ', 'ቦታ'] },
    { id: 'q3', text: 'ክፍያ እንዴት ማድረግ እችላለሁ?', keywords: ['ክፍያ', 'የመክፈያ', 'መክፈያ'] },
    { id: 'q4', text: 'ቲኬቴን እንዴት ማስረግ እችላለሁ?', keywords: ['ማስረግ', 'ማስተካከል', 'ማጥፋት'] },
    { id: 'q5', text: 'የጉዞ ቀን ልቀይር?', keywords: ['ማለወጥ', 'ቀይር', 'የተለወጠ'] },
    { id: 'q6', text: 'ደህንነቴን እንዴት እረጋገጣለሁ?', keywords: ['ደህንነት', 'ማረጋገጫ', 'መታወቂያ'] },
  ] : [
    { id: 'q1', text: 'How can I find schedules?', keywords: ['schedule', 'time', 'date', 'when'] },
    { id: 'q2', text: 'How do I book a ticket?', keywords: ['book', 'ticket', 'seat', 'reserve'] },
    { id: 'q3', text: 'How can I make payment?', keywords: ['payment', 'pay', 'money', 'card'] },
    { id: 'q4', text: 'How do I cancel my ticket?', keywords: ['cancel', 'refund', 'return'] },
    { id: 'q5', text: 'Can I change my travel date?', keywords: ['change', 'modify', 'reschedule'] },
    { id: 'q6', text: 'How do I verify my ID?', keywords: ['id', 'verify', 'security', 'document'] },
  ];

  useEffect(() => {
    setSuggestedQuestions(commonQuestions);
  }, [language]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Enhanced bot responses
  const getBotResponse = (userMessage) => {
    const lowerInput = userMessage.toLowerCase();
    
    // Schedule/Time related
    if (lowerInput.includes('schedule') || lowerInput.includes('time') || 
        lowerInput.includes('when') || lowerInput.includes('ሰሌዳ') || 
        lowerInput.includes('ጊዜ') || lowerInput.includes('ቀን')) {
      return {
        text: language === 'am' 
          ? 'በGoldenBus የጉዞ ሰሌዳዎችን ለማግኘት፡፡\n\n1. በዋና ገጽ "Search Buses" ላይ ጠቅ ያድርጉ\n2. የመነሻ ከተማ (From) ይምረጡ\n3. የመድረሻ ከተማ (To) ይምረጡ\n4. የጉዞ ቀን ይምረጡ\n5. "Search Buses" የሚለውን ይጫኑ\n\nሁሉም የተፈቀዱ ሰሌዳዎች ይታያሉ! 🚌✨'
          : 'To find travel schedules on GoldenBus:\n\n1. Click "Search Buses" on the homepage\n2. Select departure city (From)\n3. Select destination city (To)\n4. Choose travel date\n5. Click "Search Buses"\n\nAll available schedules will appear! 🚌✨',
        quickReplies: language === 'am' ? ['ቲኬት ማስያዝ', 'ዋጋዎች', 'ደህንነት'] : ['Book Ticket', 'Prices', 'Safety']
      };
    }
    
    // Booking related
    if (lowerInput.includes('book') || lowerInput.includes('ticket') || 
        lowerInput.includes('seat') || lowerInput.includes('reserve') ||
        lowerInput.includes('ቲኬት') || lowerInput.includes('ማስያዝ') || lowerInput.includes('ቦታ')) {
      return {
        text: language === 'am'
          ? 'ቲኬት ለማስያዝ፡፡\n\n✅ እንዴት ይሠራል፡\n1. የሚፈልጉትን ሰሌዳ ይምረጡ\n2. "Book" የሚለውን ይጫኑ\n3. ቦታ(ዎች) ይምረጡ\n4. የመንጃ ሰነድ ማረጋገጫ (ID Verification) ያድርጉ\n5. ክፍያ ያድርጉ\n6. ቲኬትዎን በኢሜይል ይቀበሉ\n\n⚠️ አስፈላጊ፡ መታወቂያ ማረጋገጫ አስፈላጊ ነው የጉዞ ደህንነት ለማስጠበቅ።'
          : 'To book a ticket:\n\n✅ How it works:\n1. Select your desired schedule\n2. Click "Book"\n3. Choose seat(s)\n4. Complete ID Verification\n5. Make payment\n6. Receive ticket via email\n\n⚠️ Important: ID verification is required for travel security.',
        quickReplies: language === 'am' ? ['ክፍያ ዘዴ', 'ID ማረጋገጫ', 'ሰሌዳ'] : ['Payment Methods', 'ID Verification', 'Schedules']
      };
    }
    
    // Payment related
    if (lowerInput.includes('payment') || lowerInput.includes('pay') || 
        lowerInput.includes('money') || lowerInput.includes('card') ||
        lowerInput.includes('ክፍያ') || lowerInput.includes('የመክፈያ') || lowerInput.includes('መክፈያ')) {
      return {
        text: language === 'am'
          ? 'የክፍያ ዘዴዎች፡\n\n💳 **Stripe ክፍያ (የሚመከር)**\n• የተለያዩ የክሬዲት ካርዶችን ይደግፋል\n• ወዲያውኑ ማረጋገጫ\n• ደህንነቱ የተጠበቀ\n\n💰 ዋጋዎች፡\n• መደበኛ ቲኬት፡ 1220-2340 ETB\n• Refundable (+15%)፡ ተጨማሪ 15%\n• የበዓል ጊዜ፡ ዋጋዎች ሊቀየሩ ይችላሉ\n\n🛡️ 100% ደህንነት የተጠበቀ!'
          : 'Payment Methods:\n\n💳 **Stripe Payment (Recommended)**\n• Supports various credit cards\n• Instant confirmation\n• Secure processing\n\n💰 Prices:\n• Standard Ticket: 1220-2340 ETB\n• Refundable (+15%): Extra 15%\n• Holiday Period: Prices may vary\n\n🛡️ 100% Secure Guaranteed!',
        quickReplies: language === 'am' ? ['ዋጋዎች', 'Refund', 'ደህንነት'] : ['Prices', 'Refund Policy', 'Security']
      };
    }
    
    // Cancel/Refund related
    if (lowerInput.includes('cancel') || lowerInput.includes('refund') || 
        lowerInput.includes('return') || lowerInput.includes('ማስረግ') || 
        lowerInput.includes('ማስተካከል') || lowerInput.includes('ማጥፋት')) {
      return {
        text: language === 'am'
          ? 'የማስረግ ፖሊሲ፡\n\n📋 **ሁኔታዎች፡**\n• የህክምና ድንገተኛ (Medical Emergency): 90% መመለስ\n• የጉዞ እቅድ ለውጥ (Change of Plans): 70% መመለስ\n• 6 ሰዓት ከመነሻ በፊት፡ 50% መመለስ\n\n📄 **ሂደት፡**\n1. "My Bookings" ይግቡ\n2. ሚስረግ ቲኬት ይምረጡ\n3. "Request Refund" ይጫኑ\n4. ምክንያት ይምረጡ\n5. ለህክምና የሚያስፈልጉ ሰነዶችን ይስጡ\n6. ማረጋገጫ ይጠብቁ\n\n⏰ የመመለሻ ገንዘብ 5-10 የስራ ቀናት ውስጥ ይደርሳል።'
          : 'Refund Policy:\n\n📋 **Conditions:**\n• Medical Emergency: 90% refund\n• Change of Plans: 70% refund\n• Within 6 hours of departure: 50% refund\n\n📄 **Process:**\n1. Go to "My Bookings"\n2. Select ticket to refund\n3. Click "Request Refund"\n4. Choose reason\n5. Upload documents if medical\n6. Wait for confirmation\n\n⏰ Refunds processed within 5-10 business days.',
        quickReplies: language === 'am' ? ['የህክምና ማስረግ', 'ሂደት', 'ገንዘብ'] : ['Medical Refund', 'Process', 'Money Back']
      };
    }
    
    // ID Verification/Security
    if (lowerInput.includes('id') || lowerInput.includes('verify') || 
        lowerInput.includes('security') || lowerInput.includes('document') ||
        lowerInput.includes('ደህንነት') || lowerInput.includes('ማረጋገጫ') || lowerInput.includes('መታወቂያ')) {
      return {
        text: language === 'am'
          ? 'የመታወቂያ ማረጋገጫ (ID Verification)፡\n\n🆔 **ተቀባይነት ያላቸው ሰነዶች፡**\n• ኢትዮጵያዊ መታወቂያ ካርድ (FAN & FIN)\n• ፓስፖርት\n• የሹፌር ፈቃድ\n\n📱 **ሂደት፡**\n1. ቲኬት በሚያስያዙበት ጊዜ ሰነዶችዎን ይስጡ\n2. የፊት እና የኋላ ምስሎችን ይስጡ\n3. FAN & FIN ቁጥሮችን ያስገቡ\n4. ስምዎ በሰነድ የተፃፈውን ይዛመድ\n\n🛡️ **ለምን አስፈላጊ ነው?**\n• የጉዞ ደህንነት ለማስጠበቅ\n• ማጭበርበርን ለመከላከል\n• የተገዙት ሰዎች እንዲጉዟ ለማረጋገጥ\n\n🔒 ውሂብዎ ደህንነቱ የተጠበቀ ነው!'
          : 'ID Verification Process:\n\n🆔 **Accepted Documents:**\n• Ethiopian National ID Card (FAN & FIN)\n• Passport\n• Driver\'s License\n\n📱 **Process:**\n1. Upload documents during booking\n2. Provide front & back images\n3. Enter FAN & FIN numbers\n4. Name must match document\n\n🛡️ **Why Required?**\n• Ensures travel safety\n• Prevents fraud\n• Confirms traveler identity\n\n🔒 Your data is securely protected!',
        quickReplies: language === 'am' ? ['FAN/FIN', 'ሰነዶች', 'ደህንነት'] : ['FAN/FIN', 'Documents', 'Safety']
      };
    }
    
    // Contact/Help
    if (lowerInput.includes('contact') || lowerInput.includes('help') || 
        lowerInput.includes('support') || lowerInput.includes('call') ||
        lowerInput.includes('እገዛ') || lowerInput.includes('ርዳታ') || lowerInput.includes('ተወካይ')) {
      return {
        text: language === 'am'
          ? 'እገዛ እና ድጋፍ፡\n\n📞 **ስልክ፡** +251 988 286 610\n📧 **ኢሜይል፡** busgolden00@gmail.com\n⏰ **የስራ ሰዓት፡** በሁሉም ቀናት 24/7\n📍 **አድራሻ፡** አዲስ አበባ, ኢትዮጵያ\n\n🚌 **በቅርበት ድጋፍ፡**\n• በየቲኬት ኢሜይል የተላከ ርዳታ\n• በገጽ ውስጥ ቻት (ይህ)\n• የተረጋገጠ ምላሽ በ24 ሰዓት ውስጥ\n\n⚠️ **አስቸኳይ?** በቀጥታ ይደውሉ!'
          : 'Help & Support:\n\n📞 **Phone:** +251 988 286 610\n📧 **Email:** busgolden00@gmail.com\n⏰ **Hours:** 24/7 all days\n📍 **Address:** Addis Ababa, Ethiopia\n\n🚌 **Immediate Support:**\n• Help email with every ticket\n• In-app chat (this one)\n• Guaranteed reply within 24 hours\n\n⚠️ **Emergency?** Call directly!',
        quickReplies: language === 'am' ? ['ስልክ', 'ኢሜይል', 'አስቸኳይ'] : ['Call Now', 'Email', 'Emergency']
      };
    }
    
    // Price related
    if (lowerInput.includes('price') || lowerInput.includes('cost') || 
        lowerInput.includes('how much') || lowerInput.includes('ዋጋ') || 
        lowerInput.includes('ክፍያ') || lowerInput.includes('በምን')) {
      return {
        text: language === 'am'
          ? 'የGoldenBus ዋጋዎች፡\n\n💰 **መሠረታዊ ዋጋዎች፡**\n• Addis → Bahir Dar: 2340 ETB\n• Addis → Dire Dawa: 2100 ETB\n• Addis → Gondar: 1400 ETB\n• Addis → Hawassa: 1220 ETB\n\n🎫 **የቲኬት አይነቶች፡**\n• መደበኛ (Non-refundable): መሠረታዊ ዋጋ\n• መመለስ የሚቻል (Refundable): +15%\n\n📅 **ልዩ ሁኔታዎች፡**\n• የበዓል ጊዜ: ዋጋ ሊቀየር ይችላል\n• ቅድመ ማስያዝ (Early Booking): ቅናሽ ይገኛል\n\n💡 በጣቢያው ላይ ትክክለኛ ዋጋዎችን ይመልከቱ።'
          : 'GoldenBus Prices:\n\n💰 **Basic Fares:**\n• Addis → Bahir Dar: 2340 ETB\n• Addis → Dire Dawa: 2100 ETB\n• Addis → Gondar: 1400 ETB\n• Addis → Hawassa: 1220 ETB\n\n🎫 **Ticket Types:**\n• Standard (Non-refundable): Base price\n• Refundable: +15% extra\n\n📅 **Special Conditions:**\n• Holiday Period: Price may vary\n• Early Booking: Discount available\n\n💡 Check exact prices on the website.',
        quickReplies: language === 'am' ? ['ሰሌዳ', 'ቅናሽ', 'Refundable'] : ['Schedule', 'Discount', 'Refundable']
      };
    }
    
    // Default response
    return {
      text: language === 'am'
        ? 'አይተህኛል! በGoldenBus የጉዞ አገልግሎት ላይ ርዳታ ልስጥህ። ከታች ባሉት ጥያቄዎች ይመረጣል ወይም የሚፈልጉትን በቀጥታ ይጠይቁ።\n\nምን ልርዳትህ?'
        : 'I understand! I\'m here to help with GoldenBus travel services. Choose from common questions below or ask directly.\n\nHow can I assist you?',
      quickReplies: language === 'am' 
        ? ['ሰሌዳ', 'ቲኬት ማስያዝ', 'ክፍያ', 'ማስረግ', 'ደህንነት', 'እገዛ']
        : ['Schedules', 'Book Ticket', 'Payment', 'Cancel', 'Safety', 'Help']
    };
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
    setIsTyping(true);
    setInputMessage('');

    // Bot response after delay
    setTimeout(() => {
      const response = getBotResponse(inputMessage);
      
      const botMessage = {
        id: (Date.now() + 1).toString(),
        text: response.text,
        isBot: true,
        timestamp: new Date(),
        quickReplies: response.quickReplies || []
      };

      setMessages(prev => [...prev, botMessage]);
      setIsTyping(false);
    }, 1500);
  };

  const handleQuickReply = (reply) => {
    const userMessage = {
      id: Date.now().toString(),
      text: reply,
      isBot: false,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);
    setInputMessage('');

    // Bot response after delay
    setTimeout(() => {
      const response = getBotResponse(reply);
      
      const botMessage = {
        id: (Date.now() + 2).toString(),
        text: response.text,
        isBot: true,
        timestamp: new Date(),
        quickReplies: response.quickReplies || []
      };

      setMessages(prev => [...prev, botMessage]);
      setIsTyping(false);
    }, 1500);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  const handleQuickQuestion = (question) => {
    setInputMessage(question.text);
    // Auto-send after a short delay
    setTimeout(() => {
      handleSendMessage();
    }, 100);
  };

  return (
    <>
      {/* Chat Widget Button */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="bg-golden-600 hover:bg-golden-700 text-black p-4 rounded-full shadow-2xl transition-all duration-300 hover:scale-110 flex items-center justify-center"
        >
          {isOpen ? (
            <X className="h-6 w-6" />
          ) : (
            <div className="relative">
              <MessageCircle className="h-6 w-6" />
              <div className="absolute -top-1 -right-1 h-3 w-3 bg-red-500 rounded-full animate-pulse"></div>
            </div>
          )}
        </button>
      </div>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 w-96 h-[600px] bg-gray-900 border-2 border-golden-500 rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-golden-600 to-golden-800 text-black p-4 rounded-t-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg">{t('golden_bus_support') || 'Golden Bus Support'}</h3>
                <p className="text-sm opacity-90">{t('here_to_help_chat') || 'Here to help you 24/7'}</p>
              </div>
              <div className="flex items-center space-x-2">
                <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-xs font-medium">Online</span>
              </div>
            </div>
          </div>

          {/* Suggested Questions */}
          <div className="p-3 bg-gray-800 border-b border-gray-700">
            <p className="text-xs text-gray-400 mb-2">{t('common_questions') || 'Common Questions'}:</p>
            <div className="flex flex-wrap gap-2">
              {suggestedQuestions.slice(0, 3).map((q) => (
                <button
                  key={q.id}
                  onClick={() => handleQuickQuestion(q)}
                  className="text-xs bg-gray-700 hover:bg-gray-600 text-gray-300 px-2 py-1.5 rounded-lg transition-colors"
                >
                  {q.text}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((message) => (
              <div key={message.id}>
                <div
                  className={`flex ${message.isBot ? 'justify-start' : 'justify-end'} mb-2`}
                >
                  <div
                    className={`max-w-[85%] px-4 py-3 rounded-2xl ${
                      message.isBot
                        ? 'bg-gray-800 text-gray-200 rounded-tl-none'
                        : 'bg-golden-600 text-black rounded-br-none'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-line">{message.text}</p>
                    <span className={`text-xs mt-1 block ${message.isBot ? 'text-gray-400' : 'text-gray-800'}`}>
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
                
                {/* Quick Replies */}
                {message.isBot && message.quickReplies && message.quickReplies.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2 mb-4">
                    {message.quickReplies.map((reply, index) => (
                      <button
                        key={index}
                        onClick={() => handleQuickReply(reply)}
                        className="text-xs bg-gray-700 hover:bg-gray-600 text-gray-300 px-3 py-2 rounded-lg transition-colors border border-gray-600"
                      >
                        {reply}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-gray-800 text-gray-200 px-4 py-3 rounded-2xl rounded-tl-none">
                  <div className="flex items-center space-x-1">
                    <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                    <span className="ml-2 text-xs text-gray-400">Typing...</span>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-4 border-t border-gray-700 bg-gray-800">
            <div className="flex space-x-2 mb-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={t('type_your_message') || 'Type your message...'}
                className="flex-1 bg-gray-700 text-white border border-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-golden-500 focus:ring-1 focus:ring-golden-500"
              />
              <button
                onClick={handleSendMessage}
                disabled={!inputMessage.trim()}
                className={`${
                  inputMessage.trim() 
                    ? 'bg-golden-600 hover:bg-golden-700' 
                    : 'bg-gray-600 cursor-not-allowed'
                } text-black p-3 rounded-xl transition-colors flex items-center justify-center`}
              >
                <Send className="h-5 w-5" />
              </button>
            </div>
            
            {/* Quick Actions */}
            <div className="flex justify-between items-center">
              <div className="flex space-x-3">
                <a
                  href="tel:+251988286610"
                  className="flex items-center space-x-1 text-golden-400 hover:text-golden-300 text-xs transition-colors"
                  title="Call Support"
                >
                  <Phone className="h-4 w-4" />
                  <span className="hidden sm:inline">{t('call') || 'Call'}</span>
                </a>
                <a
                  href="mailto:busgolden00@gmail.com"
                  className="flex items-center space-x-1 text-golden-400 hover:text-golden-300 text-xs transition-colors"
                  title="Email Support"
                >
                  <Mail className="h-4 w-4" />
                  <span className="hidden sm:inline">{t('email') || 'Email'}</span>
                </a>
                <button
                  onClick={() => handleQuickReply(language === 'am' ? 'አስቸኳይ እገዛ' : 'Emergency Help')}
                  className="flex items-center space-x-1 text-red-400 hover:text-red-300 text-xs transition-colors"
                >
                  <AlertCircle className="h-4 w-4" />
                  <span className="hidden sm:inline">{t('emergency') || 'Emergency'}</span>
                </button>
              </div>
              
              <div className="text-xs text-gray-500">
                {t('response_time') || 'Response time'}: 1-2 min
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatWidget;