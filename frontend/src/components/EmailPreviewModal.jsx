import React, { useState, useEffect, useRef } from 'react';
import { X, Monitor, Smartphone, Send, AlertCircle, Info, ExternalLink, Check, Loader2, Globe } from 'lucide-react';
import api from '../api';
import { useToast } from './Toast';

const LANG_OPTIONS = [
  { code: 'bn', label: 'বাংলা (Original)' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'gu', label: 'ગુજરાતી' },
  { code: 'or', label: 'ଓଡ଼ିଆ' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'mr', label: 'मराठी' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'ml', label: 'മലയാളം' },
  { code: 'as', label: 'অসমীয়া' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'ur', label: 'اردو' },
  { code: 'ne', label: 'नेपाली' }
];

export default function EmailPreviewModal({ isOpen, onClose, html, subject, graphicFlyer, attachments, fromName, fromEmail, bodyMarkdown }) {
  const [device, setDevice] = useState('desktop');
  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [sandboxError, setSandboxError] = useState(null);
  const [resendAccountEmail, setResendAccountEmail] = useState('samiran.samanta.dev@gmail.com');
  const [currentHtml, setCurrentHtml] = useState(html);
  const [selectedLang, setSelectedLang] = useState('bn');
  const [translating, setTranslating] = useState(false);
  const iframeRef = useRef(null);
  const toast = useToast();

  useEffect(() => {
    setCurrentHtml(html);
    setSelectedLang('bn');
  }, [html]);

  useEffect(() => {
    if (isOpen) {
      setSandboxError(null);
      api.get('/settings').then((res) => {
        if (res.data.resend_account_email) {
          setResendAccountEmail(res.data.resend_account_email);
        }
      }).catch(() => {});
    }
  }, [isOpen]);

  const handleSwitchLanguage = async (langCode) => {
    setSelectedLang(langCode);
    setTranslating(true);
    try {
      const res = await api.post('/campaigns/preview-html', {
        subject: subject || 'Email Preview',
        body_markdown: bodyMarkdown,
        from_name: fromName,
        graphic_flyer: graphicFlyer,
        attachments: attachments || [],
        lang: langCode
      });
      setCurrentHtml(res.data.html);
      const chosen = LANG_OPTIONS.find(l => l.code === langCode);
      toast.success(`Preview converted to: ${chosen ? chosen.label : langCode}`);
    } catch (err) {
      toast.error('Could not translate email preview.');
    } finally {
      setTranslating(false);
    }
  };

  if (!isOpen) return null;

  const handleSendTest = async (e) => {
    e.preventDefault();
    if (!testEmail || !testEmail.includes('@')) {
      toast.error('Please enter a valid test email address.');
      return;
    }

    setSendingTest(true);
    setSandboxError(null);
    try {
      await api.post('/settings/test-email', {
        to_email: testEmail.trim(),
        subject: `[TEST] ${subject || 'Preview'}`,
        body_markdown: bodyMarkdown,
        graphic_flyer: graphicFlyer,
        attachments: attachments || [],
        from_name: fromName,
        from_email: fromEmail
      });
      toast.success(`Test email sent to ${testEmail}! Check your inbox.`);
    } catch (err) {
      const errMsg = err.message || '';
      if (errMsg.includes('Resend Sandbox') || errMsg.includes('only send testing emails')) {
        setSandboxError(errMsg);
      }
      toast.error(errMsg || 'Failed to send test email.');
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div>
            <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
              Email Visual Preview
              <span className="text-xs font-normal text-slate-500">({subject || 'Untitled Subject'})</span>
            </h3>
            <p className="text-xs text-slate-500">Verified HTML rendering with attachments across all modern email clients</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Device Switcher */}
            <div className="flex items-center bg-slate-200/80 p-0.5 rounded-lg text-slate-600">
              <button
                onClick={() => setDevice('desktop')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                  device === 'desktop' ? 'bg-white text-slate-900 shadow-sm' : 'hover:text-slate-900'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                onClick={() => setDevice('mobile')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                  device === 'mobile' ? 'bg-white text-slate-900 shadow-sm' : 'hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick Test Email Bar */}
        <div className="px-6 py-2.5 bg-blue-50/70 border-b border-blue-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-blue-900 font-medium">Send real test to:</span>
            {resendAccountEmail && testEmail !== resendAccountEmail && (
              <button
                type="button"
                onClick={() => setTestEmail(resendAccountEmail)}
                className="text-[11px] text-blue-600 hover:underline font-semibold"
              >
                (Use {resendAccountEmail})
              </button>
            )}
          </div>
          <form onSubmit={handleSendTest} className="flex items-center gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              className="px-3 py-1 bg-white border border-blue-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 w-64 font-mono"
            />
            <button
              type="submit"
              disabled={sendingTest}
              className="flex items-center gap-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
            >
              <Send className="w-3 h-3" />
              <span>{sendingTest ? 'Sending...' : 'Send Test'}</span>
            </button>
          </form>
        </div>

        {/* Sandbox Notice Banner if 403 happened */}
        {sandboxError && (
          <div className="px-6 py-3 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-start justify-between gap-3 animate-fadeIn">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-900 leading-snug">
                  Resend Free Tier Restriction:
                </p>
                <p className="text-amber-800 text-[11px] mt-0.5 leading-relaxed">
                  With <code className="bg-amber-100 px-1 py-0.5 rounded font-mono">onboarding@resend.dev</code>, Resend only allows testing to your registered account: <code className="bg-amber-100 px-1 py-0.5 rounded font-mono font-bold">{resendAccountEmail}</code>.
                </p>
                <div className="flex items-center gap-3 mt-1.5">
                  <button
                    onClick={() => {
                      setTestEmail(resendAccountEmail);
                      setSandboxError(null);
                    }}
                    className="text-xs font-bold text-amber-900 bg-amber-200/80 hover:bg-amber-300 px-2 py-0.5 rounded transition-colors"
                  >
                    Click to fill {resendAccountEmail} &rarr;
                  </button>
                  <span className="text-[11px] text-amber-700">or switch to Gmail SMTP in Settings to send to any address!</span>
                </div>
              </div>
            </div>
            <button onClick={() => setSandboxError(null)} className="text-amber-500 hover:text-amber-700 p-0.5">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Multi-Language Instant Converter Bar */}
        <div className="px-6 py-2.5 bg-gradient-to-r from-red-950 via-amber-950 to-red-950 border-b border-amber-500/20 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-amber-300 font-bold flex items-center gap-1.5 text-xs">
              <Globe className="w-3.5 h-3.5" />
              <span>Multi-Language Switcher:</span>
            </span>
            {translating && (
              <span className="text-[11px] text-amber-200 animate-pulse flex items-center gap-1 font-semibold">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Translating email...</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 max-w-full">
            {LANG_OPTIONS.map((l) => {
              const isActive = selectedLang === l.code;
              return (
                <button
                  key={l.code}
                  type="button"
                  disabled={translating}
                  onClick={() => handleSwitchLanguage(l.code)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-amber-300 text-red-950 font-bold shadow-sm scale-105 ring-1 ring-white'
                      : 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'
                  }`}
                >
                  {l.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body Iframe */}
        <div className="flex-1 bg-slate-100 p-4 sm:p-6 overflow-y-auto flex justify-center items-start">
          <div
            className={`transition-all duration-300 bg-white rounded-xl shadow-lg border border-slate-200/80 overflow-hidden ${
              device === 'mobile' ? 'w-[375px] min-h-[600px]' : 'w-full max-w-[650px] min-h-[500px]'
            }`}
          >
            <iframe
              ref={iframeRef}
              title="Email Preview"
              srcDoc={currentHtml}
              className="w-full h-[650px] border-none"
              sandbox="allow-same-origin allow-popups"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
