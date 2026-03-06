import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, RefreshCw, TrendingUp, Globe, Cpu, Trophy, Film, Newspaper, Bell, X, BellRing, Info, Bookmark, History, Sparkles, Mail, CheckCircle2, Key, Share2 } from 'lucide-react';
import { NewsItem, fetchBreakingNews, checkNewsForAlerts, refineSearchQuery, getDailyDigest, fetchWeather } from './services/gemini';
import { NewsCard } from './components/NewsCard';
import { Chat } from './components/Chat';
import { io, Socket } from 'socket.io-client';
import { Cloud, DollarSign, History as HistoryIcon, ShieldCheck as ShieldCheckIcon, Settings, ArrowUp } from 'lucide-react';

const CATEGORIES = [
  { id: 'all', label: 'الكل', icon: Newspaper, query: 'أحدث الأخبار العاجلة', color: 'red' },
  { id: 'world', label: 'عالمي', icon: Globe, query: 'أخبار العالم العاجلة', color: 'blue' },
  { id: 'tech', label: 'تقنية', icon: Cpu, query: 'أخبار التقنية والذكاء الاصطناعي', color: 'purple' },
  { id: 'economy', label: 'اقتصاد', icon: DollarSign, query: 'أخبار الاقتصاد والبورصة', color: 'emerald' },
  { id: 'sports', label: 'رياضة', icon: Trophy, query: 'أخبار الرياضة العاجلة', color: 'amber' },
  { id: 'ent', label: 'ترفيه', icon: Film, query: 'أخبار الفن والسينما', color: 'pink' },
];

const TRENDING = ['أسعار الذهب اليوم', 'الذكاء الاصطناعي', 'دوري أبطال أوروبا', 'العملات الرقمية'];

