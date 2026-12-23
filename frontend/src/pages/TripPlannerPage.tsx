import React, { useState, useEffect } from 'react';
import {
  Sparkles, Calendar, Users, MapPin,
  Car, Shield, Save, Printer, RefreshCw,
  AlertCircle
} from 'lucide-react';
import { Itinerary, ItineraryRequest, PlannerPreset } from '../types';
import { apiGenerateItinerary, apiSaveItinerary } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface TripPlannerPageProps {
  setActiveTab: (t: string) => void;
  preset?: PlannerPreset | null;
  onPresetApplied?: () => void;
  onViewOnMap?: (destinationId?: string) => void;
}

export const TripPlannerPage: React.FC<TripPlannerPageProps> = ({
  setActiveTab,
  preset,
  onPresetApplied,
  onViewOnMap
}) => {
  const { user, openAuthModal } = useAuth();

  // Form State
  const [startingLocation, setStartingLocation] = useState('Central Bus Stand (CBS), Nashik');
  const [travelDate, setTravelDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [numDays, setNumDays] = useState(2);
  const [totalBudget, setTotalBudget] = useState(6000);
  const [numTravelers, setNumTravelers] = useState(2);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([
    'temples', 'wine', 'food', 'nature'
  ]);
  const [travelMode, setTravelMode] = useState('Cab / Taxi');
  const [pace, setPace] = useState('balanced');

  // Generation & Result State
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [activeDay, setActiveDay] = useState(1);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Apply tour blueprint presets passed from HomePage
  useEffect(() => {
    if (!preset) return;
    if (preset.num_days) setNumDays(preset.num_days);
    if (preset.total_budget) setTotalBudget(preset.total_budget);
    if (preset.num_travelers) setNumTravelers(preset.num_travelers);
    if (preset.interests && preset.interests.length > 0) setSelectedInterests(preset.interests);
    if (preset.pace) setPace(preset.pace);
    if (onPresetApplied) onPresetApplied();
  }, [preset]);

  const interestOptions = [
    { id: 'temples', label: 'Temples & Spiritual', icon: '🔱' },
    { id: 'wine', label: 'Wine & Vineyards', icon: '🍷' },
    { id: 'food', label: 'Local Food & Misal', icon: '🌶️' },
    { id: 'nature', label: 'Nature & Waterfalls', icon: '🌿' },
    { id: 'history', label: 'History & Ancient Caves', icon: '🏛️' },
    { id: 'adventure', label: 'Adventure & Treks', icon: '⛰️' },
    { id: 'family', label: 'Family Outing', icon: '👨‍👩‍👧‍👦' },
  ];

  const travelModes = ['Cab / Taxi', 'Two-Wheeler', 'Public Bus', 'Auto-rickshaw'];
  const paces = [
    { id: 'relaxed', label: 'Relaxed', desc: '1-2 leisurely spots per day' },
    { id: 'balanced', label: 'Balanced', desc: '3 key highlights + lunch' },
    { id: 'packed', label: 'Packed', desc: '4-5 spots to maximize time' },
  ];

  const toggleInterest = (id: string) => {
    setSelectedInterests(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedInterests.length === 0) {
      setError('Please select at least one interest.');
      return;
    }
    setError(null);
    setLoading(true);
    setSaveSuccess(false);

    const payload: ItineraryRequest = {
      starting_location: startingLocation,
      travel_date: travelDate,
      num_days: Number(numDays),
      total_budget: Number(totalBudget),
      num_travelers: Number(numTravelers),
      interests: selectedInterests,
      preferred_travel_mode: travelMode,
      pace: pace,
    };

    try {
      const plan = await apiGenerateItinerary(payload);
      setItinerary(plan);
      setActiveDay(1);
      // Smooth scroll to results
      setTimeout(() => {
        document.getElementById('itinerary-results')?.scrollIntoView({ behavior: 'smooth' });
      }, 200);
    } catch (err: any) {
      setError(err.message || 'Failed to generate itinerary. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!itinerary || saveSuccess || saving) return;
    if (!user) {
      openAuthModal('login');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = await apiSaveItinerary(itinerary);
      setItinerary(saved);
      setSaveSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Failed to save itinerary');
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Filter items for active day
  const currentDayItems = itinerary?.items.filter(item => item.day_number === activeDay) || [];

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto space-y-2 no-print">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
            <Sparkles size={14} className="text-amber-500" /> Powered by AI & Graph Clustering
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            AI Smart Trip Planner for Nashik
          </h1>
          <p className="text-sm text-slate-500">
            Generate an optimized, time-stamped Nashik itinerary customized to your budget, group size, and travel pace.
          </p>
        </div>

        {/* INPUT FORM CARD */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-md p-6 sm:p-8 no-print space-y-6">
          <form onSubmit={handleGenerate} className="space-y-6">
            {/* Row 1: Starting point & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Starting Point in Nashik
                </label>
                <div className="relative">
                  <MapPin size={18} className="absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={startingLocation}
                    onChange={(e) => setStartingLocation(e.target.value)}
                    placeholder="e.g. Central Bus Stand (CBS) or Nashik Road Station"
                    className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-medium text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Travel Date
                </label>
                <div className="relative">
                  <Calendar size={18} className="absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="date"
                    required
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-medium text-slate-800"
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Days, Budget, Travelers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Number of Days (1 - 5)
                </label>
                <select
                  value={numDays}
                  onChange={(e) => setNumDays(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:border-teal-600"
                >
                  <option value={1}>1 Day (Quick Tour)</option>
                  <option value={2}>2 Days (Weekend Getaway)</option>
                  <option value={3}>3 Days (Heritage & Wine)</option>
                  <option value={4}>4 Days (In-Depth Discovery)</option>
                  <option value={5}>5 Days (Complete Nashik & Treks)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Total Budget (₹ INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    min={500}
                    max={100000}
                    step={500}
                    value={totalBudget}
                    onChange={(e) => setTotalBudget(Number(e.target.value))}
                    className="w-full pl-8 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-medium text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Travelers
                </label>
                <div className="relative">
                  <Users size={18} className="absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={numTravelers}
                    onChange={(e) => setNumTravelers(Number(e.target.value))}
                    className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-medium text-slate-800"
                  />
                </div>
              </div>
            </div>

            {/* Row 3: Interests Multi-Select Chips */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Travel Interests (Select all that apply)
              </label>
              <div className="flex flex-wrap gap-2">
                {interestOptions.map((item) => {
                  const isSelected = selectedInterests.includes(item.id);
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => toggleInterest(item.id)}
                      className={`flex items-center gap-1.5 py-2 px-3.5 rounded-xl text-xs font-medium transition-all ${
                        isSelected
                          ? 'bg-teal-700 text-white shadow-sm font-semibold'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 4: Travel Mode & Pace */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Preferred Travel Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {travelModes.map((mode) => (
                    <button
                      type="button"
                      key={mode}
                      onClick={() => setTravelMode(mode)}
                      className={`py-2 px-3 text-xs font-medium rounded-xl border text-center transition-all ${
                        travelMode === mode
                          ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Preferred Sightseeing Pace
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {paces.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setPace(p.id)}
                      className={`p-2 text-center rounded-xl border transition-all ${
                        pace === p.id
                          ? 'bg-amber-500/10 text-amber-900 border-amber-500 font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">{p.label}</div>
                      <div className="text-[10px] text-slate-500 truncate">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white font-bold text-sm shadow-lg shadow-teal-700/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw size={18} className="animate-spin" />
                  <span>Synthesizing Nashik Database & Route Optimizing...</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  <span>Generate Personalized Nashik Itinerary</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* RESULTS SECTION */}
        {itinerary && (
          <div id="itinerary-results" className="space-y-8 animate-fade-in print-page">
            {/* Itinerary Summary Header Card */}
            <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-800 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                  <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold mb-1">
                    <Sparkles size={14} />
                    <span>Generated via {itinerary.generated_by === 'gemini_ai' ? 'Gemini 1.5 Flash' : 'STIP Heuristic Cluster Engine'}</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    {itinerary.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Starting: {itinerary.starting_location} • Date: {itinerary.start_date} • {itinerary.num_travelers} Travelers
                  </p>
                </div>

                {/* Header Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 no-print">
                  <button
                    onClick={handleSave}
                    disabled={saveSuccess || saving}
                    className="py-2 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-70"
                  >
                    <Save size={14} />
                    <span>{saving ? 'Saving...' : (saveSuccess ? 'Saved to Profile!' : 'Save Trip')}</span>
                  </button>
                  <button
                    onClick={handlePrint}
                    className="py-2 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors border border-slate-700"
                  >
                    <Printer size={14} />
                    <span>Print / PDF</span>
                  </button>
                  <button
                    onClick={() => {
                      const firstDestId = itinerary.items.find(i => i.destination_id)?.destination_id;
                      if (onViewOnMap) { onViewOnMap(firstDestId); } else { setActiveTab('map'); }
                    }}
                    className="py-2 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors border border-slate-700"
                  >
                    <MapPin size={14} />
                    <span>View Map</span>
                  </button>
                </div>
              </div>

              {/* Budget Breakdown Pill Row */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-slate-800 text-xs">
                {Object.entries(itinerary.budget_breakdown).map(([key, val]) => (
                  <div key={key} className="bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/50">
                    <span className="text-slate-400 block text-[10px] truncate">{key}</span>
                    <span className="font-bold text-amber-400 text-sm">₹{val.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Day Selector Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto no-print">
              {Array.from({ length: itinerary.num_days }).map((_, idx) => {
                const dayNum = idx + 1;
                return (
                  <button
                    key={dayNum}
                    onClick={() => setActiveDay(dayNum)}
                    className={`py-2 px-5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                      activeDay === dayNum
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    Day {dayNum}
                  </button>
                );
              })}
            </div>

            {/* DAY TIMELINE CARDS */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Calendar size={18} className="text-teal-700" />
                  <span>Day {activeDay} Schedule</span>
                </h3>
                <span className="text-xs text-slate-500 font-medium">
                  {currentDayItems.length} Activities & Stops
                </span>
              </div>

              <div className="space-y-4 relative before:absolute before:inset-0 before:left-4 before:w-0.5 before:bg-slate-200 pl-8">
                {currentDayItems.map((item, idx) => {
                  const isMeal = item.destination_category === 'Dining';

                  return (
                    <div
                      key={idx}
                      className="relative bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow space-y-3"
                    >
                      {/* Timeline dot */}
                      <div className={`absolute -left-10 top-6 w-5 h-5 rounded-full border-4 border-slate-50 flex items-center justify-center text-[10px] text-white font-bold ${
                        isMeal ? 'bg-amber-500' : 'bg-teal-600'
                      }`}>
                        {idx + 1}
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2">
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                            isMeal ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'
                          }`}>
                            {item.time_slot}
                          </span>
                          <span className="text-xs text-slate-400">
                            • Duration: {item.duration_mins} mins
                          </span>
                        </div>

                        {item.travel_time_mins > 0 && (
                          <div className="flex items-center gap-1 text-[11px] text-slate-500 bg-slate-50 px-2 py-0.5 rounded-md self-start">
                            <Car size={13} className="text-slate-400" />
                            <span>Transit: ~{item.travel_time_mins} mins</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-4">
                        {item.destination_image && (
                          <img
                            src={item.destination_image}
                            alt={item.destination_name || item.activity_title}
                            className="w-full sm:w-28 h-20 object-cover rounded-xl shrink-0"
                          />
                        )}

                        <div className="space-y-1 flex-1">
                          <h4 className="text-base font-bold text-slate-900">
                            {item.activity_title}
                          </h4>
                          {item.notes && (
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {item.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Direction Link */}
                      {item.latitude && item.longitude && (
                        <div className="pt-2 flex justify-end no-print">
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${item.latitude},${item.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-teal-700 hover:text-teal-800 flex items-center gap-1 hover:underline"
                          >
                            <MapPin size={12} />
                            <span>Navigate Here</span>
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* LOCAL TIPS BANNER */}
            {itinerary.local_tips && itinerary.local_tips.length > 0 && (
              <div className="p-6 rounded-2xl bg-amber-50/80 border border-amber-200/80 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                  <Shield size={14} className="text-amber-600" />
                  <span>Verified Nashik Tourism Tips for This Route</span>
                </h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-amber-950">
                  {itinerary.local_tips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-amber-600 font-bold">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
