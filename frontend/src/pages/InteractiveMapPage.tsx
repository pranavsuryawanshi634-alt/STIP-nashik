import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  MapPin, Navigation, Search,
  X, Crosshair, Route, Check
} from 'lucide-react';
import { Destination, CrowdDestinationStatus } from '../types';
import { apiGetDestinations, apiGetCrowdDestinations } from '../services/api';
import { haversineDistance } from '../utils/geo';

interface InteractiveMapPageProps {
  focusDestinationId?: string | null;
  onClearFocus?: () => void;
}

const escapeHtml = (value: string | undefined | null): string => {
  if (!value) return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const safeImageUrl = (url: string | undefined | null): string => {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return escapeHtml(trimmed);
  }
  return '';
};

const NASHIK_CENTER: [number, number] = [19.9975, 73.7898];

export const InteractiveMapPage: React.FC<InteractiveMapPageProps> = ({
  focusDestinationId,
  onClearFocus
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);

  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [crowdStatuses, setCrowdStatuses] = useState<Record<string, CrowdDestinationStatus>>({});
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);
  const [selectedRouteIds, setSelectedRouteIds] = useState<string[]>([]);
  const [totalRouteDistance, setTotalRouteDistance] = useState<number>(0);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Helper to create category-specific colored SVG icons
  const createMarkerIcon = (category: string, crowdCat?: string) => {
    let color = '#0d9488'; // teal default
    let symbol = '🏛️';

    if (category === 'Religious') {
      color = '#d97706'; // warm amber/saffron
      symbol = '🔱';
    } else if (category === 'Nature') {
      color = '#059669'; // emerald
      symbol = '🌿';
    } else if (category === 'Adventure') {
      color = '#2563eb'; // blue
      symbol = '⛰️';
    } else if (category === 'Culture') {
      color = '#e11d48'; // rose
      symbol = '🍷';
    } else if (category === 'Heritage') {
      color = '#7c3aed'; // violet
      symbol = '🏺';
    }

    const crowdDot = crowdCat === 'HIGH' ? '#f43f5e' : (crowdCat === 'MEDIUM' ? '#f59e0b' : '#10b981');

    const html = `
      <div style="position: relative; width: 34px; height: 42px; display: flex; align-items: center; justify-content: center;">
        <svg viewBox="0 0 24 24" width="34" height="42" style="filter: drop-shadow(0 4px 6px rgba(0,0,0,0.3));">
          <path fill="${color}" d="M12 0C7.58 0 4 3.58 4 8c0 5.25 8 13 8 13s8-7.75 8-13c0-4.42-3.58-8-8-8z"/>
          <circle cx="12" cy="8" r="6" fill="#ffffff" />
        </svg>
        <span style="position: absolute; top: 3px; font-size: 13px;">${symbol}</span>
        <span style="position: absolute; bottom: 2px; right: -2px; width: 10px; height: 10px; border-radius: 50%; background: ${crowdDot}; border: 2px solid #ffffff;"></span>
      </div>
    `;

    return L.divIcon({
      html,
      className: 'custom-map-marker',
      iconSize: [34, 42],
      iconAnchor: [17, 42],
      popupAnchor: [0, -38]
    });
  };

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: NASHIK_CENTER,
      zoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // OpenStreetMap standard tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Fetch Destinations & Crowds
  useEffect(() => {
    Promise.all([
      apiGetDestinations(),
      apiGetCrowdDestinations()
    ]).then(([dests, crowds]) => {
      setDestinations(dests);
      const cMap: Record<string, CrowdDestinationStatus> = {};
      crowds.forEach(c => { cMap[c.destination_id] = c; });
      setCrowdStatuses(cMap);
    }).catch((err: any) => {
      setError(err.message || 'Failed to load map destinations.');
    });
  }, []);

  // Update Markers when destinations, activeCategory, or search change
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    Object.values(markersRef.current).forEach(m => m.remove());
    markersRef.current = {};

    const filtered = destinations.filter(d => {
      const matchCat = activeCategory === 'All' || d.category === activeCategory;
      const matchSearch =
        !searchQuery.trim() ||
        d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.locality.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });

    filtered.forEach(d => {
      const status = crowdStatuses[d.id];
      const icon = createMarkerIcon(d.category, status?.crowd_category);
      const marker = L.marker([d.latitude, d.longitude], { icon }).addTo(map);

      const safeImg = safeImageUrl(d.image_url);
      const imgBlock = safeImg
        ? `<img src="${safeImg}" alt="${escapeHtml(d.name)}" style="width: 100%; height: 110px; object-fit: cover; border-radius: 8px; margin-bottom: 8px;" />`
        : '';

      const popupHtml = `
        <div style="width: 220px; font-family: system-ui, sans-serif;">
          ${imgBlock}
          <div style="font-weight: 700; font-size: 14px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(d.name)}</div>
          <div style="font-size: 11px; color: #64748b; margin-bottom: 6px;">${escapeHtml(d.locality)}</div>
          <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px; border-top: 1px solid #e2e8f0; padding-top: 6px;">
            <span style="font-weight: 600; color: #0d9488;">⏱️ ${Number(d.estimated_visit_duration_mins) || 60} mins</span>
            <span style="font-weight: 600; color: #d97706;">${escapeHtml(d.entry_fee)}</span>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        setSelectedDest(d);
      });

      markersRef.current[d.id] = marker;
    });
  }, [destinations, activeCategory, searchQuery, crowdStatuses]);

  // Focus specific destination when navigated from another page ("View on Map")
  useEffect(() => {
    if (!focusDestinationId || destinations.length === 0) return;
    const target = destinations.find(d => d.id === focusDestinationId);
    const map = mapInstanceRef.current;
    if (target && map) {
      setActiveCategory('All');
      setSearchQuery('');
      setSelectedDest(target);
      map.setView([target.latitude, target.longitude], 14, { animate: true });
      const marker = markersRef.current[target.id];
      if (marker) marker.openPopup();
    }
    if (onClearFocus) onClearFocus();
  }, [focusDestinationId, destinations]);

  // Route Polyline Drawing
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (routePolylineRef.current) {
      routePolylineRef.current.remove();
      routePolylineRef.current = null;
    }

    if (selectedRouteIds.length < 2) {
      setTotalRouteDistance(0);
      return;
    }

    const routeDests = selectedRouteIds
      .map(id => destinations.find(d => d.id === id))
      .filter((d): d is Destination => Boolean(d));

    const latlngs: [number, number][] = routeDests.map(d => [d.latitude, d.longitude]);

    const polyline = L.polyline(latlngs, {
      color: '#0d9488',
      weight: 5,
      opacity: 0.85,
      dashArray: '8, 8',
    }).addTo(map);

    routePolylineRef.current = polyline;

    let distKm = 0;
    for (let i = 0; i < routeDests.length - 1; i++) {
      distKm += haversineDistance(
        routeDests[i].latitude, routeDests[i].longitude,
        routeDests[i + 1].latitude, routeDests[i + 1].longitude
      );
    }
    setTotalRouteDistance(Math.round(distKm * 10) / 10);

    map.fitBounds(polyline.getBounds(), { padding: [50, 50] });
  }, [selectedRouteIds, destinations]);

  const toggleRouteSelection = (dId: string) => {
    setSelectedRouteIds(prev =>
      prev.includes(dId) ? prev.filter(id => id !== dId) : [...prev, dId]
    );
  };

  const buildGoogleMapsRouteUrl = (): string | null => {
    const routeDests = selectedRouteIds
      .map(id => destinations.find(d => d.id === id))
      .filter((d): d is Destination => Boolean(d));
    if (routeDests.length < 2) return null;
    const origin = `${routeDests[0].latitude},${routeDests[0].longitude}`;
    const dest = `${routeDests[routeDests.length - 1].latitude},${routeDests[routeDests.length - 1].longitude}`;
    const waypoints = routeDests.slice(1, -1).map(d => `${d.latitude},${d.longitude}`).join('|');
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ''}`;
  };

  // User Geolocation
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setLocating(false);

        const map = mapInstanceRef.current;
        if (map) {
          if (userMarkerRef.current) {
            userMarkerRef.current.remove();
          }

          const userIcon = L.divIcon({
            html: `<div style="width: 18px; height: 18px; background: #3b82f6; border: 3px solid #ffffff; border-radius: 50%; box-shadow: 0 0 10px rgba(59,130,246,0.6);"></div>`,
            className: 'user-loc-marker',
            iconSize: [18, 18],
            iconAnchor: [9, 9]
          });

          userMarkerRef.current = L.marker([latitude, longitude], { icon: userIcon }).addTo(map);
          userMarkerRef.current.bindPopup("<b>Your Current Location</b>").openPopup();
          map.setView([latitude, longitude], 13);
        }
      },
      (err) => {
        setLocating(false);
        setError(`Location unavailable: ${err.message}`);
      }
    );
  };

  const categories = ['All', 'Religious', 'Nature', 'Heritage', 'Adventure', 'Culture'];
  const multiRouteUrl = buildGoogleMapsRouteUrl();

  return (
    <div className="relative w-full h-[calc(100vh-105px)] flex overflow-hidden">
      {/* MAP CANVAS CONTAINER */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Error Toast */}
      {error && (
        <div className="absolute top-28 left-4 z-30 max-w-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg flex items-center justify-between gap-2">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="font-bold">×</button>
        </div>
      )}

      {/* FLOATING TOP FILTER & SEARCH BAR OVER MAP */}
      <div className="absolute top-4 left-4 right-4 sm:right-auto sm:max-w-xl z-20 space-y-2 pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur-md p-1.5 rounded-2xl shadow-xl border border-slate-200/80 flex items-center gap-2">
          <Search size={18} className="text-slate-400 ml-2.5 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Nashik map (e.g. Trimbakeshwar, Sula)..."
            className="w-full py-1.5 px-2 text-xs sm:text-sm font-medium bg-transparent focus:outline-none text-slate-800 placeholder-slate-400"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="p-1 text-slate-400 hover:text-slate-600">
              <X size={16} />
            </button>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`py-1 px-3 rounded-full text-xs font-semibold backdrop-blur-md shadow-sm transition-all shrink-0 ${
                activeCategory === cat
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'bg-white/90 text-slate-700 hover:bg-white border border-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* FLOATING ACTION BUTTONS: LOCATE ME & ROUTE */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
        <button
          onClick={handleLocateMe}
          title="Find my location"
          disabled={locating}
          className="p-3 bg-white hover:bg-slate-50 text-slate-700 rounded-2xl shadow-lg border border-slate-200 transition-all flex items-center justify-center disabled:opacity-50"
        >
          <Crosshair size={20} className={locating ? 'animate-spin text-teal-600' : 'text-slate-700'} />
        </button>

        <button
          onClick={() => {
            if (selectedRouteIds.length === 0 && destinations.length >= 2) {
              setSelectedRouteIds([destinations[0].id, destinations[1].id]);
            } else {
              setSelectedRouteIds([]);
            }
          }}
          title="Toggle multi-stop route planner"
          className={`p-3 rounded-2xl shadow-lg border transition-all flex items-center justify-center ${
            selectedRouteIds.length > 0
              ? 'bg-teal-600 text-white border-teal-500'
              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
          }`}
        >
          <Route size={20} />
        </button>
      </div>

      {/* ROUTE PLANNER FLOATING BOTTOM PANEL */}
      {selectedRouteIds.length > 0 && (
        <div className="absolute bottom-6 left-4 right-4 sm:left-6 sm:max-w-md z-20 bg-slate-900/95 backdrop-blur-md text-white p-4 rounded-3xl shadow-2xl border border-slate-800 space-y-3 animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <Route size={16} className="text-teal-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Multi-Stop Route ({selectedRouteIds.length} spots)
              </span>
            </div>
            <button
              onClick={() => setSelectedRouteIds([])}
              className="text-slate-400 hover:text-white p-1"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Straight-line Route Distance:</span>
            <span className="text-base font-extrabold text-amber-400">{totalRouteDistance} km</span>
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {destinations.map(d => {
              const inRoute = selectedRouteIds.includes(d.id);
              return (
                <button
                  key={d.id}
                  onClick={() => toggleRouteSelection(d.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors flex items-center gap-1 ${
                    inRoute
                      ? 'bg-teal-600 text-white font-semibold'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                >
                  {inRoute && <Check size={12} />}
                  <span>{d.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          {multiRouteUrl && (
            <a
              href={multiRouteUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Navigation size={13} /> Open Multi-Stop Route in Google Maps
            </a>
          )}
        </div>
      )}

      {/* DESTINATION SIDE PANEL DRAWER */}
      {selectedDest && (
        <div className="absolute top-0 right-0 bottom-0 w-full sm:w-96 z-30 bg-white shadow-2xl border-l border-slate-200 overflow-y-auto flex flex-col justify-between animate-fade-in">
          <div>
            <div className="relative h-48 bg-slate-900">
              <img
                src={selectedDest.image_url || 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80'}
                alt={selectedDest.name}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setSelectedDest(null)}
                aria-label="Close destination panel"
                className="absolute top-3 right-3 p-1.5 rounded-full bg-slate-950/60 hover:bg-slate-950 text-white backdrop-blur-md"
              >
                <X size={18} />
              </button>
              <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-teal-500 text-white">
                {selectedDest.category}
              </span>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">{selectedDest.name}</h3>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                  <MapPin size={13} className="text-amber-600" />
                  <span>{selectedDest.address}</span>
                </p>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {selectedDest.description}
              </p>

              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">Hours</span>
                  <span className="font-semibold text-slate-800">{selectedDest.opening_hours}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Entry Fee</span>
                  <span className="font-semibold text-slate-800">{selectedDest.entry_fee}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Duration</span>
                  <span className="font-semibold text-slate-800">{selectedDest.estimated_visit_duration_mins} mins</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Best Time</span>
                  <span className="font-semibold text-slate-800">{selectedDest.best_time_to_visit}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleRouteSelection(selectedDest.id)}
                  className={`w-full py-2 px-3 text-xs font-semibold rounded-xl border transition-colors flex items-center justify-center gap-1.5 ${
                    selectedRouteIds.includes(selectedDest.id)
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-teal-50 border-teal-200 text-teal-700 hover:bg-teal-100'
                  }`}
                >
                  <Route size={14} />
                  <span>{selectedRouteIds.includes(selectedDest.id) ? 'Remove from Route' : 'Add to Multi-Stop Route'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${selectedDest.latitude},${selectedDest.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors"
            >
              <Navigation size={14} /> Open Navigation in Google Maps
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
