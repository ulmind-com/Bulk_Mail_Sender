import React from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Send, 
  History, 
  Settings, 
  Paperclip,
  ShieldCheck
} from 'lucide-react';

export default function Sidebar({ currentTab, onSelectTab, systemStatus }) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'contacts', label: 'Client Contacts', icon: Users, badge: null },
    { id: 'composer', label: 'Send Bulk Mail', icon: Send, highlight: true },
    { id: 'history', label: 'Campaign Logs', icon: History },
    { id: 'settings', label: 'Settings & API', icon: Settings },
  ];

  return (
    <aside className="w-64 shrink-0 hidden md:block">
      <div className="sticky top-20 flex flex-col gap-6">
        {/* Navigation Links */}
        <nav className="bg-white rounded-2xl p-3 border border-slate-200/80 shadow-sm space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : item.highlight
                    ? 'text-blue-700 hover:bg-blue-50/80 bg-blue-50/40'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : item.highlight ? 'text-blue-600' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.highlight && !isActive && (
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Feature Spotlight Card */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-4 shadow-md border border-slate-700/50 relative overflow-hidden">
          <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-blue-500/10 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center gap-2 mb-2 text-blue-400">
            <Paperclip className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wider">Direct File Attachments</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed mb-3">
            Upload files directly from your computer. Deliverables are sent as native email attachments and listed inside the email body.
          </p>
          <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-[11px] text-slate-400">
            <span>Cluster: MongoDB Atlas</span>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          </div>
        </div>
      </div>
    </aside>
  );
}
