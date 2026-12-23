import React, { useEffect, useState } from 'react';
import { Phone, Shield, Sparkles } from 'lucide-react';
import { apiGetHealth } from '../services/api';

export const Footer: React.FC<{ setActiveTab: (t: string) => void }> = ({ setActiveTab }) => {
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'degraded' | 'offline'>('checking');

  useEffect(() => {
    let active = true;
    apiGetHealth()
      .then((res) => {
        if (!active) return;
        setApiStatus(res.status === 'healthy' ? 'online' : 'degraded');
      })
      .catch(() => {
        if (!active) return;
        setApiStatus('offline');
      });
    return () => { active = false; };
  }, []);

  const statusMeta = {
    checking: { text: 'Checking API...', color: 'text-slate-400', dot: 'bg-slate-400' },
    online: { text: 'API Online', color: 'text-emerald-500', dot: 'bg-emerald-500 animate-ping' },
    degraded: { text: 'API Degraded', color: 'text-amber-400', dot: 'bg-amber-400' },
    offline: { text: 'API Offline', color: 'text-rose-400', dot: 'bg-rose-400' },
  }[apiStatus];

  return (
    <footer className="bg-slate-950 text-slate-400 border-t border-slate-800 text-sm mt-auto">
      {/* Saffron and teal accent highlight */}
      <div className="h-1 bg-gradient-to-r from-amber-500 via-teal-500 to-indigo-600" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand & Purpose */}
          <div className="md:col-span-1 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white font-bold text-sm">
                ST
              </div>
              <span className="text-white font-bold text-base tracking-tight">STIP NASHIK</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Smart AI Tourism Platform (STIP) for Nashik, Maharashtra. Engineering crowd forecasts, machine learning models, and personalized itinerary planning for pilgrims and tourists.
            </p>
            <div className="text-xs text-amber-400/90 font-medium flex items-center gap-1.5 pt-1">
              <Sparkles size={14} /> Second-Year Computer Engineering Project
            </div>
          </div>

          {/* Quick Navigation */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-3">Explore Nashik</h4>
            <ul className="space-y-2 text-xs">
              <li><button onClick={() => setActiveTab('explore')} className="hover:text-teal-400 transition-colors">All Tourist Destinations</button></li>
              <li><button onClick={() => setActiveTab('planner')} className="hover:text-teal-400 transition-colors">AI Smart Trip Planner</button></li>
              <li><button onClick={() => setActiveTab('crowd')} className="hover:text-teal-400 transition-colors">Crowd Level Predictions</button></li>
              <li><button onClick={() => setActiveTab('map')} className="hover:text-teal-400 transition-colors">Interactive OpenStreetMap</button></li>
              <li><button onClick={() => setActiveTab('businesses')} className="hover:text-teal-400 transition-colors">Hotels & Famous Misal</button></li>
            </ul>
          </div>

          {/* Key Tourist Attractions */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-3">Heritage & Highlights</h4>
            <ul className="space-y-2 text-xs">
              <li>Trimbakeshwar Jyotirlinga</li>
              <li>Panchavati & Sita Gufa</li>
              <li>Pandav Leni Buddhist Caves</li>
              <li>Sula Vineyards & Tasting</li>
              <li>Gangapur Dam & Boat Club</li>
              <li>Anjaneri Hills (Hanuman Birthplace)</li>
            </ul>
          </div>

          {/* Emergency & Official Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-3">Tourist Assistance</h4>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <Phone size={14} className="text-amber-400" />
                <span>National Tourist Helpline: <strong>1363</strong></span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Shield size={14} className="text-teal-400" />
                <span>Nashik Police Emergency: <strong>112</strong></span>
              </div>
              <div className="pt-2 text-xs text-slate-500">
                Data sources: Maharashtra Tourism Development Corporation (MTDC), OpenStreetMap, District Administration Nashik.
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
          <p>© 2026 STIP – Smart AI Tourism Platform for Nashik. Built with React, FastAPI & Scikit-Learn.</p>
          <div className="flex items-center gap-4">
            <button onClick={() => setActiveTab('about')} className="hover:text-slate-300">About STIP & Architecture</button>
            <span className="text-slate-700">•</span>
            <span className={`${statusMeta.color} flex items-center gap-1 font-mono`}>
              <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot} inline-block`} />
              {statusMeta.text}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
