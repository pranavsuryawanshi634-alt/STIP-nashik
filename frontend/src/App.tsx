import React, { useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { TripPlannerPage } from './pages/TripPlannerPage';
import { CrowdPredictionPage } from './pages/CrowdPredictionPage';
import { InteractiveMapPage } from './pages/InteractiveMapPage';
import { BusinessesPage } from './pages/BusinessesPage';
import { ChatbotPage } from './pages/ChatbotPage';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AboutPage } from './pages/AboutPage';
import { Destination, PlannerPreset } from './types';

const VALID_TABS = new Set([
  'home', 'explore', 'planner', 'crowd', 'map', 'businesses', 'chat', 'dashboard', 'admin', 'about'
]);

const getTabFromHash = (): string => {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_TABS.has(hash) ? hash : 'home';
};

export const AppContent: React.FC = () => {
  const [activeTab, setActiveTabState] = useState<string>(getTabFromHash);
  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);
  const [exploreSearchQuery, setExploreSearchQuery] = useState('');
  const [mapFocusDestId, setMapFocusDestId] = useState<string | null>(null);
  const [plannerPreset, setPlannerPreset] = useState<PlannerPreset | null>(null);

  const setActiveTab = (tab: string) => {
    const nextTab = VALID_TABS.has(tab) ? tab : 'home';
    setActiveTabState(nextTab);
    if (window.location.hash !== `#${nextTab}`) {
      window.location.hash = nextTab;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onHashChange = () => {
      setActiveTabState(getTabFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleSelectDestination = (dest: Destination) => {
    setSelectedDest(dest);
    setActiveTab('explore');
  };

  const handleHeroSearch = (query: string) => {
    setExploreSearchQuery(query);
    setSelectedDest(null);
    setActiveTab('explore');
  };

  const handleViewOnMap = (destinationId?: string) => {
    setMapFocusDestId(destinationId || null);
    setActiveTab('map');
  };

  const handleOpenPlannerWithPreset = (preset: PlannerPreset) => {
    setPlannerPreset(preset);
    setActiveTab('planner');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1">
        {activeTab === 'home' && (
          <HomePage
            setActiveTab={setActiveTab}
            onSelectDestination={handleSelectDestination}
            onSearch={handleHeroSearch}
            onViewOnMap={handleViewOnMap}
            onOpenPlannerWithPreset={handleOpenPlannerWithPreset}
          />
        )}
        {activeTab === 'explore' && (
          <ExplorePage
            setActiveTab={setActiveTab}
            selectedDestination={selectedDest}
            setSelectedDestination={setSelectedDest}
            initialSearchQuery={exploreSearchQuery}
            onClearInitialSearch={() => setExploreSearchQuery('')}
            onViewOnMap={handleViewOnMap}
          />
        )}
        {activeTab === 'planner' && (
          <TripPlannerPage
            setActiveTab={setActiveTab}
            preset={plannerPreset}
            onPresetApplied={() => setPlannerPreset(null)}
            onViewOnMap={handleViewOnMap}
          />
        )}
        {activeTab === 'crowd' && (
          <CrowdPredictionPage setActiveTab={setActiveTab} />
        )}
        {activeTab === 'map' && (
          <InteractiveMapPage
            focusDestinationId={mapFocusDestId}
            onClearFocus={() => setMapFocusDestId(null)}
          />
        )}
        {activeTab === 'businesses' && (
          <BusinessesPage />
        )}
        {activeTab === 'chat' && (
          <ChatbotPage setActiveTab={setActiveTab} />
        )}
        {activeTab === 'dashboard' && (
          <UserDashboardPage
            setActiveTab={setActiveTab}
            onViewOnMap={handleViewOnMap}
          />
        )}
        {activeTab === 'admin' && (
          <AdminDashboardPage setActiveTab={setActiveTab} />
        )}
        {activeTab === 'about' && (
          <AboutPage setActiveTab={setActiveTab} />
        )}
      </main>

      <Footer setActiveTab={setActiveTab} />
      <AuthModal />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
