import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  KeyRound, 
  Database, 
  Mail, 
  Send, 
  CheckCircle2, 
  AlertCircle, 
  ShieldCheck, 
  Save, 
  ExternalLink,
  Server,
  Info,
  HelpCircle,
  RefreshCw,
  Copy,
  Check,
  AlertTriangle,
  Globe,
  Share2,
  Plus,
  Trash2
} from 'lucide-react';
import api from '../api';
import { useToast } from '../components/Toast';
import { AVAILABLE_PLATFORMS, DEFAULT_DYNAMIC_LINKS } from './CampaignComposer';

export default function SettingsPage({ onSettingsUpdated }) {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingDb, setCheckingDb] = useState(false);
  const [copiedIp, setCopiedIp] = useState(false);

  // Provider
  const [provider, setProvider] = useState('resend'); // 'resend' or 'smtp'

  // SMTP Form states
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');

  // Diagnostic Test Email
  const [testTo, setTestTo] = useState('');
  const [testing, setTesting] = useState(false);

  // Brand Social Media & Website Defaults
  const [socialLinks, setSocialLinks] = useState({
    enabled: true,
    title: '',
    links: []
  });

  const handleAddSocialLink = (platform = 'website') => {
    const pDef = AVAILABLE_PLATFORMS.find(p => p.id === platform) || AVAILABLE_PLATFORMS[0];
    const newLink = {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 6),
      platform: pDef.id,
      label: '',
      url: ''
    };
    setSocialLinks(prev => ({
      ...prev,
      links: [...(prev.links || []), newLink]
    }));
  };

  const handleUpdateSocialLink = (id, field, value) => {
    setSocialLinks(prev => ({
      ...prev,
      links: (prev.links || []).map(item => {
        if (item.id === id) {
          return { ...item, [field]: value };
        }
        return item;
      })
    }));
  };

  const handleRemoveSocialLink = (id) => {
    setSocialLinks(prev => ({
      ...prev,
      links: (prev.links || []).filter(item => item.id !== id)
    }));
  };

  const toast = useToast();

  const handleCheckDb = async () => {
    try {
      setCheckingDb(true);
      const res = await api.post('/settings/check-mongo');
      if (res.data.connected) {
        toast.success(res.data.message);
      } else {
        toast.error(res.data.message);
      }
      await loadSettings();
      if (onSettingsUpdated) onSettingsUpdated();
    } catch (err) {
      toast.error('Failed to ping MongoDB Atlas.');
    } finally {
      setCheckingDb(false);
    }
  };

  const handleCopyIp = (ip) => {
    navigator.clipboard.writeText(ip);
    setCopiedIp(true);
    toast.success(`Copied IP: ${ip}`);
    setTimeout(() => setCopiedIp(false), 2000);
  };

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await api.get('/settings');
      setSettings(res.data);
      setProvider(res.data.email_provider || 'resend');
      setSmtpHost(res.data.smtp_host || '');
      setSmtpPort(res.data.smtp_port ?? '');
      setSmtpUser(res.data.smtp_user || '');
      if (res.data.social_links) {
        const slData = res.data.social_links;
        let loadedLinks = [];
        if (Array.isArray(slData.links) && slData.links.length > 0) {
          loadedLinks = slData.links
            .filter(l => l.url && l.url.trim())
            .map((l, i) => ({
              id: l.id || String(i) + '-' + (l.platform || 'link'),
              platform: l.platform || 'website',
              label: l.label || '',
              url: l.url || ''
            }));
        }
        setSocialLinks({
          enabled: slData.enabled !== false,
          title: slData.title || '',
          links: loadedLinks
        });
      } else {
        setSocialLinks({
          enabled: true,
          title: '',
          links: []
        });
      }
    } catch (err) {
      toast.error('Failed to load settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/settings', {
        email_provider: provider,
        smtp_host: smtpHost,
        smtp_port: smtpPort ? parseInt(smtpPort, 10) : undefined,
        smtp_user: smtpUser,
        smtp_password: smtpPassword || undefined,
        smtp_use_tls: true,
        social_links: {
          enabled: socialLinks.enabled,
          title: (socialLinks.title || '').trim(),
          links: (socialLinks.links || [])
            .filter(l => l.url && l.url.trim())
            .map(l => ({
              platform: l.platform,
              label: l.label,
              url: l.url.trim()
            }))
        }
      });
      toast.success('Configuration saved successfully!');
      setSmtpPassword('');
      await loadSettings();
      if (onSettingsUpdated) onSettingsUpdated();
    } catch (err) {
      toast.error(err.message || 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendDiagnosticTest = async (e) => {
    e.preventDefault();
    if (!testTo || !testTo.includes('@')) {
      toast.error('Please enter a valid email address.');
      return;
    }

    setTesting(true);
    try {
      const res = await api.post('/settings/test-email', {
        to_email: testTo.trim(),
        subject: 'Diagnostic Test: ULMIND Email System',
        body_markdown: 'This is a live diagnostic verification email from ULMIND to confirm your mail delivery configuration and MongoDB Atlas connection are functioning 100%!',
        attachments: []
      });
      toast.success(res.data.message);
    } catch (err) {
      toast.error(err.message || 'Diagnostic test failed.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-4xl pb-12">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <span>Settings & Email Dispatcher</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Configure sender details, Gmail/SMTP credentials, and social link defaults. Resend API key is managed securely in backend <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-[11px]">.env</code>.
        </p>
      </div>

      {/* Provider Switcher Tabs */}
      <div className="bg-white rounded-2xl p-2 border border-slate-200/80 shadow-sm flex items-center gap-2">
        <button
          type="button"
          onClick={() => setProvider('resend')}
          className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            provider === 'resend'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Resend API (Cloud Engine)</span>
        </button>

        <button
          type="button"
          onClick={() => setProvider('smtp')}
          className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            provider === 'smtp'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Server className="w-4 h-4" />
          <span>Gmail / Direct SMTP (Zero Domain Verification)</span>
        </button>
      </div>

      {/* Main Settings Form */}
      <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-6">
        {/* ================= RESEND SECTION ================= */}
        {provider === 'resend' && (
          <div className="space-y-4">
            {/* Resend Sandbox Warning / Domain Note */}
            <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-900 space-y-2">
              <div className="font-bold flex items-center gap-1.5 text-amber-800">
                <Info className="w-4 h-4 text-amber-600" />
                <span>Important: Resend Free Tier Sending Policy</span>
              </div>
              <p className="leading-relaxed">
                While sending from <code className="bg-amber-100 px-1 py-0.5 rounded font-mono font-semibold">onboarding@resend.dev</code>, Resend only permits testing to your registered account email. Use your verified domain sender (<code className="bg-amber-100 px-1 py-0.5 rounded font-mono font-bold text-amber-950">noreply@ulmind.com</code>) to send to any client email.
              </p>
              <div className="pt-2 border-t border-amber-200/60 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[11px]">To send emails to ANY client address without restrictions:</span>
                <a
                  href="https://resend.com/domains"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold text-[11px] shadow-sm transition-colors"
                >
                  <span>Verify Custom Domain on Resend</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Resend Environment Key Status (Read-only, managed via backend Environment Variables) */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="flex items-center gap-2 text-xs text-slate-700">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">Resend API Key:</span>
                <span className="text-slate-500">Managed via backend <code className="bg-slate-200/70 px-1.5 py-0.5 rounded font-mono text-[11px] text-slate-800">Environment / .env</code></span>
              </div>
              {settings?.resend_api_key_configured ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Active ({settings.resend_api_key_masked})</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span>RESEND_API_KEY missing or placeholder on backend</span>
                </span>
              )}
            </div>

            {/* Auto Sender Identity (Read-only, fixed to ULMIND + Resend verified email) */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="flex items-center gap-2 text-xs text-slate-700">
                <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="font-semibold">Sender Identity (Auto):</span>
                <span className="font-bold text-slate-900">ULMIND</span>
                <span className="text-slate-400">&bull;</span>
                <code className="bg-slate-200/70 px-1.5 py-0.5 rounded font-mono text-[11px] text-slate-800">
                  {settings?.default_from_email || 'ULMIND <noreply@ulmind.com>'}
                </code>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200">
                <span>Always Auto-Applied</span>
              </span>
            </div>
          </div>
        )}

        {/* ================= SMTP / GMAIL SECTION ================= */}
        {provider === 'smtp' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200/80 text-xs text-blue-900 space-y-2">
              <div className="font-bold flex items-center gap-1.5 text-blue-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600" />
                <span>Zero Domain Verification Required!</span>
              </div>
              <p className="leading-relaxed">
                With Gmail SMTP, you can immediately send bulk emails to <strong>ANY client address</strong> (including <code className="bg-blue-100 px-1 py-0.5 rounded font-mono font-semibold">sagnikmondal011@gmail.com</code> or any company email) using your Gmail address and a free 16-character Google App Password.
              </p>
              <div className="text-[11px] text-blue-800/90 pt-1">
                <strong>How to get a Gmail App Password:</strong>
                <ol className="list-decimal pl-4 mt-1 space-y-0.5">
                  <li>Go to Google Account &rarr; Security &rarr; Enable 2-Step Verification.</li>
                  <li>Search for <strong>"App Passwords"</strong> (or visit <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="underline font-bold">myaccount.google.com/apppasswords</a>).</li>
                  <li>Create an App Password (name it "ULMIND") and paste the 16-letter code below.</li>
                </ol>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  SMTP Host
                </label>
                <input
                  type="text"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  SMTP Port
                </label>
                <input
                  type="number"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Gmail / SMTP Email Address
                </label>
                <input
                  type="email"
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Google App Password (16 characters)
                </label>
                <input
                  type="password"
                  value={smtpPassword}
                  onChange={(e) => setSmtpPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {/* Default Social Media & Website Links */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                <Share2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Default Brand & Social Media Links</h3>
                <p className="text-xs text-slate-500">Configure your Facebook, Instagram, LinkedIn, and Website defaults.</p>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer self-start sm:self-auto">
              <input
                type="checkbox"
                checked={socialLinks.enabled}
                onChange={(e) => setSocialLinks({ ...socialLinks, enabled: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
              />
              <span>Enable Social Buttons by Default</span>
            </label>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Header Title
                </label>
                <input
                  type="text"
                  value={socialLinks.title || ''}
                  onChange={(e) => setSocialLinks({ ...socialLinks, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <div className="self-end sm:self-auto sm:pt-4">
                <button
                  type="button"
                  onClick={() => handleAddSocialLink('website')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Link</span>
                </button>
              </div>
            </div>

            {/* Dynamic Link Rows */}
            <div className="space-y-2.5">
              {(!socialLinks.links || socialLinks.links.length === 0) ? (
                <div className="text-center py-6 px-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <p className="text-xs text-slate-500 font-medium">No default social links configured.</p>
                  <button
                    type="button"
                    onClick={() => handleAddSocialLink('website')}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-100 hover:bg-blue-200 text-blue-700 text-xs font-bold rounded-lg transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add First Link</span>
                  </button>
                </div>
              ) : (
                socialLinks.links.map((link, index) => {
                  const currPlatform = AVAILABLE_PLATFORMS.find(p => p.id === link.platform) || AVAILABLE_PLATFORMS[0];
                  return (
                    <div
                      key={link.id || index}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200 transition-all hover:border-slate-300"
                    >
                      <div className="flex items-center justify-between sm:justify-start gap-1">
                        <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-500 flex items-center justify-center">
                          {index + 1}
                        </span>
                        <span className="text-lg hidden sm:inline-block pl-1">
                          {currPlatform.icon}
                        </span>
                      </div>

                      <div className="w-full sm:w-44 shrink-0">
                        <select
                          value={link.platform}
                          onChange={(e) => handleUpdateSocialLink(link.id, 'platform', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        >
                          {AVAILABLE_PLATFORMS.map((plat) => (
                            <option key={plat.id} value={plat.id}>
                              {plat.icon} {plat.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="w-full sm:w-36 shrink-0">
                        <input
                          type="text"
                          value={link.label}
                          onChange={(e) => handleUpdateSocialLink(link.id, 'label', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <input
                          type="url"
                          value={link.url}
                          onChange={(e) => handleUpdateSocialLink(link.id, 'url', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>

                      <div className="self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRemoveSocialLink(link.id)}
                          title="Remove this link"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Quick Add Presets Bar */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-bold text-slate-500 mr-1">Quick Add:</span>
              {[
                { id: 'whatsapp', label: '+ WhatsApp', icon: '💬' },
                { id: 'youtube', label: '+ YouTube', icon: '🔴' },
                { id: 'x', label: '+ X (Twitter)', icon: '🐦' },
                { id: 'instagram', label: '+ Instagram', icon: '📸' },
                { id: 'linkedin', label: '+ LinkedIn', icon: '💼' },
                { id: 'github', label: '+ GitHub', icon: '🐙' },
                { id: 'custom', label: '+ Custom Link', icon: '🔗' },
              ].map((quick) => (
                <button
                  key={quick.id}
                  type="button"
                  onClick={() => handleAddSocialLink(quick.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200/80 text-slate-700 rounded-lg text-[11px] font-semibold transition-colors"
                >
                  <span>{quick.icon}</span>
                  <span>{quick.label}</span>
                </button>
              ))}
            </div>

            {/* Helper actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
              <span>💡 These default links will be automatically pre-filled when you compose new email blasts.</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSocialLinks({
                    enabled: true,
                    title: '',
                    links: DEFAULT_DYNAMIC_LINKS
                  })}
                  className="text-blue-600 hover:text-blue-700 font-bold hover:underline"
                >
                  Reset Default Pack
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => setSocialLinks(prev => ({ ...prev, links: [] }))}
                  className="text-slate-500 hover:text-slate-700 font-semibold hover:underline"
                >
                  Clear All
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
          </button>
        </div>
      </form>

      {/* Database Status Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">MongoDB Atlas Connection</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCheckDb}
              disabled={checkingDb}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${checkingDb ? 'animate-spin text-blue-600' : ''}`} />
              <span>{checkingDb ? 'Testing Connection...' : 'Test & Reconnect'}</span>
            </button>
            {settings?.mongodb_connected ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/60">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Active & Connected</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200/60">
                <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                <span>Offline / IP Blocked</span>
              </span>
            )}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 space-y-1">
          <div><strong>Cluster:</strong> {settings?.mongodb_cluster || 'cluster0.rxphxq0.mongodb.net'}</div>
          <div><strong>Database:</strong> {settings?.database_name || 'bulk_mailer_db'}</div>
          <div><strong>Active Provider:</strong> <span className="uppercase text-blue-600 font-bold">{settings?.email_provider || 'resend'}</span></div>
        </div>

        {!settings?.mongodb_connected && (
          <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/80 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <p className="font-bold text-amber-900">Why is MongoDB showing Offline?</p>
                <p className="text-amber-800 leading-relaxed">
                  {settings?.mongodb_error ||
                    'Either MONGODB_URI is missing/placeholder on the backend host (e.g. Render Environment), or MongoDB Atlas Network Access does not allow the backend server IP.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-white/90 rounded-lg border border-amber-200 text-xs">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-slate-500" />
                <span className="text-slate-600">{settings?.client_ip ? 'Backend IP:' : 'Recommended Atlas Rule:'}</span>
                <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                  {settings?.client_ip || '0.0.0.0/0'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyIp(settings?.client_ip || '0.0.0.0/0')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 transition-colors self-start sm:self-auto"
              >
                {copiedIp ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                <span>{copiedIp ? 'Copied!' : settings?.client_ip ? 'Copy IP' : 'Copy 0.0.0.0/0'}</span>
              </button>
            </div>

            <div className="text-[12px] text-amber-900 space-y-1.5 pl-1">
              <p className="font-semibold">Quick Fix (takes 30 seconds):</p>
              <ol className="list-decimal list-inside space-y-1 text-amber-800">
                <li>In your backend host (<strong>Render &rarr; Environment</strong>), ensure real <code className="bg-amber-100 px-1 py-0.5 rounded">MONGODB_URI</code>, <code className="bg-amber-100 px-1 py-0.5 rounded">RESEND_API_KEY</code>, and <code className="bg-amber-100 px-1 py-0.5 rounded">DEFAULT_FROM_EMAIL</code> are set (no placeholders).</li>
                <li>Log in to <a href="https://cloud.mongodb.com" target="_blank" rel="noreferrer" className="text-blue-700 underline font-medium">cloud.mongodb.com</a> &rarr; <strong>Security &rarr; Network Access</strong>.</li>
                <li>Click <strong>Add IP Address</strong> &rarr; Select <strong>Allow Access from Anywhere (<code className="bg-amber-100 px-1 py-0.5 rounded">0.0.0.0/0</code>)</strong> (required for cloud hosts like Render).</li>
                <li>Click <strong>Confirm</strong>, save Render env vars, and click <strong>Test &amp; Reconnect</strong> above.</li>
              </ol>
            </div>
          </div>
        )}
      </div>

      {/* Instant Diagnostic Test Email */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50/60 rounded-2xl p-6 border border-blue-200/80 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Send className="w-5 h-5 text-blue-600" />
            <h3 className="font-bold text-blue-950 text-sm">Send Instant Diagnostic Test Email</h3>
          </div>
          {provider === 'resend' && settings?.resend_account_email && (
            <button
              type="button"
              onClick={() => setTestTo(settings.resend_account_email)}
              className="text-[11px] font-semibold text-blue-600 hover:underline"
            >
              Use Resend Account Email ({settings.resend_account_email})
            </button>
          )}
        </div>

        <p className="text-xs text-blue-900/80 leading-relaxed">
          Verify your {provider === 'resend' ? 'Resend' : 'Gmail / SMTP'} credentials right now by sending a real test email with attachments.
        </p>

        <form onSubmit={handleSendDiagnosticTest} className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <input
            type="email"
            required
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
            className="w-full sm:flex-1 px-3.5 py-2.5 bg-white border border-blue-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-mono"
          />
          <button
            type="submit"
            disabled={testing}
            className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-sm transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {testing ? 'Sending...' : 'Send Test Email'}
          </button>
        </form>
      </div>
    </div>
  );
}
