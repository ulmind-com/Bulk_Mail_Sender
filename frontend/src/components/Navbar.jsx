import React from 'react';
import { Mail, Database, KeyRound, Sparkles, Send } from 'lucide-react';

export default function Navbar({ systemStatus, statusLoading, onNavigate }) {
  const isChecking = statusLoading && !systemStatus;
  const isMongoOk = Boolean(systemStatus?.mongodb_connected);
  const isResendOk = Boolean(systemStatus?.resend_api_key_configured);

  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 tracking-tight text-lg">ULMIND</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60">
                PRO
              </span>
            </div>
            <p className="text-xs text-slate-500 hidden sm:block">Automated Email Engine with Direct File Attachments</p>
          </div>
        </div>

        {/* Status Indicators & Actions */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* MongoDB Atlas Status */}
          <div 
            onClick={() => onNavigate('settings')}
            className="cursor-pointer flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-slate-200/80 transition-colors border border-slate-200/80 text-xs font-medium text-slate-700"
            title="Click to view MongoDB Atlas settings"
          >
            <Database className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden md:inline">Atlas DB:</span>
            <span className="flex items-center gap-1">
              <span className={`w-2 h-2 rounded-full ${isChecking ? 'bg-blue-400 animate-ping' : isMongoOk ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
              <span className={isChecking ? 'text-slate-600 font-medium' : isMongoOk ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                {isChecking ? 'Checking...' : isMongoOk ? 'Connected' : 'Offline'}
              </span>
            </span>
          </div>

          {/* Resend Status */}
          <div 
            onClick={() => onNavigate('settings')}
            className="cursor-pointer flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100/80 hover:bg-slate-200/80 transition-colors border border-slate-200/80 text-xs font-medium text-slate-700"
            title="Resend API status (configured via backend Environment Variables)"
          >
            <KeyRound className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden md:inline">Resend:</span>
            <span className="flex items-center gap-1">
              <span className={`w-2 h-2 rounded-full ${isChecking ? 'bg-blue-400 animate-ping' : isResendOk ? 'bg-emerald-500' : 'bg-amber-500 animate-ping'}`} />
              <span className={isChecking ? 'text-slate-600 font-medium' : isResendOk ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                {isChecking ? 'Checking...' : isResendOk ? 'Ready' : 'Key Missing'}
              </span>
            </span>
          </div>

          {/* Fast Compose Button */}
          <button
            onClick={() => onNavigate('composer')}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-medium shadow-sm shadow-blue-500/25 transition-all transform active:scale-95"
          >
            <Send className="w-3.5 h-3.5" />
            <span>New Broadcast</span>
          </button>
        </div>
      </div>
    </header>
  );
}
