import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiGetCurrentWeather } from '../services/api';
import { WeatherInfo } from '../types';
import {
  Compass, Map, Sparkles, Users, Hotel, MessageSquareText,
  User, Shield, LogOut, Menu, X, CloudSun
} from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  const { user, logout, openAuthModal } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);

  useEffect(() => {
    apiGetCurrentWeather()
      .then(w => setWeather(w))
      .catch(() => {});
  }, []);

  const navItems = [
    { id: 'home', label: 'Home', icon: Compass },
    { id: 'explore', label: 'Explore', icon: Map },
    { id: 'planner', label: 'AI Planner', icon: Sparkles, highlight: true },
    { id: 'crowd', label: 'Crowd Forecast', icon: Users },
    { id: 'map', label: 'Interactive Map', icon: Map },
    { id: 'businesses', label: 'Hotels & Dining', icon: Hotel },
    { id: 'chat', label: 'AI Assistant', icon: MessageSquareText },
  ];

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 text-white transition-all shadow-md">
      {/* Top Banner with Weather and Cultural Heritage Ticker */}
      <div className="bg-gradient-to-r from-amber-600/90 via-slate-900 to-teal-800/90 text-xs py-1 px-4 text-slate-200 flex justify-between items-center border-b border-white/5">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-medium text-amber-300">STIP Nashik:</span>
          <span className="hidden sm:inline">Official Smart Tourism Platform for the Wine & Spiritual Capital of India</span>
          <span className="sm:hidden">Smart Tourism Nashik</span>
        </div>
        
        {weather && (
          <div
            title={weather.note}
            className="flex items-center gap-1.5 bg-black/30 px-2 py-0.5 rounded-full text-slate-300"
          >
            <CloudSun size={13} className="text-amber-400" />
            <span>Nashik:</span>
            <span className="font-semibold text-white">{weather.temperature_c}°C</span>
            <span className="hidden md:inline text-slate-400">({weather.condition})</span>
            {!weather.is_live && (
              <span className="text-[10px] font-semibold text-amber-300 bg-amber-500/20 px-1.5 py-0.2 rounded">Est.</span>
            )}
          </div>
        )}
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <div
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-teal-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-teal-900/30 group-hover:scale-105 transition-transform">
              <span className="text-white font-extrabold text-xl tracking-tighter">ST</span>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-extrabold tracking-tight text-white">STIP</span>
                <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">NASHIK</span>
              </div>
              <p className="text-[10px] text-slate-400 -mt-0.5 tracking-wider uppercase font-medium">Smart AI Tourism</p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-teal-600 text-white shadow-sm shadow-teal-500/30 font-semibold'
                      : item.highlight
                      ? 'text-amber-300 hover:bg-slate-800 hover:text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon size={14} className={isActive ? 'text-white' : (item.highlight ? 'text-amber-400' : 'text-slate-400')} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* User Profile & Action Area */}
          <div className="hidden sm:flex items-center gap-2">
            {user ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleNavClick('dashboard')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    activeTab === 'dashboard'
                      ? 'bg-teal-700/40 text-teal-200 border-teal-500/40'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <User size={14} className="text-teal-400" />
                  <span>{user.full_name.split(' ')[0]}</span>
                </button>

                {user.role === 'admin' && (
                  <button
                    onClick={() => handleNavClick('admin')}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                      activeTab === 'admin'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-slate-800 text-amber-400 border-amber-500/30 hover:bg-slate-700'
                    }`}
                  >
                    <Shield size={13} />
                    <span>Admin</span>
                  </button>
                )}

                <button
                  onClick={logout}
                  title="Sign out"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openAuthModal('login')}
                  className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Sign In
                </button>
                <button
                  onClick={() => openAuthModal('register')}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-500 hover:to-teal-600 rounded-lg shadow-sm transition-all"
                >
                  Get Started
                </button>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-slate-900 border-b border-slate-800 px-4 pt-2 pb-5 space-y-1 shadow-2xl animate-fade-in">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-600 text-white font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon size={18} className={isActive ? 'text-white' : 'text-slate-400'} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 border-t border-slate-800 space-y-2">
            {user ? (
              <>
                <button
                  onClick={() => handleNavClick('dashboard')}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm bg-slate-800 text-slate-200"
                >
                  <span className="flex items-center gap-2">
                    <User size={16} className="text-teal-400" />
                    <span>{user.full_name} ({user.role})</span>
                  </span>
                  <span className="text-xs bg-slate-700 px-2 py-0.5 rounded text-slate-300">My Trips</span>
                </button>
                {user.role === 'admin' && (
                  <button
                    onClick={() => handleNavClick('admin')}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm bg-amber-500/10 text-amber-300 border border-amber-500/20 font-medium"
                  >
                    <Shield size={16} />
                    <span>Admin Dashboard</span>
                  </button>
                )}
                <button
                  onClick={logout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-rose-400 hover:bg-rose-500/10 font-medium"
                >
                  <LogOut size={16} />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => { setMobileMenuOpen(false); openAuthModal('login'); }}
                  className="py-2 text-center text-sm font-medium text-slate-300 bg-slate-800 rounded-lg hover:bg-slate-700"
                >
                  Sign In
                </button>
                <button
                  onClick={() => { setMobileMenuOpen(false); openAuthModal('register'); }}
                  className="py-2 text-center text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-500"
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
