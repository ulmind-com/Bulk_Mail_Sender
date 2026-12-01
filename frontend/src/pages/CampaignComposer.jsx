import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Eye, 
  Users, 
  Sparkles, 
  Paperclip, 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  ArrowRight,
  Filter,
  Check,
  AlertTriangle,
  ExternalLink,
  Server,
  Image as ImageIcon,
  Palette,
  Flame,
  Globe,
  UploadCloud,
  Layers,
  X,
  Trash2,
  RotateCcw,
  Share2,
  Link2,
  Plus
} from 'lucide-react';
import api, { resolveBackendUrl } from '../api';
import FileUploadManager from '../components/FileUploadManager';
import EmailPreviewModal from '../components/EmailPreviewModal';
import { useToast } from '../components/Toast';

const DIWALI_LANGUAGES = [
  { label: 'English', url: '#' },
  { label: 'বাংলা', url: '#' },
  { label: 'हिन्दी', url: '#' },
  { label: 'ગુજરાતી', url: '#' },
  { label: 'ଓଡ଼ିଆ', url: '#' },
  { label: 'ਪੰਜਾਬੀ', url: '#' },
  { label: 'தமிழ்', url: '#' },
  { label: 'मराठी', url: '#' },
  { label: 'తెలుగు', url: '#' },
  { label: 'മലയാളം', url: '#' },
  { label: 'অসমীয়া', url: '#' },
  { label: 'ಕನ್ನಡ', url: '#' },
  { label: 'اردو', url: '#' },
  { label: 'মণিপুরী', url: '#' },
  { label: 'नेपाली', url: '#' },
];

const DIWALI_FOOTER_CARDS = [
  {
    avatar_url: '/uploads/diwali_assets/card_avatar1.png',
    title: 'প্রধানমন্ত্রীর সাথে যুক্ত হোন',
    subtitle: 'সোশ্যাল মিডিয়া আপডেট',
    url: 'https://pmindia.gov.in'
  },
  {
    avatar_url: '/uploads/diwali_assets/card_avatar2.png',
    title: 'সর্বশেষ আপডেটের জন্য মাইগভ ভিজিট করুন',
    subtitle: 'mygov.in',
    url: 'https://mygov.in'
  }
];

const FESTIVAL_ACCENTS = [
  {
    id: 'diwali',
    label: 'Diwali (প্রদীপ)',
    icon: '🪔',
    badge: 'Diwali',
    description: 'Festive Diyas',
    assetUrl: '/uploads/festival_assets/diwali_diyas.png',
    defaultBg: '#7c1912',
    accentColor: '#fef08a'
  },
  {
    id: 'christmas',
    label: 'Christmas (বড়দিন)',
    icon: '🎄',
    badge: 'Xmas',
    description: 'Golden Bells & Ribbon',
    assetUrl: '/uploads/festival_assets/christmas_bells.png',
    defaultBg: '#881337',
    accentColor: '#fde047'
  },
  {
    id: 'new_year',
    label: 'New Year (বর্ষবরণ)',
    icon: '🎆',
    badge: '2027',
    description: 'Fireworks & Sparkles',
    assetUrl: '/uploads/festival_assets/new_year_celebration.png',
    defaultBg: '#0f172a',
    accentColor: '#fef08a'
  },
  {
    id: 'independence_day',
    label: 'Independence Day (স্বাধীনতা দিবস)',
    icon: '🇮🇳',
    badge: 'National',
    description: 'Tricolor & Ashoka Chakra',
    assetUrl: '/uploads/festival_assets/independence_day.png',
    defaultBg: '#78350f',
    accentColor: '#fde047'
  },
  {
    id: 'none',
    label: 'No Accent',
    icon: '🚫',
    badge: 'Clean',
    description: 'Without Illustration',
    assetUrl: null,
    defaultBg: '#7c1912',
    accentColor: '#ffffff'
  }
];

export const AVAILABLE_PLATFORMS = [
  { id: 'website', label: 'Website', icon: '🌐', placeholder: '' },
  { id: 'facebook', label: 'Facebook', icon: '📘', placeholder: '' },
  { id: 'instagram', label: 'Instagram', icon: '📸', placeholder: '' },
  { id: 'linkedin', label: 'LinkedIn', icon: '💼', placeholder: '' },
  { id: 'youtube', label: 'YouTube', icon: '🔴', placeholder: '' },
  { id: 'whatsapp', label: 'WhatsApp', icon: '💬', placeholder: '' },
  { id: 'x', label: 'X / Twitter', icon: '🐦', placeholder: '' },
  { id: 'github', label: 'GitHub', icon: '🐙', placeholder: '' },
  { id: 'telegram', label: 'Telegram', icon: '✈️', placeholder: '' },
  { id: 'custom', label: 'Custom Link', icon: '🔗', placeholder: '' },
];

export const DEFAULT_DYNAMIC_LINKS = [
  { id: '1', platform: 'website', label: '', url: '' },
  { id: '2', platform: 'facebook', label: '', url: '' },
  { id: '3', platform: 'instagram', label: '', url: '' },
  { id: '4', platform: 'linkedin', label: '', url: '' },
];

