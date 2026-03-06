import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageCircle, X, Send, User, Clock } from 'lucide-react';
import { Socket } from 'socket.io-client';

interface ChatMessage {
  id: string;
  user: string;
  text: string;
  timestamp: string;
}

interface ChatProps {
  socket: Socket | null;
}

export function Chat({ socket }: ChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [username, setUsername] = useState('');
  const [hasSetUsername, setHasSetUsername] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!socket) return;

    socket.on('chat_history', (history: ChatMessage[]) => {
      setMessages(history);
    });

    socket.on('chat_message', (msg: ChatMessage) => {
      setMessages(prev => [...prev, msg].slice(-50));
    });

    return () => {
      socket.off('chat_history');
      socket.off('chat_message');
    };
  }, [socket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim() && socket && hasSetUsername) {
      const msg = {
        user: username,
        text: inputText.trim(),
        timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
      };
      socket.emit('chat_message', msg);
      setInputText('');
    }
  };

  const handleSetUsername = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim()) {
      setHasSetUsername(true);
      localStorage.setItem('chat_username', username.trim());
    }
  };

  useEffect(() => {
    const savedName = localStorage.getItem('chat_username');
    if (savedName) {
      setUsername(savedName);
      setHasSetUsername(true);
    }
  }, []);

  return (
    <>
      {/* Floating Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 left-6 z-[100] w-14 h-14 bg-red-600 text-white rounded-full shadow-2xl flex items-center justify-center hover:scale-110 transition-transform active:scale-95"
      >
        {isOpen ? <X size={24} /> : <MessageCircle size={24} />}
        {!isOpen && messages.length > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-2 border-zinc-950 text-[10px] font-bold flex items-center justify-center">
            {messages.length}
          </span>
        )}
      </button>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 left-6 z-[100] w-full max-w-[350px] h-[500px] bg-zinc-900 border border-white/10 rounded-3xl shadow-2xl flex flex-col overflow-hidden backdrop-blur-xl"
          >
            {/* Header */}
            <div className="p-4 bg-red-600 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageCircle size={20} className="text-white" />
                <h3 className="font-bold text-white">دردشة الزوار المباشرة</h3>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
                <span className="text-[10px] text-white/80 font-mono">LIVE</span>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-black/20">
              {!hasSetUsername ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6">
                  <User size={48} className="text-zinc-600 mb-4" />
                  <h4 className="font-bold text-white mb-2">اختر اسماً للمشاركة</h4>
                  <p className="text-xs text-zinc-500 mb-4">انضم إلى النقاش مع زوار الموقع الآخرين</p>
                  <form onSubmit={handleSetUsername} className="w-full space-y-2">
                    <input
                      type="text"
                      placeholder="اسمك المستعار..."
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-2 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
                    />
                    <button
                      type="submit"
                      className="w-full bg-red-600 text-white font-bold py-2 rounded-xl text-sm hover:bg-red-700 transition-colors"
                    >
                      دخول الدردشة
                    </button>
                  </form>
                </div>
              ) : (
                <>
                  {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-zinc-600">
                      <p className="text-sm">لا توجد رسائل بعد... كن أول من يشارك!</p>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${msg.user === username ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-2 mb-1 px-1">
                          <span className="text-[10px] font-bold text-zinc-500">{msg.user}</span>
                          <span className="text-[10px] text-zinc-600 flex items-center gap-1">
                            <Clock size={8} />
                            {msg.timestamp}
                          </span>
                        </div>
                        <div
                          className={`max-w-[85%] px-4 py-2 rounded-2xl text-sm ${
                            msg.user === username
                              ? 'bg-red-600 text-white rounded-tr-none shadow-lg shadow-red-600/10'
                              : 'bg-white/10 text-zinc-200 rounded-tl-none'
                          }`}
                        >
                          {msg.text}
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {/* Input Area */}
            {hasSetUsername && (
              <form onSubmit={handleSendMessage} className="p-4 bg-white/5 border-t border-white/5 flex gap-2">
                <input
                  type="text"
                  placeholder="اكتب رسالتك..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl py-2 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="p-2 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send size={18} />
                </button>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
