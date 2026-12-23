import React, { useState, useEffect } from 'react';
import {
  User, Heart, Calendar, Trash2, Printer, MapPin, Sparkles,
  ExternalLink, ArrowRight, ShieldCheck, Clock, CheckCircle2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Itinerary, Destination } from '../types';
import { apiGetUserItineraries, apiGetUserFavorites, apiDeleteItinerary, apiToggleFavorite } from '../services/api';

interface UserDashboardPageProps {
  setActiveTab: (t: string) => void;
  onViewOnMap?: (destinationId: string) => void;
}

export const UserDashboardPage: React.FC<UserDashboardPageProps> = ({ setActiveTab, onViewOnMap }) => {
  const { user, openAuthModal } = useAuth();
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [favorites, setFavorites] = useState<Destination[]>([]);
  const [activeTabSub, setActiveTabSub] = useState<'itineraries' | 'favorites'>('itineraries');
  const [expandedItinId, setExpandedItinId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUserData = () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    Promise.all([
      apiGetUserItineraries(),
      apiGetUserFavorites()
    ]).then(([itins, favs]) => {
      setItineraries(itins);
      setFavorites(favs);
    }).catch((err: any) => {
      setError(err.message || 'Failed to load your dashboard data.');
    }).finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user) {
      loadUserData();
    } else {
      setLoading(false);
    }
  }, [user]);

  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this saved trip?")) return;
    try {
      await apiDeleteItinerary(id);
      setItineraries(prev => prev.filter(i => i.id !== id));
      if (expandedItinId === id) setExpandedItinId(null);
    } catch (err: any) {
      setError(err.message || "Failed to delete itinerary");
    }
  };

  const handleRemoveFav = async (dId: string) => {
    try {
      await apiToggleFavorite(dId);
      setFavorites(prev => prev.filter(d => d.id !== dId));
    } catch (err: any) {
      setError(err.message || "Failed to remove favorite");
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl max-w-md w-full text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
            <User size={32} />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Sign In to View Your Dashboard</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Create an account or sign in to access your saved itineraries, favorite attractions, and personalized travel recommendations.
          </p>
          <button
            onClick={() => openAuthModal('login')}
            className="w-full py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs shadow-md transition-colors"
          >
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* User Profile Banner */}
        <div className="bg-slate-900 text-white p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 via-teal-500 to-indigo-600 flex items-center justify-center text-white font-extrabold text-2xl shadow-md">
              {user.full_name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold text-white">{user.full_name}</h1>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                  user.role === 'admin' ? 'bg-amber-500 text-slate-950' : 'bg-teal-600 text-white'
                }`}>
                  {user.role}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('planner')}
              className="py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Sparkles size={14} /> Plan New Trip
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <button
            onClick={() => setActiveTabSub('itineraries')}
            className={`py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTabSub === 'itineraries'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Calendar size={14} />
            <span>Saved Itineraries ({itineraries.length})</span>
          </button>

          <button
            onClick={() => setActiveTabSub('favorites')}
            className={`py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTabSub === 'favorites'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Heart size={14} />
            <span>Favorite Places ({favorites.length})</span>
          </button>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadUserData} className="font-bold underline">Retry</button>
          </div>
        )}

        {/* CONTENT AREA */}
        {activeTabSub === 'itineraries' ? (
          <div className="space-y-4">
            {loading ? (
              <div className="h-40 rounded-2xl bg-slate-200 animate-pulse" />
            ) : itineraries.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 space-y-3">
                <Calendar size={40} className="mx-auto text-slate-300" />
                <h3 className="text-lg font-bold text-slate-700">No saved itineraries yet</h3>
                <p className="text-xs text-slate-400">Use our AI Trip Planner to create and save your personalized Nashik tour.</p>
                <button
                  onClick={() => setActiveTab('planner')}
                  className="py-2.5 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs transition-colors"
                >
                  Create My First Trip
                </button>
              </div>
            ) : (
              itineraries.map((itin) => {
                const isExpanded = expandedItinId === itin.id;

                return (
                  <div
                    key={itin.id}
                    className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4 transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold text-slate-900">{itin.title}</h3>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                            {itin.num_days} Days
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Date: {itin.start_date} • Budget: ₹{itin.total_budget.toLocaleString()} • {itin.num_travelers} Travelers • Pace: {itin.pace}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setExpandedItinId(isExpanded ? null : (itin.id || null))}
                          className="py-1.5 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                        >
                          {isExpanded ? 'Hide Details' : 'View Timetable'}
                        </button>
                        <button
                          onClick={() => {
                            if (itin.id && expandedItinId !== itin.id) {
                              setExpandedItinId(itin.id);
                              setTimeout(() => window.print(), 100);
                            } else {
                              window.print();
                            }
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                          title="Print Trip"
                        >
                          <Printer size={16} />
                        </button>
                        <button
                          onClick={() => itin.id && handleDelete(itin.id)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors"
                          title="Delete Trip"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Expanded Day-Wise Timeline */}
                    {isExpanded && (
                      <div className="space-y-4 pt-2 animate-fade-in">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Day-by-Day Schedule:
                        </h4>
                        <div className="space-y-2">
                          {itin.items.map((item, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                                  Day {item.day_number}
                                </span>
                                <span className="text-slate-400 font-medium">{item.time_slot}</span>
                                <strong className="text-slate-800">{item.activity_title}</strong>
                              </div>
                              <div className="text-slate-500">
                                Duration: {item.duration_mins} mins
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {favorites.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 space-y-3">
                <Heart size={40} className="mx-auto text-slate-300" />
                <h3 className="text-lg font-bold text-slate-700">No favorite destinations saved</h3>
                <p className="text-xs text-slate-400">Browse the Explore directory and tap the heart icon on any attraction.</p>
                <button
                  onClick={() => setActiveTab('explore')}
                  className="py-2.5 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs transition-colors"
                >
                  Explore Attractions
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {favorites.map((dest) => (
                  <div
                    key={dest.id}
                    className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between"
                  >
                    <div className="relative h-44 bg-slate-900">
                      <img src={dest.image_url || ''} alt={dest.name} className="w-full h-full object-cover" />
                      <button
                        onClick={() => handleRemoveFav(dest.id)}
                        className="absolute top-3 right-3 p-1.5 rounded-full bg-white text-rose-500 shadow-md"
                        title="Remove from favorites"
                      >
                        <Heart size={16} className="fill-rose-500" />
                      </button>
                      <div className="absolute bottom-2 left-3 right-3 text-white">
                        <span className="text-[10px] bg-teal-500 px-2 py-0.5 rounded font-bold">{dest.category}</span>
                        <h4 className="text-base font-bold truncate mt-1">{dest.name}</h4>
                      </div>
                    </div>
                    <div className="p-4 flex items-center justify-between text-xs">
                      <span className="text-slate-500">{dest.locality}</span>
                      <button
                        onClick={() => onViewOnMap ? onViewOnMap(dest.id) : setActiveTab('map')}
                        className="text-teal-700 font-bold hover:underline"
                      >
                        View on Map
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
