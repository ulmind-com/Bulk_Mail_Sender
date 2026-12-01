import React, { useEffect, useState } from 'react';
import { 
  Users, 
  Send, 
  CheckCircle2, 
  Percent, 
  ArrowUpRight, 
  Paperclip, 
  Clock, 
  AlertCircle,
  Plus,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import api from '../api';
import { useToast } from '../components/Toast';

export default function Dashboard({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [recentCampaigns, setRecentCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [statsRes, campRes] = await Promise.all([
        api.get('/stats'),
        api.get('/campaigns?limit=5')
      ]);
      setStats(statsRes.data);
      setRecentCampaigns(campRes.data);
    } catch (err) {
      toast.error('Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const statCards = [
    {
      title: 'Total Client Contacts',
      value: stats?.total_contacts ?? 0,
      sub: `${stats?.active_contacts ?? 0} active recipients`,
      icon: Users,
      color: 'from-blue-600 to-indigo-600',
      action: () => onNavigate('contacts'),
      btnLabel: 'View list'
    },
    {
      title: 'Campaigns Dispatched',
      value: stats?.total_campaigns ?? 0,
      sub: 'Bulk mail blasts created',
      icon: Send,
      color: 'from-violet-600 to-purple-600',
      action: () => onNavigate('history'),
      btnLabel: 'View history'
    },
    {
      title: 'Total Emails Delivered',
      value: stats?.total_sent ?? 0,
      sub: `${stats?.total_failed ?? 0} failures recorded`,
      icon: CheckCircle2,
      color: 'from-emerald-600 to-teal-600',
      action: () => onNavigate('history'),
      btnLabel: 'Check logs'
    },
    {
      title: 'Overall Delivery Rate',
      value: `${stats?.success_rate ?? 100}%`,
      sub: 'Resend API success ratio',
      icon: Percent,
      color: 'from-amber-500 to-orange-600',
      action: () => onNavigate('settings'),
      btnLabel: 'API status'
    },
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="relative rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 overflow-hidden shadow-xl border border-slate-800">
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-gradient-to-l from-blue-600/10 to-transparent pointer-events-none" />
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold mb-3 border border-blue-400/30">
            <Paperclip className="w-3.5 h-3.5" />
            <span>Direct File Upload & Bulk Distribution Engine</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
            Send Project Deliverables to All Clients
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed mb-6">
            Upload project files and documents directly from your device and broadcast them to your client directory in one single click via Resend API and MongoDB Atlas.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigate('composer')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/30 transition-all transform active:scale-95"
            >
              <Send className="w-4 h-4" />
              <span>Launch New Campaign</span>
            </button>
            <button
              onClick={() => onNavigate('contacts')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold backdrop-blur-md border border-white/10 transition-all"
            >
              <Users className="w-4 h-4" />
              <span>Manage Client Emails</span>
            </button>
            <button
              onClick={fetchDashboardData}
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 transition-colors"
              title="Refresh Stats"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div
              key={i}
              className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-500 tracking-wide uppercase">
                    {card.title}
                  </span>
                  <div className={`w-9 h-9 rounded-xl bg-gradient-to-tr ${card.color} flex items-center justify-center text-white shadow-sm`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-bold text-slate-900 tracking-tight mb-1">
                  {card.value}
                </div>
                <p className="text-xs text-slate-500">{card.sub}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  onClick={card.action}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 group"
                >
                  <span>{card.btnLabel}</span>
                  <ArrowUpRight className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Grid: Recent Campaigns & Live Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Campaigns (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Recent Bulk Campaigns</h3>
              <p className="text-xs text-slate-500">Latest email broadcasts and delivery status</p>
            </div>
            <button
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View all &rarr;
            </button>
          </div>

          {recentCampaigns.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <Send className="w-10 h-10 mx-auto mb-3 text-slate-300 stroke-[1.5]" />
              <p className="text-sm font-medium text-slate-600">No campaigns sent yet</p>
              <p className="text-xs text-slate-400 mt-1">Click 'Launch New Campaign' to upload files and dispatch your first bulk email.</p>
              <button
                onClick={() => onNavigate('composer')}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold hover:bg-blue-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Campaign</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                    <th className="pb-3 pl-1">Campaign</th>
                    <th className="pb-3">Recipients</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Progress</th>
                    <th className="pb-3 pr-1 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {recentCampaigns.map((camp) => (
                    <tr key={camp.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 pl-1">
                        <div className="font-semibold text-slate-900 text-sm">{camp.title}</div>
                        <div className="text-slate-500 text-xs truncate max-w-xs">{camp.subject}</div>
                      </td>
                      <td className="py-3 font-medium">
                        {camp.total_recipients} clients
                      </td>
                      <td className="py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          camp.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                            : camp.status === 'sending'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200/60 animate-pulse'
                            : camp.status === 'failed'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200/60'
                            : 'bg-slate-100 text-slate-600'
                        }`}>
                          {camp.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{camp.sent_count}</span>
                          <span className="text-slate-400">/ {camp.total_recipients}</span>
                        </div>
                      </td>
                      <td className="py-3 pr-1 text-right text-slate-400">
                        {new Date(camp.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Live Dispatched Logs Feed (1 col) */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900 text-base">Recent Delivery Feed</h3>
              <Clock className="w-4 h-4 text-slate-400" />
            </div>

            {(!stats?.recent_logs || stats.recent_logs.length === 0) ? (
              <div className="py-8 text-center text-slate-400">
                <p className="text-xs">No email delivery events yet.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.recent_logs.slice(0, 6).map((log) => (
                  <div key={log.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                    <div className="truncate pr-2">
                      <div className="font-medium text-slate-800 truncate">{log.contact_email}</div>
                      <div className="text-[11px] text-slate-400">{new Date(log.sent_at).toLocaleTimeString()}</div>
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      log.status === 'sent'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}>
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100">
            <button
              onClick={() => onNavigate('history')}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
            >
              View Full Audit Logs
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
