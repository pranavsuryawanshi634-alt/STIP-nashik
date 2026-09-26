import {
  Destination, Business, ItineraryRequest, Itinerary,
  CrowdPrediction, CrowdTrend, CrowdDestinationStatus,
  WeatherInfo, User, AdminStats
} from '../types';

const API_BASE = '/api';

export const getAuthToken = (): string | null => {
  return localStorage.getItem('stip_token');
};

export const setAuthToken = (token: string | null) => {
  if (token) {
    localStorage.setItem('stip_token', token);
  } else {
    localStorage.removeItem('stip_token');
  }
};

const getHeaders = (extraHeaders: Record<string, string> = {}) => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

// --- AUTH SERVICES ---
export const apiLogin = async (email: string, password: string): Promise<{ access_token: string; user: User }> => {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Login failed' }));
    throw new Error(err.detail || 'Login failed');
  }
  return res.json();
};

export const apiRegister = async (email: string, password: string, full_name: string): Promise<{ access_token: string; user: User }> => {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, full_name }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Registration failed' }));
    throw new Error(err.detail || 'Registration failed');
  }
  return res.json();
};

export const apiGetMe = async (): Promise<User> => {
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: getHeaders(),
  });
  if (!res.ok) {
    throw new Error('Unauthorized');
  }
  return res.json();
};

// --- DESTINATIONS ---
export const apiGetDestinations = async (category?: string, search?: string, locality?: string): Promise<Destination[]> => {
  const params = new URLSearchParams();
  if (category && category !== 'All') params.append('category', category);
  if (search) params.append('search', search);
  if (locality) params.append('locality', locality);

  const res = await fetch(`${API_BASE}/destinations?${params.toString()}`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch destinations');
  return res.json();
};

export const apiGetDestinationById = async (id: string): Promise<Destination> => {
  const res = await fetch(`${API_BASE}/destinations/${id}`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error(`Destination ${id} not found`);
  return res.json();
};

export const apiToggleFavorite = async (id: string): Promise<{ status: string; is_favorite: boolean }> => {
  const res = await fetch(`${API_BASE}/destinations/${id}/favorite`, {
    method: 'POST',
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Failed to toggle favorite');
  return res.json();
};

export const apiGetUserFavorites = async (): Promise<Destination[]> => {
  const res = await fetch(`${API_BASE}/destinations/user/favorites`, {
    headers: getHeaders(),
  });
  if (!res.ok) return [];
  return res.json();
};

// --- ITINERARIES ---
export const apiGenerateItinerary = async (data: ItineraryRequest): Promise<Itinerary> => {
  const res = await fetch(`${API_BASE}/itineraries/generate`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to generate itinerary');
  return res.json();
};

export const apiSaveItinerary = async (itinerary: Itinerary): Promise<Itinerary> => {
  const res = await fetch(`${API_BASE}/itineraries/save`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(itinerary),
  });
  if (!res.ok) throw new Error('Failed to save itinerary');
  return res.json();
};

export const apiGetUserItineraries = async (): Promise<Itinerary[]> => {
  const res = await fetch(`${API_BASE}/itineraries`, {
    headers: getHeaders(),
  });
  if (!res.ok) return [];
  return res.json();
};

export const apiGetItineraryById = async (id: number): Promise<Itinerary> => {
  const res = await fetch(`${API_BASE}/itineraries/${id}`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch itinerary');
  return res.json();
};

export const apiDeleteItinerary = async (id: number): Promise<void> => {
  const res = await fetch(`${API_BASE}/itineraries/${id}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete itinerary');
};

// --- CROWD PREDICTION ---
export const apiPredictCrowd = async (destination_id: string, target_date: string, weather_condition: string = 'Pleasant'): Promise<CrowdPrediction> => {
  const res = await fetch(`${API_BASE}/crowd/predict`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ destination_id, target_date, weather_condition }),
  });
  if (!res.ok) throw new Error('Failed to predict crowd');
  return res.json();
};

export const apiGetCrowdTrends = async (destination_id: string, start_date?: string, days: number = 7): Promise<CrowdTrend[]> => {
  const params = new URLSearchParams({ destination_id, days: days.toString() });
  if (start_date) params.append('start_date', start_date);

  const res = await fetch(`${API_BASE}/crowd/trends?${params.toString()}`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch crowd trends');
  return res.json();
};

export const apiGetCrowdDestinations = async (date?: string): Promise<CrowdDestinationStatus[]> => {
  const params = new URLSearchParams();
  if (date) params.append('date', date);

  const res = await fetch(`${API_BASE}/crowd/destinations?${params.toString()}`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch destinations crowd');
  return res.json();
};

// --- HOTELS & RESTAURANTS ---
export const apiGetBusinesses = async (
  type?: string,
  area?: string,
  price_range?: string,
  destination_id?: string,
  search?: string
): Promise<Business[]> => {
  const params = new URLSearchParams();
  if (type && type !== 'All') params.append('type', type);
  if (area && area !== 'All') params.append('area', area);
  if (price_range && price_range !== 'All') params.append('price_range', price_range);
  if (destination_id) params.append('destination_id', destination_id);
  if (search) params.append('search', search);

  const res = await fetch(`${API_BASE}/businesses?${params.toString()}`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch businesses');
  return res.json();
};

// --- CHATBOT ---
export const apiSendChatMessage = async (message: string, history: Array<{ role: string; content: string }>) => {
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ message, history }),
  });
  if (!res.ok) throw new Error('Failed to communicate with travel assistant');
  return res.json();
};

// --- WEATHER ---
export const apiGetCurrentWeather = async (): Promise<WeatherInfo> => {
  const res = await fetch(`${API_BASE}/weather/current`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch weather');
  return res.json();
};

// --- ADMIN ---
export const apiGetAdminDashboard = async (): Promise<AdminStats> => {
  const res = await fetch(`${API_BASE}/admin/dashboard`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Failed to load admin dashboard');
  return res.json();
};

export const apiUploadDataset = async (file: File): Promise<any> => {
  const formData = new FormData();
  formData.append('file', file);

  const token = getAuthToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/admin/datasets/upload`, {
    method: 'POST',
    headers,
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Upload failed' }));
    throw new Error(err.detail || 'Failed to upload dataset');
  }
  return res.json();
};

export const apiRetrainModel = async (): Promise<any> => {
  const res = await fetch(`${API_BASE}/admin/datasets/retrain`, {
    method: 'POST',
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Retrain failed');
  return res.json();
};

export const apiDeleteDestination = async (id: string): Promise<void> => {
  const res = await fetch(`${API_BASE}/admin/destinations/${id}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete destination');
};
