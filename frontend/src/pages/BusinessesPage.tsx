import React, { useState, useEffect } from 'react';
import {
  Hotel, Utensils, MapPin, Phone, ExternalLink,
  Search, Navigation, DollarSign
} from 'lucide-react';
import { Business, Destination } from '../types';
import { apiGetBusinesses, apiGetDestinations } from '../services/api';

export const BusinessesPage: React.FC = () => {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [areas, setAreas] = useState<string[]>(['All']);
  const [activeType, setActiveType] = useState('All');
  const [selectedArea, setSelectedArea] = useState('All');
  const [selectedPrice, setSelectedPrice] = useState('All');
  const [selectedDestId, setSelectedDestId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const types = ['All', 'Hotel', 'Restaurant'];
  const priceRanges = ['All', 'Budget', 'Mid-range', 'Luxury'];

  useEffect(() => {
    apiGetDestinations().then(setDestinations).catch(() => null);
    // Load unique areas from actual database listings
    apiGetBusinesses()
      .then(all => {
        const uniqueAreas = Array.from(new Set(all.map(b => b.area))).sort();
        setAreas(['All', ...uniqueAreas]);
      })
      .catch(() => null);
  }, []);

  const fetchBusinesses = (override?: {
    type?: string;
    area?: string;
    price?: string;
    destId?: string;
    search?: string;
  }) => {
    const t = override?.type ?? activeType;
    const a = override?.area ?? selectedArea;
    const p = override?.price ?? selectedPrice;
    const dId = override?.destId ?? selectedDestId;
    const sq = override?.search ?? searchQuery;

    setLoading(true);
    setError(null);
    apiGetBusinesses(
      t !== 'All' ? t : undefined,
      a !== 'All' ? a : undefined,
      p !== 'All' ? p : undefined,
      dId ? dId : undefined,
      sq.trim() ? sq.trim() : undefined
    )
      .then(setBusinesses)
      .catch((err: any) => {
        setError(err.message || 'Failed to load hotels and restaurants.');
        setBusinesses([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchBusinesses();
  }, [activeType, selectedArea, selectedPrice, selectedDestId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchBusinesses();
  };

  const handleReset = () => {
    setActiveType('All');
    setSelectedArea('All');
    setSelectedPrice('All');
    setSelectedDestId('');
    setSearchQuery('');
    fetchBusinesses({ type: 'All', area: 'All', price: 'All', destId: '', search: '' });
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 uppercase tracking-widest bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
            <Hotel size={14} /> Hospitality & Culinary Discovery
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Hotels & Authentic Dining in Nashik
          </h1>
          <p className="text-sm text-slate-500 max-w-2xl">
            Discover verified hotels, luxury vineyard resorts, and legendary spicy Nashik Misal points. Calculate real distance from any tourist attraction.
          </p>
        </div>

        {/* CONTROLS & DISTANCE CALCULATOR */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Search */}
            <div className="relative lg:col-span-2">
              <Search size={18} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, misal, cuisine, area..."
                className="w-full pl-10 pr-24 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-teal-600 font-medium"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1.5 py-1.5 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
              >
                Search
              </button>
            </div>

            {/* Distance from Attraction */}
            <div>
              <select
                value={selectedDestId}
                onChange={(e) => setSelectedDestId(e.target.value)}
                className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-xl border border-teal-200 bg-teal-50/50 font-medium text-teal-900 focus:outline-none focus:border-teal-600"
              >
                <option value="">Distance From Attraction...</option>
                {destinations.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            {/* Area Filter */}
            <div>
              <select
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
                className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:border-teal-600"
              >
                {areas.map(a => (
                  <option key={a} value={a}>{a === 'All' ? 'All Localities' : a}</option>
                ))}
              </select>
            </div>

            {/* Price Filter */}
            <div>
              <select
                value={selectedPrice}
                onChange={(e) => setSelectedPrice(e.target.value)}
                className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:border-teal-600"
              >
                {priceRanges.map(p => (
                  <option key={p} value={p}>{p === 'All' ? 'All Price Ranges' : p}</option>
                ))}
              </select>
            </div>
          </form>

          {/* Type Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Type:</span>
              {types.map(t => (
                <button
                  key={t}
                  onClick={() => setActiveType(t)}
                  className={`py-1 px-3 rounded-lg text-xs font-semibold transition-all ${
                    activeType === t
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t === 'All' ? 'All Listings' : t === 'Hotel' ? '🏨 Stays & Resorts' : '🌶️ Food & Misal'}
                </button>
              ))}
            </div>
            {(activeType !== 'All' || selectedArea !== 'All' || selectedPrice !== 'All' || selectedDestId || searchQuery) && (
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => fetchBusinesses()} className="font-bold underline">Retry</button>
          </div>
        )}

        {/* RESULTS GRID */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(n => (
              <div key={n} className="h-80 rounded-3xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : businesses.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 space-y-3">
            <Hotel size={40} className="mx-auto text-slate-300" />
            <h3 className="text-lg font-bold text-slate-700">No listings found</h3>
            <p className="text-xs text-slate-400">Try changing your filters or searching another keyword.</p>
            <button
              onClick={handleReset}
              className="py-2 px-4 rounded-xl bg-teal-50 text-teal-700 text-xs font-semibold hover:bg-teal-100"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {businesses.map((biz) => (
              <div
                key={biz.id}
                className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* Image Header */}
                  <div className="relative h-48 bg-slate-900">
                    <img
                      src={biz.image_url || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80'}
                      alt={biz.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />

                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/90 text-slate-800 backdrop-blur-md shadow-sm">
                      {biz.category}
                    </span>

                    {/* Distance Badge if calculated */}
                    {biz.distance_km !== undefined && biz.distance_km !== null && (
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-teal-600 text-white shadow-sm flex items-center gap-1">
                        <Navigation size={12} />
                        {biz.distance_km} km away
                      </span>
                    )}

                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <p className="text-xs font-medium text-amber-300">{biz.area}</p>
                      <h3 className="text-lg font-bold truncate">{biz.name}</h3>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-5 space-y-3 text-xs">
                    <p className="text-slate-600 line-clamp-2 leading-relaxed">
                      {biz.description}
                    </p>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      {biz.cuisine && (
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <Utensils size={13} className="text-teal-600 shrink-0" />
                          <span className="truncate">{biz.cuisine}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <DollarSign size={13} className="text-amber-600 shrink-0" />
                        <span className="font-semibold text-slate-800">{biz.price_range}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-500">
                        <MapPin size={13} className="text-slate-400 shrink-0" />
                        <span className="truncate">{biz.address}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                  {biz.contact_phone ? (
                    <a
                      href={`tel:${biz.contact_phone}`}
                      className="py-2 px-3 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs flex items-center gap-1.5 hover:bg-slate-100 transition-colors"
                    >
                      <Phone size={13} className="text-teal-600" />
                      <span>Call</span>
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-400">Phone: Check locally</span>
                  )}

                  <div className="flex items-center gap-2">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${biz.latitude},${biz.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center gap-1 shadow-sm transition-colors"
                    >
                      <Navigation size={13} /> Navigate
                    </a>
                    {biz.website && (
                      <a
                        href={biz.website}
                        target="_blank"
                        rel="noreferrer"
                        className="py-2 px-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 transition-colors"
                        title="Visit official website"
                      >
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
