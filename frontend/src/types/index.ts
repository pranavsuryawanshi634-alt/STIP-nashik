export interface Destination {
  id: string;
  name: string;
  category: string;
  subcategory?: string;
  description: string;
  latitude: number;
  longitude: number;
  address: string;
  locality: string;
  opening_hours: string;
  entry_fee: string;
  estimated_visit_duration_mins: number;
  best_time_to_visit: string;
  accessibility_info: string;
  official_website?: string;
  image_url?: string;
  tags: string[];
  is_verified: boolean;
  is_favorite?: boolean;
}

export interface Business {
  id: string;
  name: string;
  type: 'Hotel' | 'Restaurant' | 'Cafe' | 'Street Food';
  category: string;
  cuisine?: string;
  price_range: string;
  area: string;
  address: string;
  latitude: number;
  longitude: number;
  contact_phone?: string;
  website?: string;
  rating: number;
  image_url?: string;
  description?: string;
  is_verified: boolean;
  distance_km?: number;
}

export interface ItineraryRequest {
  starting_location: string;
  travel_date: string;
  num_days: number;
  total_budget: number;
  num_travelers: number;
  interests: string[];
  preferred_travel_mode: string;
  pace: string;
}

export interface ItineraryItem {
  id?: number;
  day_number: number;
  sequence_order: number;
  destination_id?: string;
  destination_name?: string;
  destination_image?: string;
  destination_category?: string;
  time_slot: string;
  activity_title: string;
  duration_mins: number;
  travel_time_mins: number;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

export interface Itinerary {
  id?: number;
  user_id?: number;
  title: string;
  starting_location: string;
  start_date: string;
  num_days: number;
  total_budget: number;
  num_travelers: number;
  travel_mode: string;
  pace: string;
  interests: string[];
  budget_breakdown: Record<string, number>;
  local_tips: string[];
  generated_by: string;
  created_at?: string;
  items: ItineraryItem[];
}

export interface CrowdPrediction {
  destination_id: string;
  destination_name: string;
  target_date: string;
  weekday: string;
  crowd_category: 'LOW' | 'MEDIUM' | 'HIGH';
  crowd_score: number;
  confidence: number;
  recommended_time: string;
  factors: {
    is_weekend: boolean;
    is_festival: boolean;
    festival_name: string;
    weather_influence: string;
    season: string;
    estimated_visitors: number;
  };
  disclaimer: string;
  data_source: string;
}

export interface CrowdTrend {
  date: string;
  weekday: string;
  crowd_category: string;
  crowd_score: number;
  predicted_visitors: number;
}

export interface CrowdDestinationStatus {
  destination_id: string;
  destination_name: string;
  category: string;
  crowd_category: 'LOW' | 'MEDIUM' | 'HIGH';
  crowd_score: number;
  recommended_time: string;
}

export interface WeatherInfo {
  city: string;
  temperature_c: number;
  condition: string;
  humidity_percent: number;
  wind_speed_kmh: number;
  description: string;
  source: string;
  is_live: boolean;
  note: string;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'user' | 'admin';
  created_at: string;
  preferences?: Record<string, any>;
}

export interface AuthState {
  user: User | null;
  token: string | null;
}

export interface CrowdModelMetrics {
  records_trained: number;
  mae: number;
  r2_score: number;
  top_features: Record<string, number>;
  status: string;
  last_trained_at: string;
  model_type?: string;
  data_source?: string;
}

export interface DestinationPayload {
  id: string;
  name: string;
  category: string;
  subcategory?: string;
  description: string;
  latitude: number;
  longitude: number;
  address: string;
  locality: string;
  opening_hours: string;
  entry_fee: string;
  estimated_visit_duration_mins: number;
  best_time_to_visit: string;
  accessibility_info: string;
  official_website?: string;
  image_url?: string;
  tags: string[];
  is_verified: boolean;
}

export interface PlannerPreset {
  num_days?: number;
  total_budget?: number;
  num_travelers?: number;
  interests?: string[];
  pace?: string;
}

export interface AdminStats {
  total_users: number;
  total_destinations: number;
  total_businesses: number;
  total_itineraries: number;
  most_visited_destinations: Array<{
    destination_id: string;
    destination_name: string;
    selection_count: number;
  }>;
  model_status: CrowdModelMetrics;
  system_health: Record<string, string>;
}
