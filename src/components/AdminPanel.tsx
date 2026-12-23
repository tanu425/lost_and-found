import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Copy,
  Download,
  Flag,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  WifiOff,
  X,
  ZoomIn,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  copyTextToClipboard,
  exportAdminItemsCsv,
  formatDisplayDate,
  formatTimeAgo,
  getSafeHttpUrl,
} from '../lib/utils';
import type { AdminItem, ItemStatus } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { ItemMedia } from './ItemMedia';
import { AdminSkeletonList } from './Skeletons';
import { Wordmark } from './Wordmark';

type StatFilter = 'all' | 'reported' | 'open' | 'returned' | 'hidden' | 'comments';
type SortOption = 'reported' | 'newest' | 'oldest' | 'likes' | 'comments';

interface AdminPanelProps {
  adminKey: string;
  items: AdminItem[];
  loading: boolean;
  refreshing: boolean;
  error: string;
  offline: boolean;
  onRefresh: () => Promise<void> | void;
  onZoomPhoto: (url: string, alt: string) => void;
  onLogout: () => void;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

type PendingDelete =
  | { kind: 'item'; id: string; label: string }
  | { kind: 'comment'; id: string; label: string }
  | null;

export function AdminPanel({
  adminKey,
  items,
  loading,
  refreshing,
  error,
  offline,
  onRefresh,
  onZoomPhoto,
  onLogout,
  onToast,
}: AdminPanelProps) {
  const [statFilter, setStatFilter] = useState<StatFilter>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('reported');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyStatusId, setBusyStatusId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const stats = useMemo(() => {
    let reported = 0;
    let open = 0;
    let returned = 0;
    let hidden = 0;
    let comments = 0;

    for (const item of items) {
      if (item.flags > 0) reported += 1;
      if (item.status === 'open') open += 1;
      else if (item.status === 'returned') returned += 1;
      else if (item.status === 'hidden') hidden += 1;
      comments += item.comments.length;
    }

    return {
      total: items.length,
      reported,
      open,
      returned,
      hidden,
      comments,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const result = items.filter((item) => {
      if (statFilter === 'reported' && item.flags <= 0) return false;
      if (statFilter === 'open' && item.status !== 'open') return false;
      if (statFilter === 'returned' && item.status !== 'returned') return false;
      if (statFilter === 'hidden' && item.status !== 'hidden') return false;
      if (statFilter === 'comments' && item.comments.length === 0) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;

      if (q) {
        const commentsText = item.comments
          .map((c) => `${c.name} ${c.text} ${c.studentId ?? ''}`)
          .join(' ');
        const haystack = [
          item.id,
          item.title,
          item.description,
          item.category,
          item.location,
          item.name,
          item.email,
          item.phone,
          item.studentId ?? '',
          commentsText,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    result.sort((a, b) => {
      if (sortBy === 'reported') {
        if (b.flags !== a.flags) return b.flags - a.flags;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'likes') {
        return b.likes - a.likes;
      }
      if (sortBy === 'comments') {
        return b.comments.length - a.comments.length;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return result;
  }, [items, statFilter, typeFilter, searchQuery, sortBy]);

  const handleCopyId = async (id: string) => {
    const ok = await copyTextToClipboard(id);
    if (ok) {
      onToast('success', `Copied ${id}`);
    } else {
      onToast('error', 'Could not copy ID.');
    }
  };

  const handleStatusChange = async (itemId: string, nextStatus: ItemStatus) => {
    setBusyStatusId(itemId);
    try {
      const res = await api.adminStatus(adminKey, itemId, nextStatus);
      if (!res.ok) {
        onToast('error', res.error || 'Could not update status.');
        return;
      }
      onToast('success', `Status updated to ${nextStatus}.`);
      await onRefresh();
    } finally {
      setBusyStatusId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleteBusy(true);
    try {
      const res =
        pendingDelete.kind === 'item'
          ? await api.adminDelete(adminKey, pendingDelete.id)
          : await api.adminDeleteComment(adminKey, pendingDelete.id);

      if (!res.ok) {
        onToast('error', res.error || 'Delete failed.');
        return;
      }

      onToast(
        'success',
        pendingDelete.kind === 'item' ? 'Post deleted.' : 'Comment deleted.',
      );
      setPendingDelete(null);
      await onRefresh();
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredItems.length === 0) {
      onToast('info', 'No items to export.');
      return;
    }
    exportAdminItemsCsv(filteredItems);
    onToast('success', `Exported ${filteredItems.length} item${filteredItems.length === 1 ? '' : 's'} to CSV.`);
  };

  const statCards: { key: StatFilter; label: string; value: number; tone: string }[] = [
    { key: 'all', label: 'Total', value: stats.total, tone: 'text-[#1E293B]' },
    { key: 'reported', label: 'Reported', value: stats.reported, tone: 'text-[#B42318]' },
    { key: 'open', label: 'Open', value: stats.open, tone: 'text-[#4A6B8A]' },
    { key: 'returned', label: 'Returned', value: stats.returned, tone: 'text-[#256F51]' },
    { key: 'hidden', label: 'Hidden', value: stats.hidden, tone: 'text-[#64748B]' },
    { key: 'comments', label: 'Comments', value: stats.comments, tone: 'text-[#D96B4F]' },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#F6F7FA] pb-12">
      <header className="sticky top-0 z-40 glass-bar border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-[68px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Wordmark size="sm" />
            <span className="h-5 w-px bg-[#CBD5E1] shrink-0" aria-hidden="true" />
            <h1 className="text-sm sm:text-base font-semibold text-[#1E293B] truncate">
              Admin Panel
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] px-3.5 rounded-xl bg-white hover:bg-[#EEF2F7] text-[#1E293B] border border-[#DCE3EC] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={refreshing || offline}
              aria-label="Refresh admin list"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white hover:bg-[#EEF2F7] text-[#475569] border border-[#DCE3EC] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 md:px-6 pt-6 space-y-6">
        {offline && (
          <div className="flex items-center gap-2.5 rounded-2xl bg-[#FEF6E7] text-[#A15C07] px-4 py-3 text-sm font-medium">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>You are offline. Changes require an active connection.</span>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FEF3F2] text-[#B42318] px-4 py-3 text-sm">
            <span className="flex items-center gap-2 min-w-0 break-words">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => void onRefresh()}
              className="min-h-[36px] px-3 rounded-lg bg-white/85 font-semibold text-xs shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Clickable Stat Cards */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3" aria-label="Moderation stats">
          {statCards.map((card) => {
            const active = statFilter === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setStatFilter(card.key)}
                className={`text-left rounded-[22px] p-4 transition-all min-h-[86px] flex flex-col justify-between ${
                  active
                    ? 'bg-[#4A6B8A] text-white shadow-[var(--shadow-card)]'
                    : 'bg-white text-[#1E293B] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-card)]'
                }`}
              >
                <span className={`text-xs font-medium ${active ? 'text-white/85' : 'text-[#64748B]'}`}>
                  {card.label}
                </span>
                <span className={`text-2xl font-bold tabular-nums leading-none mt-2 ${active ? 'text-white' : card.tone}`}>
                  {card.value}
                </span>
              </button>
            );
          })}
        </section>

        {/* Controls */}
        <section className="rounded-[24px] bg-white p-4 shadow-[var(--shadow-soft)] flex flex-col md:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search posts, student IDs, or comments"
              placeholder="Search title, student ID, poster, or comment..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-[#F6F7FA] border border-[#DCE3EC] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4A6B8A]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#1E293B]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <select
              aria-label="Filter by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'lost' | 'found')}
              className="flex-1 sm:flex-none min-h-[44px] px-3.5 rounded-xl bg-[#F6F7FA] border border-[#DCE3EC] text-sm text-[#1E293B]"
            >
              <option value="all">All types</option>
              <option value="lost">Lost</option>
              <option value="found">Found</option>
            </select>

            <select
              aria-label="Sort posts"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="flex-1 sm:flex-none min-h-[44px] px-3.5 rounded-xl bg-[#F6F7FA] border border-[#DCE3EC] text-sm text-[#1E293B]"
            >
              <option value="reported">Reported first</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="likes">Most liked</option>
              <option value="comments">Most comments</option>
            </select>
          </div>
        </section>

        {/* Records List */}
        {loading && items.length === 0 ? (
          <AdminSkeletonList count={4} />
        ) : filteredItems.length === 0 ? (
          <div className="rounded-[24px] bg-white p-10 text-center shadow-[var(--shadow-soft)]">
            <p className="text-base font-semibold text-[#1E293B]">No matching posts</p>
            <p className="mt-1 text-sm text-[#64748B]">
              Try adjusting your stat filter, type filter, or search text.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredItems.map((item) => {
              const safePhoto = getSafeHttpUrl(item.photo);
              const isReported = item.flags > 0;

              return (
                <article
                  key={item.id}
                  className={`rounded-[24px] bg-white p-4 sm:p-5 shadow-[var(--shadow-soft)] space-y-4 ${
                    isReported ? 'ring-1 ring-[#B42318]/25' : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="w-full sm:w-32 shrink-0">
                      {safePhoto ? (
                        <button
                          type="button"
                          onClick={() => onZoomPhoto(safePhoto, item.title)}
                          className="relative block w-full rounded-2xl overflow-hidden group"
                          aria-label={`Zoom photo of ${item.title}`}
                        >
                          <ItemMedia
                            src={item.photo}
                            alt={item.title}
                            category={item.category}
                            type={item.type}
                            compact
                            className="w-full h-40 sm:h-32 rounded-2xl"
                          />
                          <span className="absolute bottom-2 right-2 w-7 h-7 rounded-lg bg-[#0F172A]/65 text-white flex items-center justify-center">
                            <ZoomIn className="w-3.5 h-3.5" />
                          </span>
                        </button>
                      ) : (
                        <ItemMedia
                          src=""
                          alt={item.title}
                          category={item.category}
                          type={item.type}
                          compact
                          className="w-full h-28 sm:h-32 rounded-2xl"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`font-semibold ${
                                item.type === 'found' ? 'text-[#C2583D]' : 'text-[#4A6B8A]'
                              }`}
                            >
                              {item.type === 'found' ? 'Found' : 'Lost'}
                            </span>
                            <span className="text-[#CBD5E1]">&middot;</span>
                            <span className="text-[#64748B]">{item.category}</span>
                            <span className="text-[#CBD5E1]">&middot;</span>
                            <span className="text-[#64748B]">{formatTimeAgo(item.createdAt)}</span>
                            {isReported && (
                              <>
                                <span className="text-[#CBD5E1]">&middot;</span>
                                <span className="inline-flex items-center gap-1 font-semibold text-[#B42318]">
                                  <Flag className="w-3.5 h-3.5" />
                                  {item.flags} report{item.flags === 1 ? '' : 's'}
                                </span>
                              </>
                            )}
                          </div>
                          <h2 className="mt-1 text-lg font-semibold text-[#1E293B] break-words leading-snug">
                            {item.title}
                          </h2>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            aria-label={`Status for ${item.title}`}
                            value={item.status}
                            disabled={busyStatusId === item.id || offline}
                            onChange={(e) => void handleStatusChange(item.id, e.target.value as ItemStatus)}
                            className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-60 ${
                              item.status === 'returned'
                                ? 'bg-[#E7F4EE] text-[#256F51] border-[#256F51]/20'
                                : item.status === 'hidden'
                                  ? 'bg-[#EEF1F5] text-[#475569] border-[#CBD5E1]'
                                  : 'bg-[#EAF0F6] text-[#3B5670] border-[#4A6B8A]/20'
                            }`}
                          >
                            <option value="open">Open</option>
                            <option value="returned">Returned</option>
                            <option value="hidden">Hidden</option>
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                kind: 'item',
                                id: item.id,
                                label: item.title,
                              })
                            }
                            disabled={offline}
                            aria-label={`Delete ${item.title}`}
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#FEF3F2] hover:bg-[#FDE4E1] text-[#B42318] transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {item.description && (
                        <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-wrap break-words">
                          {item.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#64748B]">
                        <span>{item.location}</span>
                        <span>{formatDisplayDate(item.date)}</span>
                        <span className="tabular-nums">{item.likes} likes</span>
                        <span className="tabular-nums">{item.comments.length} comments</span>
                      </div>

                      <div className="pt-2 border-t border-[#F1F4F8] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#334155]">
                        <span>
                          <span className="text-[#64748B]">Poster:</span>{' '}
                          <span className="font-medium break-words">{item.name || '—'}</span>
                        </span>
                        {item.email && <span className="break-all text-[#475569]">{item.email}</span>}
                        {item.phone && <span className="tabular-nums text-[#475569]">{item.phone}</span>}
                        {item.studentId && (
                          <button
                            type="button"
                            onClick={() => void handleCopyId(item.studentId!)}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#EAF0F6] hover:bg-[#DCE6F0] text-[#3B5670] font-semibold inline-flex items-center gap-1.5 transition-colors tabular-nums"
                            title="Copy student ID"
                          >
                            <span>{item.studentId}</span>
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {item.comments.length > 0 && (
                    <div className="pt-3 border-t border-[#EEF2F6] space-y-2">
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
                        <MessageCircle className="w-3.5 h-3.5" />
                        Comments ({item.comments.length})
                      </p>
                      <ul className="space-y-2">
                        {item.comments.map((comment) => (
                          <li
                            key={comment.id}
                            className="rounded-2xl bg-[#F6F7FA] px-3.5 py-2.5 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-semibold text-[#1E293B] break-words">
                                  {comment.name}
                                </span>
                                {comment.studentId && (
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyId(comment.studentId!)}
                                    className="min-h-[28px] px-2 rounded-md bg-white hover:bg-[#EAF0F6] text-[#3B5670] font-medium inline-flex items-center gap-1 border border-[#DCE3EC] transition-colors tabular-nums"
                                    title="Copy commenter student ID"
                                  >
                                    <span>{comment.studentId}</span>
                                    <Copy className="w-3 h-3" />
                                  </button>
                                )}
                                <span className="text-[#64748B]">
                                  {formatTimeAgo(comment.createdAt)}
                                </span>
                              </div>
                              <p className="mt-1 text-sm text-[#334155] whitespace-pre-wrap break-words">
                                {comment.text}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  kind: 'comment',
                                  id: comment.id,
                                  label: `comment by ${comment.name}`,
                                })
                              }
                              disabled={offline}
                              aria-label={`Delete comment by ${comment.name}`}
                              className="min-w-[44px] min-h-[44px] -mr-1.5 -mt-1 flex items-center justify-center rounded-xl text-[#B42318] hover:bg-[#FEF3F2] transition-colors shrink-0 disabled:opacity-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={pendingDelete?.kind === 'item' ? 'Delete this post?' : 'Delete this comment?'}
        description={
          pendingDelete?.kind === 'item'
            ? `Permanently delete "${pendingDelete.label}" and its comments? This action cannot be undone.`
            : `Permanently delete the ${pendingDelete?.label ?? 'comment'}? This action cannot be undone.`
        }
        confirmLabel={pendingDelete?.kind === 'item' ? 'Delete post' : 'Delete comment'}
        tone="danger"
        busy={deleteBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
