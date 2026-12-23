import React, { useState, useEffect } from 'react';
import {
  Shield, Upload, RefreshCw, MapPin,
  CheckCircle, AlertCircle, FileText, Trash2, Plus, Server, Activity, Pencil, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AdminStats, Destination, DestinationPayload } from '../types';
import {
  apiGetAdminDashboard, apiUploadDataset, apiRetrainModel,
  apiGetDestinations, apiDeleteDestination, apiCreateDestination, apiUpdateDestination
} from '../services/api';

const EMPTY_FORM: DestinationPayload = {
  id: '',
  name: '',
  category: 'Religious',
  subcategory: '',
  description: '',
  latitude: 19.9975,
  longitude: 73.7898,
  address: '',
  locality: '',
  opening_hours: '06:00 AM - 08:00 PM',
  entry_fee: 'Free',
  estimated_visit_duration_mins: 60,
  best_time_to_visit: 'Morning',
  accessibility_info: 'Partially accessible',
  official_website: '',
  image_url: '',
  tags: [],
  is_verified: true,
};

export const AdminDashboardPage: React.FC<{ setActiveTab: (t: string) => void }> = ({ setActiveTab: _setActiveTab }) => {
  const { user, login } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  // Create / Edit Destination Modal State
  const [destModalOpen, setDestModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<DestinationPayload>(EMPTY_FORM);
  const [tagsText, setTagsText] = useState('');
  const [savingDest, setSavingDest] = useState(false);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      apiGetAdminDashboard(),
      apiGetDestinations()
    ]).then(([s, d]) => {
      setStats(s);
      setDestinations(d);
    }).catch((err: any) => {
      setMsg({ type: 'error', text: err.message || 'Failed to load admin dashboard data.' });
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
      setMsg({ type: 'error', text: err.message || 'Admin login failed' });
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

  const openCreateModal = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setTagsText('');
    setDestModalOpen(true);
    setMsg(null);
  };

  const openEditModal = (d: Destination) => {
    setEditingId(d.id);
    setFormData({
      id: d.id,
      name: d.name,
      category: d.category,
      subcategory: d.subcategory || '',
      description: d.description,
      latitude: d.latitude,
      longitude: d.longitude,
      address: d.address,
      locality: d.locality,
      opening_hours: d.opening_hours,
      entry_fee: d.entry_fee,
      estimated_visit_duration_mins: d.estimated_visit_duration_mins,
      best_time_to_visit: d.best_time_to_visit,
      accessibility_info: d.accessibility_info,
      official_website: d.official_website || '',
      image_url: d.image_url || '',
      tags: d.tags || [],
      is_verified: d.is_verified,
    });
    setTagsText((d.tags || []).join(', '));
    setDestModalOpen(true);
    setMsg(null);
  };

  const handleSaveDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDest(true);
    setMsg(null);
    const parsedTags = tagsText.split(',').map(t => t.trim()).filter(Boolean);
    const payload: DestinationPayload = {
      ...formData,
      id: formData.id.trim().toLowerCase(),
      name: formData.name.trim(),
      latitude: Number(formData.latitude),
      longitude: Number(formData.longitude),
      estimated_visit_duration_mins: Number(formData.estimated_visit_duration_mins),
      tags: parsedTags,
      official_website: formData.official_website?.trim() || undefined,
      image_url: formData.image_url?.trim() || undefined,
      subcategory: formData.subcategory?.trim() || undefined,
    };

    try {
      if (editingId) {
        const { id: _ignored, ...updateBody } = payload;
        await apiUpdateDestination(editingId, updateBody);
        setMsg({ type: 'success', text: `Destination '${editingId}' updated successfully.` });
      } else {
        await apiCreateDestination(payload);
        setMsg({ type: 'success', text: `Destination '${payload.id}' created successfully.` });
      }
      setDestModalOpen(false);
      loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || 'Failed to save destination' });
    } finally {
      setSavingDest(false);
    }
  };

  const handleDeleteDest = async (id: string) => {
    if (!window.confirm(`Are you sure you want to remove destination '${id}'?`)) return;
    try {
      await apiDeleteDestination(id);
      setMsg({ type: 'success', text: `Destination '${id}' deleted successfully.` });
      loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || 'Failed to delete destination' });
    }
  };

  // If not logged in as Admin, show restricted barrier with clearly labeled local demo access
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl max-w-md w-full text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
            <Shield size={32} />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Administrator Portal</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Role-based authorization is enforced on the backend. Only verified Nashik tourism administrators can modify attractions, upload visitor counts, and trigger ML retraining.
          </p>

          {msg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {msg.text}
            </div>
          )}

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1">
            <span className="font-bold text-slate-700 block">Local Demo Administrator (Dev Only):</span>
            <div className="text-slate-600 font-mono">admin@stip-nashik.gov.in</div>
            <div className="text-slate-500 text-[11px]">Remove quick-login before any public deployment.</div>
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
          <div className={`p-4 rounded-2xl text-xs font-medium flex items-center justify-between gap-2 border ${
            msg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}>
            <span className="flex items-center gap-2">
              {msg.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
              <span>{msg.text}</span>
            </span>
            <button onClick={() => setMsg(null)} className="font-bold">×</button>
          </div>
        )}

        {/* METRICS CARDS */}
        {loading && !stats ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(n => <div key={n} className="h-24 rounded-2xl bg-slate-200 animate-pulse" />)}
          </div>
        ) : stats && (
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
                    <span className="text-slate-400 block text-[11px]">Source</span>
                    <span className="font-semibold text-teal-700">
                      {stats.model_status.data_source === 'UPLOADED_CSV_DATASET' ? 'Uploaded CSV' : 'Simulated Synthetic'}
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
              Upload footfall logs (max 5 MB, min 10 rows). Required columns: <code>destination_id, date, visitor_count</code>. Optional (auto-derived if omitted): <code>festival_flag, weather_condition, weekday</code>.
            </p>

            <form onSubmit={handleFileUpload} className="space-y-4 pt-2">
              <div className="border-2 border-dashed border-slate-200 hover:border-teal-500 rounded-2xl p-6 text-center cursor-pointer transition-colors">
                <input
                  type="file"
                  accept=".csv"
                  id="csv-upload"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) {
                      setSelectedFile(e.target.files[0]);
                      setMsg(null);
                    }
                  }}
                />
                <label htmlFor="csv-upload" className="cursor-pointer space-y-2 block">
                  <FileText size={32} className="mx-auto text-slate-400" />
                  <span className="text-xs font-semibold text-slate-700 block">
                    {selectedFile ? selectedFile.name : 'Click to select visitor count CSV file'}
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    {selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB` : 'Formats supported: .csv (max 5 MB)'}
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

        {/* MOST SELECTED DESTINATIONS */}
        {stats && (
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="text-base font-bold text-slate-900">Most Selected Destinations (Saved Itineraries)</h3>
            {stats.most_visited_destinations.length === 0 ? (
              <p className="text-xs text-slate-400">No saved itineraries yet. Destination popularity will appear automatically once users save trips.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {stats.most_visited_destinations.map(item => (
                  <div key={item.destination_id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <span className="font-semibold text-slate-800 truncate">{item.destination_name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 font-bold">{item.selection_count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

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
                  <span className="font-semibold text-emerald-400 truncate block mt-0.5" title={status}>{status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* DESTINATION MANAGEMENT TABLE */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MapPin size={18} className="text-teal-700" />
              <span>Destinations Management ({destinations.length})</span>
            </h3>
            <button
              onClick={openCreateModal}
              className="py-2 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors self-start sm:self-auto"
            >
              <Plus size={14} /> Add Destination
            </button>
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
                    <td className="py-3 px-3 flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(d)}
                        className="p-1.5 rounded-lg text-teal-600 hover:bg-teal-50 transition-colors"
                        title="Edit Destination"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => handleDeleteDest(d.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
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

      {/* CREATE / EDIT DESTINATION MODAL */}
      {destModalOpen && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setDestModalOpen(false); }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? `Edit Destination: ${editingId}` : 'Add New Nashik Destination'}
              </h3>
              <button onClick={() => setDestModalOpen(false)} className="p-1 rounded-full text-slate-400 hover:bg-slate-100">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveDestination} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Slug ID (lowercase, hyphens)</label>
                  <input
                    required
                    disabled={Boolean(editingId)}
                    value={formData.id}
                    onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                    placeholder="e.g. navshya-ganpati"
                    pattern="^[a-z0-9][a-z0-9_-]*$"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Destination Name</label>
                  <input
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Navshya Ganpati Temple"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {['Religious', 'Nature', 'Heritage', 'Adventure', 'Culture'].map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Locality</label>
                  <input
                    required
                    value={formData.locality}
                    onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                    placeholder="e.g. Gangapur Road"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    min={-90}
                    max={90}
                    value={formData.latitude}
                    onChange={(e) => setFormData({ ...formData, latitude: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    min={-180}
                    max={180}
                    value={formData.longitude}
                    onChange={(e) => setFormData({ ...formData, longitude: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Address</label>
                <input
                  required
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Description</label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Opening Hours</label>
                  <input
                    value={formData.opening_hours}
                    onChange={(e) => setFormData({ ...formData, opening_hours: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Entry Fee</label>
                  <input
                    value={formData.entry_fee}
                    onChange={(e) => setFormData({ ...formData, entry_fee: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Duration (mins)</label>
                  <input
                    type="number"
                    min={10}
                    max={720}
                    value={formData.estimated_visit_duration_mins}
                    onChange={(e) => setFormData({ ...formData, estimated_visit_duration_mins: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Image URL (optional)</label>
                  <input
                    value={formData.image_url || ''}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Tags (comma-separated)</label>
                  <input
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="Temple, River, Heritage"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDestModalOpen(false)}
                  className="py-2 px-4 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDest}
                  className="py-2 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold disabled:opacity-50"
                >
                  {savingDest ? 'Saving...' : (editingId ? 'Save Changes' : 'Create Destination')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
