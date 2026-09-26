import React, { useState, useEffect } from 'react';
import {
  Shield, Upload, RefreshCw, Database, Users, MapPin, Sparkles,
  CheckCircle, AlertCircle, FileText, Trash2, Plus, Server, Activity
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AdminStats, Destination } from '../types';
import {
  apiGetAdminDashboard, apiUploadDataset, apiRetrainModel,
  apiGetDestinations, apiDeleteDestination
} from '../services/api';

export const AdminDashboardPage: React.FC<{ setActiveTab: (t: string) => void }> = ({ setActiveTab }) => {
  const { user, login } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      apiGetAdminDashboard(),
      apiGetDestinations()
    ]).then(([s, d]) => {
      setStats(s);
      setDestinations(d);
    }).catch(err => {
      console.error(err);
    }).finally(() => {
      setLoading(false);
    });
  };

  useEffect(() => {
    if (user && user.role === 'admin') {
      loadData();
    } else {
      setLoading(false);
    }
  }, [user]);

  const handleAdminQuickLogin = async () => {
    try {
      await login('admin@stip-nashik.gov.in', 'Admin@Nashik2026');
    } catch (err: any) {
      alert(err.message || 'Login failed');
    }
  };

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    setMsg(null);
    try {
      const res = await apiUploadDataset(selectedFile);
      setMsg({ type: 'success', text: `Dataset uploaded! Model retrained on ${res.records_trained} records with R²: ${res.r2_score}` });
      setSelectedFile(null);
      loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || 'Dataset upload failed' });
    } finally {
      setUploading(false);
    }
  };

  const handleRetrain = async () => {
    setRetraining(true);
    setMsg(null);
    try {
      const res = await apiRetrainModel();
      setMsg({ type: 'success', text: `Model retrained successfully! R² Score: ${res.r2_score}, MAE: ${res.mae}` });
      loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || 'Retrain failed' });
    } finally {
      setRetraining(false);
    }
  };

  const handleDeleteDest = async (id: string) => {
    if (!window.confirm(`Are you sure you want to remove destination '${id}'?`)) return;
    try {
      await apiDeleteDestination(id);
      setDestinations(prev => prev.filter(d => d.id !== id));
      setMsg({ type: 'success', text: `Destination '${id}' deleted successfully.` });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || 'Failed to delete' });
    }
  };

  // If not logged in as Admin, show restricted barrier with quick demo login
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl max-w-md w-full text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
            <Shield size={32} />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Administrator Portal</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Role-based authorization is enforced. Only verified Nashik tourism administrators can modify attractions, upload visitor counts, and trigger ML retraining.
          </p>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1">
            <span className="font-bold text-slate-700 block">Default Demo Administrator:</span>
            <div className="text-slate-600 font-mono">admin@stip-nashik.gov.in</div>
            <div className="text-slate-600 font-mono">Password: Admin@Nashik2026</div>
          </div>

          <button
            onClick={handleAdminQuickLogin}
            className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-semibold text-xs shadow-md transition-colors flex items-center justify-center gap-2"
          >
            <Shield size={16} /> Sign In with Demo Admin Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
              <Shield size={14} className="text-amber-600" /> STIP Administrator Control Panel
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
              Tourism Administration & ML Hub
            </h1>
            <p className="text-xs text-slate-500">
              Logged in as <strong className="text-slate-800">{user.email}</strong> • Role: Administrator
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRetrain}
              disabled={retraining}
              className="py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-50"
            >
              <RefreshCw size={14} className={retraining ? 'animate-spin' : ''} />
              <span>{retraining ? 'Retraining ML...' : 'Retrain Crowd Model'}</span>
            </button>
          </div>
        </div>

        {/* Status Notification Message */}
        {msg && (
          <div className={`p-4 rounded-2xl text-xs font-medium flex items-center gap-2 border ${
            msg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}>
            {msg.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
            <span>{msg.text}</span>
          </div>
        )}

        {/* METRICS CARDS */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-400 font-medium">Registered Users</span>
              <p className="text-3xl font-extrabold text-slate-900">{stats.total_users}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-400 font-medium">Destinations in DB</span>
              <p className="text-3xl font-extrabold text-teal-700">{stats.total_destinations}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-400 font-medium">Hotels & Eateries</span>
              <p className="text-3xl font-extrabold text-amber-600">{stats.total_businesses}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-400 font-medium">Saved Itineraries</span>
              <p className="text-3xl font-extrabold text-indigo-700">{stats.total_itineraries}</p>
            </div>
          </div>
        )}

        {/* ML MODEL STATUS & CSV DATASET UPLOAD */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* ML Performance & Pipeline */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Activity size={18} className="text-teal-700" />
              <span>Scikit-Learn Crowd Model Performance</span>
            </h3>

            {stats?.model_status && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                  <div>
                    <span className="text-slate-400 block text-[11px]">R² Accuracy Score</span>
                    <span className="text-lg font-bold text-emerald-700 font-mono">
                      {(stats.model_status.r2_score * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Mean Absolute Error</span>
                    <span className="text-lg font-bold text-slate-800 font-mono">
                      ±{stats.model_status.mae} visitors
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Training Set Size</span>
                    <span className="font-semibold text-slate-800">
                      {stats.model_status.records_trained} samples
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Status</span>
                    <span className="font-semibold text-teal-700">
                      {stats.model_status.status}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="font-bold text-slate-700 block mb-1 text-[11px]">Top Predictive Feature Weights:</span>
                  <div className="space-y-1.5">
                    {Object.entries(stats.model_status.top_features).slice(0, 5).map(([feat, weight]) => (
                      <div key={feat} className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-600 font-mono truncate max-w-[200px]">{feat}</span>
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-teal-600 rounded-full" style={{ width: `${Math.min(100, weight * 100 * 2.5)}%` }} />
                          </div>
                          <span className="font-mono text-slate-700">{weight}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* CSV Upload & Retrain Pipeline */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Upload size={18} className="text-amber-600" />
              <span>Upload Visitor-Count CSV for Retraining</span>
            </h3>

            <p className="text-xs text-slate-500 leading-relaxed">
              Upload authenticated footfall logs from tourism sensors, temple trusts, or manual gate counters.
              Supported CSV headers: <code>destination_id, date, visitor_count, weekday, festival_flag, weather_condition</code>.
            </p>

            <form onSubmit={handleFileUpload} className="space-y-4 pt-2">
              <div className="border-2 border-dashed border-slate-200 hover:border-teal-500 rounded-2xl p-6 text-center cursor-pointer transition-colors">
                <input
                  type="file"
                  accept=".csv"
                  id="csv-upload"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.value && e.target.files?.[0]) {
                      setSelectedFile(e.target.files[0]);
                    }
                  }}
                />
                <label htmlFor="csv-upload" className="cursor-pointer space-y-2 block">
                  <FileText size={32} className="mx-auto text-slate-400" />
                  <span className="text-xs font-semibold text-slate-700 block">
                    {selectedFile ? selectedFile.name : 'Click to select visitor count CSV file'}
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    {selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB` : 'Formats supported: .csv'}
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={!selectedFile || uploading}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Upload size={14} />
                <span>{uploading ? 'Processing & Retraining...' : 'Upload & Train Model'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* SYSTEM STATUS MONITOR */}
        {stats?.system_health && (
          <div className="bg-slate-900 text-white p-6 rounded-3xl border border-slate-800 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Server size={14} className="text-teal-400" />
              <span>System & Integration Telemetry</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              {Object.entries(stats.system_health).map(([svc, status]) => (
                <div key={svc} className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">{svc}</span>
                  <span className="font-semibold text-emerald-400 truncate block mt-0.5">{status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* DESTINATION MANAGEMENT TABLE */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MapPin size={18} className="text-teal-700" />
              <span>Destinations Management ({destinations.length})</span>
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Locality</th>
                  <th className="py-2.5 px-3">Coordinates</th>
                  <th className="py-2.5 px-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {destinations.map(d => (
                  <tr key={d.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-3 font-semibold text-slate-900">{d.name}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-medium text-slate-700 text-[10px]">
                        {d.category}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-500">{d.locality}</td>
                    <td className="py-3 px-3 font-mono text-slate-500 text-[11px]">{d.latitude}, {d.longitude}</td>
                    <td className="py-3 px-3">
                      <button
                        onClick={() => handleDeleteDest(d.id)}
                        className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                        title="Delete Destination"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
