import os
import json
import joblib
import pandas as pd
from datetime import datetime, timedelta, timezone
from typing import Dict, Any, List
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "data")
CSV_PATH = os.path.join(DATA_DIR, "sample_visitor_data.csv")
MODEL_PATH = os.path.join(os.path.dirname(__file__), "model.joblib")
METRICS_PATH = os.path.join(os.path.dirname(__file__), "metrics.json")
DESTINATIONS_PATH = os.path.join(DATA_DIR, "destinations.json")

# Sample festival dates (month, day) for calendar check — approximate annual reference
FESTIVAL_CALENDAR = {
    (1, 14): "Makar Sankranti",
    (1, 26): "Republic Day",
    (2, 26): "Mahashivratri",
    (3, 14): "Holi",
    (3, 30): "Gudi Padwa",
    (4, 6): "Ram Navami",
    (4, 12): "Hanuman Jayanti",
    (5, 1): "Maharashtra Day",
    (8, 15): "Independence Day",
    (8, 27): "Ganesh Chaturthi",
    (10, 2): "Gandhi Jayanti",
    (10, 20): "Dussehra",
    (11, 1): "Diwali Lakshmi Pujan",
    (11, 2): "Diwali Padwa / Bhau Beej",
    (12, 25): "Christmas",
    (12, 31): "New Year Eve"
}

WEATHER_ENCODING = {
    "Pleasant": 0,
    "Sunny": 1,
    "Cloudy": 2,
    "Rainy": 3,
    "Hot": 4
}

REQUIRED_CSV_COLUMNS = {"destination_id", "date", "visitor_count"}

