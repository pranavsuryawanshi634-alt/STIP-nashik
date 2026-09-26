import os
import json
import joblib
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "data")
CSV_PATH = os.path.join(DATA_DIR, "sample_visitor_data.csv")
MODEL_PATH = os.path.join(os.path.dirname(__file__), "model.joblib")
METRICS_PATH = os.path.join(os.path.dirname(__file__), "metrics.json")
DESTINATIONS_PATH = os.path.join(DATA_DIR, "destinations.json")

# Known festival dates (month, day) for calendar check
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

class CrowdPredictionModel:
    def __init__(self):
        self.model = None
        self.destination_ids = []
        self.dest_to_name = {}
        self.dest_ref_peaks = {}
        self.metrics = {}
        self.load_destinations()
        self.load_or_train()

    def load_destinations(self):
        if os.path.exists(DESTINATIONS_PATH):
            with open(DESTINATIONS_PATH, "r", encoding="utf-8") as f:
                dests = json.load(f)
                self.destination_ids = [d["id"] for d in dests]
                self.dest_to_name = {d["id"]: d["name"] for d in dests}
                # Default theoretical peak visitors for crowd score baseline
                for d in dests:
                    cat = d.get("category", "")
                    if "trimbak" in d["id"]:
                        self.dest_ref_peaks[d["id"]] = 35000
                    elif cat == "Religious":
                        self.dest_ref_peaks[d["id"]] = 18000
                    elif cat == "Nature":
                        self.dest_ref_peaks[d["id"]] = 10000
                    elif "sula" in d["id"]:
                        self.dest_ref_peaks[d["id"]] = 12000
                    elif cat == "Adventure":
                        self.dest_ref_peaks[d["id"]] = 6000
                    else:
                        self.dest_ref_peaks[d["id"]] = 5000

    def prepare_features(self, df: pd.DataFrame):
        X = pd.DataFrame()
        X["day_of_week"] = df["day_of_week"].astype(int)
        X["month"] = df["month"].astype(int)
        X["is_weekend"] = df["is_weekend"].astype(int)
        X["is_holiday"] = df["is_holiday"].astype(int)
        X["festival_flag"] = df["festival_flag"].astype(int)
        X["weather_code"] = df["weather_condition"].map(WEATHER_ENCODING).fillna(0).astype(int)

        # One-hot encode destination_id
        for d_id in self.destination_ids:
            X[f"dest_{d_id}"] = (df["destination_id"] == d_id).astype(int)

        return X

    def train(self, csv_filepath: str = CSV_PATH) -> Dict[str, Any]:
        if not os.path.exists(csv_filepath):
            raise FileNotFoundError(f"Training dataset not found at {csv_filepath}")

        df = pd.read_csv(csv_filepath)
        X = self.prepare_features(df)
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
        r2 = float(r2_score(y_test, preds))

        # Calculate feature importances
        feature_names = list(X.columns)
        importances = regressor.feature_importances_
        feat_imp = {name: round(float(imp), 4) for name, imp in zip(feature_names, importances)}
        # Sort top 10 features
        sorted_imp = dict(sorted(feat_imp.items(), key=lambda item: item[1], reverse=True)[:10])

        self.model = regressor
        self.metrics = {
            "records_trained": len(df),
            "mae": round(mae, 2),
            "r2_score": round(r2, 4),
            "top_features": sorted_imp,
            "last_trained_at": datetime.utcnow().isoformat(),
            "status": "Trained and Active",
            "model_type": "RandomForestRegressor"
        }

        # Save artifacts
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
                return
            except Exception as e:
                print(f"Error loading existing model, retraining: {e}")

        # Train baseline model
        if os.path.exists(CSV_PATH):
            self.train(CSV_PATH)

    def predict(self, destination_id: str, target_date_str: str, weather_condition: str = "Pleasant") -> Dict[str, Any]:
        try:
            target_date = datetime.strptime(target_date_str, "%Y-%m-%d").date()
        except ValueError:
            target_date = datetime.utcnow().date()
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
        X = self.prepare_features(df_row)

        if self.model is not None:
            predicted_visitors = max(50, int(self.model.predict(X)[0]))
        else:
            predicted_visitors = 2500

        # Calculate crowd score relative to destination capacity
        peak_ref = self.dest_ref_peaks.get(destination_id, 8000)
        crowd_score = min(100, max(5, int((predicted_visitors / peak_ref) * 100)))

        # Category threshold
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
            "confidence": 0.88,
            "recommended_time": recommended_time,
            "factors": factors,
            "disclaimer": "DEMO ESTIMATE – Based on simulated historical patterns, not live visitor counts.",
            "data_source": "SIMULATED_MODEL"
        }

    def predict_trends(self, destination_id: str, start_date_str: str, days: int = 7) -> List[Dict[str, Any]]:
        try:
            start_date = datetime.strptime(start_date_str, "%Y-%m-%d").date()
        except ValueError:
            start_date = datetime.utcnow().date()

        trends = []
        for i in range(days):
            d = start_date + timedelta(days=i)
            pred = self.predict(destination_id, d.isoformat())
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
                "category": self.get_category_for_id(d_id),
                "crowd_category": pred["crowd_category"],
                "crowd_score": pred["crowd_score"],
                "recommended_time": pred["recommended_time"]
            })
        # Sort by crowd score descending
        results.sort(key=lambda x: x["crowd_score"], reverse=True)
        return results

    def get_category_for_id(self, d_id: str) -> str:
        if "trimbak" in d_id or "panchavati" in d_id or "ramkund" in d_id or "kapaleshwar" in d_id or "muktidham" in d_id:
            return "Religious"
        if "pandav" in d_id or "kalaram" in d_id or "coin" in d_id:
            return "Heritage"
        if "anjaneri" in d_id or "brahmagiri" in d_id:
            return "Adventure"
        if "sula" in d_id or "york" in d_id or "gargoti" in d_id:
            return "Culture"
        return "Nature"

# Global singleton
crowd_model_engine = CrowdPredictionModel()
