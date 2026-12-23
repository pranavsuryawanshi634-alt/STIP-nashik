import React, { useState, useEffect } from 'react';
import {
  Search, Filter, MapPin, Clock, Star, ExternalLink, Heart, X,
  Compass, ShieldCheck, ChevronRight, Navigation, Users, Check
} from 'lucide-react';
import { Destination, CrowdDestinationStatus } from '../types';
import { apiGetDestinations, apiGetCrowdDestinations, apiToggleFavorite } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface ExplorePageProps {
  setActiveTab: (t: string) => void;
  selectedDestination?: Destination | null;
  setSelectedDestination?: (d: Destination | null) => void;
  initialSearchQuery?: string;
  onClearInitialSearch?: () => void;
  onViewOnMap?: (destinationId: string) => void;
}

export const ExplorePage: React.FC<ExplorePageProps> = ({
  setActiveTab,
  selectedDestination,
  setSelectedDestination,
  initialSearchQuery,
  onClearInitialSearch,
  onViewOnMap
}) => {
  const { user, openAuthModal } = useAuth();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [crowdStatuses, setCrowdStatuses] = useState<Record<string, CrowdDestinationStatus>>({});
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery || '');
  const [selectedLocality, setSelectedLocality] = useState('All');
  const [detailModalDest, setDetailModalDest] = useState<Destination | null>(selectedDestination || null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const categories = ['All', 'Religious', 'Nature', 'Heritage', 'Adventure', 'Culture'];
  const localities = [
    'All',
    'Panchavati',
    'Trimbak',
    'Gangapur Road',
    'Pathardi Phata',
    'Nashik Road',
    'Sinnar',
    'Anjaneri'
  ];

  const fetchDestinations = (override?: { category?: string; search?: string; locality?: string }) => {
    const cat = override?.category ?? activeCategory;
    const sq = override?.search ?? searchQuery;
    const loc = override?.locality ?? selectedLocality;

    setLoading(true);
    setError(null);
    Promise.all([
      apiGetDestinations(cat, sq, loc !== 'All' ? loc : undefined),
      apiGetCrowdDestinations()
    ]).then(([dests, crowds]) => {
      setDestinations(dests);
      const cMap: Record<string, CrowdDestinationStatus> = {};
      crowds.forEach(c => { cMap[c.destination_id] = c; });
      setCrowdStatuses(cMap);
    }).catch((err: any) => {
      setError(err.message || 'Failed to load destinations. Please ensure the backend server is running.');
      setDestinations([]);
    }).finally(() => {
      setLoading(false);
    });
  };

  useEffect(() => {
    fetchDestinations();
  }, [activeCategory, selectedLocality]);

  useEffect(() => {
    if (initialSearchQuery !== undefined && initialSearchQuery !== '') {
      setSearchQuery(initialSearchQuery);
      fetchDestinations({ search: initialSearchQuery });
      if (onClearInitialSearch) onClearInitialSearch();
    }
  }, [initialSearchQuery]);

  useEffect(() => {
    if (selectedDestination) {
      setDetailModalDest(selectedDestination);
    }
  }, [selectedDestination]);

  const closeDetailModal = () => {
    setDetailModalDest(null);
    if (setSelectedDestination) setSelectedDestination(null);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchDestinations();
  };

  const handleResetFilters = () => {
    setActiveCategory('All');
    setSelectedLocality('All');
    setSearchQuery('');
    fetchDestinations({ category: 'All', locality: 'All', search: '' });
  };

  const handleToggleFav = async (e: React.MouseEvent, dId: string) => {
    e.stopPropagation();
    if (!user) {
      openAuthModal('login');
      return;
    }
    try {
      const res = await apiToggleFavorite(dId);
      setDestinations(prev => prev.map(d => d.id === dId ? { ...d, is_favorite: res.is_favorite } : d));
      if (detailModalDest && detailModalDest.id === dId) {
        setDetailModalDest(prev => prev ? { ...prev, is_favorite: res.is_favorite } : null);
      }
    } catch (err: any) {
      setError(err.message || 'Could not update favorites');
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

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 uppercase tracking-widest bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
            <Compass size={14} /> Official Nashik Tourist Directory
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Explore Nashik Destinations
          </h1>
          <p className="text-sm text-slate-500 max-w-2xl">
            Verified opening hours, exact GPS coordinates, entry fees, and machine-learning crowd forecasts for Nashik's holy temples, rock caves, waterfalls, and vineyards.
          </p>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by attraction name or keyword (e.g. Jyotirlinga, Wine, Cave, Waterfall)..."
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-medium"
              />
            </div>

            <div className="flex gap-2">
              <select
                value={selectedLocality}
                onChange={(e) => setSelectedLocality(e.target.value)}
                className="py-2.5 px-3 text-xs rounded-xl border border-slate-200 bg-white font-medium text-slate-700 focus:outline-none focus:border-teal-600"
              >
                {localities.map(loc => (
                  <option key={loc} value={loc}>
                    {loc === 'All' ? 'All Localities' : loc}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                className="py-2.5 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs transition-colors shrink-0 shadow-sm"
              >
                Search
              </button>
            </div>
          </form>

          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`py-1.5 px-3.5 rounded-lg text-xs font-semibold transition-all ${
                  activeCategory === cat
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between gap-2">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700 font-bold">Dismiss</button>
          </div>
        )}

        {/* Destination Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(n => (
              <div key={n} className="h-80 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : destinations.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 p-8 space-y-3">
            <Compass size={40} className="mx-auto text-slate-300" />
            <h3 className="text-lg font-bold text-slate-700">No destinations found</h3>
            <p className="text-xs text-slate-400">Try adjusting your search terms or category filters.</p>
            <button
              onClick={handleResetFilters}
              className="py-2 px-4 rounded-xl bg-teal-50 text-teal-700 font-semibold text-xs hover:bg-teal-100 transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {destinations.map((dest) => (
              <div
                key={dest.id}
                onClick={() => setDetailModalDest(dest)}
                className="group bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col cursor-pointer"
              >
                {/* Photo & Overlays */}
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
                  <div className="absolute top-3 right-12">
                    {getCrowdBadge(dest.id)}
                  </div>

                  {/* Favorite Button */}
                  <button
                    onClick={(e) => handleToggleFav(e, dest.id)}
                    className="absolute top-3 right-3 p-1.5 rounded-full bg-white/80 hover:bg-white text-slate-700 hover:text-rose-500 backdrop-blur-md transition-colors"
                  >
                    <Heart size={16} className={dest.is_favorite ? 'fill-rose-500 text-rose-500' : ''} />
                  </button>

                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <p className="text-xs font-medium text-amber-300">{dest.locality}</p>
                    <h3 className="text-lg font-bold truncate">{dest.name}</h3>
                  </div>
                </div>

                {/* Body */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {dest.description}
                  </p>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Clock size={13} className="text-teal-600" />
                      <span>{dest.estimated_visit_duration_mins} mins</span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                      <Star size={13} className="text-amber-500" />
                      <span className="truncate">{dest.entry_fee}</span>
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1">
                    {dest.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                        #{tag}
                      </span>
                    ))}
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onViewOnMap) { onViewOnMap(dest.id); } else { setActiveTab('map'); }
                      }}
                      className="flex-1 py-2 px-3 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-700 transition-colors flex items-center justify-center gap-1"
                    >
                      <MapPin size={13} /> View on Map
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailModalDest(dest);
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

        {/* DESTINATION DETAIL MODAL */}
        {detailModalDest && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
            <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col">
              {/* Header Image */}
              <div className="relative h-64 sm:h-72 bg-slate-900 shrink-0">
                <img
                  src={detailModalDest.image_url || 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80'}
                  alt={detailModalDest.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

                <button
                  onClick={closeDetailModal}
                  aria-label="Close details"
                  className="absolute top-4 right-4 p-2 rounded-full bg-slate-950/50 hover:bg-slate-950/80 text-white backdrop-blur-md transition-colors"
                >
                  <X size={20} />
                </button>
                <button
                  onClick={(e) => handleToggleFav(e, detailModalDest.id)}
                  aria-label="Toggle favorite"
                  className="absolute top-4 right-16 p-2 rounded-full bg-white/85 hover:bg-white text-slate-700 hover:text-rose-500 backdrop-blur-md transition-colors"
                >
                  <Heart size={18} className={detailModalDest.is_favorite ? 'fill-rose-500 text-rose-500' : ''} />
                </button>

                <div className="absolute bottom-4 left-6 right-6 text-white space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-teal-500 text-white">
                      {detailModalDest.category}
                    </span>
                    {detailModalDest.subcategory && (
                      <span className="text-xs text-amber-300 font-medium">
                        • {detailModalDest.subcategory}
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold">{detailModalDest.name}</h2>
                  <p className="text-xs text-slate-300 flex items-center gap-1.5">
                    <MapPin size={13} className="text-amber-400" />
                    <span>{detailModalDest.address}</span>
                  </p>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm text-slate-700">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">About Attraction</h4>
                  <p className="text-slate-600 leading-relaxed">{detailModalDest.description}</p>
                </div>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-400 block font-medium">Opening Hours</span>
                    <span className="font-semibold text-slate-800">{detailModalDest.opening_hours}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Entry Fee</span>
                    <span className="font-semibold text-slate-800">{detailModalDest.entry_fee}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Estimated Duration</span>
                    <span className="font-semibold text-slate-800">{detailModalDest.estimated_visit_duration_mins} Minutes</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Coordinates</span>
                    <span className="font-mono text-slate-700 font-semibold">{detailModalDest.latitude}, {detailModalDest.longitude}</span>
                  </div>
                </div>

                {/* Best Time & Accessibility */}
                <div className="space-y-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/60 text-amber-900">
                    <strong className="block text-amber-800 font-bold mb-0.5">🌟 Best Visiting Window:</strong>
                    {detailModalDest.best_time_to_visit}
                  </div>

                  <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200/60 text-blue-900">
                    <strong className="block text-blue-800 font-bold mb-0.5">♿ Accessibility Details:</strong>
                    {detailModalDest.accessibility_info}
                  </div>
                </div>

                {/* Tags */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Tags & Heritage</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {detailModalDest.tags.map(t => (
                      <span key={t} className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Modal Footer Actions */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${detailModalDest.latitude},${detailModalDest.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <Navigation size={14} /> Get Directions
                </a>

                <div className="flex items-center gap-2">
                  {detailModalDest.official_website && (
                    <a
                      href={detailModalDest.official_website}
                      target="_blank"
                      rel="noreferrer"
                      className="py-2.5 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink size={14} /> Official Site
                    </a>
                  )}

                  <button
                    onClick={() => {
                      const dId = detailModalDest.id;
                      closeDetailModal();
                      if (onViewOnMap) { onViewOnMap(dId); } else { setActiveTab('map'); }
                    }}
                    className="py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
                  >
                    <MapPin size={14} /> View on Map
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
