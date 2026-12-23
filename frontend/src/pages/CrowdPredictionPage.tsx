import React, { useState, useEffect } from 'react';
import {
  Users, Calendar, Clock, AlertTriangle, TrendingUp, BarChart3,
  ShieldAlert, Sparkles, RefreshCw, CheckCircle, Info
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import { Destination, CrowdPrediction, CrowdTrend, CrowdDestinationStatus, CrowdModelMetrics } from '../types';
import {
  apiGetDestinations, apiPredictCrowd, apiGetCrowdTrends, apiGetCrowdDestinations, apiGetCrowdMetrics
} from '../services/api';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export const CrowdPredictionPage: React.FC<{ setActiveTab: (t: string) => void }> = ({ setActiveTab }) => {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [selectedDestId, setSelectedDestId] = useState('trimbakeshwar');
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [weatherCondition, setWeatherCondition] = useState('Pleasant');

  const [prediction, setPrediction] = useState<CrowdPrediction | null>(null);
  const [trends, setTrends] = useState<CrowdTrend[]>([]);
  const [allStatuses, setAllStatuses] = useState<CrowdDestinationStatus[]>([]);
  const [metrics, setMetrics] = useState<CrowdModelMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch initial destinations list & live ML metrics
  useEffect(() => {
    apiGetDestinations().then(dests => {
      setDestinations(dests);
      if (dests.length > 0 && !selectedDestId) {
        setSelectedDestId(dests[0].id);
      }
    }).catch((err: any) => setError(err.message || 'Failed to load destinations'));

    apiGetCrowdMetrics().then(setMetrics).catch(() => null);
  }, []);

  // Fetch prediction and trends whenever destId, date or weather changes
  const runPrediction = () => {
    if (!selectedDestId) return;
    setLoading(true);
    setError(null);
    Promise.all([
      apiPredictCrowd(selectedDestId, targetDate, weatherCondition),
      apiGetCrowdTrends(selectedDestId, targetDate, 7, weatherCondition),
      apiGetCrowdDestinations(targetDate)
    ]).then(([pred, trendData, statuses]) => {
      setPrediction(pred);
      setTrends(trendData);
      setAllStatuses(statuses);
    }).catch((err: any) => {
      setError(err.message || 'Failed to load crowd forecast. Please verify the backend is running.');
    }).finally(() => {
      setLoading(false);
    });
  };

  useEffect(() => {
    runPrediction();
  }, [selectedDestId, targetDate, weatherCondition]);

  // Line Chart Data for 7-Day Trend
  const lineChartData = {
    labels: trends.map(t => `${t.weekday} (${t.date.slice(5)})`),
    datasets: [
      {
        label: 'Predicted Crowd Score (0 - 100)',
        data: trends.map(t => t.crowd_score),
        borderColor: '#0d9488',
        backgroundColor: 'rgba(13, 148, 136, 0.1)',
        fill: true,
        tension: 0.35,
        pointBackgroundColor: trends.map(t =>
          t.crowd_category === 'HIGH' ? '#f43f5e' : (t.crowd_category === 'MEDIUM' ? '#f59e0b' : '#10b981')
        ),
        pointRadius: 6,
        pointHoverRadius: 8,
      }
    ]
  };

  // Bar Chart Data for Destination Comparison
  const barChartData = {
    labels: allStatuses.slice(0, 8).map(s => s.destination_name.split(' ')[0]),
    datasets: [
      {
        label: 'Crowd Score on Selected Date',
        data: allStatuses.slice(0, 8).map(s => s.crowd_score),
        backgroundColor: allStatuses.slice(0, 8).map(s =>
          s.crowd_category === 'HIGH' ? '#f43f5e' : (s.crowd_category === 'MEDIUM' ? '#f59e0b' : '#10b981')
        ),
        borderRadius: 8,
      }
    ]
  };

  const getCategoryTheme = (cat: string) => {
    if (cat === 'HIGH') {
      return {
        bg: 'bg-rose-50 border-rose-200 text-rose-900',
        badge: 'bg-rose-500 text-white',
        dialColor: 'text-rose-600',
        label: 'HIGH RUSH EXPECTED'
      };
    } else if (cat === 'MEDIUM') {
      return {
        bg: 'bg-amber-50 border-amber-200 text-amber-900',
        badge: 'bg-amber-500 text-white',
        dialColor: 'text-amber-600',
        label: 'MODERATE CROWD FLOW'
      };
    } else {
      return {
        bg: 'bg-emerald-50 border-emerald-200 text-emerald-900',
        badge: 'bg-emerald-500 text-white',
        dialColor: 'text-emerald-600',
        label: 'LOW CROWD / PEACEFUL'
      };
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 uppercase tracking-widest bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
            <TrendingUp size={14} /> Machine Learning Crowd Intelligence
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            AI Crowd Prediction Dashboard
          </h1>
          <p className="text-sm text-slate-500 max-w-2xl">
            Forecast tourist rush at Trimbakeshwar, Panchavati, Sula Vineyards, and other Nashik landmarks before stepping out. Trained on calendar festivals, weekend rushes, and seasonal monsoon flow.
          </p>
        </div>

        {/* TOP CONTROLS CARD */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Select Destination
            </label>
            <select
              value={selectedDestId}
              onChange={(e) => setSelectedDestId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:border-teal-600"
            >
              {destinations.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.locality})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Target Visit Date
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Forecast Weather
            </label>
            <select
              value={weatherCondition}
              onChange={(e) => setWeatherCondition(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:border-teal-600"
            >
              <option value="Pleasant">Pleasant / Mild</option>
              <option value="Sunny">Sunny</option>
              <option value="Cloudy">Cloudy</option>
              <option value="Rainy">Monsoon Rains</option>
              <option value="Hot">Warm / Summer</option>
            </select>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between gap-2">
            <span>{error}</span>
            <button onClick={runPrediction} className="font-bold underline shrink-0">Retry</button>
          </div>
        )}

        {/* Loading indicator when refreshing */}
        {loading && !prediction && (
          <div className="h-64 rounded-3xl bg-slate-200 animate-pulse" />
        )}

        {/* PREDICTION RESULT CARD */}
        {prediction && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Score & Recommendation Card */}
            <div className={`p-6 sm:p-8 rounded-3xl border shadow-sm space-y-6 ${getCategoryTheme(prediction.crowd_category).bg}`}>
              <div className="flex items-center justify-between">
                <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-sm ${getCategoryTheme(prediction.crowd_category).badge}`}>
                  {prediction.crowd_category} CROWD
                </span>
                <span className="text-xs font-semibold text-slate-600">
                  {prediction.weekday}, {prediction.target_date}
                </span>
              </div>

              <div>
                <h3 className="text-2xl font-extrabold text-slate-900">
                  {prediction.destination_name}
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Crowd Forecast for selected parameters
                </p>
              </div>

              {/* Large Score Dial Display */}
              <div className="flex items-baseline gap-2">
                <span className={`text-6xl font-black ${getCategoryTheme(prediction.crowd_category).dialColor}`}>
                  {prediction.crowd_score}
                </span>
                <span className="text-xl font-bold text-slate-400">/ 100</span>
                <span className="text-xs font-medium text-slate-500 ml-2">Estimated Crowd Index</span>
              </div>

              {/* Recommended Visiting Window */}
              <div className="p-4 rounded-2xl bg-white/90 border border-slate-200/80 shadow-sm space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Clock size={13} className="text-teal-600" /> Recommended Visiting Window
                </span>
                <p className="text-sm font-bold text-slate-900">
                  {prediction.recommended_time}
                </p>
              </div>

              {/* Contributing Features Breakdown */}
              <div className="space-y-2 pt-2 border-t border-slate-200/60 text-xs">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Model Factor Influence:
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white/80 p-2 rounded-xl border border-slate-200/60">
                    <span className="text-slate-400 block text-[10px]">Season</span>
                    <span className="font-semibold text-slate-800">{prediction.factors.season}</span>
                  </div>
                  <div className="bg-white/80 p-2 rounded-xl border border-slate-200/60">
                    <span className="text-slate-400 block text-[10px]">Festival / Event</span>
                    <span className="font-semibold text-slate-800">{prediction.factors.festival_name}</span>
                  </div>
                  <div className="bg-white/80 p-2 rounded-xl border border-slate-200/60">
                    <span className="text-slate-400 block text-[10px]">Weekend Spike</span>
                    <span className="font-semibold text-slate-800">{prediction.factors.is_weekend ? 'Yes (Weekend)' : 'No (Weekday)'}</span>
                  </div>
                  <div className="bg-white/80 p-2 rounded-xl border border-slate-200/60">
                    <span className="text-slate-400 block text-[10px]">Est. Footfall</span>
                    <span className="font-semibold text-slate-800">{prediction.factors.estimated_visitors.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 7-Day Trend Chart Card */}
            <div className="lg:col-span-2 bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <TrendingUp size={18} className="text-teal-700" />
                    <span>7-Day Crowd Forecast Trend</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Projected score variance across the upcoming week for {prediction.destination_name}
                  </p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                  Daily Forecast
                </span>
              </div>

              <div className="h-64 sm:h-72 w-full pt-4">
                <Line
                  data={lineChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                      y: {
                        min: 0,
                        max: 100,
                        title: { display: true, text: 'Crowd Index (0 - 100)', font: { size: 11 } }
                      }
                    },
                    plugins: {
                      legend: { display: false }
                    }
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100">
                <span>Green: Peaceful (0-37)</span>
                <span>Amber: Moderate (38-67)</span>
                <span>Red: High Rush (68-100)</span>
              </div>
            </div>
          </div>
        )}

        {/* COMPARISON BAR CHART & MODEL METRICS ROW */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Destination Comparison Bar Chart */}
          <div className="lg:col-span-2 bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <BarChart3 size={18} className="text-teal-700" />
                  <span>Destinations Crowd Comparison</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Relative crowd levels on {targetDate} across major Nashik spots
                </p>
              </div>
            </div>

            <div className="h-64 w-full pt-2">
              <Bar
                data={barChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                    y: { min: 0, max: 100 }
                  },
                  plugins: {
                    legend: { display: false }
                  }
                }}
              />
            </div>
          </div>

          {/* Model Metrics & Architecture Summary Card */}
          <div className="bg-slate-900 text-white p-6 rounded-3xl border border-slate-800 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-400 flex items-center gap-1.5">
                <Sparkles size={14} /> ML Model Architecture
              </span>
              <h4 className="text-base font-bold text-white">Random Forest Regressor</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Trained on calendar events, festival spikes (Mahashivratri, Ram Navami, Shravan), and Nashik seasonal weather patterns.
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400">R² Score (Synthetic)</span>
                <span className="font-mono font-bold text-emerald-400">
                  {metrics ? `${metrics.r2_score.toFixed(4)} (${(metrics.r2_score * 100).toFixed(1)}%)` : 'Loading...'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400">Training Samples</span>
                <span className="font-mono font-bold text-slate-200">
                  {metrics ? `${metrics.records_trained.toLocaleString()} Records` : 'Loading...'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400">Mean Abs. Error</span>
                <span className="font-mono font-bold text-slate-200">
                  {metrics ? `±${metrics.mae.toLocaleString()} visitors` : '—'}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-400">Dataset Source</span>
                <span className="text-amber-400 font-semibold text-right">
                  {metrics?.data_source === 'UPLOADED_CSV_DATASET' ? 'Admin CSV Upload' : 'Simulated Historical'}
                </span>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('admin')}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300 border border-slate-700 transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Manage & Retrain Dataset</span>
            </button>
          </div>
        </div>

        {/* PROMINENT MANDATORY DISCLAIMER BOX */}
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 border border-amber-200/90 text-amber-900 flex items-start gap-3">
          <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <strong className="block font-bold text-amber-950 uppercase tracking-wide">
              DEMO ESTIMATE – Based on simulated historical patterns, not live visitor counts.
            </strong>
            <p className="text-amber-900/90 leading-relaxed">
              Predictions are synthesized using calendar heuristics, religious festival models, weekend multipliers, and seasonal factors. Live CCTV integration or physical turnstile telemetry can be plugged into the modular STIP API backend in future phases.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
