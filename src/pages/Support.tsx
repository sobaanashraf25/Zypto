import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Phone, MessageSquare, HelpCircle, ArrowRight, X, User, Bot, ShoppingBag } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { motion, AnimatePresence } from 'motion/react';
import { useSafeBack } from '../lib/backHandler';

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  action?: 'track_order' | 'call_support' | 'email_support';
}

const Support: React.FC = () => {
  const navigate = useNavigate();
  const safeBack = useSafeBack('/profile');
  const { shopSettings } = useAppContext();
  
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Hi there! How can I help you today? Please select an issue from the options below or contact our support team.'
    }
  ]);
  const [showOptions, setShowOptions] = useState(true);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const precodedMessages = shopSettings?.supportPrecodedMessages || [
    "Where is my order?",
    "Wrong items received",
    "Items missing from order",
    "Refund status",
    "Other issues"
  ];

  const getBotResponse = (topic: string): { text: string; action?: 'track_order' | 'call_support' | 'email_support' } => {
    const t = topic.toLowerCase();
    if (t.includes("where is my order") || t.includes("not delivered")) {
      return { 
        text: "You can track your order status directly from the Orders page. Would you like to go there now?", 
        action: 'track_order' 
      };
    }
    if (t.includes("wrong items") || t.includes("missing")) {
      return { 
        text: "We apologize for the mix-up! Please contact our live support with your order number so we can fix this immediately by sending a replacement or issuing a refund.",
        action: 'call_support'
      };
    }
    if (t.includes("refund")) {
      return { 
        text: "Refunds typically take 3-5 business days to reflect in your original payment method. For specific checks, please contact our support.",
        action: 'call_support'
      };
    }
    return {
      text: "I understand you need help with this. Let me connect you to our human support team for further assistance.",
      action: 'email_support'
    };
  };

  const handleTopicClick = (msg: string) => {
    const newMessages = [...messages, { id: Date.now().toString(), sender: 'user' as const, text: msg }];
    setMessages(newMessages);
    setShowOptions(false);

    setTimeout(() => {
      const response = getBotResponse(msg);
      setMessages(prev => [...prev, { 
        id: (Date.now() + 1).toString(), 
        sender: 'bot', 
        text: response.text,
        action: response.action
      }]);
      setTimeout(() => setShowOptions(true), 1000);
    }, 600);
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const supportPhone = shopSettings?.supportPhone || shopSettings?.shopPhone || '9234999121';
  const supportEmail = shopSettings?.contactEmail || shopSettings?.adminEmail || 'letszypto@gmail.com';

  const handleActionClick = (action: string) => {
    if (action === 'track_order') {
      navigate('/orders');
    } else if (action === 'call_support') {
      window.location.href = `tel:${supportPhone}`;
    } else if (action === 'email_support') {
      window.location.href = `mailto:${supportEmail}`;
    }
  };

  return (
    <div className="min-h-screen bg-bg-main flex flex-col pt-safe pb-24">
      {/* Header */}
      <div
        className="px-6 py-4 flex items-center gap-4 bg-bg-card shadow-sm sticky top-0 z-10 border-b border-border-subtle"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <motion.button 
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={safeBack} 
          className="p-3 bg-bg-sub rounded-2xl text-text-muted hover:text-primary transition-colors"
        >
          <ChevronLeft size={20} />
        </motion.button>
        <div className="flex items-center gap-3">
           <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary relative">
             <Bot size={20} />
             <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white" />
           </div>
           <div>
             <h1 className="text-sm font-black uppercase tracking-tight italic text-text-primary">Support Bot</h1>
             <p className="text-[10px] text-green-500 font-bold uppercase tracking-widest">Online</p>
           </div>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 flex flex-col">
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`flex items-end gap-2 max-w-[85%] ${msg.sender === 'user' ? 'self-end flex-row-reverse' : 'self-start'}`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.sender === 'user' ? 'bg-primary text-white' : 'bg-bg-sub text-text-primary'}`}>
                {msg.sender === 'user' ? <User size={14} /> : <Bot size={14} />}
              </div>
              <div className={`p-4 rounded-2xl flex flex-col gap-3 ${msg.sender === 'user' ? 'bg-primary text-white rounded-br-sm' : 'bg-bg-card border border-border-subtle text-text-primary rounded-bl-sm shadow-soft'}`}>
                <p className="text-sm font-semibold leading-relaxed">{msg.text}</p>
                {msg.action && (
                  <button
                    onClick={() => handleActionClick(msg.action!)}
                    className="mt-1 bg-white/20 border border-primary/20 text-primary px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all shadow-sm"
                  >
                    {msg.action === 'track_order' ? <ShoppingBag size={14} /> : msg.action === 'call_support' ? <Phone size={14} /> : <MessageSquare size={14} />}
                    {msg.action === 'track_order' ? 'Go to Orders' : msg.action === 'call_support' ? 'Call Live Support' : 'Email Us'}
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={chatEndRef} />
      </div>

      {/* Options Area */}
      {showOptions && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-bg-card border-t border-border-subtle shrink-0 shadow-[0_-10px_30px_rgba(0,0,0,0.05)] rounded-t-3xl"
        >
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em] mb-2 px-2">Common issues</span>
            <div className="flex flex-wrap gap-2">
              {precodedMessages.map((msg, idx) => (
                <button
                  key={idx}
                  onClick={() => handleTopicClick(msg)}
                  className="bg-bg-sub hover:bg-primary/10 text-text-primary hover:text-primary px-4 py-2.5 rounded-2xl text-xs font-bold transition-colors border border-transparent hover:border-primary/20 text-left"
                >
                  {msg}
                </button>
              ))}
            </div>
            
            <div className="mt-4 pt-4 border-t border-border-subtle flex items-center justify-between gap-4">
              <a 
                href={`tel:${supportPhone}`}
                className="flex-1 flex items-center justify-center gap-2 bg-primary/10 text-primary py-3 rounded-xl font-black text-[10px] uppercase tracking-widest"
              >
                <Phone size={14} /> Call Us
              </a>
              <a 
                href={`mailto:${supportEmail}`}
                className="flex-1 flex items-center justify-center gap-2 bg-bg-sub text-text-primary py-3 rounded-xl font-black text-[10px] uppercase tracking-widest"
              >
                <MessageSquare size={14} /> Email Us
              </a>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Support;