class CrowdPredictionModel:
    def __init__(self):
        self.model = None
        self.destination_ids: List[str] = []
        self.dest_to_name: Dict[str, str] = {}
        self.dest_to_category: Dict[str, str] = {}
        self.dest_ref_peaks: Dict[str, int] = {}
        self.feature_columns: List[str] = []
        self.metrics: Dict[str, Any] = {}
        self.load_destinations()
        self.load_or_train()

    def _compute_ref_peak(self, dest_id: str, category: str) -> int:
        if "trimbak" in dest_id:
            return 35000
        if category == "Religious":
            return 18000
        if category == "Nature":
            return 10000
        if "sula" in dest_id:
            return 12000
        if category == "Adventure":
            return 6000
        return 5000

    def load_destinations(self):
        if os.path.exists(DESTINATIONS_PATH):
            with open(DESTINATIONS_PATH, "r", encoding="utf-8") as f:
                dests = json.load(f)
                self.destination_ids = [d["id"] for d in dests]
                self.dest_to_name = {d["id"]: d["name"] for d in dests}
                self.dest_to_category = {d["id"]: d.get("category", "General") for d in dests}
                self.dest_ref_peaks = {
                    d["id"]: self._compute_ref_peak(d["id"], d.get("category", ""))
                    for d in dests
                }

    def sync_destinations_from_db(self, db_destinations: List[Any]):
        if not db_destinations:
            return
        self.destination_ids = [d.id for d in db_destinations]
        self.dest_to_name = {d.id: d.name for d in db_destinations}
        self.dest_to_category = {d.id: d.category for d in db_destinations}
        self.dest_ref_peaks = {
            d.id: self._compute_ref_peak(d.id, d.category)
            for d in db_destinations
        }

    def _normalize_dataframe(self, df: pd.DataFrame) -> pd.DataFrame:
        df = df.copy()
        df.columns = [str(c).strip() for c in df.columns]
        missing = REQUIRED_CSV_COLUMNS - set(df.columns)
        if missing:
            raise ValueError(f"Missing required CSV columns: {', '.join(sorted(missing))}")

        df["destination_id"] = df["destination_id"].astype(str).str.strip()
        parsed_dates = pd.to_datetime(df["date"], errors="coerce")
        if parsed_dates.isna().any():
            bad_rows = int(parsed_dates.isna().sum())
            raise ValueError(f"Found {bad_rows} row(s) with invalid date format. Use YYYY-MM-DD.")

        if "day_of_week" not in df.columns:
            df["day_of_week"] = parsed_dates.dt.dayofweek
        if "month" not in df.columns:
            df["month"] = parsed_dates.dt.month
        if "is_weekend" not in df.columns:
            df["is_weekend"] = parsed_dates.dt.dayofweek.isin([5, 6]).astype(int)
        if "festival_flag" not in df.columns:
            df["festival_flag"] = 0
        else:
            df["festival_flag"] = pd.to_numeric(df["festival_flag"], errors="coerce").fillna(0).astype(int)
        if "is_holiday" not in df.columns:
            df["is_holiday"] = ((df["is_weekend"].astype(int) == 1) | (df["festival_flag"].astype(int) == 1)).astype(int)
        if "weather_condition" not in df.columns:
            df["weather_condition"] = "Pleasant"
        else:
            df["weather_condition"] = df["weather_condition"].fillna("Pleasant").astype(str).str.strip()

        df["visitor_count"] = pd.to_numeric(df["visitor_count"], errors="coerce")
        if df["visitor_count"].isna().any():
            raise ValueError("Column 'visitor_count' contains non-numeric values.")
        if (df["visitor_count"] < 0).any():
            raise ValueError("Column 'visitor_count' cannot contain negative numbers.")

        return df

    def prepare_features(self, df: pd.DataFrame, feature_columns: List[str] | None = None) -> pd.DataFrame:
        X = pd.DataFrame(index=df.index)
        X["day_of_week"] = pd.to_numeric(df["day_of_week"], errors="coerce").fillna(0).astype(int)
        X["month"] = pd.to_numeric(df["month"], errors="coerce").fillna(1).astype(int)
        X["is_weekend"] = pd.to_numeric(df["is_weekend"], errors="coerce").fillna(0).astype(int)
        X["is_holiday"] = pd.to_numeric(df["is_holiday"], errors="coerce").fillna(0).astype(int)
        X["festival_flag"] = pd.to_numeric(df["festival_flag"], errors="coerce").fillna(0).astype(int)
        X["weather_code"] = df["weather_condition"].map(WEATHER_ENCODING).fillna(0).astype(int)

        if feature_columns:
            for col in feature_columns:
                if col.startswith("dest_"):
                    d_id = col[len("dest_"):]
                    X[col] = (df["destination_id"] == d_id).astype(int)
            # Align exact column order expected by model
            return X.reindex(columns=feature_columns, fill_value=0)

        for d_id in self.destination_ids:
            X[f"dest_{d_id}"] = (df["destination_id"] == d_id).astype(int)

        return X

    def train(self, csv_filepath: str = CSV_PATH) -> Dict[str, Any]:
        if not os.path.exists(csv_filepath):
            raise FileNotFoundError(f"Training dataset not found at {csv_filepath}")

        raw_df = pd.read_csv(csv_filepath)
        if len(raw_df) < 10:
            raise ValueError(f"Dataset must contain at least 10 valid rows to train (got {len(raw_df)}).")

        df = self._normalize_dataframe(raw_df)
        # Ensure any new destination IDs in the CSV are also encoded
        known_ids = list(dict.fromkeys(list(self.destination_ids) + list(df["destination_id"].unique())))
        X = pd.DataFrame(index=df.index)
        X["day_of_week"] = pd.to_numeric(df["day_of_week"], errors="coerce").fillna(0).astype(int)
        X["month"] = pd.to_numeric(df["month"], errors="coerce").fillna(1).astype(int)
        X["is_weekend"] = pd.to_numeric(df["is_weekend"], errors="coerce").fillna(0).astype(int)
        X["is_holiday"] = pd.to_numeric(df["is_holiday"], errors="coerce").fillna(0).astype(int)
        X["festival_flag"] = pd.to_numeric(df["festival_flag"], errors="coerce").fillna(0).astype(int)
        X["weather_code"] = df["weather_condition"].map(WEATHER_ENCODING).fillna(0).astype(int)
        for d_id in known_ids:
            X[f"dest_{d_id}"] = (df["destination_id"] == d_id).astype(int)

        y = df["visitor_count"].values
        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

        regressor = RandomForestRegressor(
            n_estimators=50,
            max_depth=10,
            random_state=42,
            n_jobs=1
        )
        regressor.fit(X_train, y_train)

        preds = regressor.predict(X_test)
        mae = float(mean_absolute_error(y_test, preds))
        r2_raw = float(r2_score(y_test, preds)) if len(y_test) >= 2 else 0.0
        r2 = 0.0 if pd.isna(r2_raw) else r2_raw

        feature_names = list(X.columns)
        importances = regressor.feature_importances_
        feat_imp = {name: round(float(imp), 4) for name, imp in zip(feature_names, importances)}
        sorted_imp = dict(sorted(feat_imp.items(), key=lambda item: item[1], reverse=True)[:10])

        is_synthetic = "data_source" in df.columns and df["data_source"].astype(str).str.contains("SIMULATED", case=False).any()

        self.model = regressor
        self.feature_columns = feature_names
        self.metrics = {
            "records_trained": int(len(df)),
            "mae": round(mae, 2),
            "r2_score": round(r2, 4),
            "top_features": sorted_imp,
            "last_trained_at": datetime.now(timezone.utc).isoformat(),
            "status": "Trained and Active",
            "model_type": "RandomForestRegressor",
            "data_source": "SIMULATED_HISTORICAL_NASHIK" if is_synthetic else "UPLOADED_CSV_DATASET"
        }

        os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
        joblib.dump(self.model, MODEL_PATH)
        with open(METRICS_PATH, "w", encoding="utf-8") as f:
            json.dump(self.metrics, f, indent=2)

        return self.metrics

    def load_or_train(self):
        if os.path.exists(MODEL_PATH) and os.path.exists(METRICS_PATH):
            try:
                self.model = joblib.load(MODEL_PATH)
                with open(METRICS_PATH, "r", encoding="utf-8") as f:
                    self.metrics = json.load(f)
                if hasattr(self.model, "feature_names_in_"):
                    self.feature_columns = list(self.model.feature_names_in_)
                return
            except Exception as e:
                print(f"Error loading existing model, retraining: {e}")

        if os.path.exists(CSV_PATH):
            self.train(CSV_PATH)

    def predict(self, destination_id: str, target_date_str: str, weather_condition: str = "Pleasant") -> Dict[str, Any]:
        try:
            target_date = datetime.strptime(target_date_str, "%Y-%m-%d").date()
        except ValueError:
            target_date = datetime.now(timezone.utc).date()
            target_date_str = target_date.isoformat()

        weekday = target_date.weekday()
        weekday_name = target_date.strftime("%A")
        month = target_date.month
        is_weekend = 1 if weekday in (5, 6) else 0

        fest_key = (month, target_date.day)
        festival_flag = 1 if fest_key in FESTIVAL_CALENDAR else 0
        festival_name = FESTIVAL_CALENDAR.get(fest_key, "Regular day")
        is_holiday = 1 if (is_weekend or festival_flag) else 0

        row = {
            "destination_id": destination_id,
            "day_of_week": weekday,
            "month": month,
            "is_weekend": is_weekend,
            "is_holiday": is_holiday,
            "festival_flag": festival_flag,
            "weather_condition": weather_condition
        }

        df_row = pd.DataFrame([row])
        expected_cols = self.feature_columns or (
            list(self.model.feature_names_in_) if self.model is not None and hasattr(self.model, "feature_names_in_") else None
        )
        X = self.prepare_features(df_row, feature_columns=expected_cols)

        if self.model is not None:
            predicted_visitors = max(50, int(self.model.predict(X)[0]))
        else:
            predicted_visitors = 2500

        peak_ref = self.dest_ref_peaks.get(destination_id, 8000)
        crowd_score = min(100, max(5, int((predicted_visitors / peak_ref) * 100)))

        if crowd_score >= 68:
            crowd_category = "HIGH"
            recommended_time = "Early Morning (06:00 AM - 08:30 AM) or Late Evening (after 07:30 PM)"
        elif crowd_score >= 38:
            crowd_category = "MEDIUM"
            recommended_time = "Morning (08:30 AM - 11:00 AM) or Late Afternoon (04:00 PM - 06:00 PM)"
        else:
            crowd_category = "LOW"
            recommended_time = "Pleasant throughout the day (09:00 AM - 05:00 PM)"

        dest_name = self.dest_to_name.get(destination_id, destination_id.replace("-", " ").title())
        r2_val = float(self.metrics.get("r2_score", 0.0))
        confidence = round(max(0.5, min(0.95, r2_val)), 2)

        factors = {
            "is_weekend": bool(is_weekend),
            "is_festival": bool(festival_flag),
            "festival_name": festival_name,
            "weather_influence": weather_condition,
            "season": "Monsoon" if month in [6, 7, 8, 9] else ("Winter" if month in [11, 12, 1, 2] else "Summer"),
            "estimated_visitors": predicted_visitors
        }

        return {
            "destination_id": destination_id,
            "destination_name": dest_name,
            "target_date": target_date_str,
            "weekday": weekday_name,
            "crowd_category": crowd_category,
            "crowd_score": crowd_score,
            "confidence": confidence,
            "recommended_time": recommended_time,
            "factors": factors,
            "disclaimer": "DEMO ESTIMATE – Based on simulated historical patterns, not live visitor counts.",
            "data_source": self.metrics.get("data_source", "SIMULATED_MODEL")
        }

    def predict_trends(
        self,
        destination_id: str,
        start_date_str: str,
        days: int = 7,
        weather_condition: str = "Pleasant"
    ) -> List[Dict[str, Any]]:
        try:
            start_date = datetime.strptime(start_date_str, "%Y-%m-%d").date()
        except ValueError:
            start_date = datetime.now(timezone.utc).date()

        trends = []
        for i in range(days):
            d = start_date + timedelta(days=i)
            pred = self.predict(destination_id, d.isoformat(), weather_condition=weather_condition)
            trends.append({
                "date": d.isoformat(),
                "weekday": d.strftime("%a"),
                "crowd_category": pred["crowd_category"],
                "crowd_score": pred["crowd_score"],
                "predicted_visitors": pred["factors"]["estimated_visitors"]
            })
        return trends

    def get_all_destinations_status(self, target_date_str: str) -> List[Dict[str, Any]]:
        results = []
        for d_id in self.destination_ids:
            pred = self.predict(d_id, target_date_str)
            results.append({
                "destination_id": d_id,
                "destination_name": pred["destination_name"],
                "category": self.dest_to_category.get(d_id, "General"),
                "crowd_category": pred["crowd_category"],
                "crowd_score": pred["crowd_score"],
                "recommended_time": pred["recommended_time"]
            })
        results.sort(key=lambda x: x["crowd_score"], reverse=True)
        return results

# Global singleton
crowd_model_engine = CrowdPredictionModel()
