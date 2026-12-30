import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { usePlatform } from '../context/PlatformContext';
import { CATEGORIES, getCategoryBySlug } from '../data/categories';
import { getPrimaryUniqueTools } from '../data/tools';
import type { ToolDefinition } from '../types/tool';
import { getCategoryVisual } from '../utils/categoryTheme';
import { applySeo } from '../utils/seo';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  parseVideoEmbed,
  TOOL_CONFIG_CONSTRAINTS,
} from '../utils/videoEmbed';

type AdminTab = 'tools' | 'settings';
type VideoFilter = 'all' | 'with-video' | 'no-video' | 'hidden';

export function AdminPage() {
  const {
    authReady,
    user,
    isAdmin,
    adminCheckLoading,
    toolConfigs,
    siteSettings,
    signInWithGoogle,
    signOutAdmin,
    saveToolConfig,
    deleteToolConfig,
    saveSiteSettings,
    refreshConfigs,
  } = usePlatform();

  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<AdminTab>('tools');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [videoFilter, setVideoFilter] = useState<VideoFilter>('all');

  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Video editor modal state
  const [editingTool, setEditingTool] = useState<ToolDefinition | null>(null);
  const [formEnabled, setFormEnabled] = useState(true);
  const [formVideoUrl, setFormVideoUrl] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDuration, setFormDuration] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Site settings form state
  const [announcementEnabled, setAnnouncementEnabled] = useState(siteSettings.announcementEnabled);
  const [announcementText, setAnnouncementText] = useState(siteSettings.announcementText);
  const [showQuickGuide, setShowQuickGuide] = useState(siteSettings.showQuickGuideWhenNoVideo);
  const [savingSettings, setSavingSettings] = useState(false);

  const allTools = useMemo(() => getPrimaryUniqueTools(), []);

  useEffect(() => {
    applySeo({
      title: 'Admin Dashboard | SmartTools PK',
      description: 'Secure admin control panel for managing tools and tutorial videos.',
      canonicalPath: '/admin',
    });
  }, []);

  useEffect(() => {
    setAnnouncementEnabled(siteSettings.announcementEnabled);
    setAnnouncementText(siteSettings.announcementText);
    setShowQuickGuide(siteSettings.showQuickGuideWhenNoVideo);
  }, [siteSettings]);

  // Auto-hide toast after 3.5s
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const openEditor = (tool: ToolDefinition) => {
    const slug = tool.canonicalSlug || tool.slug;
    const existing = toolConfigs[slug];
    setEditingTool(tool);
    setFormEnabled(existing ? existing.enabled : true);
    setFormVideoUrl(existing?.tutorialVideoUrl || '');
    setFormTitle(existing?.tutorialTitle || '');
    setFormDuration(existing?.tutorialDuration || '');
    setFormNote(existing?.tutorialNote || '');
    setFormError(null);
  };

  // Support /admin?edit=tool-slug deep links from tool pages
  useEffect(() => {
    const editSlug = searchParams.get('edit');
    if (!editSlug || !isAdmin) return;
    const target = allTools.find((t) => (t.canonicalSlug || t.slug) === editSlug);
    if (target) {
      openEditor(target);
      setActiveTab('tools');
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, isAdmin, allTools]);

  const closeEditor = () => {
    setEditingTool(null);
    setFormError(null);
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthMessage(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthMessage('Sign-in popup was closed before finishing.');
      } else if (code === 'auth/popup-blocked') {
        setAuthMessage('Your browser blocked the sign-in popup. Please allow popups and try again.');
      } else {
        setAuthMessage(error instanceof Error ? error.message : 'Unable to sign in with Google.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleToggleToolVisibility = async (tool: ToolDefinition) => {
    const slug = tool.canonicalSlug || tool.slug;
    const current = toolConfigs[slug];
    const nextEnabled = current ? !current.enabled : false;
    try {
      await saveToolConfig({
        toolSlug: slug,
        enabled: nextEnabled,
        tutorialVideoUrl: current?.tutorialVideoUrl || '',
        tutorialTitle: current?.tutorialTitle || '',
        tutorialDuration: current?.tutorialDuration || '',
        tutorialNote: current?.tutorialNote || '',
      });
      setToast({
        kind: 'success',
        text: `${tool.name} is now ${nextEnabled ? 'visible' : 'hidden'} on the site.`,
      });
    } catch (error) {
      setToast({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not update tool status.',
      });
    }
  };

  const handleSaveEditor = async () => {
    if (!editingTool) return;
    setFormError(null);
    const slug = editingTool.canonicalSlug || editingTool.slug;

    if (formVideoUrl.trim()) {
      const parsed = parseVideoEmbed(formVideoUrl);
      if (parsed.kind === 'invalid') {
        setFormError(parsed.message);
        return;
      }
    }

    if (
      formDuration.trim() &&
      !TOOL_CONFIG_CONSTRAINTS.durationPattern.test(formDuration.trim())
    ) {
      setFormError('Duration must look like 1:30, 02:15, or 60s.');
      return;
    }

    setFormSaving(true);
    try {
      await saveToolConfig({
        toolSlug: slug,
        enabled: formEnabled,
        tutorialVideoUrl: formVideoUrl,
        tutorialTitle: formTitle,
        tutorialDuration: formDuration,
        tutorialNote: formNote,
      });
      setToast({ kind: 'success', text: `Saved tutorial settings for ${editingTool.name}.` });
      closeEditor();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Failed to save changes.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleClearVideo = async () => {
    if (!editingTool) return;
    setFormSaving(true);
    setFormError(null);
    const slug = editingTool.canonicalSlug || editingTool.slug;
    try {
      if (formEnabled) {
        await deleteToolConfig(slug);
      } else {
        await saveToolConfig({
          toolSlug: slug,
          enabled: false,
          tutorialVideoUrl: '',
          tutorialTitle: '',
          tutorialDuration: '',
          tutorialNote: '',
        });
      }
      setToast({ kind: 'success', text: `Removed tutorial video from ${editingTool.name}.` });
      closeEditor();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Failed to remove video.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleSaveSiteSettings = async () => {
    setSavingSettings(true);
    try {
      await saveSiteSettings({
        announcementEnabled,
        announcementText,
        showQuickGuideWhenNoVideo: showQuickGuide,
      });
      setToast({ kind: 'success', text: 'Site settings saved successfully.' });
    } catch (error) {
      setToast({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not save site settings.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshConfigs();
    setRefreshing(false);
    setToast({ kind: 'success', text: 'Synced latest settings from database.' });
  };

  // KPI metrics
  const stats = useMemo(() => {
    let withVideo = 0;
    let hidden = 0;
    for (const tool of allTools) {
      const cfg = toolConfigs[tool.canonicalSlug || tool.slug];
      if (cfg?.tutorialVideoUrl) withVideo += 1;
      if (cfg && !cfg.enabled) hidden += 1;
    }
    return {
      total: allTools.length,
      withVideo,
      active: allTools.length - hidden,
      hidden,
    };
  }, [allTools, toolConfigs]);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTools.filter((tool) => {
      const slug = tool.canonicalSlug || tool.slug;
      const cfg = toolConfigs[slug];
      if (categoryFilter !== 'all' && tool.category !== categoryFilter) return false;
      if (videoFilter === 'with-video' && !cfg?.tutorialVideoUrl) return false;
      if (videoFilter === 'no-video' && cfg?.tutorialVideoUrl) return false;
      if (videoFilter === 'hidden' && (!cfg || cfg.enabled)) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        slug.toLowerCase().includes(q) ||
        tool.shortDescription.toLowerCase().includes(q)
      );
    });
  }, [allTools, toolConfigs, searchQuery, categoryFilter, videoFilter]);

  const previewEmbed = parseVideoEmbed(formVideoUrl);

  // Loading auth gate
  if (!authReady || adminCheckLoading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center px-4">
        <div className="flex items-center gap-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
          Checking admin session...
        </div>
      </div>
    );
  }

  // Logged-out view
  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 sm:py-24">
        <div className="rounded-3xl border border-emerald-400/50 bg-gradient-to-br from-white via-emerald-50/40 to-white dark:from-[#101c1a] dark:via-[#0d141b] dark:to-[#0f1722] p-7 sm:p-9 text-center shadow-[0_0_40px_rgba(16,185,129,0.18)]">
          <span className="icon-cube-3d mx-auto mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg">
            <Lock className="w-8 h-8" aria-hidden="true" />
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Admin Login
          </h1>
          <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Sign in with your authorized Google account to manage tools, visibility, site announcements, and tutorial videos.
          </p>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={authBusy}
            className="btn-3d-primary mt-7 inline-flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {authBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
            {authBusy ? 'Signing in...' : 'Sign in with Google'}
          </button>

          {authMessage && (
            <p className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-300">
              {authMessage}
            </p>
          )}

          <p className="mt-5 text-[11px] text-slate-500 dark:text-slate-400">
            Protected with Google Authentication · Authorized owner: {BOOTSTRAPPED_ADMIN_EMAIL}
          </p>
        </div>
      </div>
    );
  }

  // Signed in, but not an authorized admin
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 sm:py-24">
        <div className="rounded-3xl border border-rose-400/60 bg-white dark:bg-[#190f13] p-7 sm:p-9 text-center shadow-[0_0_30px_rgba(244,63,94,0.2)]">
          <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
            <AlertCircle className="w-7 h-7" />
          </span>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Access Denied
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Signed in as <strong className="text-slate-900 dark:text-white">{user.email}</strong>, which does not have admin permission for this website.
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Please sign in using the authorized admin account ({BOOTSTRAPPED_ADMIN_EMAIL}).
          </p>
          <button
            type="button"
            onClick={() => void signOutAdmin()}
            className="btn-3d-secondary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-slate-800 dark:text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1.5">
            <ShieldCheck className="w-4 h-4" />
            Verified Admin Control Panel
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Signed in as <span className="font-semibold text-slate-900 dark:text-slate-200">{user.email}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="btn-3d-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Sync
          </button>
          <button
            type="button"
            onClick={() => void signOutAdmin()}
            className="btn-3d-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-300 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`mb-6 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold ${
            toast.kind === 'success'
              ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-400/60 bg-rose-500/15 text-rose-800 dark:text-rose-200'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 mb-8">
        <div className="rounded-2xl border border-emerald-400/60 dark:border-emerald-400/50 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-[#0f2922] dark:to-[#0a1d19] p-4 sm:p-5 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            Total Tools
          </p>
          <p className="count-3d mt-2 text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400">
            {stats.total}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-400/60 dark:border-amber-400/50 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-[#2b1f0b] dark:to-[#1d1508] p-4 sm:p-5 shadow-[0_0_20px_rgba(245,158,11,0.2)]">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Tutorial Videos
          </p>
          <p className="count-3d mt-2 text-3xl sm:text-4xl font-black text-amber-600 dark:text-amber-400">
            {stats.withVideo}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-400/60 dark:border-sky-400/50 bg-gradient-to-br from-sky-50 to-cyan-50 dark:from-[#0d2236] dark:to-[#091826] p-4 sm:p-5 shadow-[0_0_20px_rgba(14,165,233,0.2)]">
          <p className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
            Active Tools
          </p>
          <p className="count-3d mt-2 text-3xl sm:text-4xl font-black text-sky-600 dark:text-sky-400">
            {stats.active}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-400/60 dark:border-rose-400/50 bg-gradient-to-br from-rose-50 to-pink-50 dark:from-[#2b101b] dark:to-[#1d0b13] p-4 sm:p-5 shadow-[0_0_20px_rgba(244,63,94,0.2)]">
          <p className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
            Hidden Tools
          </p>
          <p className="count-3d mt-2 text-3xl sm:text-4xl font-black text-rose-600 dark:text-rose-400">
            {stats.hidden}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2.5 mb-6">
        <button
          type="button"
          onClick={() => setActiveTab('tools')}
          className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold cursor-pointer transition-all ${
            activeTab === 'tools'
              ? 'btn-3d-primary text-white'
              : 'btn-3d-secondary text-slate-700 dark:text-slate-200'
          }`}
        >
          <Film className="w-4 h-4" />
          Tools & Tutorial Videos
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold cursor-pointer transition-all ${
            activeTab === 'settings'
              ? 'btn-3d-primary text-white'
              : 'btn-3d-secondary text-slate-700 dark:text-slate-200'
          }`}
        >
          <Settings className="w-4 h-4" />
          Site Settings
        </button>
      </div>

      {/* Tab 1: Tools & Tutorial Videos */}
      {activeTab === 'tools' && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#243041] bg-white dark:bg-[#0f1620] p-4 flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any tool by name or slug..."
                className="w-full rounded-xl border border-slate-200 dark:border-[#2a3647] bg-slate-50 dark:bg-[#090e15] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-[#2a3647] bg-slate-50 dark:bg-[#090e15] px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'with-video', label: 'With Video' },
                  { id: 'no-video', label: 'No Video' },
                  { id: 'hidden', label: 'Hidden' },
                ] as { id: VideoFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setVideoFilter(f.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer border transition-colors ${
                    videoFilter === f.id
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-[#2a3647] bg-slate-50 dark:bg-[#090e15] text-slate-600 dark:text-slate-300 hover:border-emerald-400/50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Result Count */}
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Showing {filteredTools.length} of {allTools.length} tools
          </p>

          {/* Tool Rows */}
          <div className="grid gap-3 md:grid-cols-2">
            {filteredTools.map((tool) => {
              const slug = tool.canonicalSlug || tool.slug;
              const cfg = toolConfigs[slug];
              const isEnabled = cfg ? cfg.enabled : true;
              const hasVideo = Boolean(cfg?.tutorialVideoUrl);
              const cat = getCategoryBySlug(tool.category);
              const visual = getCategoryVisual(tool.category);

              return (
                <div
                  key={slug}
                  className={`rounded-2xl border p-4 flex items-center justify-between gap-3 transition-all ${
                    isEnabled
                      ? `${visual.cardBorder} ${visual.cardBg}`
                      : 'border-rose-400/40 bg-rose-50/40 dark:bg-[#1a0f14] opacity-80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {cat && (
                      <span
                        className={`icon-cube-3d inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white ${visual.iconBoxBg}`}
                        style={{ boxShadow: visual.iconShadow }}
                      >
                        <CategoryIcon name={cat.iconName} className="w-5 h-5 text-white" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {tool.name}
                        </h3>
                        <Link
                          to={`/tools/${slug}`}
                          title="Open tool page"
                          className="text-slate-400 hover:text-emerald-500 shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="text-slate-600 dark:text-slate-300/80">
                          {cat?.shortName}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        {hasVideo ? (
                          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300">
                            <Video className="w-3 h-3" />
                            Video Live{cfg?.tutorialDuration ? ` (${cfg.tutorialDuration})` : ''}
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">No Video</span>
                        )}
                        {!isEnabled && (
                          <span className="text-rose-600 dark:text-rose-300 font-bold">· Hidden</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleToolVisibility(tool)}
                      title={isEnabled ? 'Hide tool from visitors' : 'Show tool to visitors'}
                      aria-label={isEnabled ? `Hide ${tool.name}` : `Show ${tool.name}`}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border cursor-pointer transition-colors ${
                        isEnabled
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/25'
                          : 'border-rose-400/50 bg-rose-500/15 text-rose-600 dark:text-rose-300 hover:bg-rose-500/25'
                      }`}
                    >
                      {isEnabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditor(tool)}
                      className="btn-3d-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{hasVideo ? 'Edit Video' : 'Add Video'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Site Settings */}
      {activeTab === 'settings' && (
        <div className="max-w-2xl rounded-2xl border border-emerald-400/45 bg-white dark:bg-[#0f1722] p-6 space-y-6">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Global Site Settings
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Control your top announcement banner and default tutorial guide behavior for all visitors.
            </p>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-[#263344] bg-slate-50 dark:bg-[#0a1018] p-4 cursor-pointer">
            <div>
              <span className="text-sm font-bold text-slate-900 dark:text-white block">
                Top Announcement Banner
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Show a short notice bar at the top of the website.
              </span>
            </div>
            <input
              type="checkbox"
              checked={announcementEnabled}
              onChange={(e) => setAnnouncementEnabled(e.target.checked)}
              className="h-5 w-5 accent-emerald-500 cursor-pointer"
            />
          </label>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
              Announcement Text
            </label>
            <input
              type="text"
              maxLength={TOOL_CONFIG_CONSTRAINTS.announcementMaxLength}
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="e.g., New free tools and video tutorials added!"
              className="w-full rounded-xl border border-slate-200 dark:border-[#263344] bg-slate-50 dark:bg-[#0a1018] px-4 py-3 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 text-right">
              {announcementText.length}/{TOOL_CONFIG_CONSTRAINTS.announcementMaxLength}
            </p>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-[#263344] bg-slate-50 dark:bg-[#0a1018] p-4 cursor-pointer">
            <div>
              <span className="text-sm font-bold text-slate-900 dark:text-white block">
                Show Quick Guide on Tools Without Video
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Displays a 3-step quick guide bar until you add a custom tutorial video.
              </span>
            </div>
            <input
              type="checkbox"
              checked={showQuickGuide}
              onChange={(e) => setShowQuickGuide(e.target.checked)}
              className="h-5 w-5 accent-emerald-500 cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={() => void handleSaveSiteSettings()}
            disabled={savingSettings}
            className="btn-3d-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {savingSettings ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save Settings
          </button>
        </div>
      )}

      {/* Tutorial Video Editor Modal */}
      {editingTool && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutorial-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-amber-400/60 bg-white dark:bg-[#0f1620] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                  Tutorial Video & Visibility
                </span>
                <h2
                  id="tutorial-modal-title"
                  className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5"
                >
                  {editingTool.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                aria-label="Close modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#2a3647] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Visibility toggle */}
              <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-[#263344] bg-slate-50 dark:bg-[#090e15] p-3.5 cursor-pointer">
                <div>
                  <span className="text-sm font-bold text-slate-900 dark:text-white block">
                    Visible on Live Website
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Turn off to temporarily hide this tool from visitors.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={formEnabled}
                  onChange={(e) => setFormEnabled(e.target.checked)}
                  className="h-5 w-5 accent-emerald-500 cursor-pointer"
                />
              </label>

              {/* Video URL */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Tutorial Video URL (HTTPS)
                </label>
                <input
                  type="url"
                  maxLength={TOOL_CONFIG_CONSTRAINTS.videoUrlMaxLength}
                  value={formVideoUrl}
                  onChange={(e) => setFormVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/... or .mp4"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#263344] bg-slate-50 dark:bg-[#090e15] px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-amber-400 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Supports YouTube, YouTube Shorts, Vimeo, or direct HTTPS MP4 / WebM links.
                </p>
              </div>

              {/* Title + Duration */}
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Custom Video Title (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={TOOL_CONFIG_CONSTRAINTS.titleMaxLength}
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder={`How to use ${editingTool.name}`}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#263344] bg-slate-50 dark:bg-[#090e15] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Duration
                  </label>
                  <input
                    type="text"
                    maxLength={TOOL_CONFIG_CONSTRAINTS.durationMaxLength}
                    value={formDuration}
                    onChange={(e) => setFormDuration(e.target.value)}
                    placeholder="1:30 or 60s"
                    className="w-full rounded-xl border border-slate-200 dark:border-[#263344] bg-slate-50 dark:bg-[#090e15] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Quick note */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Short Tip / Caption (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={TOOL_CONFIG_CONSTRAINTS.noteMaxLength}
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder="Short note displayed under the video tutorial..."
                  className="w-full rounded-xl border border-slate-200 dark:border-[#263344] bg-slate-50 dark:bg-[#090e15] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-amber-400 focus:outline-none resize-none"
                />
              </div>

              {/* Live preview */}
              {previewEmbed.kind === 'iframe' || previewEmbed.kind === 'video' ? (
                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1.5">
                    Live Preview ({previewEmbed.provider})
                  </span>
                  <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-emerald-400/40 bg-black">
                    {previewEmbed.kind === 'iframe' ? (
                      <iframe
                        src={previewEmbed.embedUrl}
                        title="Tutorial video preview"
                        className="absolute inset-0 h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                      />
                    ) : (
                      <video
                        src={previewEmbed.embedUrl}
                        controls
                        preload="metadata"
                        className="absolute inset-0 h-full w-full bg-black"
                      />
                    )}
                  </div>
                </div>
              ) : previewEmbed.kind === 'invalid' ? (
                <p className="rounded-xl border border-rose-400/50 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                  {previewEmbed.message}
                </p>
              ) : null}

              {formError && (
                <p className="rounded-xl border border-rose-400/50 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                  {formError}
                </p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-[#243041]">
                {toolConfigs[editingTool.canonicalSlug || editingTool.slug] ? (
                  <button
                    type="button"
                    onClick={() => void handleClearVideo()}
                    disabled={formSaving}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4" />
                    Remove Video
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={closeEditor}
                    className="btn-3d-secondary rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveEditor()}
                    disabled={formSaving}
                    className="btn-3d-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold text-white cursor-pointer disabled:opacity-60"
                  >
                    {formSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    Save Video
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