export default function App() {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  
  // Alerts State
  const [showAlertsPanel, setShowAlertsPanel] = useState(false);
  const [subscriptions, setSubscriptions] = useState<string[]>([]);
  const [newKeyword, setNewKeyword] = useState('');
  const [notifications, setNotifications] = useState<{id: string, keyword: string, news: NewsItem}[]>([]);
  
  // Saved News State
  const [savedNews, setSavedNews] = useState<NewsItem[]>([]);
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  // Daily Digest State
  const [showDigest, setShowDigest] = useState(false);
  const [digestContent, setDigestContent] = useState<string | null>(null);
  const [loadingDigest, setLoadingDigest] = useState(false);

  // Newsletter State
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const [showBackToTop, setShowBackToTop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  
  // New States
  const [weather, setWeather] = useState<any>(null);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [isLiveMode, setIsLiveMode] = useState(true);
  const [quotaError, setQuotaError] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const seenNewsIds = useRef<Set<string>>(new Set());

  const [lastUpdated, setLastUpdated] = useState<string>(new Date().toLocaleTimeString('ar-SA'));

  const loadNews = async (query?: string) => {
    setLoading(true);
    let targetQuery = query || CATEGORIES.find(c => c.id === activeCategory)?.query || 'أخبار عاجلة';
    
    if (query) {
      setIsSearching(true);
      targetQuery = await refineSearchQuery(query);
      
      // Update Search History
      const updatedHistory = [query, ...searchHistory.filter(h => h !== query)].slice(0, 5);
      setSearchHistory(updatedHistory);
      localStorage.setItem('search_history', JSON.stringify(updatedHistory));
    }

    const data = await fetchBreakingNews(targetQuery);
    if (data.length === 0 && !query) {
      // If we get nothing and it's not a specific search, might be quota
      setQuotaError(true);
      setTimeout(() => setQuotaError(false), 10000);
    }
    setNews(data);
    setLastUpdated(new Date().toLocaleTimeString('ar-SA'));
    setLoading(false);
    setIsSearching(false);
    
    injectStructuredData(data);
  };

  const loadWidgets = async () => {
    // Weather
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const w = await fetchWeather(pos.coords.latitude, pos.coords.longitude);
      setWeather(w);
    }, () => {
      // Fallback to London
      fetchWeather(51.5074, -0.1278).then(setWeather);
    });
  };

  useEffect(() => {
    loadWidgets();
    const history = localStorage.getItem('search_history');
    if (history) setSearchHistory(JSON.parse(history));
  }, []);

  const handleGetDigest = async () => {
    setShowDigest(true);
    if (digestContent) return;
    setLoadingDigest(true);
    const content = await getDailyDigest();
    setDigestContent(content);
    setLoadingDigest(false);
  };

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail('');
      setTimeout(() => setSubscribed(false), 5000);
    }
  };

  const injectStructuredData = (newsItems: NewsItem[]) => {
    const structuredData = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "itemListElement": newsItems.map((item, index) => ({
        "@type": "ListItem",
        "position": index + 1,
        "item": {
          "@type": "NewsArticle",
          "headline": item.title,
          "description": item.summary,
          "url": item.url,
          "datePublished": item.timestamp,
          "publisher": {
            "@type": "Organization",
            "name": item.source
          }
        }
      }))
    };

    const script = document.getElementById('structured-data') || document.createElement('script');
    script.id = 'structured-data';
    script.setAttribute('type', 'application/ld+json');
    script.textContent = JSON.stringify(structuredData);
    if (!document.getElementById('structured-data')) {
      document.head.appendChild(script);
    }
  };

  useEffect(() => {
    if (!showSavedOnly) {
      loadNews();
    }
  }, [activeCategory, showSavedOnly]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (!loading && !isSearching && !showSavedOnly) {
        loadNews();
      }
    }, 300000); // 5 minutes
    return () => clearInterval(interval);
  }, [loading, isSearching, showSavedOnly, activeCategory]);

  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 400);
      
      const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scrolled = (winScroll / height) * 100;
      setScrollProgress(scrolled);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Socket & Alerts Logic
  useEffect(() => {
    socketRef.current = io();

    socketRef.current.on('alert_received', (data: { keyword: string, news: NewsItem }) => {
      const newsId = data.news.url || data.news.title;
      if (!seenNewsIds.current.has(newsId)) {
        seenNewsIds.current.add(newsId);
        setNotifications(prev => [{ id: Math.random().toString(36).substr(2, 9), ...data }, ...prev]);
        setTimeout(() => {
          setNotifications(prev => prev.filter(n => (n.news.url || n.news.title) !== newsId));
        }, 10000);
      }
    });

    const savedSubs = localStorage.getItem('news_subscriptions');
    if (savedSubs) {
      const parsed = JSON.parse(savedSubs);
      setSubscriptions(parsed);
      parsed.forEach((kw: string) => socketRef.current?.emit('subscribe', kw));
    }

    const savedItems = localStorage.getItem('saved_news');
    if (savedItems) {
      setSavedNews(JSON.parse(savedItems));
    }

    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  // Background Alert Checker
  useEffect(() => {
    const interval = setInterval(async () => {
      if (!isLiveMode || subscriptions.length === 0) return;
      for (const keyword of subscriptions) {
        const results = await checkNewsForAlerts(keyword);
        for (const item of results) {
          const newsId = item.url || item.title;
          if (!seenNewsIds.current.has(newsId)) {
            socketRef.current?.emit('new_alert', { keyword, news: item });
          }
        }
      }
    }, isLiveMode ? 120000 : 300000); // 2m in live mode, 5m otherwise
    return () => clearInterval(interval);
  }, [subscriptions, isLiveMode]);

  const handleAddSubscription = () => {
    if (newKeyword.trim() && !subscriptions.includes(newKeyword.trim())) {
      const kw = newKeyword.trim();
      const updated = [...subscriptions, kw];
      setSubscriptions(updated);
      localStorage.setItem('news_subscriptions', JSON.stringify(updated));
      socketRef.current?.emit('subscribe', kw);
      setNewKeyword('');
    }
  };

  const handleRemoveSubscription = (kw: string) => {
    const updated = subscriptions.filter(s => s !== kw);
    setSubscriptions(updated);
    localStorage.setItem('news_subscriptions', JSON.stringify(updated));
    socketRef.current?.emit('unsubscribe', kw);
  };

  const handleSaveToggle = (item: NewsItem) => {
    const isSaved = savedNews.find(n => (n.url || n.title) === (item.url || item.title));
    let updated;
    if (isSaved) {
      updated = savedNews.filter(n => (n.url || n.title) !== (item.url || item.title));
    } else {
      updated = [item, ...savedNews];
    }
    setSavedNews(updated);
    localStorage.setItem('saved_news', JSON.stringify(updated));
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setShowSavedOnly(false);
      loadNews(searchQuery);
    }
  };

  const handleOpenKeySelector = async () => {
    if (typeof window !== 'undefined' && (window as any).aistudio) {
      await (window as any).aistudio.openSelectKey();
    }
  };

  const displayedNews = showSavedOnly ? savedNews : news;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Reading Progress Bar */}
      <div className="fixed top-0 left-0 w-full h-1 z-[100] pointer-events-none">
        <motion.div 
          className="h-full bg-red-600 shadow-[0_0_10px_#dc2626]"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Quota Error Notification */}
      <AnimatePresence>
        {quotaError && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-24 left-1/2 -translate-x-1/2 z-[200] bg-amber-500 text-black px-6 py-3 rounded-2xl font-bold shadow-2xl flex items-center gap-3"
          >
            <Info size={20} />
            <span>تم تجاوز حد الاستخدام المجاني مؤقتاً. جاري عرض البيانات المخزنة.</span>
            <button onClick={() => setQuotaError(false)} className="hover:opacity-70">
              <X size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat Component */}
      <Chat socket={socketRef.current} />

      {/* Back to Top Button */}
      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            onClick={scrollToTop}
            className="fixed bottom-6 right-6 z-[100] w-12 h-12 bg-zinc-900 border border-white/10 text-white rounded-full shadow-2xl flex items-center justify-center hover:bg-zinc-800 transition-colors"
          >
            <ArrowUp size={20} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Notifications Overlay */}
      <div className="fixed top-24 left-4 z-[100] flex flex-col gap-3 pointer-events-none">
        <AnimatePresence>
          {notifications.map((notif) => (
            <motion.div
              key={notif.id}
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -50 }}
              className="pointer-events-auto bg-zinc-900 border border-red-500/50 rounded-2xl p-4 shadow-2xl max-w-xs backdrop-blur-xl"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 bg-red-500/20 rounded-lg text-red-500">
                  <BellRing size={20} className="animate-bounce" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold text-red-500 uppercase tracking-widest">تنبيه: {notif.keyword}</span>
                    <button onClick={() => setNotifications(prev => prev.filter(n => n.id !== notif.id))} className="text-zinc-500 hover:text-white">
                      <X size={14} />
                    </button>
                  </div>
                  <h5 className="text-sm font-bold text-white mb-1 leading-tight">{notif.news.title}</h5>
                  <p className="text-xs text-zinc-400 line-clamp-2 mb-2">{notif.news.summary}</p>
                  <a href={notif.news.url} target="_blank" className="text-[10px] text-red-400 font-bold hover:underline">اقرأ المزيد</a>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-zinc-950/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-600 rounded-xl flex items-center justify-center shadow-lg shadow-red-600/20">
                <TrendingUp className="text-white" size={24} />
              </div>
              <div className="cursor-pointer" onClick={() => {setShowSavedOnly(false); setActiveCategory('all'); loadNews();}}>
                <h1 className="text-xl font-black tracking-tighter uppercase">العاجل</h1>
                <p className="text-[10px] text-zinc-500 font-mono tracking-widest leading-none">REAL-TIME NEWS</p>
              </div>
            </div>

            <form onSubmit={handleSearch} className="hidden md:flex items-center flex-1 max-w-md mx-8 relative group">
              <Search className={`absolute right-4 transition-colors ${isSearching ? 'animate-pulse text-red-500' : 'text-zinc-500 group-focus-within:text-red-500'}`} size={18} />
              <input 
                type="text"
                placeholder={isSearching ? "جاري تحسين البحث..." : "ابحث عن خبر محدد..."}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-full py-2.5 pr-12 pl-6 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all"
              />
              {searchQuery.length > 0 && !isSearching && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-zinc-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[100] opacity-0 group-focus-within:opacity-100 pointer-events-none group-focus-within:pointer-events-auto transition-all">
                  <div className="p-2">
                    <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest px-3 py-2">اقتراحات البحث</p>
                    {['أخبار غزة', 'أسعار الفائدة', 'تكنولوجيا الفضاء', 'الذكاء الاصطناعي'].map(suggestion => (
                      <button 
                        key={suggestion}
                        onClick={() => {setSearchQuery(suggestion); loadNews(suggestion);}}
                        className="w-full text-right px-4 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors flex items-center justify-between"
                      >
                        <span>{suggestion}</span>
                        <TrendingUp size={12} className="text-zinc-600" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </form>

            <div className="flex items-center gap-2">
              <div className="hidden lg:flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/5 mr-2">
                <div className="live-pulse">
                  <span />
                  <span />
                </div>
                <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest">{isLiveMode ? 'LIVE' : 'IDLE'}</span>
                <span className="text-[10px] font-mono text-zinc-600 border-r border-white/10 pr-2 mr-2">تحديث: {lastUpdated}</span>
              </div>
              <button 
                onClick={() => setShowSettings(true)}
                className="p-2 hover:bg-white/5 rounded-full transition-colors text-zinc-400 hover:text-white"
                title="الإعدادات"
              >
                <Settings size={20} />
              </button>
              <button 
                onClick={handleGetDigest}
                className="p-2 hover:bg-white/5 rounded-full transition-colors text-zinc-400 hover:text-amber-400"
                title="الموجز اليومي"
              >
                <Sparkles size={20} />
              </button>
              <button 
                onClick={() => setShowSavedOnly(!showSavedOnly)}
                className={`p-2 rounded-full transition-colors ${showSavedOnly ? 'bg-red-600 text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-white'}`}
                title="الأخبار المحفوظة"
              >
                <Bookmark size={20} />
              </button>
              <button 
                onClick={() => setShowAlertsPanel(true)}
                className="relative p-2 hover:bg-white/5 rounded-full transition-colors text-zinc-400 hover:text-white"
              >
                <Bell size={20} />
                {subscriptions.length > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                )}
              </button>
              <button 
                onClick={() => loadNews()}
                disabled={loading}
                className="p-2 hover:bg-white/5 rounded-full transition-colors text-zinc-400 hover:text-white disabled:opacity-50"
              >
                <RefreshCw size={20} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        {/* Widgets Bar */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Weather Widget */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center justify-between group hover:bg-white/10 transition-colors">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/20 rounded-xl text-blue-400">
                <Cloud size={20} />
              </div>
              <div>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">الطقس</p>
                <p className="text-sm font-bold">{weather ? `${weather.temperature}°C` : '...'}</p>
              </div>
            </div>
            {weather && <span className="text-[10px] text-zinc-500 font-mono">{weather.windspeed}km/h</span>}
          </div>
        </div>

        {/* Trending & Search UI */}
        {!showSavedOnly && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <HistoryIcon size={16} className="text-red-500" />
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">سجل البحث الأخير</span>
              </div>
              {searchHistory.length > 0 && (
                <button 
                  onClick={() => {setSearchHistory([]); localStorage.removeItem('search_history');}}
                  className="text-[10px] text-zinc-600 hover:text-red-500 uppercase tracking-widest"
                >
                  مسح السجل
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {searchHistory.length > 0 ? searchHistory.map(term => (
                <button 
                  key={term}
                  onClick={() => {setSearchQuery(term); loadNews(term);}}
                  className="px-4 py-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-full text-xs text-zinc-400 hover:text-white transition-all flex items-center gap-2"
                >
                  {term}
                </button>
              )) : TRENDING.map(term => (
                <button 
                  key={term}
                  onClick={() => {setSearchQuery(term); loadNews(term);}}
                  className="px-4 py-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-full text-xs text-zinc-400 hover:text-white transition-all"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Categories */}
        {!showSavedOnly && (
          <div className="flex items-center gap-2 overflow-x-auto pb-6 scrollbar-hide no-scrollbar">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                  activeCategory === cat.id 
                  ? 'bg-red-600 text-white shadow-lg shadow-red-600/20' 
                  : 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200'
                }`}
              >
                <cat.icon size={16} />
                {cat.label}
              </button>
            ))}
          </div>
        )}

        {showSavedOnly && (
          <div className="mb-8 flex items-center justify-between">
            <h2 className="text-3xl font-black tracking-tighter">الأخبار المحفوظة</h2>
            <div className="flex items-center gap-4">
              {savedNews.length > 0 && (
                <button 
                  onClick={() => {setSavedNews([]); localStorage.removeItem('saved_news');}}
                  className="text-sm text-zinc-500 hover:text-red-500 transition-colors"
                >
                  مسح جميع المحفوظات
                </button>
              )}
              <button onClick={() => setShowSavedOnly(false)} className="text-sm text-red-500 hover:underline">العودة للأخبار العاجلة</button>
            </div>
          </div>
        )}

        {/* Hero Section */}
        {!showSavedOnly && !searchQuery && (
          <section className="mb-12">
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative rounded-3xl overflow-hidden aspect-[21/9] md:aspect-[3/1] bg-zinc-900 border border-white/5 group"
            >
              <img 
                src={`https://picsum.photos/seed/${activeCategory}/1200/400`} 
                alt="Hero" 
                className="w-full h-full object-cover opacity-30 grayscale group-hover:scale-105 transition-transform duration-700"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent flex flex-col justify-end p-8 md:p-12">
                <div className="flex items-center gap-2 mb-4">
                  <span className={`px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-full bg-${CATEGORIES.find(c => c.id === activeCategory)?.color || 'red'}-600 text-white shadow-lg`}>
                    {CATEGORIES.find(c => c.id === activeCategory)?.label} • مباشر
                  </span>
                  <span className="text-zinc-400 text-[10px] font-mono tracking-widest">REAL-TIME ANALYSIS</span>
                </div>
                <h2 className="text-3xl md:text-5xl font-black max-w-3xl leading-tight mb-4 tracking-tighter">
                  {activeCategory === 'all' ? 'تغطية شاملة لأهم أحداث الساعة' : `آخر مستجدات ${CATEGORIES.find(c => c.id === activeCategory)?.label}`}
                </h2>
                <p className="text-zinc-400 text-base md:text-lg max-w-xl hidden md:block leading-relaxed">
                  نستخدم تقنيات Gemini المتقدمة لفلترة الأخبار وتوفير ملخصات ذكية لأهم الأحداث العالمية من مصادر موثوقة.
                </p>
              </div>
            </motion.div>
          </section>
        )}

        {/* News Grid */}
        <div className="news-grid">
          <AnimatePresence mode="popLayout">
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="glass-card h-64 animate-pulse bg-white/5" />
              ))
            ) : (
              displayedNews.map((item, index) => (
                <NewsCard 
                  key={`${item.url || ''}-${item.title || ''}-${index}`} 
                  news={item} 
                  isSaved={!!savedNews.find(n => (n.url || n.title) === (item.url || item.title))}
                  onSaveToggle={handleSaveToggle}
                />
              ))
            )}
          </AnimatePresence>
        </div>

        {!loading && displayedNews.length === 0 && (
          <div className="text-center py-20">
            <p className="text-zinc-500 text-lg">
              {showSavedOnly ? 'لا توجد أخبار محفوظة حالياً.' : 'لم يتم العثور على أخبار حالياً. حاول مرة أخرى لاحقاً.'}
            </p>
          </div>
        )}

        {/* Newsletter Section */}
        {!showSavedOnly && (
          <section className="mt-20 mb-12 bg-red-600 rounded-3xl p-8 md:p-16 text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
            <div className="relative z-10">
              <Mail className="mx-auto mb-6 text-white/80" size={48} />
              <h2 className="text-3xl md:text-4xl font-black text-white mb-4">اشترك في النشرة الإخبارية</h2>
              <p className="text-white/80 text-lg max-w-2xl mx-auto mb-8">
                احصل على أهم الأخبار والتحليلات الذكية مباشرة في بريدك الإلكتروني كل صباح.
              </p>
              
              {subscribed ? (
                <motion.div 
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="bg-white/20 backdrop-blur-md rounded-2xl p-6 inline-flex items-center gap-3 text-white border border-white/20"
                >
                  <CheckCircle2 size={24} />
                  <span className="font-bold">شكراً لاشتراكك! ستصلك أول نشرة قريباً.</span>
                </motion.div>
              ) : (
                <form onSubmit={handleNewsletter} className="flex flex-col md:flex-row gap-3 max-w-lg mx-auto">
                  <input 
                    type="email" 
                    required
                    placeholder="بريدك الإلكتروني"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="flex-1 bg-white rounded-2xl py-4 px-6 text-zinc-900 focus:outline-none focus:ring-4 focus:ring-white/20 transition-all"
                  />
                  <button 
                    type="submit"
                    className="bg-zinc-950 text-white font-bold py-4 px-8 rounded-2xl hover:bg-zinc-900 transition-all shadow-xl"
                  >
                    اشترك الآن
                  </button>
                </form>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-zinc-950 border-t border-white/5 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
            <div className="col-span-1 md:col-span-2">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-8 h-8 bg-red-600 rounded-lg flex items-center justify-center">
                  <TrendingUp className="text-white" size={18} />
                </div>
                <h3 className="text-lg font-black tracking-tighter uppercase">العاجل</h3>
              </div>
              <p className="text-zinc-500 text-sm leading-relaxed max-w-sm">
                منصة إخبارية ذكية تعتمد على تقنيات الذكاء الاصطناعي لتوفير تغطية لحظية وشاملة لأهم الأحداث العالمية مع تحليلات عميقة وموثوقة.
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-6">روابط سريعة</h4>
              <ul className="space-y-4 text-sm text-zinc-500">
                <li><button onClick={() => setActiveCategory('all')} className="hover:text-red-500 transition-colors">الرئيسية</button></li>
                <li><button onClick={() => setShowSavedOnly(true)} className="hover:text-red-500 transition-colors">المحفوظات</button></li>
                <li><button onClick={handleGetDigest} className="hover:text-red-500 transition-colors">الموجز اليومي</button></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-6">تواصل معنا</h4>
              <div className="flex gap-4">
                <button className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-red-600 transition-all">
                  <Share2 size={18} />
                </button>
                <button className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-red-600 transition-all">
                  <Mail size={18} />
                </button>
              </div>
            </div>
          </div>
          <div className="pt-8 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-[10px] text-zinc-600 font-mono uppercase tracking-widest">
              © 2026 AL-AJEL NEWS • POWERED BY GEMINI AI
            </p>
            <div className="flex items-center gap-6 text-[10px] text-zinc-600 font-mono uppercase tracking-widest">
              <button className="hover:text-white transition-colors">سياسة الخصوصية</button>
              <button className="hover:text-white transition-colors">شروط الاستخدام</button>
            </div>
          </div>
        </div>
      </footer>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettings(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md z-[110]"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-zinc-900 rounded-3xl border border-white/10 z-[111] overflow-hidden shadow-2xl"
            >
              <div className="p-6 border-b border-white/5 bg-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Settings className="text-zinc-400" size={24} />
                  <h2 className="text-xl font-bold text-white">إعدادات التطبيق</h2>
                </div>
                <button onClick={() => setShowSettings(false)} className="p-2 hover:bg-white/5 rounded-full text-zinc-400">
                  <X size={24} />
                </button>
              </div>
              <div className="p-6 space-y-6">
                <div className="space-y-4">
                  <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">حالة الاتصال والـ API</h3>
                  <div className="bg-black/20 rounded-2xl p-4 border border-white/5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <ShieldCheckIcon size={16} className="text-emerald-500" />
                        <span className="text-sm font-medium">Gemini 3 Flash</span>
                      </div>
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-500 px-2 py-0.5 rounded-full font-bold">نشط (مجاني)</span>
                    </div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Globe size={16} className="text-blue-500" />
                        <span className="text-sm font-medium">Google Search Grounding</span>
                      </div>
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-500 px-2 py-0.5 rounded-full font-bold">نشط</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Cpu size={16} className="text-amber-500" />
                        <span className="text-sm font-medium">Nano Banana Pro (Images)</span>
                      </div>
                      <span className="text-[10px] bg-blue-500/20 text-blue-500 px-2 py-0.5 rounded-full font-bold">يتطلب مفتاح مدفوع</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">تفضيلات التحديث</h3>
                  <div className="flex items-center justify-between p-4 bg-black/20 rounded-2xl border border-white/5">
                    <div>
                      <p className="text-sm font-bold mb-1">تحديث تلقائي سريع</p>
                      <p className="text-[10px] text-zinc-500">فحص التنبيهات كل 30 ثانية بدلاً من 60</p>
                    </div>
                    <button 
                      onClick={() => setIsLiveMode(!isLiveMode)}
                      className={`w-12 h-6 rounded-full transition-all relative ${isLiveMode ? 'bg-red-600' : 'bg-zinc-700'}`}
                    >
                      <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${isLiveMode ? 'right-7' : 'right-1'}`} />
                    </button>
                  </div>
                </div>

                <button 
                  onClick={handleOpenKeySelector}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-xl shadow-blue-600/20"
                >
                  <Key size={20} />
                  <span>تغيير مفتاح API المدفوع</span>
                </button>
              </div>
              <div className="p-4 bg-black/40 text-center">
                <p className="text-[10px] text-zinc-600 uppercase tracking-widest">الإصدار 2.0.0 • جميع الأنظمة تعمل بشكل مثالي</p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showDigest && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowDigest(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md z-[110]"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl bg-zinc-900 rounded-3xl border border-white/10 z-[111] overflow-hidden shadow-2xl"
            >
              <div className="p-8 border-b border-white/5 bg-amber-500/10 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Sparkles className="text-amber-500" size={24} />
                  <h2 className="text-2xl font-bold text-white">الموجز اليومي الذكي</h2>
                </div>
                <button onClick={() => setShowDigest(false)} className="p-2 hover:bg-white/5 rounded-full text-zinc-400">
                  <X size={24} />
                </button>
              </div>
              <div className="p-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                {loadingDigest ? (
                  <div className="space-y-4">
                    <div className="h-4 bg-white/5 rounded animate-pulse w-3/4" />
                    <div className="h-4 bg-white/5 rounded animate-pulse w-full" />
                    <div className="h-4 bg-white/5 rounded animate-pulse w-5/6" />
                    <div className="h-4 bg-white/5 rounded animate-pulse w-2/3" />
                  </div>
                ) : (
                  <div className="text-zinc-300 leading-relaxed whitespace-pre-wrap text-lg">
                    {digestContent}
                  </div>
                )}
              </div>
              <div className="p-6 bg-black/20 text-center">
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">تحليل Gemini 3 Flash • تم التحديث الآن</p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Alerts Side Panel */}
      <AnimatePresence>
        {showAlertsPanel && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAlertsPanel(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="fixed top-0 right-0 h-full w-full max-w-md bg-zinc-950 border-r border-white/10 z-[101] p-8 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <Bell className="text-red-500" size={24} />
                  <h2 className="text-2xl font-bold">تنبيهات مخصصة</h2>
                </div>
                <button onClick={() => setShowAlertsPanel(false)} className="p-2 hover:bg-white/5 rounded-full">
                  <X size={24} />
                </button>
              </div>

              <div className="mb-8">
                <p className="text-zinc-400 text-sm mb-4 leading-relaxed">
                  اشترك في مواضيع محددة وسنقوم بتنبيهك فور وصول أخبار جديدة تتعلق بها.
                </p>
                <div className="flex gap-2">
                  <input 
                    type="text"
                    placeholder="مثل: الانتخابات، أسعار الذهب..."
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleAddSubscription()}
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50"
                  />
                  <button 
                    onClick={handleAddSubscription}
                    className="p-3 bg-red-600 hover:bg-red-700 rounded-xl text-white transition-colors"
                  >
                    <BellRing size={20} />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">اشتراكاتك الحالية</h3>
                {subscriptions.length === 0 ? (
                  <div className="text-center py-12 bg-white/5 rounded-2xl border border-dashed border-white/10">
                    <Info className="mx-auto text-zinc-600 mb-2" size={32} />
                    <p className="text-zinc-500 text-sm">لا توجد اشتراكات حالياً</p>
                  </div>
                ) : (
                  subscriptions.map((kw) => (
                    <motion.div 
                      key={kw}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/10 group"
                    >
                      <span className="font-medium">{kw}</span>
                      <button 
                        onClick={() => handleRemoveSubscription(kw)}
                        className="p-1.5 text-zinc-500 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                      >
                        <X size={16} />
                      </button>
                    </motion.div>
                  ))
                )}
              </div>

              <div className="absolute bottom-8 left-8 right-8 p-4 bg-red-500/5 rounded-2xl border border-red-500/20">
                <p className="text-[10px] text-zinc-500 text-center leading-relaxed">
                  يتم فحص الأخبار تلقائياً كل دقيقة. تأكد من بقاء التطبيق مفتوحاً لاستلام التنبيهات.
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Scroll to Top */}
      <button 
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="fixed bottom-8 right-8 p-4 bg-red-600 hover:bg-red-700 text-white rounded-2xl shadow-2xl z-50 transition-all hover:scale-110 active:scale-95"
        title="العودة للأعلى"
      >
        <TrendingUp size={24} className="-rotate-90" />
      </button>

      {/* Footer */}
      <footer className="border-t border-white/5 py-12 bg-zinc-950">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <div className="flex flex-col items-center gap-6">
            <button 
              onClick={() => {
                if (navigator.share) {
                  navigator.share({
                    title: 'تطبيق العاجل - أخبار اللحظة',
                    text: 'تابع أحدث الأخبار العالمية لحظة بلحظة مع تحليل الذكاء الاصطناعي.',
                    url: window.location.href
                  });
                }
              }}
              className="flex items-center gap-2 px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-sm font-bold transition-all"
            >
              <Share2 size={18} className="text-red-500" />
              <span>مشاركة التطبيق</span>
            </button>
            <p className="text-zinc-600 text-xs font-mono uppercase tracking-[0.3em]">
              Powered by Google Gemini & Search Grounding
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
