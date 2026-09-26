import React, { useState } from 'react';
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
import { Destination } from './types';

export const AppContent: React.FC = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);

  const handleSelectDestination = (dest: Destination) => {
    setSelectedDest(dest);
    setActiveTab('explore');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1">
        {activeTab === 'home' && (
          <HomePage setActiveTab={setActiveTab} onSelectDestination={handleSelectDestination} />
        )}
        {activeTab === 'explore' && (
          <ExplorePage
            setActiveTab={setActiveTab}
            selectedDestination={selectedDest}
            setSelectedDestination={setSelectedDest}
          />
        )}
        {activeTab === 'planner' && (
          <TripPlannerPage setActiveTab={setActiveTab} />
        )}
        {activeTab === 'crowd' && (
          <CrowdPredictionPage setActiveTab={setActiveTab} />
        )}
        {activeTab === 'map' && (
          <InteractiveMapPage />
        )}
        {activeTab === 'businesses' && (
          <BusinessesPage />
        )}
        {activeTab === 'chat' && (
          <ChatbotPage setActiveTab={setActiveTab} />
        )}
        {activeTab === 'dashboard' && (
          <UserDashboardPage setActiveTab={setActiveTab} />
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
