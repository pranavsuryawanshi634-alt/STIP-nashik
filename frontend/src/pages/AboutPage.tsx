import React from 'react';
import {
  Sparkles, Shield, Cpu, Database, MapPin, Code, Layers,
  Terminal, ExternalLink, ArrowRight, Heart
} from 'lucide-react';

export const AboutPage: React.FC<{ setActiveTab: (t: string) => void }> = ({ setActiveTab }) => {
  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-10">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
            <Sparkles size={14} className="text-amber-500" /> Second-Year Computer Engineering Project
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight">
            About STIP Nashik
          </h1>
          <p className="text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Smart AI Tourism Platform (STIP) is an engineered full-stack and machine-learning solution designed for the city of Nashik, Maharashtra, India.
          </p>
        </div>

        {/* Project Objectives Card */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <TargetIcon /> Project Objectives & Smart India Hackathon Scope
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Nashik attracts millions of pilgrims and tourists annually for Trimbakeshwar Jyotirlinga, the Kumbh Mela river ghats, Ramayana heritage sites at Panchavati, ancient Satavahana caves at Pandav Leni, and India's premier wine-tourism hubs like Sula Vineyards.
          </p>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            STIP addresses acute tourist challenges: unpredictable crowds, haphazard travel itineraries across opposing quadrants of the city, and fragmented tourism information.
          </p>
        </div>

        {/* Technical Architecture Stack */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Code size={20} />
            </div>
            <h3 className="text-base font-bold text-slate-900">Modern Frontend & Maps</h3>
            <ul className="text-xs text-slate-600 space-y-1.5">
              <li>• <strong>React 19 + TypeScript + Vite</strong> for high-speed client performance</li>
              <li>• <strong>Tailwind CSS</strong> modern glassmorphism design system</li>
              <li>• <strong>Leaflet & OpenStreetMap</strong> with custom GPS markers and zero paid API constraints</li>
              <li>• <strong>Chart.js</strong> for crowd forecasting line and bar visualizations</li>
            </ul>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Cpu size={20} />
            </div>
            <h3 className="text-base font-bold text-slate-900">Backend & Machine Learning</h3>
            <ul className="text-xs text-slate-600 space-y-1.5">
              <li>• <strong>Python FastAPI REST API</strong> with Swagger documentation</li>
              <li>• <strong>SQLAlchemy ORM</strong> with SQLite fallback and PostgreSQL readiness</li>
              <li>• <strong>Scikit-Learn RandomForest</strong> crowd prediction model trained on 6,800+ historical simulated records</li>
              <li>• <strong>Google Gemini API / Heuristic RAG Fallback</strong> for seamless offline and online operation</li>
            </ul>
          </div>
        </div>

        {/* Data Sources and Integrity */}
        <div className="bg-slate-900 text-white p-6 sm:p-8 rounded-3xl border border-slate-800 space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Shield size={18} className="text-teal-400" />
            <span>Ethical Data Sourcing & Disclaimers</span>
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            All geographic coordinates, addresses, and cultural backgrounds are sourced from public district administration records, Maharashtra Tourism Development Corporation (MTDC), and archaeological publications.
          </p>
          <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 text-xs text-amber-300">
            <strong>Disclaimer on Simulated Data:</strong> Prediction outputs are clearly marked as <em>DEMO ESTIMATES</em> based on calendar heuristics and simulated visitor histories. No unauthorized CCTV feeds or government surveillance databases were scraped or accessed.
          </div>
        </div>

        {/* Call to action */}
        <div className="text-center pt-4">
          <button
            onClick={() => setActiveTab('home')}
            className="py-3 px-6 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs shadow-md transition-colors inline-flex items-center gap-2"
          >
            <span>Back to Home</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

const TargetIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-teal-600">
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);
