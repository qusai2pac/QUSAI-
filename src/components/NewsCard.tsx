import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ExternalLink, Clock, Share2, Sparkles, Image as ImageIcon, X, Bookmark, BookmarkCheck, ShieldCheck, ShieldAlert, ShieldQuestion, Volume2, VolumeX, Lightbulb, History, TrendingUp, Loader2, Heart, MessageCircle, Send, User, CheckCircle2 } from 'lucide-react';
import { NewsItem, getSmartSummary, generateNewsImage, factCheckNews, generateSpeech, analyzeNewsDeeply, DeepAnalysis, Comment } from '../services/gemini';
import { generateRandomComments } from '../utils/commentData';

interface NewsCardProps {
  news: NewsItem;
  isSaved?: boolean;
  onSaveToggle?: (news: NewsItem) => void;
}

export const NewsCard: React.FC<NewsCardProps> = ({ news, isSaved, onSaveToggle }) => {
  const [summary, setSummary] = React.useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = React.useState(false);
  const [generatedImage, setGeneratedImage] = React.useState<string | null>(null);
  const [loadingImage, setLoadingImage] = React.useState(false);
  const [imageError, setImageError] = React.useState<string | null>(null);
  const [showImageModal, setShowImageModal] = React.useState(false);
  
  // Fact Check State
  const [factCheck, setFactCheck] = React.useState<{ status: string, explanation: string } | null>(null);
  const [loadingFactCheck, setLoadingFactCheck] = React.useState(false);

  // Audio State
  const [isReading, setIsReading] = React.useState(false);
  const [audio, setAudio] = React.useState<HTMLAudioElement | null>(null);

  // Deep Analysis State
  const [analysis, setAnalysis] = React.useState<DeepAnalysis | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = React.useState(false);

  // Likes & Comments State
  const [likes, setLikes] = React.useState(news.likes || Math.floor(Math.random() * 1200) + 85);
  const [isLiked, setIsLiked] = React.useState(false);
  const [showComments, setShowComments] = React.useState(false);
  const [commentCount, setCommentCount] = React.useState(Math.floor(Math.random() * 450) + 5);
  const [comments, setComments] = React.useState<Comment[]>([]);

  React.useEffect(() => {
    if (news.comments) {
      setComments(news.comments);
    } else {
      setComments(generateRandomComments(Math.floor(Math.random() * 8) + 3));
    }
  }, [news.comments]);
  const [newComment, setNewComment] = React.useState('');
  const [showCopyFeedback, setShowCopyFeedback] = React.useState(false);

  const readingTime = Math.ceil(news.summary.split(' ').length / 200) + 1;

  const handleLike = () => {
    if (isLiked) {
      setLikes(prev => prev - 1);
    } else {
      setLikes(prev => prev + 1);
    }
    setIsLiked(!isLiked);
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    
    const comment: Comment = {
      id: Date.now().toString(),
      user: 'أنت',
      text: newComment,
      timestamp: 'الآن'
    };
    
    setComments([comment, ...comments]);
    setCommentCount(prev => prev + 1);
    setNewComment('');
  };

  const handleListen = async () => {
    if (audio) {
      if (isReading) {
        audio.pause();
        setIsReading(false);
      } else {
        audio.play();
        setIsReading(true);
      }
      return;
    }

    setIsReading(true);
    const base64Audio = await generateSpeech(`${news.title}. ${news.summary}`);
    if (base64Audio) {
      const audioUrl = `data:audio/mp3;base64,${base64Audio}`;
      const newAudio = new Audio(audioUrl);
      newAudio.onended = () => setIsReading(false);
      setAudio(newAudio);
      newAudio.play();
    } else {
      setIsReading(false);
      alert('تعذر تشغيل الصوت حالياً.');
    }
  };

  React.useEffect(() => {
    return () => {
      if (audio) {
        audio.pause();
        audio.src = '';
      }
    };
  }, [audio]);

  const handleSummarize = async () => {
    if (summary) return;
    setLoadingSummary(true);
    const res = await getSmartSummary(news.summary);
    setSummary(res);
    setLoadingSummary(false);
  };

  const handleFactCheck = async () => {
    if (factCheck) return;
    setLoadingFactCheck(true);
    const res = await factCheckNews(news.title, news.summary);
    setFactCheck(res);
    setLoadingFactCheck(false);
  };

  const handleGenerateImage = async () => {
    if (generatedImage) {
      setShowImageModal(true);
      return;
    }
    setLoadingImage(true);
    setImageError(null);
    const img = await generateNewsImage(news.title);
    if (img) {
      setGeneratedImage(img);
      setShowImageModal(true);
    } else {
      setImageError('فشل توليد الصورة. قد تحتاج لاختيار مفتاح API مدفوع.');
    }
    setLoadingImage(false);
  };

  const handleDeepAnalysis = async () => {
    if (analysis) {
      setAnalysis(null); // Toggle off if already shown
      return;
    }
    setLoadingAnalysis(true);
    const res = await analyzeNewsDeeply(news.title, news.summary);
    if (res) {
      setAnalysis(res);
    }
    setLoadingAnalysis(false);
  };

  const handleOpenKeySelector = async () => {
    if (typeof window !== 'undefined' && (window as any).aistudio) {
      await (window as any).aistudio.openSelectKey();
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: news.title,
          text: news.summary,
          url: news.url,
        });
      } catch (error: any) {
        if (error.name !== 'AbortError') {
          console.error('Error sharing:', error);
        }
      }
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(`${news.title}\n${news.url}`);
      setShowCopyFeedback(true);
      setTimeout(() => setShowCopyFeedback(false), 2000);
    }
  };

  const getShieldIcon = () => {
    if (!factCheck) return <ShieldQuestion size={16} />;
    if (factCheck.status === 'verified') return <ShieldCheck size={16} className="text-emerald-500" />;
    if (factCheck.status === 'fake') return <ShieldAlert size={16} className="text-red-500" />;
    return <ShieldQuestion size={16} className="text-amber-500" />;
  };

  return (
    <>
      <motion.div 
        layout
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ y: -5 }}
        className="glass-card flex flex-col h-full group relative transition-all duration-300 hover:shadow-[0_20px_50px_rgba(220,38,38,0.1)] hover:border-red-500/20"
      >
        {news.isBreaking && (
          <motion.span 
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="breaking-badge absolute top-3 right-3 z-10 shadow-xl shadow-red-600/40"
          >
            عاجل
          </motion.span>
        )}
        <div className="p-5 flex-1">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest bg-white/5 px-2 py-0.5 rounded">
                {news.category}
              </span>
              <span className="text-[10px] font-mono text-zinc-500 flex items-center gap-1">
                <Clock size={10} />
                {readingTime} دقيقة قراءة
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => onSaveToggle?.(news)}
                className={`p-1.5 rounded-lg transition-all ${isSaved ? 'text-red-500 bg-red-500/10' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`}
              >
                {isSaved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              </button>
            </div>
          </div>
          
          <h3 className="text-xl font-bold mb-3 leading-tight hover:text-red-500 transition-colors cursor-pointer">
            {news.title}
          </h3>
          
          <p className="text-zinc-400 text-sm line-clamp-3 mb-4 leading-relaxed">
            {news.summary}
          </p>

          {/* Interaction Bar */}
          <div className="flex items-center gap-6 mb-4 py-3 border-y border-white/5">
            <button 
              onClick={handleLike}
              className={`flex items-center gap-1.5 text-sm transition-all duration-300 ${isLiked ? 'text-red-500 scale-110' : 'text-zinc-500 hover:text-red-400'}`}
            >
              <Heart size={18} fill={isLiked ? "currentColor" : "none"} className={isLiked ? "animate-pulse" : ""} />
              <span className="font-bold">{likes.toLocaleString('ar-SA')}</span>
            </button>
            <button 
              onClick={() => setShowComments(!showComments)}
              className={`flex items-center gap-1.5 text-sm transition-all duration-300 ${showComments ? 'text-blue-500' : 'text-zinc-500 hover:text-blue-400'}`}
            >
              <MessageCircle size={18} />
              <span className="font-bold">{commentCount.toLocaleString('ar-SA')}</span>
            </button>
            <div className="flex-1" />
            <div className="flex items-center gap-2">
              <AnimatePresence>
                {showCopyFeedback && (
                  <motion.span 
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-[10px] text-emerald-500 font-bold"
                  >
                    تم النسخ!
                  </motion.span>
                )}
              </AnimatePresence>
              <button 
                onClick={handleShare}
                className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-green-400 transition-colors"
                title="مشاركة"
              >
                <Share2 size={16} />
              </button>
              <a 
                href={news.url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-white transition-colors"
                title="المصدر"
              >
                <ExternalLink size={16} />
              </a>
            </div>
          </div>

          <AnimatePresence>
            {showComments && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 overflow-hidden"
              >
                <form onSubmit={handleAddComment} className="flex gap-2 mb-4">
                  <input 
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="أضف تعليقاً..."
                    className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-red-500/50 transition-colors"
                  />
                  <button 
                    type="submit"
                    className="p-2 bg-red-600 hover:bg-red-700 rounded-lg text-white transition-colors"
                  >
                    <Send size={14} />
                  </button>
                </form>
                <div className="space-y-3 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                  {comments.map(comment => (
                    <div key={comment.id} className="flex gap-2">
                      <div className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center flex-shrink-0">
                        <User size={12} className="text-zinc-500" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] font-bold text-zinc-300">{comment.user}</span>
                            {comment.isVerified && <CheckCircle2 size={10} className="text-blue-500" />}
                          </div>
                          <span className="text-[8px] text-zinc-600">{comment.timestamp}</span>
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-tight">{comment.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {summary && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mb-4 p-3 bg-red-500/5 border-r-2 border-red-500 text-xs text-zinc-300 italic"
            >
              <div className="flex items-center gap-1 mb-1 text-red-400 font-bold uppercase tracking-tighter">
                <Sparkles size={12} />
                <span>تحليل الذكاء الاصطناعي</span>
              </div>
              {summary}
            </motion.div>
          )}

          {analysis && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mb-4 space-y-3"
            >
              <div className="p-3 bg-zinc-800/50 border border-white/5 rounded-xl text-xs">
                <div className="flex items-center gap-2 text-blue-400 font-bold mb-2">
                  <History size={14} />
                  <span>السياق التاريخي</span>
                </div>
                <p className="text-zinc-400 leading-relaxed">{analysis.context}</p>
              </div>

              <div className="p-3 bg-zinc-800/50 border border-white/5 rounded-xl text-xs">
                <div className="flex items-center gap-2 text-emerald-400 font-bold mb-2">
                  <ShieldCheck size={14} />
                  <span>تحليل المصداقية</span>
                </div>
                <p className="text-zinc-400 leading-relaxed">{analysis.credibility}</p>
              </div>

              <div className="p-3 bg-zinc-800/50 border border-white/5 rounded-xl text-xs">
                <div className="flex items-center gap-2 text-amber-400 font-bold mb-2">
                  <TrendingUp size={14} />
                  <span>التوقعات المستقبلية</span>
                </div>
                <p className="text-zinc-400 leading-relaxed">{analysis.futureOutlook}</p>
              </div>
            </motion.div>
          )}

          {imageError && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-[10px] text-blue-200 flex flex-col gap-2"
            >
              <div className="flex items-center gap-2">
                <ShieldAlert size={14} className="text-blue-400" />
                <span>{imageError}</span>
              </div>
              <button 
                onClick={handleOpenKeySelector}
                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg font-bold transition-colors w-full"
              >
                اختيار مفتاح API مدفوع
              </button>
            </motion.div>
          )}

          {factCheck && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`mb-4 p-3 rounded-xl border flex gap-3 ${
                factCheck.status === 'verified' ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-200' :
                factCheck.status === 'fake' ? 'bg-red-500/5 border-red-500/20 text-red-200' :
                'bg-amber-500/5 border-amber-500/20 text-amber-200'
              }`}
            >
              <div className="mt-0.5">
                {getShieldIcon()}
              </div>
              <div className="text-xs">
                <span className="font-bold block mb-1">
                  {factCheck.status === 'verified' ? 'تم التحقق: خبر موثوق' :
                   factCheck.status === 'fake' ? 'تنبيه: خبر مضلل' :
                   'غير مؤكد: يحتاج لمزيد من البحث'}
                </span>
                {factCheck.explanation}
              </div>
            </motion.div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-white/5 bg-black/20 flex items-center justify-between">
          <div className="flex items-center gap-3 text-[10px] text-zinc-500">
            <span className="font-bold text-zinc-400">{news.source}</span>
            <span>•</span>
            <span>{news.timestamp}</span>
          </div>
          
          <div className="flex items-center gap-1">
            <button 
              onClick={handleSummarize}
              disabled={loadingSummary}
              className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-red-400 transition-colors disabled:opacity-50"
              title="تلخيص"
            >
              <Sparkles size={14} className={loadingSummary ? "animate-spin" : ""} />
            </button>
            <button 
              onClick={handleFactCheck}
              disabled={loadingFactCheck}
              className={`p-1.5 hover:bg-white/5 rounded-lg transition-colors disabled:opacity-50 ${factCheck ? 'text-emerald-500' : 'text-zinc-500 hover:text-emerald-400'}`}
              title="تحقق"
            >
              <ShieldCheck size={14} className={loadingFactCheck ? "animate-pulse" : ""} />
            </button>
            <button 
              onClick={handleListen}
              disabled={isReading && !audio}
              className={`p-1.5 hover:bg-white/5 rounded-lg transition-colors ${isReading ? 'text-red-500' : 'text-zinc-500 hover:text-red-400'}`}
              title="استماع"
            >
              {isReading ? <VolumeX size={14} className="animate-pulse" /> : <Volume2 size={14} />}
            </button>
            <div className="w-px h-4 bg-white/10 mx-1" />
            <button 
              onClick={handleDeepAnalysis}
              disabled={loadingAnalysis}
              className={`p-1.5 hover:bg-white/5 rounded-lg transition-colors disabled:opacity-50 ${analysis ? 'text-blue-500' : 'text-zinc-500 hover:text-blue-400'}`}
              title="تحليل عميق"
            >
              {loadingAnalysis ? <Loader2 size={14} className="animate-spin" /> : <Lightbulb size={14} />}
            </button>
            <button 
              onClick={handleGenerateImage}
              disabled={loadingImage}
              className="p-1.5 hover:bg-white/5 rounded-lg text-zinc-500 hover:text-blue-400 transition-colors disabled:opacity-50"
              title="توليد صورة"
            >
              <ImageIcon size={14} className={loadingImage ? "animate-pulse" : ""} />
            </button>
          </div>
        </div>
      </motion.div>

      {/* Image Modal */}
      <AnimatePresence>
        {showImageModal && generatedImage && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative max-w-4xl w-full bg-zinc-900 rounded-3xl overflow-hidden shadow-2xl border border-white/10"
            >
              <button 
                onClick={() => setShowImageModal(false)}
                className="absolute top-4 right-4 p-2 bg-black/50 hover:bg-black/80 rounded-full text-white z-10 transition-colors"
              >
                <X size={20} />
              </button>
              <img 
                src={generatedImage} 
                alt="Generated News Illustration" 
                className="w-full h-auto object-contain max-h-[80vh]"
                referrerPolicy="no-referrer"
              />
              <div className="p-6 bg-zinc-900 border-t border-white/5">
                <h4 className="text-lg font-bold text-white mb-2">{news.title}</h4>
                <p className="text-zinc-400 text-sm italic">صورة مولدة بالذكاء الاصطناعي (Nano Banana Pro)</p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
