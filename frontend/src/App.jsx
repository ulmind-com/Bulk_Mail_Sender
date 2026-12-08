import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import { ToastProvider } from './components/Toast';
import Dashboard from './pages/Dashboard';
import ContactsPage from './pages/ContactsPage';
import CampaignComposer from './pages/CampaignComposer';
import CampaignHistoryPage from './pages/CampaignHistoryPage';
import SettingsPage from './pages/SettingsPage';
import api from './api';
import { LayoutDashboard, Users, Send, History, Settings } from 'lucide-react';

function AppContent() {
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [systemStatus, setSystemStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const fetchSystemStatus = async () => {
    try {
      setStatusLoading(true);
      const res = await api.get('/settings');
      setSystemStatus(res.data);
    } catch (err) {
      console.warn('Could not fetch settings status:', err);
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    fetchSystemStatus();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      {/* Top Navigation */}
      <Navbar
        systemStatus={systemStatus}
        statusLoading={statusLoading}
        onNavigate={(tab) => setCurrentTab(tab)}
      />

      {/* Main Content Area */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex gap-8">
        {/* Desktop Sidebar */}
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          systemStatus={systemStatus}
        />

        {/* View Page Content */}
        <main className="flex-1 min-w-0">
          {currentTab === 'dashboard' && <Dashboard onNavigate={setCurrentTab} />}
          {currentTab === 'contacts' && <ContactsPage onNavigate={setCurrentTab} />}
          {currentTab === 'composer' && <CampaignComposer onNavigate={setCurrentTab} />}
          {currentTab === 'history' && <CampaignHistoryPage onNavigate={setCurrentTab} />}
          {currentTab === 'settings' && <SettingsPage onSettingsUpdated={fetchSystemStatus} />}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 py-2 flex items-center justify-around z-40">
        {[
          { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
          { id: 'contacts', label: 'Clients', icon: Users },
          { id: 'composer', label: 'Send', icon: Send, highlight: true },
          { id: 'history', label: 'Logs', icon: History },
          { id: 'settings', label: 'Settings', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          const active = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`flex flex-col items-center gap-1 p-1.5 rounded-lg text-xs font-medium transition-colors ${
                active
                  ? 'text-blue-600 font-bold'
                  : item.highlight
                  ? 'text-blue-700 font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <div className={`p-1 rounded-md ${active ? 'bg-blue-50 text-blue-600' : ''}`}>
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[10px]">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  );
}
