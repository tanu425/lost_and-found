import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Flag,
  Heart,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Share2,
  User,
  X,
  ZoomIn,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  findPossibleMatches,
  formatDisplayDate,
  formatTimeAgo,
  getSafeHttpUrl,
  getSafeMailtoUrl,
  isValidEmail,
  isValidPin,
  shareOrCopyItemLink,
} from '../lib/utils';
import type { CampusItem } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { ItemMedia } from './ItemMedia';

interface DetailsModalProps {
  item: CampusItem | null;
  allItems: CampusItem[];
  studentId: string;
  focusComments?: boolean;
  onClose: () => void;
  onSelectItem: (item: CampusItem) => void;
  onZoomPhoto: (url: string, alt: string) => void;
  onRefresh: () => Promise<void> | void;
  onToggleLike: (item: CampusItem) => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function DetailsModal({
  item,
  allItems,
  studentId,
  focusComments = false,
  onClose,
  onSelectItem,
  onZoomPhoto,
  onRefresh,
  onToggleLike,
  onToast,
}: DetailsModalProps) {
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState('');

  const [showResolve, setShowResolve] = useState(false);
  const [resolvePin, setResolvePin] = useState('');
  const [resolveBusy, setResolveBusy] = useState(false);
  const [resolveError, setResolveError] = useState('');

  const [showNotify, setShowNotify] = useState(false);
  const [notifyName, setNotifyName] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyText, setNotifyText] = useState('');
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyError, setNotifyError] = useState('');

  const [confirmReport, setConfirmReport] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);

  const commentsSectionRef = useRef<HTMLDivElement | null>(null);
  const commentInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setCommentError('');
    setShowResolve(false);
    setResolvePin('');
    setResolveError('');
    setShowNotify(false);
    setNotifyError('');
    setConfirmReport(false);
  }, [item?.id]);

  useEffect(() => {
    if (!item || !focusComments) return;
    const timer = window.setTimeout(() => {
      commentsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      commentInputRef.current?.focus();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [item, focusComments]);

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmReport) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, confirmReport, onClose]);

  const matches = useMemo(
    () => (item ? findPossibleMatches(item, allItems) : []),
    [item, allItems],
  );

  if (!item) return null;

  const safePhotoUrl = getSafeHttpUrl(item.photo);
  const mailtoUrl = getSafeMailtoUrl(item.email, item.title, item.type);
  const isReturned = item.status === 'returned';

  const handleShare = async () => {
    const result = await shareOrCopyItemLink(item);
    if (result === 'copied') {
      onToast('success', 'Item link copied to clipboard.');
    } else if (result === 'shared') {
      onToast('success', 'Item link shared.');
    }
  };

  const handleLike = async () => {
    if (likeBusy) return;
    setLikeBusy(true);
    try {
      await onToggleLike(item);
    } finally {
      setLikeBusy(false);
    }
  };

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCommentError('');
    const name = commentName.trim();
    const text = commentText.trim();
    if (!name) {
      setCommentError('Please enter your name.');
      return;
    }
    if (!text) {
      setCommentError('Please write a comment before posting.');
      return;
    }

    setCommentBusy(true);
    try {
      const res = await api.comment(studentId, item.id, name, text);
      if (!res.ok) {
        setCommentError(res.error || 'Could not post your comment.');
        return;
      }
      setCommentText('');
      onToast('success', 'Comment posted.');
      await onRefresh();
    } finally {
      setCommentBusy(false);
    }
  };

  const handleResolveSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setResolveError('');
    const pin = resolvePin.trim();
    if (!isValidPin(pin)) {
      setResolveError('Enter the 4-digit PIN set when this item was posted.');
      return;
    }

    setResolveBusy(true);
    try {
      const res = await api.resolve(studentId, item.id, pin);
      if (!res.ok) {
        setResolveError(res.error || 'Could not mark item as returned.');
        return;
      }
      setShowResolve(false);
      setResolvePin('');
      onToast('success', 'Item marked as returned.');
      await onRefresh();
    } finally {
      setResolveBusy(false);
    }
  };

  const handleNotifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotifyError('');
    const name = notifyName.trim();
    const email = notifyEmail.trim();
    const text = notifyText.trim();
    if (!name) {
      setNotifyError('Please enter your name.');
      return;
    }
    if (!isValidEmail(email)) {
      setNotifyError('Please enter a valid email address.');
      return;
    }
    if (!text) {
      setNotifyError('Please write a short message.');
      return;
    }

    setNotifyBusy(true);
    try {
      const res = await api.notify(studentId, item.id, name, email, text);
      if (!res.ok) {
        setNotifyError(res.error || 'Could not send notification.');
        return;
      }
      setShowNotify(false);
      setNotifyText('');
      onToast('success', 'Poster notified by email.');
    } finally {
      setNotifyBusy(false);
    }
  };

  const handleConfirmReport = async () => {
    setReportBusy(true);
    try {
      const res = await api.report(studentId, item.id);
      if (!res.ok) {
        onToast('error', res.error || 'Could not report this post.');
        return;
      }
      setConfirmReport(false);
      onToast('success', 'Post reported for review.');
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#1E293B]/45 backdrop-blur-sm sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="details-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="glass-modal animate-sheet-in sm:animate-modal-in w-full max-w-2xl max-h-[94dvh] sm:max-h-[90dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] shadow-[var(--shadow-float)] border border-white/80 overflow-hidden">
          <div className="shrink-0 px-5 pt-3.5 pb-3 border-b border-[#E6EBF1] bg-white/85 flex flex-col">
            <div className="w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto mb-2.5 sm:hidden" />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                    item.type === 'found'
                      ? 'bg-[#FCEEE9] text-[#B85035]'
                      : 'bg-[#EAF0F6] text-[#3B5670]'
                  }`}
                >
                  {item.type === 'found' ? 'Found' : 'Lost'}
                </span>
                {isReturned && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E7F4EE] text-[#256F51] whitespace-nowrap">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Returned
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close details"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#1E293B] hover:bg-black/5 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 pb-safe">
            <div className="relative rounded-[20px] overflow-hidden bg-[#EEF1F5]">
              {safePhotoUrl ? (
                <button
                  type="button"
                  onClick={() => onZoomPhoto(safePhotoUrl, item.title)}
                  className="block w-full text-left group relative"
                  aria-label="Zoom photo"
                >
                  <ItemMedia
                    src={item.photo}
                    alt={item.title}
                    category={item.category}
                    type={item.type}
                    className="w-full max-h-[340px] aspect-[4/3]"
                  />
                  <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F172A]/65 text-white text-xs font-medium backdrop-blur-sm opacity-90 group-hover:opacity-100 transition-opacity">
                    <ZoomIn className="w-3.5 h-3.5" />
                    Zoom
                  </span>
                </button>
              ) : (
                <ItemMedia
                  src=""
                  alt={item.title}
                  category={item.category}
                  type={item.type}
                  className="w-full aspect-[16/9]"
                />
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-[#64748B]">
                {item.category} &middot; Posted {formatTimeAgo(item.createdAt)}
              </p>
              <h2 id="details-modal-title" className="mt-1 text-2xl font-bold text-[#1E293B] leading-tight break-words">
                {item.title}
              </h2>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#475569]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#4A6B8A] shrink-0" />
                  <span>{item.location}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#4A6B8A] shrink-0" />
                  <span>{formatDisplayDate(item.date)}</span>
                </span>
              </div>

              {item.description && (
                <p className="mt-4 text-[15px] text-[#334155] leading-relaxed whitespace-pre-wrap break-words">
                  {item.description}
                </p>
              )}
            </div>

            {item.type === 'found' && (
              <div className="rounded-2xl bg-[#FCEEE9]/70 px-4 py-3.5 text-sm text-[#1E293B]">
                <div className="flex items-start gap-2.5">
                  <Building2 className="w-4 h-4 text-[#C2583D] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#9C3E25]">Where to collect</p>
                    {item.holding === 'submitted' ? (
                      <p className="mt-0.5 text-[#334155] break-words">
                        Submitted at <span className="font-medium">{item.place || 'Unspecified place'}</span>
                        {item.department ? (
                          <>
                            {' '}&middot; <span className="font-medium">{item.department}</span>
                          </>
                        ) : null}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-[#334155]">With finder — reach out below to coordinate pickup.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleLike}
                disabled={likeBusy}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition-colors ${
                  item.liked
                    ? 'bg-[#FCEEE9] text-[#C2583D]'
                    : 'bg-[#F1F4F8] text-[#334155] hover:bg-[#E6ECF3]'
                }`}
              >
                <Heart className={`w-4 h-4 ${item.liked ? 'fill-current' : ''}`} />
                <span className="tabular-nums">{item.likes}</span>
              </button>

              {mailtoUrl && (
                <a
                  href={mailtoUrl}
                  className="min-h-[44px] px-4 rounded-xl bg-[#4A6B8A] hover:bg-[#3B5670] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  Email
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowNotify((prev) => !prev);
                  setShowResolve(false);
                }}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition-colors ${
                  showNotify
                    ? 'bg-[#D96B4F] text-white'
                    : 'bg-[#F1F4F8] text-[#334155] hover:bg-[#E6ECF3]'
                }`}
              >
                <Bell className="w-4 h-4" />
                Notify
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="min-h-[44px] px-4 rounded-xl bg-[#F1F4F8] hover:bg-[#E6ECF3] text-[#334155] text-sm font-medium inline-flex items-center gap-2 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>

              {!isReturned && (
                <button
                  type="button"
                  onClick={() => {
                    setShowResolve((prev) => !prev);
                    setShowNotify(false);
                  }}
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition-colors ${
                    showResolve
                      ? 'bg-[#256F51] text-white'
                      : 'bg-[#E7F4EE] text-[#256F51] hover:bg-[#D7ECE2]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Mark as returned
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmReport(true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#FEF3F2] hover:bg-[#FDE4E1] text-[#B42318] text-sm font-medium inline-flex items-center gap-2 transition-colors"
              >
                <Flag className="w-4 h-4" />
                Report post
              </button>
            </div>

            {showNotify && (
              <form
                onSubmit={handleNotifySubmit}
                noValidate
                className="rounded-2xl bg-[#F6F7FA] border border-[#E2E8F0] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#1E293B]">Notify poster by email</h3>
                  <button
                    type="button"
                    onClick={() => setShowNotify(false)}
                    className="text-xs font-medium text-[#64748B] hover:text-[#1E293B] min-h-[36px] px-2"
                  >
                    Close
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Your name"
                    value={notifyName}
                    onChange={(e) => setNotifyName(e.target.value)}
                    disabled={notifyBusy}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8]"
                  />
                  <input
                    type="email"
                    placeholder="Your email"
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                    disabled={notifyBusy}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8]"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Write a message about pickup or verification..."
                  value={notifyText}
                  onChange={(e) => setNotifyText(e.target.value)}
                  disabled={notifyBusy}
                  className="w-full p-3 rounded-xl bg-white border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] resize-none"
                />
                {notifyError && (
                  <p role="alert" className="text-xs font-medium text-[#B42318] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {notifyError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={notifyBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#D96B4F] hover:bg-[#C2583D] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                >
                  {notifyBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {notifyBusy ? 'Sending...' : 'Send notification'}
                </button>
              </form>
            )}

            {showResolve && !isReturned && (
              <form
                onSubmit={handleResolveSubmit}
                noValidate
                className="rounded-2xl bg-[#E7F4EE]/70 border border-[#256F51]/20 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#1E293B]">Mark as returned</h3>
                  <button
                    type="button"
                    onClick={() => setShowResolve(false)}
                    className="text-xs font-medium text-[#475569] hover:text-[#1E293B] min-h-[36px] px-2"
                  >
                    Close
                  </button>
                </div>
                <p className="text-xs text-[#475569]">
                  Enter the 4-digit PIN created when this post was submitted.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="4-digit PIN"
                    value={resolvePin}
                    onChange={(e) => setResolvePin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    disabled={resolveBusy}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-white border border-[#BFD8CC] text-sm tracking-[0.25em] text-[#1E293B] placeholder:tracking-normal placeholder:text-[#94A3B8] tabular-nums"
                  />
                  <button
                    type="submit"
                    disabled={resolveBusy}
                    className="min-h-[44px] px-5 rounded-xl bg-[#256F51] hover:bg-[#1E5C42] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {resolveBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    Confirm returned
                  </button>
                </div>
                {resolveError && (
                  <p role="alert" className="text-xs font-medium text-[#B42318] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {resolveError}
                  </p>
                )}
              </form>
            )}

            <div className="pt-4 border-t border-[#E6EBF1]">
              <h3 className="text-sm font-semibold text-[#1E293B] mb-3">Posted by</h3>
              <div className="space-y-2 text-sm text-[#334155]">
                <div className="flex items-center gap-2.5">
                  <User className="w-4 h-4 text-[#64748B] shrink-0" />
                  <span className="font-medium break-words">{item.name || 'Anonymous'}</span>
                </div>
                {item.email && (
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-[#64748B] shrink-0" />
                    <span className="break-all">{item.email}</span>
                  </div>
                )}
                {item.phone && (
                  <div className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-[#64748B] shrink-0" />
                    <span className="tabular-nums">{item.phone}</span>
                  </div>
                )}
              </div>
            </div>

            {matches.length > 0 && (
              <div className="pt-4 border-t border-[#E6EBF1]">
                <h3 className="text-sm font-semibold text-[#1E293B] mb-3">Possible matches</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {matches.map(({ item: match, reasons }) => (
                    <button
                      key={match.id}
                      type="button"
                      onClick={() => onSelectItem(match)}
                      className="text-left rounded-2xl bg-[#F6F7FA] hover:bg-[#ECF0F5] p-2.5 transition-colors flex sm:flex-col gap-3 sm:gap-2 min-w-0"
                    >
                      <ItemMedia
                        src={match.photo}
                        alt={match.title}
                        category={match.category}
                        type={match.type}
                        compact
                        className="w-16 h-16 sm:w-full sm:h-24 rounded-xl shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#1E293B] line-clamp-2 sm:line-clamp-1">
                          {match.title}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5 truncate">
                          {match.location}
                        </p>
                        <p className="text-[11px] font-medium text-[#4A6B8A] mt-1 truncate">
                          {reasons.join(' · ')}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={commentsSectionRef} className="pt-4 border-t border-[#E6EBF1] space-y-4">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-[#4A6B8A]" />
                <h3 className="text-sm font-semibold text-[#1E293B]">
                  Comments <span className="text-[#64748B] font-normal tabular-nums">({item.comments.length})</span>
                </h3>
              </div>

              {item.comments.length === 0 ? (
                <p className="text-sm text-[#64748B]">No comments yet. Leave a note if you have a lead.</p>
              ) : (
                <ul className="space-y-3">
                  {item.comments.map((c) => (
                    <li key={c.id} className="rounded-2xl bg-[#F6F7FA] px-4 py-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1E293B] break-words">{c.name}</span>
                        <span className="text-[11px] text-[#64748B] shrink-0">{formatTimeAgo(c.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-sm text-[#334155] leading-relaxed whitespace-pre-wrap break-words">
                        {c.text}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleCommentSubmit} noValidate className="space-y-2.5">
                <input
                  type="text"
                  placeholder="Your name"
                  value={commentName}
                  onChange={(e) => setCommentName(e.target.value)}
                  disabled={commentBusy}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4A6B8A]"
                />
                <textarea
                  ref={commentInputRef}
                  rows={2}
                  placeholder="Add a helpful comment..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  disabled={commentBusy}
                  className="w-full p-3.5 rounded-xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4A6B8A] resize-none"
                />
                {commentError && (
                  <p role="alert" className="text-xs font-medium text-[#B42318] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {commentError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={commentBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#4A6B8A] hover:bg-[#3B5670] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                >
                  {commentBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {commentBusy ? 'Posting...' : 'Post comment'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReport}
        title="Report this post?"
        description="This will flag the listing for the campus admin to review. Use this only for spam, inappropriate content, or misleading posts."
        confirmLabel="Report post"
        tone="danger"
        busy={reportBusy}
        onConfirm={handleConfirmReport}
        onCancel={() => setConfirmReport(false)}
      />
    </>
  );
}
