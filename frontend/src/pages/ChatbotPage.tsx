import React, { useState, useRef, useEffect } from 'react';
import {
  Send, Sparkles, Bot, User
} from 'lucide-react';
import { apiSendChatMessage } from '../services/api';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  suggested_places?: string[];
  weather_info?: string;
  source?: string;
  isError?: boolean;
}

// Safely render **bold** and *italic* inline tokens without dangerouslySetInnerHTML
const renderFormattedText = (text: string): React.ReactNode => {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return <strong key={idx} className="font-semibold">{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return <em key={idx} className="italic">{token.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
};

export const ChatbotPage: React.FC<{ setActiveTab: (t: string) => void }> = ({ setActiveTab }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: "Namaste! I am your **STIP Travel Assistant** for Nashik, Maharashtra.\n\nI can help you with personalized trip planning, simulated crowd estimates at Trimbakeshwar or Sula Vineyards, Panchavati attractions, weather updates, and local hotel & food recommendations from our database. What would you like to know today?",
      suggested_places: ["Trimbakeshwar", "Panchavati", "Sula Vineyards"]
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const suggestedQuestions = [
    "What places can I visit in Nashik in 1 day?",
    "Which attractions are best for families?",
    "Plan a 2-day trip within Rs. 5,000",
    "What is the predicted crowd at Trimbakeshwar today?",
    "Attractions near Panchavati",
    "Recommend hotels in Nashik",
    "Famous Nashik Misal & street food points",
    "What is the current weather in Nashik?"
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim() || loading) return;

    const userMsg: Message = { role: 'user', content: query };
    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInput('');
    setLoading(true);

    try {
      const historyPayload = messages
        .filter(m => !m.isError)
        .map(m => ({ role: m.role, content: m.content }));
      const res = await apiSendChatMessage(query, historyPayload);

      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          suggested_places: res.suggested_places,
          weather_info: res.weather_info,
          source: res.source
        }
      ]);
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          isError: true,
          content: `Could not reach the STIP assistant (${err.message || 'network error'}). Please ensure the backend server is running and try again.`
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 flex flex-col justify-between">
      <div className="max-w-4xl mx-auto w-full flex-1 flex flex-col space-y-4">
        {/* Chat Header */}
        <div className="bg-slate-900 text-white p-5 rounded-3xl shadow-lg border border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 via-teal-500 to-indigo-600 flex items-center justify-center shadow-md">
              <Bot size={24} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">STIP Travel Assistant</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  DB Grounded
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Uses Gemini RAG when configured, otherwise Nashik database knowledge base
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('planner')}
            className="hidden sm:flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold border border-amber-500/30 transition-colors"
          >
            <Sparkles size={14} /> Open Full Planner
          </button>
        </div>

        {/* Suggested Quick Prompt Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {suggestedQuestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(q)}
              className="py-1.5 px-3 rounded-full bg-white hover:bg-teal-50 hover:text-teal-800 hover:border-teal-300 text-slate-700 text-xs font-medium border border-slate-200 shadow-sm transition-all shrink-0"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Chat Messages Container */}
        <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6 overflow-y-auto max-h-[60vh] space-y-4">
          {messages.map((m, idx) => {
            const isUser = m.role === 'user';

            return (
              <div
                key={idx}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0 mt-1 shadow-sm ${
                    m.isError ? 'bg-rose-500' : 'bg-teal-600'
                  }`}>
                    <Bot size={18} />
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed space-y-2 ${
                    isUser
                      ? 'bg-slate-900 text-white rounded-br-none'
                      : m.isError
                      ? 'bg-rose-50 border border-rose-200 text-rose-800 rounded-bl-none'
                      : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-bl-none'
                  }`}
                >
                  <div className="whitespace-pre-line font-normal">
                    {renderFormattedText(m.content)}
                  </div>

                  {/* Source badge for assistant replies */}
                  {!isUser && m.source && (
                    <div className="text-[10px] font-semibold text-slate-400">
                      Source: {m.source === 'GEMINI_RAG' ? 'Gemini AI (RAG)' : 'Nashik DB Knowledge Base (Offline Fallback)'}
                    </div>
                  )}

                  {/* Grounded Tags if present */}
                  {m.suggested_places && m.suggested_places.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-slate-400 text-[11px] font-semibold">Matched:</span>
                      {m.suggested_places.map((place, pIdx) => (
                        <span
                          key={pIdx}
                          className="px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 text-[11px] font-semibold"
                        >
                          {place}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-slate-200 shrink-0 mt-1 shadow-sm">
                    <User size={18} />
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex gap-3 justify-start items-center">
              <div className="w-8 h-8 rounded-xl bg-teal-600 flex items-center justify-center text-white shrink-0 shadow-sm">
                <Bot size={18} />
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-100 text-slate-500 text-xs font-medium flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-teal-600 animate-ping" />
                <span>Consulting Nashik knowledge base & route graphs...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Chat Input Bar */}
        <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-md flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSend();
            }}
            placeholder="Ask about Nashik itineraries, crowd predictions, hotels, food..."
            className="w-full py-2.5 px-4 text-xs sm:text-sm font-medium focus:outline-none bg-transparent text-slate-800 placeholder-slate-400"
          />
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || loading}
            aria-label="Send message"
            className="p-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-40 transition-colors shadow-sm shrink-0"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
