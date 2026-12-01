import React, { useState, useEffect } from 'react';
import { 
  History, 
  Send, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  RefreshCw, 
  ChevronRight,
  Paperclip,
  X,
  ExternalLink
} from 'lucide-react';
import api from '../api';
import { useToast } from '../components/Toast';

export default function CampaignHistoryPage({ onNavigate }) {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [campaignLogs, setCampaignLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const toast = useToast();

  const fetchCampaigns = async () => {
    try {
      setLoading(true);
      const res = await api.get('/campaigns?limit=100');
      setCampaigns(res.data);
    } catch (err) {
      toast.error('Failed to load campaigns history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const handleViewLogs = async (camp) => {
    setSelectedCampaign(camp);
    setLoadingLogs(true);
    try {
      const res = await api.get(`/campaigns/${camp.id}/logs`);
      setCampaignLogs(res.data);
    } catch (err) {
      toast.error('Could not fetch logs for this campaign.');
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleDeleteCampaign = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this campaign and all associated delivery logs?')) return;
    try {
      await api.delete(`/campaigns/${id}`);
      toast.success('Campaign removed.');
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
      if (selectedCampaign?.id === id) {
        setSelectedCampaign(null);
      }
    } catch (err) {
      toast.error('Failed to delete campaign.');
    }
  };

  const handleRetrySend = async (campId, e) => {
    e.stopPropagation();
    try {
      await api.post(`/campaigns/${campId}/send`);
      toast.success('Campaign queued to re-dispatch.');
      fetchCampaigns();
    } catch (err) {
      toast.error(err.message || 'Failed to re-trigger.');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Campaign Logs & Audit Trail</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {campaigns.length} Blasts
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Review delivery status, timestamps, and error reports for all bulk email dispatches.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchCampaigns}
            className="p-2 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 rounded-xl border border-slate-200 shadow-sm transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => onNavigate('composer')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>New Bulk Send</span>
          </button>
        </div>
      </div>

      {/* Campaigns List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full mx-auto mb-2" />
            <p className="text-xs">Loading logs...</p>
          </div>
        ) : campaigns.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <History className="w-10 h-10 mx-auto mb-3 text-slate-300 stroke-[1.5]" />
            <p className="text-sm font-semibold text-slate-700">No campaigns found</p>
            <p className="text-xs text-slate-400 mt-1">
              Once you send bulk emails with attached files, audit logs will be displayed here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {campaigns.map((c) => (
              <div
                key={c.id}
                onClick={() => handleViewLogs(c)}
                className="p-4 sm:p-5 hover:bg-slate-50/80 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm sm:text-base">{c.title}</span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      c.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                        : c.status === 'sending'
                        ? 'bg-blue-50 text-blue-700 border border-blue-200/60 animate-pulse'
                        : c.status === 'failed'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200/60'
                        : 'bg-slate-100 text-slate-600'
                    }`}>
                      {c.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">Subject: {c.subject}</p>
                  {c.attachments && c.attachments.length > 0 && (
                    <div className="flex items-center gap-1.5 text-[11px] text-blue-700 bg-blue-50/80 px-2.5 py-0.5 rounded-lg border border-blue-200/60 w-fit">
                      <Paperclip className="w-3 h-3 text-blue-500" />
                      <span>{c.attachments.length} Attached File(s)</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-4 sm:gap-6 self-end sm:self-center">
                  <div className="text-right text-xs">
                    <div className="font-bold text-slate-800">
                      {c.sent_count} / {c.total_recipients} Sent
                    </div>
                    {c.failed_count > 0 && (
                      <div className="text-rose-600 font-medium text-[11px]">
                        {c.failed_count} failed
                      </div>
                    )}
                    <div className="text-slate-400 text-[11px] mt-0.5">
                      {new Date(c.created_at).toLocaleString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {c.status !== 'sending' && (
                      <button
                        onClick={(e) => handleRetrySend(c.id, e)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 transition-colors"
                        title="Re-send blast"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={(e) => handleDeleteCampaign(c.id, e)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                      title="Delete campaign"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Campaign Logs Detail Modal */}
      {selectedCampaign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  Audit Logs: {selectedCampaign.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedCampaign.sent_count} successful &bull; {selectedCampaign.failed_count} failed
                </p>
              </div>
              <button
                onClick={() => setSelectedCampaign(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {loadingLogs ? (
                <div className="py-12 text-center text-slate-400">
                  <div className="animate-spin w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full mx-auto mb-2" />
                  <p className="text-xs">Fetching delivery events...</p>
                </div>
              ) : campaignLogs.length === 0 ? (
                <div className="py-8 text-center text-slate-400">
                  <p className="text-xs">No delivery events logged yet for this campaign.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {campaignLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-mono font-semibold text-slate-800">{log.contact_email}</div>
                        {log.contact_name && <div className="text-slate-500 text-[11px]">{log.contact_name}</div>}
                        {log.resend_id && (
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            Resend ID: {log.resend_id}
                          </div>
                        )}
                        {log.error_message && (
                          <div className="text-[11px] text-rose-600 mt-1 font-medium bg-rose-50 p-1.5 rounded-lg border border-rose-200/60">
                            {log.error_message}
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          log.status === 'sent'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {log.status}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-1">
                          {new Date(log.sent_at).toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedCampaign(null)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-semibold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
