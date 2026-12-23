import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Heart,
  Home,
  LogOut,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  SearchX,
  Share2,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import {
  formatTimeAgo,
  getGreeting,
  shareOrCopyItemLink,
} from '../lib/utils';
import { CATEGORIES, LOCATIONS, PAGE_SIZE } from '../types';
import type { CampusItem, FeedFilters, ItemType } from '../types';
import { ItemMedia } from './ItemMedia';
import { FeedSkeletonGrid, LatestStripSkeleton } from './Skeletons';
import { Wordmark } from './Wordmark';

interface StudentHomeProps {
  items: CampusItem[];
  loading: boolean;
  error: string;
  offline: boolean;
  refreshing: boolean;
  filters: FeedFilters;
  onFiltersChange: (next: FeedFilters) => void;
  onRefresh: () => void;
  onOpenReport: (type: ItemType) => void;
  onOpenDetails: (item: CampusItem, focusComments?: boolean) => void;
  onToggleLike: (item: CampusItem) => Promise<void>;
  onLogout: () => void;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function StudentHome({
  items,
  loading,
  error,
  offline,
  refreshing,
  filters,
  onFiltersChange,
  onRefresh,
  onOpenReport,
  onOpenDetails,
  onToggleLike,
  onLogout,
  onToast,
}: StudentHomeProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [scrolled, setScrolled] = useState(false);
  const [likingId, setLikingId] = useState<string | null>(null);
  const feedRef = useRef<HTMLElement | null>(null);
  const cardsSentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sentinel = cardsSentinelRef.current;
    if (!sentinel) {
      const handleScroll = () => setScrolled(window.scrollY > 170);
      handleScroll();
      window.addEventListener('scroll', handleScroll, { passive: true });
      return () => window.removeEventListener('scroll', handleScroll);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setScrolled(!entry.isIntersecting && entry.boundingClientRect.top < 80);
        }
      },
      { threshold: 0, rootMargin: '-72px 0px 0px 0px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filters.query, filters.type, filters.category, filters.location, filters.date, filters.status]);

  const greeting = useMemo(() => getGreeting(), []);

  const visibleItems = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return items.filter((item) => {
      if (item.status === 'hidden') return false;
      if (filters.type !== 'all' && item.type !== filters.type) return false;
      if (filters.category && item.category !== filters.category) return false;
      if (filters.location && item.location !== filters.location) return false;
      if (filters.date && item.date !== filters.date) return false;
      if (filters.status !== 'all' && item.status !== filters.status) return false;
      if (q) {
        const haystack = [
          item.title,
          item.description,
          item.category,
          item.location,
          item.place,
          item.department,
          item.name,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [items, filters]);

  const latestItems = useMemo(
    () => items.filter((item) => item.status !== 'hidden').slice(0, 8),
    [items],
  );

  const pagedItems = visibleItems.slice(0, visibleCount);
  const remainingCount = Math.max(0, visibleItems.length - pagedItems.length);

  const hasActiveFilters = Boolean(
    filters.query.trim() ||
      filters.type !== 'all' ||
      filters.category ||
      filters.location ||
      filters.date ||
      filters.status !== 'all',
  );

  const resetFilters = () => {
    onFiltersChange({
      query: '',
      type: 'all',
      category: '',
      location: '',
      date: '',
      status: 'all',
    });
  };

  const scrollToFeed = () => {
    feedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleViewAllLatest = () => {
    resetFilters();
    window.setTimeout(scrollToFeed, 40);
  };

  const handleCardLike = async (item: CampusItem) => {
    if (likingId === item.id) return;
    setLikingId(item.id);
    try {
      await onToggleLike(item);
    } finally {
      setLikingId(null);
    }
  };

  const handleCardShare = async (item: CampusItem) => {
    const result = await shareOrCopyItemLink(item);
    if (result === 'copied') {
      onToast('success', 'Item link copied to clipboard.');
    } else if (result === 'shared') {
      onToast('success', 'Item link shared.');
    }
  };

  const setFilter = <K extends keyof FeedFilters>(key: K, value: FeedFilters[K]) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const isReturnedView = filters.status === 'returned' && filters.type === 'all';
  const isHomeView = !isReturnedView && filters.type === 'all';

  return (
    <div className="min-h-[100dvh] bg-[#F6F7FA] pb-24 md:pb-12">
      {/* Desktop Top Navigation Bar */}
      <header className="hidden md:block sticky top-0 z-40 glass-bar border-b border-[#E4EAF1]">
        <div className="max-w-6xl mx-auto px-6 h-[68px] flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              resetFilters();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-left rounded-xl py-1 hover:opacity-85 transition-opacity shrink-0"
            aria-label="Campus Lost and Found Home"
          >
            <Wordmark size="md" />
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-[#475569]" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => {
                onFiltersChange({ ...filters, type: 'all', status: 'all' });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`min-h-[40px] px-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                isHomeView
                  ? 'text-[#1E293B] border-[#4A6B8A]'
                  : 'border-transparent hover:text-[#1E293B]'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                onFiltersChange({ ...filters, type: 'lost', status: 'open' });
                scrollToFeed();
              }}
              className={`min-h-[40px] px-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                filters.type === 'lost'
                  ? 'text-[#4A6B8A] border-[#4A6B8A]'
                  : 'border-transparent hover:text-[#1E293B]'
              }`}
            >
              Lost
            </button>
            <button
              type="button"
              onClick={() => {
                onFiltersChange({ ...filters, type: 'found', status: 'open' });
                scrollToFeed();
              }}
              className={`min-h-[40px] px-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                filters.type === 'found'
                  ? 'text-[#D96B4F] border-[#D96B4F]'
                  : 'border-transparent hover:text-[#1E293B]'
              }`}
            >
              Found
            </button>
            <button
              type="button"
              onClick={() => {
                onFiltersChange({ ...filters, type: 'all', status: 'returned' });
                scrollToFeed();
              }}
              className={`min-h-[40px] px-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                isReturnedView
                  ? 'text-[#256F51] border-[#256F51]'
                  : 'border-transparent hover:text-[#1E293B]'
              }`}
            >
              Returned
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenReport('lost')}
              className="min-h-[44px] px-4 rounded-xl bg-[#4A6B8A] hover:bg-[#3B5670] text-white text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Post Item
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:text-[#1E293B] hover:bg-[#EEF1F5] transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Rounded Steel-Blue Hero Header */}
      <div className="max-w-6xl mx-auto md:px-6 md:pt-6">
        <section className="relative bg-gradient-to-br from-[#4A6B8A] via-[#41607D] to-[#34506B] text-white px-4 pt-5 pb-6 md:px-8 md:py-8 rounded-b-[28px] md:rounded-[28px] shadow-[var(--shadow-card)]">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="md:hidden mb-3">
                <Wordmark tone="light" size="sm" />
              </div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-[-0.02em] leading-tight">
                {greeting}
              </h1>
              <p className="mt-1 text-sm md:text-[15px] text-white/85 max-w-md">
                Search campus reports or let someone know what you lost or found.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing || offline}
                aria-label="Refresh feed"
                title="Refresh feed"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl bg-white/14 hover:bg-white/22 text-white transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Log out"
                title="Log out"
                className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl bg-white/14 hover:bg-white/22 text-white transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-5 relative max-w-2xl">
            <Search className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search lost and found items"
              placeholder="Search items, locations, or descriptions..."
              value={filters.query}
              onChange={(e) => setFilter('query', e.target.value)}
              className="w-full min-h-[48px] pl-11 pr-11 rounded-2xl bg-white text-[#1E293B] placeholder:text-[#94A3B8] text-sm shadow-sm border border-transparent focus:border-[#D96B4F]/40 transition-colors"
            />
            {filters.query && (
              <button
                type="button"
                onClick={() => setFilter('query', '')}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Category Chips */}
      <div className="max-w-6xl mx-auto px-4 md:px-6 mt-5">
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
          role="group"
          aria-label="Filter by category"
        >
          <button
            type="button"
            onClick={() => setFilter('category', '')}
            className={`min-h-[40px] px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              filters.category === ''
                ? 'bg-[#1E293B] text-white shadow-sm'
                : 'bg-white text-[#475569] hover:text-[#1E293B] shadow-[0_2px_8px_-4px_rgba(30,41,59,0.12)]'
            }`}
          >
            All categories
          </button>
          {CATEGORIES.map((category) => {
            const active = filters.category === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setFilter('category', active ? '' : category)}
                className={`min-h-[40px] px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#4A6B8A] text-white shadow-sm'
                    : 'bg-white text-[#475569] hover:text-[#1E293B] shadow-[0_2px_8px_-4px_rgba(30,41,59,0.12)]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Two Side-by-Side Action Cards: I Lost & I Found */}
      <div ref={cardsSentinelRef} className="max-w-6xl mx-auto px-4 md:px-6 mt-5">
        <div
          className={`grid grid-cols-2 gap-3 sm:gap-4 transition-all duration-300 ease-out origin-top will-change-transform ${
            scrolled ? 'scale-[0.94] opacity-75' : 'scale-100 opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => onOpenReport('lost')}
            className="group relative overflow-hidden rounded-[24px] bg-white p-4 sm:p-6 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-card)] text-left transition-all active:scale-[0.985] flex flex-col justify-between min-h-[118px] sm:min-h-[132px]"
          >
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#EAF0F6] text-[#4A6B8A] flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-105">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1E293B] leading-tight">
                I Lost
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#64748B] leading-snug">
                Post a missing item
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenReport('found')}
            className="group relative overflow-hidden rounded-[24px] bg-white p-4 sm:p-6 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-card)] text-left transition-all active:scale-[0.985] flex flex-col justify-between min-h-[118px] sm:min-h-[132px]"
          >
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FCEEE9] text-[#D96B4F] flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-105">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1E293B] leading-tight">
                I Found
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#64748B] leading-snug">
                Help return an item
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Offline Banner */}
      {offline && (
        <div className="max-w-6xl mx-auto px-4 md:px-6 mt-5">
          <div className="flex items-center gap-2.5 rounded-2xl bg-[#FEF6E7] text-[#A15C07] px-4 py-3 text-sm font-medium">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>You are offline. Showing the last loaded items.</span>
          </div>
        </div>
      )}

      {/* Latest Thumbnail Strip */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 mt-6" aria-label="Latest reports">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-base sm:text-lg font-semibold text-[#1E293B]">Latest</h2>
          <button
            type="button"
            onClick={handleViewAllLatest}
            className="min-h-[44px] px-2 inline-flex items-center gap-0.5 text-sm font-medium text-[#4A6B8A] hover:text-[#3B5670] transition-colors whitespace-nowrap"
          >
            View all
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {loading && items.length === 0 ? (
          <LatestStripSkeleton />
        ) : latestItems.length === 0 ? (
          <div className="rounded-2xl bg-white/80 px-4 py-5 text-sm text-[#64748B] shadow-[var(--shadow-soft)]">
            No items posted yet. Be the first to report a lost or found item.
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 md:mx-0 md:px-0">
            {latestItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenDetails(item)}
                className="w-28 sm:w-32 shrink-0 text-left group rounded-2xl bg-white p-1.5 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-card)] transition-all active:scale-[0.98]"
              >
                <div className="relative rounded-xl overflow-hidden">
                  <ItemMedia
                    src={item.photo}
                    alt={item.title}
                    category={item.category}
                    type={item.type}
                    compact
                    className="w-full h-24 sm:h-26 rounded-xl"
                  />
                  <span
                    className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold backdrop-blur-sm ${
                      item.status === 'returned'
                        ? 'bg-[#256F51]/90 text-white'
                        : item.type === 'found'
                          ? 'bg-[#D96B4F]/92 text-white'
                          : 'bg-[#4A6B8A]/92 text-white'
                    }`}
                  >
                    {item.status === 'returned' ? 'Returned' : item.type === 'found' ? 'Found' : 'Lost'}
                  </span>
                </div>
                <p className="mt-1.5 px-1 pb-0.5 text-xs font-medium text-[#1E293B] truncate">
                  {item.title}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Sticky Filter Bar */}
      <div
        className={`sticky top-0 md:top-[68px] z-30 mt-5 transition-all duration-200 ${
          scrolled
            ? 'glass-bar border-y border-[#E2E8F0] shadow-[0_6px_20px_-14px_rgba(30,41,59,0.22)]'
            : 'bg-transparent'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <div className="inline-flex items-center p-1 rounded-xl bg-white shadow-[0_2px_8px_-4px_rgba(30,41,59,0.14)] shrink-0">
            {(['all', 'lost', 'found'] as const).map((t) => {
              const active = filters.type === t;
              const activeColor =
                t === 'lost'
                  ? 'bg-[#4A6B8A] text-white'
                  : t === 'found'
                    ? 'bg-[#D96B4F] text-white'
                    : 'bg-[#1E293B] text-white';
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilter('type', t)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                    active ? activeColor : 'text-[#475569] hover:text-[#1E293B]'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'lost' ? 'Lost' : 'Found'}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => setFilter('category', e.target.value)}
            className="min-h-[44px] px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-medium text-[#334155] shrink-0"
          >
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Filter by location"
            value={filters.location}
            onChange={(e) => setFilter('location', e.target.value)}
            className="min-h-[44px] px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-medium text-[#334155] shrink-0"
          >
            <option value="">All locations</option>
            {LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Filter by date"
            value={filters.date}
            onChange={(e) => setFilter('date', e.target.value)}
            className="min-h-[44px] px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-medium text-[#334155] shrink-0"
          />

          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => setFilter('status', e.target.value as FeedFilters['status'])}
            className="min-h-[44px] px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs font-medium text-[#334155] shrink-0"
          >
            <option value="all">All status</option>
            <option value="open">Open</option>
            <option value="returned">Returned</option>
          </select>

          {scrolled && (
            <div className="hidden lg:flex items-center gap-1.5 ml-auto pl-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenReport('lost')}
                className="min-h-[38px] px-3 rounded-xl bg-[#EAF0F6] hover:bg-[#DCE6F0] text-[#3B5670] text-xs font-semibold whitespace-nowrap transition-colors"
              >
                + I Lost
              </button>
              <button
                type="button"
                onClick={() => onOpenReport('found')}
                className="min-h-[38px] px-3 rounded-xl bg-[#FCEEE9] hover:bg-[#F7DDD3] text-[#B85035] text-xs font-semibold whitespace-nowrap transition-colors"
              >
                + I Found
              </button>
            </div>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#4A6B8A] hover:bg-[#EAF0F6] whitespace-nowrap shrink-0 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Main Feed */}
      <main ref={feedRef} className="max-w-6xl mx-auto px-4 md:px-6 mt-4 scroll-mt-24">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2 text-sm text-[#475569]">
            <SlidersHorizontal className="w-4 h-4 text-[#64748B]" />
            <span className="font-medium text-[#1E293B]">
              {isReturnedView
                ? 'Returned items'
                : filters.type === 'lost'
                  ? 'Lost items'
                  : filters.type === 'found'
                    ? 'Found items'
                    : 'All items'}
            </span>
            <span className="text-[#64748B] tabular-nums">&middot; {visibleItems.length}</span>
          </div>
        </div>

        {error && items.length === 0 ? (
          <div className="rounded-[24px] bg-white p-8 shadow-[var(--shadow-soft)] text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[#FEF3F2] text-[#B42318] flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-[#1E293B]">Could not load items</h3>
            <p className="mt-1.5 text-sm text-[#64748B]">{error}</p>
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#4A6B8A] hover:bg-[#3B5670] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              Try again
            </button>
          </div>
        ) : loading && items.length === 0 ? (
          <FeedSkeletonGrid count={6} />
        ) : pagedItems.length === 0 ? (
          <div className="rounded-[24px] bg-white p-8 sm:p-10 shadow-[var(--shadow-soft)] text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[#EAF0F6] text-[#4A6B8A] flex items-center justify-center mx-auto mb-3">
              <SearchX className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-[#1E293B]">
              {hasActiveFilters ? 'No matching items' : 'No posts yet'}
            </h3>
            <p className="mt-1.5 text-sm text-[#64748B]">
              {hasActiveFilters
                ? 'Try changing or clearing your search and filters.'
                : 'When students report lost or found items, they will appear here.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-[44px] px-5 rounded-xl bg-[#4A6B8A] hover:bg-[#3B5670] text-white text-sm font-semibold transition-colors"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenReport('lost')}
                  className="min-h-[44px] px-5 rounded-xl bg-[#4A6B8A] hover:bg-[#3B5670] text-white text-sm font-semibold transition-colors"
                >
                  Report an item
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {error && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-[#FEF3F2] text-[#B42318] px-4 py-3 text-sm">
                <span className="min-w-0 break-words">{error}</span>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="min-h-[36px] px-3 rounded-lg bg-white/80 font-semibold text-xs shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {pagedItems.map((item) => {
                const isReturned = item.status === 'returned';
                return (
                  <article
                    key={item.id}
                    className="bg-white rounded-[24px] overflow-hidden shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-card)] transition-shadow flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDetails(item)}
                      className="relative block w-full text-left overflow-hidden group"
                    >
                      <ItemMedia
                        src={item.photo}
                        alt={item.title}
                        category={item.category}
                        type={item.type}
                        className="w-full aspect-[4/3] transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold shadow-sm backdrop-blur-sm ${
                            item.type === 'found'
                              ? 'bg-[#D96B4F]/95 text-white'
                              : 'bg-[#4A6B8A]/95 text-white'
                          }`}
                        >
                          {item.type === 'found' ? 'Found' : 'Lost'}
                        </span>
                        {isReturned && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#256F51]/95 text-white shadow-sm backdrop-blur-sm">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Returned
                          </span>
                        )}
                      </div>
                    </button>

                    <div className="p-4 flex-1 flex flex-col">
                      <button
                        type="button"
                        onClick={() => onOpenDetails(item)}
                        className="text-left group"
                      >
                        <h3 className="text-base font-semibold text-[#1E293B] group-hover:text-[#4A6B8A] transition-colors line-clamp-2 leading-snug break-words">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#64748B] flex-wrap">
                          <span className="inline-flex items-center gap-1 min-w-0">
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#4A6B8A]" />
                            <span className="truncate">{item.location}</span>
                          </span>
                          <span aria-hidden="true">&middot;</span>
                          <span>{formatTimeAgo(item.createdAt)}</span>
                        </p>
                      </button>

                      <div className="mt-auto pt-3 flex items-center justify-between gap-1 border-t border-[#F1F4F8]">
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleCardLike(item)}
                            disabled={likingId === item.id}
                            aria-label={item.liked ? `Unlike ${item.title}` : `Like ${item.title}`}
                            aria-pressed={item.liked}
                            className={`min-w-[44px] min-h-[44px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-medium transition-colors ${
                              item.liked
                                ? 'text-[#C2583D] bg-[#FCEEE9]'
                                : 'text-[#475569] hover:bg-[#F1F4F8]'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${item.liked ? 'fill-current' : ''}`} />
                            <span className="tabular-nums">{item.likes}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenDetails(item, true)}
                            aria-label={`Comment on ${item.title}`}
                            className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-medium text-[#475569] hover:bg-[#F1F4F8] transition-colors"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span className="tabular-nums">{item.comments.length}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCardShare(item)}
                            aria-label={`Share ${item.title}`}
                            className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-[#475569] hover:bg-[#F1F4F8] transition-colors"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenDetails(item)}
                          className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-[#4A6B8A] bg-[#EAF0F6] hover:bg-[#DCE6F0] transition-colors whitespace-nowrap"
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {remainingCount > 0 && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="min-h-[48px] px-6 rounded-2xl bg-white hover:bg-[#EEF2F7] text-[#1E293B] text-sm font-semibold shadow-[var(--shadow-soft)] transition-colors tabular-nums"
                >
                  Show more ({remainingCount} left)
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-bar border-t border-[#E2E8F0] pb-safe"
      >
        <div className="grid grid-cols-3 items-center h-16 max-w-md mx-auto px-2">
          <button
            type="button"
            onClick={() => {
              onFiltersChange({ ...filters, type: 'all', status: 'all' });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors ${
              isHomeView ? 'text-[#4A6B8A]' : 'text-[#64748B]'
            }`}
          >
            <Home className="w-5 h-5" strokeWidth={isHomeView ? 2.4 : 1.9} />
            <span className="text-[11px] font-medium">Home</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenReport('lost')}
            aria-label="Report lost or found item"
            className="flex flex-col items-center justify-center"
          >
            <span className="w-12 h-12 rounded-2xl bg-[#4A6B8A] hover:bg-[#3B5670] text-white shadow-md flex items-center justify-center active:scale-95 transition-transform">
              <Plus className="w-6 h-6" strokeWidth={2.4} />
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onFiltersChange({ ...filters, type: 'all', status: 'returned' });
              scrollToFeed();
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors ${
              isReturnedView ? 'text-[#256F51]' : 'text-[#64748B]'
            }`}
          >
            <CheckCircle2 className="w-5 h-5" strokeWidth={isReturnedView ? 2.4 : 1.9} />
            <span className="text-[11px] font-medium">Returned</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