export default function CampaignComposer({ onNavigate }) {
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [contactsCount, setContactsCount] = useState(0);
  const [availableTags, setAvailableTags] = useState([]);
  const [settings, setSettings] = useState(null);
  
  // Design Layout Mode: 'flyer' (like 2nd PDF) or 'standard'
  const [designMode, setDesignMode] = useState('flyer');

  // Selected Festival Accent
  const [selectedFestival, setSelectedFestival] = useState('diwali');

  // Form State - Pure blank & clean by default as requested
  const [campaignTitle, setCampaignTitle] = useState('');
  const [subject, setSubject] = useState('');
  
  // Body Markdown - Empty by default
  const [bodyMarkdown, setBodyMarkdown] = useState('');

  // Graphic Flyer State - 2nd PDF Theme active by default
  const [graphicFlyer, setGraphicFlyer] = useState({
    enabled: true,
    hero_banner_url: '',
    bg_color: '#7c1912', // Rich royal festive maroon matching 2nd PDF
    text_color: '#ffffff',
    accent_type: 'diwali',
    accent_image_url: '/uploads/festival_assets/diwali_diyas.png',
    sign_off_name: '',
    buttons_title: 'এই পত্রটি আপনার পছন্দের ভাষায় পড়ুন',
    buttons: []
  });

  // Toggles for flyer elements
  const [includeDiyas, setIncludeDiyas] = useState(true);
  const [includeLanguages, setIncludeLanguages] = useState(false);
  const [includeSocialLinks, setIncludeSocialLinks] = useState(true);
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
  const [isDraggingBanner, setIsDraggingBanner] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  // File Attachments State (for additional documents)
  const [attachments, setAttachments] = useState([]);

  // Custom Accent Upload (Auto BG Remove)
  const [customAccentUrl, setCustomAccentUrl] = useState('');
  const [uploadingAccent, setUploadingAccent] = useState(false);

  // Target Filter & Particular Client Selection
  const [activeContacts, setActiveContacts] = useState([]);
  const [targetType, setTargetType] = useState('all');
  const [selectedTag, setSelectedTag] = useState('');
  const [selectedRecipientIds, setSelectedRecipientIds] = useState([]);
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [singleEmail, setSingleEmail] = useState('');

  // Preview Modal
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Sending progress state
  const [isSending, setIsSending] = useState(false);
  const [activeCampaignId, setActiveCampaignId] = useState(null);
  const [campaignProgress, setCampaignProgress] = useState(null);
  const [failedLogs, setFailedLogs] = useState([]);

  const toast = useToast();

  useEffect(() => {
    const fetchAudience = async () => {
      try {
        setLoadingContacts(true);
        const [contactsRes, tagsRes, settingsRes] = await Promise.all([
          api.get('/contacts?status=active'),
          api.get('/contacts/tags'),
          api.get('/settings')
        ]);
        setActiveContacts(contactsRes.data || []);
        setContactsCount((contactsRes.data || []).length);
        setAvailableTags(tagsRes.data);
        setSettings(settingsRes.data);
        if (settingsRes.data.social_links) {
          const slData = settingsRes.data.social_links;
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
          if (loadedLinks.length > 0 || (slData.title && slData.title.trim())) {
            setSocialLinks({
              enabled: slData.enabled !== false,
              title: slData.title || '',
              links: loadedLinks
            });
          }
          if (typeof slData.enabled === 'boolean') {
            setIncludeSocialLinks(slData.enabled);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingContacts(false);
      }
    };
    fetchAudience();
  }, []);

  // Quick Preset Loader: Loads exact Diwali PDF layout
  const handleLoadDiwaliPreset = () => {
    setDesignMode('flyer');
    setCampaignTitle('Happy Diwali Festival Greetings');
    setSubject('Happy Diwali to You!');
    setIncludeDiyas(true);
    setIncludeLanguages(true);
    setIncludeSocialLinks(true);
    setSocialLinks({
      enabled: true,
      title: 'আমাদের সাথে যুক্ত থাকুন',
      links: [
        { id: '1', platform: 'website', label: 'PM India Portal', url: 'https://pmindia.gov.in' },
        { id: '2', platform: 'facebook', label: 'Facebook', url: 'https://facebook.com/narendramodi' },
        { id: '3', platform: 'x', label: 'X / Twitter', url: 'https://x.com/narendramodi' },
        { id: '4', platform: 'youtube', label: 'YouTube', url: 'https://youtube.com/@narendramodi' },
      ]
    });
    setGraphicFlyer({
      enabled: true,
      hero_banner_url: '/uploads/diwali_assets/asset_p0_X13.png',
      bg_color: '#7c1912',
      text_color: '#ffffff',
      accent_image_url: '/uploads/diwali_assets/diya_lamps.png',
      sign_off_name: 'আপনাদের,\nনরেন্দ্র মোদি',
      buttons_title: 'এই পত্রটি আপনার পছন্দের ভাষায় পড়ুন',
      buttons: DIWALI_LANGUAGES
    });
    setBodyMarkdown(
`আমার প্রিয় দেশবাসী,

দীপাবলির পুণ্যলগ্নে আন্তরিক শুভেচ্ছা ও অভিনন্দন জানাই!

এই উৎসব অন্ধকারের বিরুদ্ধে আলোর, অশুভর বিরুদ্ধে শুভর এবং হতাশার বিরুদ্ধে আশার চিরন্তন জয়ের উদযাপন।

দীপাবলি আমাদের সমৃদ্ধ ঐতিহ্য ও পারস্পরিক বন্ধনকে আরও সুদৃঢ় করার এক বিশেষ উপলক্ষ্য।

দীপাবলির এই শুভক্ষণ প্রতিটি ঘরে সুখ, সমৃদ্ধি ও সম্প্রীতি নিয়ে আসুক এই প্রার্থনা করি।

এই উৎসব আমাদের সকলকে সংবেদনশীল হতে, ইতিবাচক মনোভাব গ্রহণ করতে এবং এক উজ্জ্বল ভবিষ্যৎ গড়ার লক্ষ্যে এগিয়ে যেতে অনুপ্রাণিত করুক।

আসুন নতুন উদ্যম ও দৃঢ় সংকল্প নিয়ে এক সমৃদ্ধ ও বিকশিত ভারত গড়ার পথে এগিয়ে চলি।

আপনাদের সকলকে আরও একবার জানাই দীপাবলির আন্তরিক শুভেচ্ছা!`
    );
    toast.success('Exact Happy Diwali (PDF-style) template loaded!');
  };

  // Clear all fields to fresh empty state
  const handleClearAll = () => {
    setCampaignTitle('');
    setSubject('');
    setBodyMarkdown('');
    setIncludeDiyas(true);
    setIncludeLanguages(false);
    setIncludeSocialLinks(true);
    setSocialLinks({
      enabled: true,
      title: '',
      links: []
    });
    setGraphicFlyer({
      enabled: true,
      hero_banner_url: '',
      bg_color: '#7c1912',
      text_color: '#ffffff',
      accent_type: 'diwali',
      accent_image_url: '/uploads/festival_assets/diwali_diyas.png',
      sign_off_name: '',
      buttons_title: 'এই পত্রটি আপনার পছন্দের ভাষায় পড়ুন',
      buttons: []
    });
    setSelectedFestival('diwali');
    setCustomAccentUrl('');
    setAttachments([]);
    toast.info('All fields cleared! Ready for your fresh content.');
  };

  // Upload custom accent image with automatic background removal
  const handleCustomAccentUpload = async (file) => {
    if (!file) return;
    setUploadingAccent(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.post('/upload/accent', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data && res.data.file_url) {
        setSelectedFestival('custom');
        setCustomAccentUrl(res.data.file_url);
        setGraphicFlyer((prev) => ({
          ...prev,
          accent_type: 'custom',
          accent_image_url: res.data.file_url,
        }));
        toast.success('Custom accent uploaded & background removed automatically!');
      }
    } catch (err) {
      toast.error(err.message || 'Could not process custom accent image.');
    } finally {
      setUploadingAccent(false);
    }
  };

  // Upload custom GD flyer banner
  const handleHeroBannerUpload = async (file) => {
    if (!file) return;
    setUploadingBanner(true);
    const formData = new FormData();
    formData.append('files', file);
    try {
      const res = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data && res.data.length > 0) {
        setGraphicFlyer((prev) => ({
          ...prev,
          hero_banner_url: res.data[0].file_url,
          enabled: true
        }));
        setDesignMode('flyer');
        toast.success(`Graphic Design "${file.name}" set as Email Top Banner!`);
      }
    } catch (err) {
      toast.error('Could not upload banner graphic.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const getEffectiveFlyerAndAttachments = () => {
    let heroUrl = graphicFlyer.hero_banner_url || '';
    let cleanAttachments = [];

    // Separate images from downloadable documents:
    // If heroUrl is not set, the first uploaded image is automatically promoted to the Top GD Banner!
    if (attachments && attachments.length > 0) {
      for (const att of attachments) {
        const name = (att.original_name || att.filename || '').toLowerCase();
        const ext = name.split('.').pop();
        if (!heroUrl && ['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
          heroUrl = att.file_url || att.file_path;
        } else {
          cleanAttachments.push(att);
        }
      }
    }

    const activePreset = FESTIVAL_ACCENTS.find(p => p.id === selectedFestival) || FESTIVAL_ACCENTS[0];
    const resolvedAccentUrl =
      selectedFestival === 'custom'
        ? (customAccentUrl || graphicFlyer.accent_image_url || null)
        : activePreset.assetUrl;

    const flyer = {
      enabled: true,
      hero_banner_url: heroUrl,
      bg_color: graphicFlyer.bg_color || '#7c1912',
      text_color: '#ffffff',
      accent_type: selectedFestival,
      accent_image_url: resolvedAccentUrl,
      sign_off_name: graphicFlyer.sign_off_name || '',
      buttons_title: 'এই পত্রটি আপনার পছন্দের ভাষায় পড়ুন',
      buttons: includeLanguages ? (graphicFlyer.buttons?.length > 0 ? graphicFlyer.buttons : DIWALI_LANGUAGES) : [],
      footer_cards: [],
      social_links: includeSocialLinks ? {
        enabled: true,
        title: socialLinks.title || 'আমাদের সাথে যুক্ত থাকুন',
        links: (socialLinks.links || [])
          .filter(l => l.url && l.url.trim() && l.url.trim() !== '#')
          .map(l => ({
            platform: l.platform,
            label: l.label,
            url: l.url.trim()
          }))
      } : { enabled: false }
    };

    return { flyer, cleanAttachments };
  };

  const getEffectiveFlyer = () => getEffectiveFlyerAndAttachments().flyer;
  const getEffectiveAttachments = () => getEffectiveFlyerAndAttachments().cleanAttachments;

  // Generate Email Preview HTML
  const handleOpenPreview = async () => {
    setLoadingPreview(true);
    const { flyer, cleanAttachments } = getEffectiveFlyerAndAttachments();
    try {
      const res = await api.post('/campaigns/preview-html', {
        subject: subject || 'Preview Email',
        body_markdown: bodyMarkdown,
        from_name: 'ULMIND',
        graphic_flyer: flyer,
        attachments: cleanAttachments
      });
      setPreviewHtml(res.data.html);
      setPreviewOpen(true);
    } catch (err) {
      toast.error('Could not generate email preview.');
    } finally {
      setLoadingPreview(false);
    }
  };

  // Effective targeted recipient count
  const getEffectiveTargetCount = () => {
    if (targetType === 'single') {
      return singleEmail.trim().includes('@') ? 1 : 0;
    }
    if (targetType === 'selected') {
      return selectedRecipientIds.length;
    }
    if (targetType === 'tags') {
      if (!selectedTag) return 0;
      return activeContacts.filter((c) => Array.isArray(c.tags) && c.tags.includes(selectedTag)).length;
    }
    return contactsCount;
  };

  const effectiveTargetCount = getEffectiveTargetCount();

  // Toggle selection of a single client contact
  const toggleRecipientSelection = (contactId) => {
    setSelectedRecipientIds((prev) =>
      prev.includes(contactId) ? prev.filter((id) => id !== contactId) : [...prev, contactId]
    );
  };

  // Launch Bulk Campaign Blast
  const handleLaunchCampaign = async () => {
    if (!subject.trim()) {
      toast.error('Please enter an email subject.');
      return;
    }
    if (targetType === 'single') {
      if (!singleEmail.trim() || !singleEmail.trim().includes('@')) {
        toast.error('Please enter a valid single client email address.');
        return;
      }
    } else if (targetType === 'selected') {
      if (selectedRecipientIds.length === 0) {
        toast.error('Please select at least one client from the directory.');
        return;
      }
    } else if (targetType === 'tags') {
      if (!selectedTag) {
        toast.error('Please select a tag to target.');
        return;
      }
    } else if (contactsCount === 0) {
      toast.error('You have 0 contacts in your directory. Please add or import client emails first.');
      return;
    }

    const confirmMsg =
      effectiveTargetCount === 1
        ? `Are you sure you want to send this email to 1 client now?`
        : `Are you sure you want to broadcast this email to ${effectiveTargetCount} client(s) now?`;
    if (!window.confirm(confirmMsg)) return;

    const { flyer, cleanAttachments } = getEffectiveFlyerAndAttachments();
    setIsSending(true);
    setFailedLogs([]);
    try {
      const res = await api.post('/campaigns?auto_send=true', {
        title: (campaignTitle.trim() || subject.trim()),
        subject: subject.trim(),
        from_name: 'ULMIND',
        from_email: settings?.default_from_email || 'ULMIND <noreply@ulmind.com>',
        body_markdown: bodyMarkdown,
        graphic_flyer: flyer,
        attachments: cleanAttachments,
        target_type: targetType,
        target_tags: targetType === 'tags' && selectedTag ? [selectedTag] : [],
        recipient_ids: targetType === 'selected' ? selectedRecipientIds : [],
        single_email: targetType === 'single' ? singleEmail.trim() : null,
      });
      setActiveCampaignId(res.data.id);
      toast.success('Campaign broadcast launched in background!');
      pollCampaignProgress(res.data.id);
    } catch (err) {
      setIsSending(false);
      toast.error(err.message || 'Failed to dispatch campaign.');
    }
  };

  // Poll progress
  const pollCampaignProgress = (campId) => {
    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/campaigns/${campId}`);
        setCampaignProgress(res.data);

        if (res.data.failed_count > 0) {
          try {
            const logsRes = await api.get(`/campaigns/${campId}/logs`);
            const onlyFailed = logsRes.data.filter((l) => l.status === 'failed');
            setFailedLogs(onlyFailed);
          } catch (e) {}
        }

        if (res.data.status === 'completed' || res.data.status === 'failed') {
          clearInterval(interval);
          setIsSending(false);
          if (res.data.status === 'completed') {
            toast.success(`Campaign completed! ${res.data.sent_count} emails delivered.`);
          } else {
            toast.error(`Campaign ended with status: ${res.data.status}. Check error details below.`);
          }
        }
      } catch (err) {
        clearInterval(interval);
        setIsSending(false);
      }
    }, 1500);
  };

  const colorPalettes = [
    { label: 'Royal Maroon (Diwali)', bg: '#7c1912', text: '#ffffff' },
    { label: 'Festive Crimson (Christmas)', bg: '#881337', text: '#ffffff' },
    { label: 'Forest Emerald (Christmas)', bg: '#064e3b', text: '#ffffff' },
    { label: 'Midnight Navy (New Year)', bg: '#0f172a', text: '#ffffff' },
    { label: 'Deep Saffron (Independence)', bg: '#78350f', text: '#ffffff' },
    { label: 'Imperial Wine', bg: '#4c0519', text: '#ffffff' },
  ];

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Send Bulk Email Blast</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200">
              2nd PDF Style Graphic Flyer
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Upload your Graphic Design (GD) flyer and content to broadcast emails styled identically to the 2nd PDF layout.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Quick Preset Loader */}
          <button
            type="button"
            onClick={handleLoadDiwaliPreset}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-amber-500 to-red-600 hover:from-amber-600 hover:to-red-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition-all"
            title="Load sample Diwali preset data to test"
          >
            <Flame className="w-4 h-4 text-amber-200" />
            <span>Load Diwali Preset</span>
          </button>

          {/* Clear All */}
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-600 text-xs sm:text-sm font-semibold rounded-xl border border-slate-200 shadow-sm transition-colors"
            title="Clear all fields to start completely fresh"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear All</span>
          </button>

          {/* Preview */}
          <button
            type="button"
            onClick={handleOpenPreview}
            disabled={loadingPreview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl border border-slate-300 shadow-sm transition-colors"
          >
            <Eye className="w-4 h-4 text-slate-500" />
            <span>{loadingPreview ? 'Rendering...' : 'Visual Preview'}</span>
          </button>

          {/* Dispatch */}
          <button
            type="button"
            onClick={handleLaunchCampaign}
            disabled={isSending || effectiveTargetCount === 0}
            className="inline-flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md shadow-blue-500/25 transition-all transform active:scale-95 disabled:opacity-50"
          >
            {isSending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Broadcasting...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>{effectiveTargetCount === 1 ? 'Send to Selected Client' : 'Dispatch Bulk Blast'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2nd PDF Theme Active Indicator */}
      <div className="bg-gradient-to-r from-red-800 to-amber-950 text-white rounded-2xl p-3 sm:p-4 shadow-sm border border-red-700/50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-sm flex items-center justify-center text-amber-300 font-bold">
            <Flame className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <span>2nd PDF Style Graphic Flyer Layout</span>
              <span className="text-[10px] bg-amber-400 text-amber-950 px-2 py-0.5 rounded font-extrabold uppercase">Default Theme</span>
            </h3>
            <p className="text-xs text-red-200">Emails will be sent with your GD image at the top in the royal maroon festive flyer layout.</p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <span className="text-xs font-semibold bg-white/20 px-3 py-1 rounded-full text-white">
            Inline CID Images
          </span>
        </div>
      </div>

      {/* Live Broadcast Progress Banner */}
      {campaignProgress && (
        <div className="bg-white rounded-2xl p-6 border-2 border-blue-500/30 shadow-lg shadow-blue-500/5 animate-fadeIn space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className={`w-3 h-3 rounded-full ${campaignProgress.status === 'sending' ? 'bg-blue-600 animate-ping' : campaignProgress.status === 'failed' ? 'bg-rose-500' : 'bg-emerald-500'}`} />
              <h4 className="font-bold text-slate-900 text-sm">
                Bulk Campaign Status: <span className={`uppercase font-extrabold ${campaignProgress.status === 'failed' ? 'text-rose-600' : 'text-blue-600'}`}>{campaignProgress.status}</span>
              </h4>
            </div>
            <span className="text-xs font-bold text-slate-700">{campaignProgress.total_recipients > 0 ? Math.round(((campaignProgress.sent_count + campaignProgress.failed_count) / campaignProgress.total_recipients) * 100) : 100}% Complete</span>
          </div>

          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 rounded-full ${campaignProgress.status === 'failed' && campaignProgress.sent_count === 0 ? 'bg-rose-500' : 'bg-gradient-to-r from-blue-600 to-indigo-600'}`}
              style={{ width: `${campaignProgress.total_recipients > 0 ? Math.round(((campaignProgress.sent_count + campaignProgress.failed_count) / campaignProgress.total_recipients) * 100) : 100}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-4 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-slate-400 block mb-0.5">Total Targeted</span>
              <span className="font-bold text-slate-800 text-base">{campaignProgress.total_recipients}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-900">
              <span className="text-emerald-600 block mb-0.5">Delivered Successfully</span>
              <span className="font-bold text-emerald-700 text-base">{campaignProgress.sent_count}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-900">
              <span className="text-rose-600 block mb-0.5">Failed / Errors</span>
              <span className="font-bold text-rose-700 text-base">{campaignProgress.failed_count}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Composer Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Section 1: Audience */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <span>Step 1: Target Audience</span>
              </h3>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800">
                <span>Sender: <strong>ULMIND</strong></span>
                <span className="text-emerald-400">•</span>
                <span className="font-mono">{settings?.default_from_email?.match(/<([^>]+)>/)?.[1] || 'noreply@ulmind.com'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Recipient Selection
                </label>
                <select
                  value={targetType}
                  onChange={(e) => setTargetType(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="all">All Active Contacts ({contactsCount} clients)</option>
                  <option value="selected">Particular Client(s) from Directory ({selectedRecipientIds.length} selected)</option>
                  <option value="single">Single Client (Enter Email Directly)</option>
                  <option value="tags">Filter by Tag</option>
                </select>
              </div>

              {targetType === 'tags' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Tag
                  </label>
                  <select
                    value={selectedTag}
                    onChange={(e) => setSelectedTag(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="">Choose a tag...</option>
                    {availableTags.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              )}

              {targetType === 'single' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Single Client Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={singleEmail}
                    onChange={(e) => setSingleEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              )}
            </div>

            {/* Particular Client Picker from Directory */}
            {targetType === 'selected' && (
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Choose Client(s) ({selectedRecipientIds.length} of {activeContacts.length} selected)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedRecipientIds(activeContacts.map((c) => c.id))}
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">•</span>
                    <button
                      type="button"
                      onClick={() => setSelectedRecipientIds([])}
                      className="text-[11px] font-semibold text-slate-500 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={contactSearchQuery}
                  onChange={(e) => setContactSearchQuery(e.target.value)}
                  aria-label="Filter clients"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />

                <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-slate-50/40">
                  {activeContacts.filter((c) => {
                    const q = contactSearchQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      (c.email || '').toLowerCase().includes(q) ||
                      (c.name || '').toLowerCase().includes(q) ||
                      (c.company || '').toLowerCase().includes(q)
                    );
                  }).length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">
                      No matching clients found.
                    </div>
                  ) : (
                    activeContacts
                      .filter((c) => {
                        const q = contactSearchQuery.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          (c.email || '').toLowerCase().includes(q) ||
                          (c.name || '').toLowerCase().includes(q) ||
                          (c.company || '').toLowerCase().includes(q)
                        );
                      })
                      .map((c) => {
                        const isChecked = selectedRecipientIds.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className={`flex items-center justify-between gap-3 px-3 py-2 cursor-pointer transition-colors ${
                              isChecked ? 'bg-blue-50/80' : 'hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleRecipientSelection(c.id)}
                                className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-mono font-semibold text-slate-800 truncate">
                                  {c.email}
                                </div>
                                {(c.name || c.company) && (
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {[c.name, c.company].filter(Boolean).join(' • ')}
                                  </div>
                                )}
                              </div>
                            </div>
                            {Array.isArray(c.tags) && c.tags.length > 0 && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                                {c.tags[0]}
                              </span>
                            )}
                          </label>
                        );
                      })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Upload Graphic Design (GD Flyer) - 2nd PDF Theme */}
          {designMode === 'flyer' && (
            <div className="bg-gradient-to-br from-red-50/60 via-amber-50/40 to-white rounded-2xl p-5 border border-red-200/90 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-red-200/60 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-sm shadow-red-600/30">
                    <Flame className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Step 2: Upload Graphic Design (GD Flyer / Banner)</h3>
                    <p className="text-[11px] text-slate-500">
                      Upload your graphic design. It will be embedded full-width at the top of your email in the 2nd PDF layout.
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-red-700 bg-red-100/90 px-3 py-1 rounded-full border border-red-200 self-start sm:self-auto">
                  2nd PDF Style Active
                </span>
              </div>

              {/* GD Image Drop & Upload Zone */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-700">
                  Top Hero Graphic (GD Image - PNG, JPG, WEBP)
                </label>

                {graphicFlyer.hero_banner_url ? (
                  <div className="rounded-2xl border-2 border-red-300 bg-white p-3 space-y-3 shadow-sm">
                    <div className="relative rounded-xl overflow-hidden bg-slate-900 max-h-60 flex justify-center items-center group">
                      <img
                        src={resolveBackendUrl(graphicFlyer.hero_banner_url)}
                        alt="Uploaded Graphic Design"
                        className="object-contain max-h-60 w-full"
                      />
                      <div className="absolute top-2 right-2 flex items-center gap-2">
                        <span className="px-2.5 py-1 bg-emerald-600/90 text-white rounded-lg text-[11px] font-bold shadow">
                          ✅ Active as Email Top Banner
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs">
                      <span className="font-mono text-slate-600 truncate max-w-xs text-[11px]">
                        {graphicFlyer.hero_banner_url}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg border border-slate-300 transition-colors">
                          <UploadCloud className="w-3.5 h-3.5 text-slate-500" />
                          <span>Replace Image</span>
                          <input
                            type="file"
                            accept="image/png, image/jpeg, image/jpg, image/webp"
                            className="hidden"
                            onChange={(e) => e.target.files?.[0] && handleHeroBannerUpload(e.target.files[0])}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setGraphicFlyer((prev) => ({ ...prev, hero_banner_url: '' }))}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-rose-600 hover:bg-rose-50 font-semibold rounded-lg border border-rose-200 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsDraggingBanner(true); }}
                    onDragLeave={(e) => { e.preventDefault(); setIsDraggingBanner(false); }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingBanner(false);
                      if (e.dataTransfer.files?.[0]) handleHeroBannerUpload(e.dataTransfer.files[0]);
                    }}
                    className={`border-2 border-dashed rounded-2xl p-7 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-2.5 ${
                      isDraggingBanner
                        ? 'border-red-500 bg-red-100/50 scale-[0.99]'
                        : 'border-red-300 hover:border-red-500 bg-white/80 hover:bg-white'
                    }`}
                  >
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/jpg, image/webp"
                      className="hidden"
                      id="gd-banner-input"
                      onChange={(e) => e.target.files?.[0] && handleHeroBannerUpload(e.target.files[0])}
                    />
                    <div className="w-12 h-12 rounded-2xl bg-red-100 border border-red-200 flex items-center justify-center text-red-600 shadow-sm">
                      {uploadingBanner ? <Loader2 className="w-6 h-6 animate-spin" /> : <UploadCloud className="w-6 h-6" />}
                    </div>
                    <div>
                      <label htmlFor="gd-banner-input" className="cursor-pointer text-sm font-bold text-red-700 hover:underline block">
                        {uploadingBanner ? 'Uploading Graphic Design...' : 'Click to upload Graphic Design (GD)'}
                      </label>
                      <p className="text-xs text-slate-500 mt-0.5">
                        or drag & drop your flyer image here (PNG, JPG, JPEG, WEBP)
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setGraphicFlyer((prev) => ({ ...prev, hero_banner_url: '/uploads/diwali_assets/asset_p0_X13.png' }));
                          toast.success('Loaded Diwali preset banner!');
                        }}
                        className="text-[11px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-3 py-1 rounded-lg transition-colors shadow-2xs"
                      >
                        ✨ Or Use Sample Diwali Banner
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Background Theme Color Selector */}
              <div className="space-y-2 pt-2 border-t border-red-200/50">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Palette className="w-4 h-4 text-red-600" />
                  <span>Card Background Theme Color (Default: Royal Maroon like 2nd PDF)</span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  {colorPalettes.map((p) => (
                    <button
                      key={p.bg}
                      type="button"
                      onClick={() => setGraphicFlyer({ ...graphicFlyer, bg_color: p.bg, text_color: p.text })}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                        graphicFlyer.bg_color === p.bg
                          ? 'border-red-600 ring-2 ring-red-500/20 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: p.bg }} />
                      <span className="text-slate-700">{p.label}</span>
                    </button>
                  ))}
                  
                  {/* Custom Color Picker */}
                  <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2 py-1">
                    <input
                      type="color"
                      value={graphicFlyer.bg_color}
                      onChange={(e) => setGraphicFlyer({ ...graphicFlyer, bg_color: e.target.value })}
                      className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="text-xs font-mono text-slate-700 px-1 select-all">{graphicFlyer.bg_color}</span>
                  </div>
                </div>
              </div>

              {/* Festival Accent Selection (Background Removed Transparent PNG) */}
              <div className="space-y-3 pt-3 border-t border-red-200/50">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Select Festival Accent (Transparent PNG)</span>
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Choose which festive motif appears centered in your email. Background is cleanly removed for all options.
                    </p>
                  </div>
                  {selectedFestival !== 'none' && (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full self-start sm:self-auto">
                      ✓ Transparent Background Active
                    </span>
                  )}
                </div>

                {/* Festival Grid Selector + Custom Accent Upload */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {FESTIVAL_ACCENTS.map((item) => {
                    const isSelected = selectedFestival === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedFestival(item.id);
                          setGraphicFlyer(prev => ({
                            ...prev,
                            accent_type: item.id,
                            accent_image_url: item.assetUrl
                          }));
                          toast.info(`Festival accent set to: ${item.label}`);
                        }}
                        className={`relative p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 ${
                          isSelected
                            ? 'border-red-600 bg-red-50/80 ring-2 ring-red-500/20 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xl">{item.icon}</span>
                          {isSelected && (
                            <span className="w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] font-bold">
                              ✓
                            </span>
                          )}
                        </div>

                        {/* Image Preview Thumbnail with subtle dark backdrop to showcase transparency */}
                        {item.assetUrl ? (
                          <div className="w-full h-14 rounded-lg bg-slate-900/90 flex items-center justify-center p-1 overflow-hidden border border-slate-700/30">
                            <img
                              src={resolveBackendUrl(item.assetUrl)}
                              alt={item.label}
                              className="max-h-12 w-auto object-contain drop-shadow"
                            />
                          </div>
                        ) : (
                          <div className="w-full h-14 rounded-lg bg-slate-100 flex items-center justify-center text-[11px] text-slate-400 font-semibold border border-dashed border-slate-200">
                            No Accent
                          </div>
                        )}

                        <div>
                          <div className="font-bold text-xs text-slate-800 leading-tight">
                            {item.label}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                            {item.description}
                          </div>
                        </div>

                        {/* Quick Match Theme Button */}
                        {isSelected && item.defaultBg && graphicFlyer.bg_color !== item.defaultBg && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setGraphicFlyer(prev => ({ ...prev, bg_color: item.defaultBg }));
                              toast.success(`Theme color updated to match ${item.label}!`);
                            }}
                            className="mt-1 w-full text-[10px] font-bold text-red-700 hover:text-red-900 bg-red-100 hover:bg-red-200/80 py-1 px-1.5 rounded-md transition-colors text-center"
                          >
                            Apply Color ({item.defaultBg})
                          </button>
                        )}
                      </button>
                    );
                  })}

                  {/* 6th Card: Custom User Accent Upload (Auto Background Removal) */}
                  <div
                    onClick={() => {
                      setSelectedFestival('custom');
                      setGraphicFlyer(prev => ({
                        ...prev,
                        accent_type: 'custom',
                        accent_image_url: customAccentUrl || prev.accent_image_url
                      }));
                    }}
                    className={`relative p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                      selectedFestival === 'custom'
                        ? 'border-red-600 bg-red-50/80 ring-2 ring-red-500/20 shadow-sm'
                        : 'border-dashed border-red-300 bg-white hover:border-red-500 hover:bg-red-50/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xl">🖼️</span>
                      {selectedFestival === 'custom' && (
                        <span className="w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] font-bold">
                          ✓
                        </span>
                      )}
                    </div>

                    {customAccentUrl ? (
                      <div className="w-full h-14 rounded-lg bg-slate-900/90 flex items-center justify-center p-1 overflow-hidden border border-slate-700/30">
                        <img
                          src={resolveBackendUrl(customAccentUrl)}
                          alt="Custom Accent"
                          className="max-h-12 w-auto object-contain drop-shadow"
                        />
                      </div>
                    ) : (
                      <label className="w-full h-14 rounded-lg bg-red-50/70 hover:bg-red-100/70 flex flex-col items-center justify-center text-[10px] text-red-700 font-bold border border-dashed border-red-300 cursor-pointer transition-colors text-center px-1">
                        {uploadingAccent ? (
                          <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                        ) : (
                          <>
                            <UploadCloud className="w-4 h-4 text-red-600 mb-0.5" />
                            <span>Upload Image</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/png, image/jpeg, image/jpg, image/webp, image/gif"
                          className="hidden"
                          onChange={(e) => e.target.files?.[0] && handleCustomAccentUpload(e.target.files[0])}
                        />
                      </label>
                    )}

                    <div>
                      <div className="font-bold text-xs text-slate-800 leading-tight">
                        Custom Accent
                      </div>
                      <div className="text-[10px] text-emerald-700 font-semibold mt-0.5 leading-snug">
                        Auto BG Remove
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expanded Custom Accent Preview & Upload Controls when Custom Accent is active */}
                {selectedFestival === 'custom' && (
                  <div className="p-3.5 rounded-xl bg-white border border-red-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-16 rounded-xl bg-slate-900 flex items-center justify-center p-1.5 border border-slate-700 shrink-0 overflow-hidden">
                        {uploadingAccent ? (
                          <Loader2 className="w-5 h-5 animate-spin text-amber-300" />
                        ) : customAccentUrl ? (
                          <img src={resolveBackendUrl(customAccentUrl)} alt="Processed Accent" className="max-h-14 w-auto object-contain" />
                        ) : (
                          <UploadCloud className="w-6 h-6 text-slate-400" />
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <span>Custom Accent Illustration</span>
                          {customAccentUrl && !uploadingAccent && (
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                              ✓ BG Removed (Transparent PNG)
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {uploadingAccent
                            ? 'Removing background and generating transparent PNG...'
                            : customAccentUrl
                            ? 'Ready to embed cleanly centered in your email card.'
                            : 'Upload any image (PNG, JPG, WEBP) — its background will be removed automatically.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors">
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>{customAccentUrl ? 'Change Image' : 'Upload Accent'}</span>
                        <input
                          type="file"
                          accept="image/png, image/jpeg, image/jpg, image/webp, image/gif"
                          className="hidden"
                          onChange={(e) => e.target.files?.[0] && handleCustomAccentUpload(e.target.files[0])}
                        />
                      </label>
                      {customAccentUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomAccentUrl('');
                            setGraphicFlyer(prev => ({ ...prev, accent_image_url: null }));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Sign-off & Language Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-red-200/50">
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Sign-off / Signature Text (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={graphicFlyer.sign_off_name || ''}
                    onChange={(e) => setGraphicFlyer({ ...graphicFlyer, sign_off_name: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500/20 font-sans"
                  />
                  <p className="text-[11px] text-slate-400">Appears at the bottom of the letter in golden accent.</p>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Multi-Language Translation Switcher
                  </label>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-2.5">
                    <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeLanguages}
                        onChange={(e) => setIncludeLanguages(e.target.checked)}
                        className="w-4 h-4 rounded text-red-600 border-slate-300 focus:ring-red-500 mt-0.5"
                      />
                      <div>
                        <span className="font-bold text-slate-800 block">🌐 Multi-Language Switcher Pills (End-to-End)</span>
                        <span className="text-[11px] text-slate-500">
                          Recipients can click any language pill in their email to view the letter translated into that language!
                        </span>
                      </div>
                    </label>

                    {includeLanguages && (
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <div className="flex flex-wrap gap-1">
                          {[
                            'English', 'বাংলা', 'हिन्दी', 'ગુજરાતી', 'ଓଡ଼ିଆ',
                            'ਪੰਜਾਬੀ', 'தமிழ்', 'मराठी', 'తెలుగు', 'മലയാളം',
                            'অসমীয়া', 'ಕನ್ನಡ', 'اردو', 'নেপালী'
                          ].map((lang) => (
                            <span
                              key={lang}
                              className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-semibold border border-slate-200"
                            >
                              {lang}
                            </span>
                          ))}
                        </div>
                        <p className="text-[10px] text-emerald-700 font-medium">
                          ✓ Automated cloud translation enabled. Click any language in Visual Preview to test!
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Section: Social Media & Website Links (Replaces dual action cards) */}
              <div className="pt-3 border-t border-red-200/50 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/20">
                      <Share2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Social Media & Website Links</h4>
                      <p className="text-[11px] text-slate-500">
                        Add Facebook, Instagram, LinkedIn, and Website links. Renders clean branded buttons in email.
                      </p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer self-start sm:self-auto bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300">
                    <input
                      type="checkbox"
                      checked={includeSocialLinks}
                      onChange={(e) => setIncludeSocialLinks(e.target.checked)}
                      className="w-4 h-4 rounded text-red-600 border-slate-300 focus:ring-red-500"
                    />
                    <span>Include Social & Web Links</span>
                  </label>
                </div>

                {includeSocialLinks && (
                  <div className="bg-white rounded-2xl p-4 sm:p-5 border border-red-200/80 shadow-sm space-y-4">
                    {/* Header title & Add button */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex-1">
                        <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                          Section Header Title (Displayed above buttons)
                        </label>
                        <input
                          type="text"
                          value={socialLinks.title}
                          onChange={(e) => setSocialLinks({ ...socialLinks, title: e.target.value })}
                          className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                        />
                      </div>
                      <div className="self-end sm:self-auto sm:pt-4">
                        <button
                          type="button"
                          onClick={() => handleAddSocialLink('website')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all hover:shadow"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add New Link</span>
                        </button>
                      </div>
                    </div>

                    {/* Dynamic Link Rows */}
                    <div className="space-y-2.5">
                      {(!socialLinks.links || socialLinks.links.length === 0) ? (
                        <div className="text-center py-6 px-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                          <p className="text-xs text-slate-500 font-medium">No social or web links added yet.</p>
                          <button
                            type="button"
                            onClick={() => handleAddSocialLink('website')}
                            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 text-xs font-bold rounded-lg transition-colors"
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
                              className="group flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 bg-slate-50/80 hover:bg-slate-50 rounded-xl border border-slate-200/90 transition-all hover:border-slate-300"
                            >
                              {/* Index badge & icon */}
                              <div className="flex items-center justify-between sm:justify-start gap-1">
                                <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-500 flex items-center justify-center">
                                  {index + 1}
                                </span>
                                <span className="text-lg hidden sm:inline-block pl-1">
                                  {currPlatform.icon}
                                </span>
                              </div>

                              {/* Platform selector */}
                              <div className="w-full sm:w-44 shrink-0">
                                <select
                                  value={link.platform}
                                  onChange={(e) => handleUpdateSocialLink(link.id, 'platform', e.target.value)}
                                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                                >
                                  {AVAILABLE_PLATFORMS.map((plat) => (
                                    <option key={plat.id} value={plat.id}>
                                      {plat.icon} {plat.label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {/* Button Label input */}
                              <div className="w-full sm:w-36 shrink-0">
                                <input
                                  type="text"
                                  value={link.label}
                                  onChange={(e) => handleUpdateSocialLink(link.id, 'label', e.target.value)}
                                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                                />
                              </div>

                              {/* Target URL input */}
                              <div className="flex-1 min-w-0">
                                <input
                                  type="url"
                                  value={link.url}
                                  onChange={(e) => handleUpdateSocialLink(link.id, 'url', e.target.value)}
                                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                                />
                              </div>

                              {/* Remove button */}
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

                    {/* Quick Pill Live Preview inside composer */}
                    {socialLinks.links && socialLinks.links.some(l => l.url && l.url.trim()) && (
                      <div className="bg-slate-900/95 rounded-xl p-3.5 border border-slate-700 flex flex-col items-center gap-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          {socialLinks.title || 'আমাদের সাথে যুক্ত থাকুন'}
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          {socialLinks.links.filter(l => l.url && l.url.trim()).map((l, i) => {
                            const pDef = AVAILABLE_PLATFORMS.find(p => p.id === l.platform) || AVAILABLE_PLATFORMS[0];
                            return (
                              <span
                                key={l.id || i}
                                className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 border border-white/25 rounded-md text-white text-xs font-semibold shadow-xs"
                              >
                                <span>{pDef.icon}</span>
                                <span>{l.label || pDef.label}</span>
                              </span>
                            );
                          })}
                        </div>
                        <span className="text-[10px] text-slate-400">Live preview of how buttons render in email</span>
                      </div>
                    )}

                    {/* Footer helper bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px] text-slate-500">
                      <span>💡 Only links with filled URLs will be displayed in the email.</span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setSocialLinks({
                            enabled: true,
                            title: '',
                            links: DEFAULT_DYNAMIC_LINKS
                          })}
                          className="text-red-600 hover:text-red-700 font-bold hover:underline"
                        >
                          Reset Default Pack
                        </button>
                        <span>•</span>
                        <button
                          type="button"
                          onClick={() => setSocialLinks(prev => ({ ...prev, links: [] }))}
                          className="text-slate-500 hover:text-slate-700 font-semibold hover:underline"
                        >
                          Clear All Links
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Section 3: Subject & Message Body */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Send className="w-4 h-4 text-blue-600" />
              <span>Step 3: Email Content & Messaging</span>
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Campaign Title (Internal Reference - Optional)
              </label>
              <input
                type="text"
                value={campaignTitle}
                onChange={(e) => setCampaignTitle(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Subject Line <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Message Body (Bengali, English, or any language)
                </label>
                <span className="text-[11px] text-slate-400">
                  Variables: <code className="text-blue-600 font-mono">&#123;&#123;name&#125;&#125;</code>, <code className="text-blue-600 font-mono">&#123;&#123;email&#125;&#125;</code>
                </span>
              </div>
              <textarea
                rows={9}
                value={bodyMarkdown}
                onChange={(e) => setBodyMarkdown(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-sans leading-relaxed"
              />
            </div>
          </div>

          {/* Section 4: File Attachments */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-blue-600" />
                <span>Step 4: Additional Document Attachments (Optional)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload extra downloadable files here (PDF, Word, Excel, ZIP). They will be delivered as standard downloadable email attachments.
              </p>
            </div>

            <FileUploadManager
              attachments={attachments}
              onAttachmentsChange={(newAtts) => {
                setAttachments(newAtts);
                if (newAtts && newAtts.length > 0 && !graphicFlyer.hero_banner_url) {
                  const last = newAtts[newAtts.length - 1];
                  const ext = (last.original_name || last.filename || '').split('.').pop().toLowerCase();
                  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
                    setGraphicFlyer(prev => ({ ...prev, hero_banner_url: last.file_url }));
                    toast.success(`Image "${last.original_name}" set as Top GD Banner!`);
                  }
                }
              }}
              onSetAsHeroBanner={(url) => {
                setGraphicFlyer((prev) => ({ ...prev, hero_banner_url: url, enabled: true }));
              }}
            />
          </div>
        </div>

        {/* Right 1 Col: Checklist & Tips */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
            <h4 className="font-bold text-slate-900 text-sm">Campaign Launch Checklist</h4>
            <ul className="space-y-3 text-xs text-slate-600">
              <li className="flex items-start gap-2.5">
                <Check className={`w-4 h-4 mt-0.5 shrink-0 ${effectiveTargetCount > 0 ? 'text-emerald-500' : 'text-slate-300'}`} />
                <span>
                  Target audience: <strong>{effectiveTargetCount}</strong> client(s)
                  {targetType === 'single' && singleEmail.trim() && (
                    <span className="block text-[11px] font-mono text-slate-500 truncate">{singleEmail.trim()}</span>
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className={`w-4 h-4 mt-0.5 shrink-0 ${subject ? 'text-emerald-500' : 'text-slate-300'}`} />
                <span>Subject line: {subject ? <strong className="text-slate-800">{subject}</strong> : <span className="text-slate-400 italic">Not set</span>}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className={`w-4 h-4 mt-0.5 shrink-0 ${graphicFlyer.hero_banner_url ? 'text-emerald-500' : 'text-amber-500'}`} />
                <span>
                  Top GD Banner: {graphicFlyer.hero_banner_url ? <strong className="text-emerald-700">Uploaded & Ready</strong> : <span className="text-amber-700 font-medium">None (Theme only)</span>}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500" />
                <span>Theme: <strong className="text-red-700 font-bold">{designMode === 'flyer' ? '2nd PDF Royal Maroon' : 'Standard'}</strong></span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500" />
                <span>Verified Domain: <strong>noreply@ulmind.com</strong></span>
              </li>
            </ul>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={handleOpenPreview}
                className="w-full py-2.5 bg-red-50 hover:bg-red-100 text-red-800 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Eye className="w-4 h-4 text-red-600" />
                <span>Open Visual Flyer Preview</span>
              </button>
            </div>
          </div>

          {/* Live Preview Card Snippet */}
          {designMode === 'flyer' && graphicFlyer.hero_banner_url && (
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Top Hero Banner Preview
              </span>
              <div className="rounded-xl overflow-hidden border border-slate-200 shadow-inner max-h-48 bg-slate-900 flex items-center justify-center">
                <img src={resolveBackendUrl(graphicFlyer.hero_banner_url)} alt="Banner" className="w-full h-auto object-contain max-h-48" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Visual Email Preview Modal */}
      <EmailPreviewModal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        html={previewHtml}
        subject={subject}
        graphicFlyer={getEffectiveFlyer()}
        attachments={getEffectiveAttachments()}
        fromName="ULMIND"
        fromEmail={settings?.default_from_email || 'ULMIND <noreply@ulmind.com>'}
        bodyMarkdown={bodyMarkdown}
      />
    </div>
  );
}
