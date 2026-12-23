import React, { useState, useEffect } from 'react';
import {
  Sparkles, Compass, MapPin, Users, Calendar, ArrowRight, Shield,
  Clock, Sun, Star, ExternalLink, Heart, ChevronRight, TrendingUp
} from 'lucide-react';
import { Destination, CrowdDestinationStatus, PlannerPreset } from '../types';
import { apiGetDestinations, apiGetCrowdDestinations, apiGetCrowdMetrics } from '../services/api';

interface HomePageProps {
  setActiveTab: (t: string) => void;
  onSelectDestination?: (d: Destination) => void;
  onSearch?: (query: string) => void;
  onViewOnMap?: (destinationId: string) => void;
  onOpenPlannerWithPreset?: (preset: PlannerPreset) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  setActiveTab,
  onSelectDestination,
  onSearch,
  onViewOnMap,
  onOpenPlannerWithPreset
}) => {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [crowdStatuses, setCrowdStatuses] = useState<Record<string, CrowdDestinationStatus>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [r2Label, setR2Label] = useState<string>('—');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiGetDestinations(),
      apiGetCrowdDestinations(),
      apiGetCrowdMetrics().catch(() => null),
    ]).then(([dests, crowds, metrics]) => {
      setDestinations(dests);
      const cMap: Record<string, CrowdDestinationStatus> = {};
      crowds.forEach(c => { cMap[c.destination_id] = c; });
      setCrowdStatuses(cMap);
      if (metrics && typeof metrics.r2_score === 'number') {
        setR2Label(`${(metrics.r2_score * 100).toFixed(1)}%`);
      }
    }).catch(err => {
      console.error("Home loading error:", err);
    }).finally(() => {
      setLoading(false);
    });
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearch) {
      onSearch(searchQuery.trim());
    } else {
      setActiveTab('explore');
    }
  };

  const getCrowdBadge = (dId: string) => {
    const status = crowdStatuses[dId];
    if (!status) return null;
    const cat = status.crowd_category;
    if (cat === 'HIGH') {
      return <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/90 text-white shadow-sm">High Rush ({status.crowd_score}%)</span>;
    } else if (cat === 'MEDIUM') {
      return <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/90 text-white shadow-sm">Moderate ({status.crowd_score}%)</span>;
    } else {
      return <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/90 text-white shadow-sm">Peaceful ({status.crowd_score}%)</span>;
    }
  };

  // Top featured attractions
  const featured = destinations.slice(0, 6);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* HERO SECTION */}
      <section className="relative min-h-[580px] lg:min-h-[640px] flex items-center justify-center bg-slate-950 overflow-hidden text-white px-4 sm:px-6 lg:px-8 py-20">
        {/* Background photo backdrop with soft gradient overlay */}
        <div
          className="absolute inset-0 bg-cover bg-center opacity-30 mix-blend-luminosity scale-105 transition-transform duration-1000"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1609766857041-ed402ea8069a?auto=format&fit=crop&w=2000&q=80')`
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-900/60" />

        {/* Ambient lighting glows */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs text-amber-300 font-semibold shadow-inner">
            <Sparkles size={14} className="text-amber-400" />
            <span>AI-Driven Tourism for Nashik, Maharashtra</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight font-sans">
            Discover Ancient Heritage & Wine Trails with <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-teal-300 to-emerald-400">Intelligent AI</span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-300 font-light leading-relaxed">
            Experience Nashik like never before. Real-time crowd forecasting, machine learning travel clustering, personalized itineraries, and interactive navigation for India's spiritual and viticultural jewel.
          </p>

          {/* Search Box on Hero */}
          <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto pt-2">
            <div className="relative flex items-center p-1.5 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-white/30 text-slate-800">
              <MapPin size={22} className="ml-3 text-teal-600 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Trimbakeshwar, Sula Vineyards, Pandav Leni, Misal..."
                className="w-full px-3 py-2.5 text-sm sm:text-base font-medium focus:outline-none bg-transparent placeholder-slate-400"
              />
              <button
                type="submit"
                className="py-2.5 px-6 rounded-xl bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white font-semibold text-sm transition-all shadow-md shrink-0 flex items-center gap-1.5"
              >
                <span>Search</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </form>

          {/* CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setActiveTab('planner')}
              className="py-3 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 group"
            >
              <Sparkles size={17} className="text-slate-950 group-hover:rotate-12 transition-transform" />
              <span>Plan My Trip With AI</span>
            </button>
            <button
              onClick={() => setActiveTab('crowd')}
              className="py-3 px-6 rounded-xl bg-slate-800/90 hover:bg-slate-800 text-slate-200 border border-slate-700 font-semibold text-sm transition-all flex items-center gap-2 backdrop-blur-md"
            >
              <Users size={17} className="text-teal-400" />
              <span>Check Crowd Forecast</span>
            </button>
          </div>

          {/* Key Metric Highlights */}
          <div className="pt-8 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto border-t border-white/10 text-left">
            <div>
              <p className="text-2xl font-extrabold text-amber-400">{destinations.length > 0 ? destinations.length : '15'}+</p>
              <p className="text-xs text-slate-400">Listed Attractions</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-teal-400">{r2Label}</p>
              <p className="text-xs text-slate-400">ML R² (Synthetic Data)</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-indigo-400">2,500+</p>
              <p className="text-xs text-slate-400">Years of History</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-emerald-400">100%</p>
              <p className="text-xs text-slate-400">Free Open Access</p>
            </div>
          </div>
        </div>
      </section>

      {/* POPULAR NASHIK DESTINATIONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-teal-700 uppercase tracking-widest mb-1">
              <Compass size={16} /> Destination Directory
            </div>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              Iconic Nashik Landmarks
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Real geographic coordinates, verified timings, and machine-learning crowd indicators
            </p>
          </div>
          <button
            onClick={() => setActiveTab('explore')}
            className="flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:text-teal-800 bg-teal-50 px-4 py-2 rounded-xl transition-colors shrink-0"
          >
            <span>View All Destinations</span>
            <ChevronRight size={16} />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(n => (
              <div key={n} className="h-80 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featured.map((dest) => (
              <div
                key={dest.id}
                className="group bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col"
              >
                {/* Image */}
                <div className="relative h-48 overflow-hidden bg-slate-900">
                  <img
                    src={dest.image_url || 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80'}
                    alt={dest.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />

                  {/* Category Pill */}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/90 text-slate-800 backdrop-blur-md shadow-sm">
                    {dest.category}
                  </span>

                  {/* Crowd Indicator Badge */}
                  <div className="absolute top-3 right-3">
                    {getCrowdBadge(dest.id)}
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <p className="text-xs font-medium text-amber-300">{dest.locality}</p>
                    <h3 className="text-lg font-bold truncate">{dest.name}</h3>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {dest.description}
                  </p>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Clock size={13} className="text-teal-600" />
                      <span>{dest.estimated_visit_duration_mins} mins visit</span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                      <Star size={13} className="text-amber-500" />
                      <span className="truncate">{dest.entry_fee}</span>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-2">
                    <button
                      onClick={() => onViewOnMap ? onViewOnMap(dest.id) : setActiveTab('map')}
                      className="flex-1 py-2 px-3 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-700 transition-colors flex items-center justify-center gap-1"
                    >
                      <MapPin size={13} /> View on Map
                    </button>
                    <button
                      onClick={() => {
                        if (onSelectDestination) onSelectDestination(dest);
                        setActiveTab('explore');
                      }}
                      className="py-2 px-3 text-xs font-semibold rounded-xl bg-teal-600 hover:bg-teal-700 text-white transition-colors flex items-center justify-center gap-1 shadow-sm"
                    >
                      Details <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* HOW STIP WORKS SECTION */}
      <section className="bg-slate-900 text-white py-16 px-4 sm:px-6 lg:px-8 border-y border-slate-800">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-widest">
              Intelligent Architecture
            </span>
            <h2 className="text-3xl font-extrabold text-white tracking-tight">
              How STIP Powers Your Nashik Journey
            </h2>
            <p className="text-sm text-slate-400">
              Combining machine learning, geographic clustering, and LLM travel reasoning
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-slate-800/60 p-6 rounded-2xl border border-slate-700/60 space-y-3 relative overflow-hidden">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-lg mb-2">
                1
              </div>
              <h3 className="text-lg font-bold text-white">Input Your Preferences</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Specify your travel dates, budget (INR), number of companions, travel pace, and interests (spiritual darshan, vineyard tours, waterfalls, ancient caves, or spicy Misal trails).
              </p>
            </div>

            <div className="bg-slate-800/60 p-6 rounded-2xl border border-slate-700/60 space-y-3 relative overflow-hidden">
              <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-400 flex items-center justify-center font-bold text-lg mb-2">
                2
              </div>
              <h3 className="text-lg font-bold text-white">AI Clusters & Predicts Crowd</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Our scikit-learn model evaluates calendar festivals, Shravan rush, seasonal monsoon flows, and weekend surges. Simultaneously, geographic algorithms cluster attractions to minimize transit time.
              </p>
            </div>

            <div className="bg-slate-800/60 p-6 rounded-2xl border border-slate-700/60 space-y-3 relative overflow-hidden">
              <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-lg mb-2">
                3
              </div>
              <h3 className="text-lg font-bold text-white">Day-Wise Itinerary & Navigation</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Receive time-stamped schedules, budget allocations, authentic local food stops (Sadhana Misal, Sayantara), and one-click turn-by-turn navigation via OpenStreetMap and Google Maps.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED ITINERARY EXAMPLES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <span className="text-xs font-bold text-teal-700 uppercase tracking-widest">
            Curated Inspiration
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Popular Nashik Tour Blueprints
          </h2>
          <p className="text-sm text-slate-500">
            Click any blueprint to launch the AI planner with pre-tuned parameters
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Blueprint 1 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-teal-500 transition-all space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                1-Day Spiritual Trail
              </span>
              <h3 className="text-lg font-bold text-slate-900">Sacred Panchavati & Aarti</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Trimbakeshwar morning darshan, Ramkund sacred bath, Sita Gufa, Kalaram black stone temple, and the evening Godavari Ganga Aarti.
              </p>
              <div className="text-xs font-semibold text-slate-700 pt-2">
                Est. Budget: <span className="text-teal-700">₹1,500 - ₹2,500</span> (2 travelers)
              </div>
            </div>
            <button
              onClick={() => onOpenPlannerWithPreset
                ? onOpenPlannerWithPreset({ num_days: 1, total_budget: 2500, num_travelers: 2, interests: ['temples', 'history'], pace: 'balanced' })
                : setActiveTab('planner')}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-teal-700 text-white font-medium text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Customize This Tour</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* Blueprint 2 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-teal-500 transition-all space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800">
                2-Day Wine & Heritage
              </span>
              <h3 className="text-lg font-bold text-slate-900">Vineyards & Ancient Caves</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Pandav Leni 2nd century BCE caves, fiery Sadhana Misal, Sula Vineyards wine tasting cellar tour, and sunset dinner at York Winery overlooking Gangapur lake.
              </p>
              <div className="text-xs font-semibold text-slate-700 pt-2">
                Est. Budget: <span className="text-teal-700">₹6,000 - ₹9,000</span> (2 travelers)
              </div>
            </div>
            <button
              onClick={() => onOpenPlannerWithPreset
                ? onOpenPlannerWithPreset({ num_days: 2, total_budget: 7500, num_travelers: 2, interests: ['wine', 'history', 'food'], pace: 'balanced' })
                : setActiveTab('planner')}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-teal-700 text-white font-medium text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Customize This Tour</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* Blueprint 3 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-teal-500 transition-all space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                3-Day Complete Explorer
              </span>
              <h3 className="text-lg font-bold text-slate-900">Grand Nashik Experience</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Anjaneri hill trek (Hanuman birthplace), Brahmagiri mountain, Gangapur Dam jet skiing, Gargoti crystal museum, and iconic old Nashik street food.
              </p>
              <div className="text-xs font-semibold text-slate-700 pt-2">
                Est. Budget: <span className="text-teal-700">₹10,000 - ₹15,000</span> (Family)
              </div>
            </div>
            <button
              onClick={() => onOpenPlannerWithPreset
                ? onOpenPlannerWithPreset({ num_days: 3, total_budget: 12000, num_travelers: 4, interests: ['adventure', 'nature', 'family', 'food'], pace: 'packed' })
                : setActiveTab('planner')}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-teal-700 text-white font-medium text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Customize This Tour</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* BOTTOM CTA BANNER */}
      <section className="bg-gradient-to-r from-teal-800 via-teal-700 to-indigo-900 text-white py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Ready to Explore Nashik with Real-Time AI?
          </h2>
          <p className="text-sm text-teal-100 max-w-xl mx-auto font-light">
            Plan your complete itinerary, check crowd predictions, and uncover hidden gems in minutes.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => setActiveTab('planner')}
              className="py-3 px-6 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-xs shadow-lg transition-all"
            >
              Launch AI Trip Planner
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className="py-3 px-6 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs backdrop-blur-md transition-all"
            >
              Ask STIP Travel Assistant
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
