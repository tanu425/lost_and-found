import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  formatBytes,
  getTodayInputValue,
  isValidEmail,
  isValidPhone,
  isValidPin,
  resizeImageToJpeg,
} from '../lib/utils';
import { CATEGORIES, LOCATIONS } from '../types';
import type { ItemType, ResizedImage } from '../types';

interface ReportModalProps {
  open: boolean;
  initialType: ItemType;
  studentId: string;
  onClose: () => void;
  onCreated: () => Promise<void> | void;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function ReportModal({
  open,
  initialType,
  studentId,
  onClose,
  onCreated,
  onToast,
}: ReportModalProps) {
  const [type, setType] = useState<ItemType>(initialType);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [location, setLocation] = useState<string>(LOCATIONS[0]);
  const [date, setDate] = useState(getTodayInputValue());
  const [description, setDescription] = useState('');
  const [holding, setHolding] = useState<'with_me' | 'submitted'>('with_me');
  const [place, setPlace] = useState('');
  const [department, setDepartment] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [code, setCode] = useState('');
  const [image, setImage] = useState<ResizedImage | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setType(initialType);
      setError('');
    }
  }, [open, initialType]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const resetForm = () => {
    setTitle('');
    setCategory(CATEGORIES[0]);
    setLocation(LOCATIONS[0]);
    setDate(getTodayInputValue());
    setDescription('');
    setHolding('with_me');
    setPlace('');
    setDepartment('');
    setName('');
    setEmail('');
    setPhone('');
    setPin('');
    setCode('');
    setImage(null);
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setProcessingImage(true);
    try {
      const resized = await resizeImageToJpeg(file, 800, 0.82);
      setImage(resized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process the selected photo.');
    } finally {
      setProcessingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanPin = pin.trim();
    const cleanCode = code.trim();
    const cleanPlace = place.trim();
    const cleanDepartment = department.trim();

    if (!cleanTitle) {
      setError('Please enter a short item title.');
      return;
    }
    if (!date) {
      setError('Please select the date.');
      return;
    }
    if (!cleanDescription) {
      setError('Please add a brief description so others can identify the item.');
      return;
    }
    if (type === 'found' && !image) {
      setError('A photo is required for found items.');
      return;
    }
    if (type === 'found' && holding === 'submitted') {
      if (!cleanPlace || !cleanDepartment) {
        setError('Please enter both the place and department where the item was submitted.');
        return;
      }
    }
    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isValidPhone(cleanPhone)) {
      setError('Phone number must be empty or exactly 10 digits.');
      return;
    }
    if (!isValidPin(cleanPin)) {
      setError('Please choose a 4-digit PIN (used to mark the item as returned).');
      return;
    }
    if (!cleanCode) {
      setError('Please enter the campus code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.create(studentId, {
        code: cleanCode,
        type,
        title: cleanTitle,
        category,
        description: cleanDescription,
        location,
        date,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        pin: cleanPin,
        image: image ? image.base64 : '',
        holding: type === 'found' ? holding : undefined,
        place: type === 'found' && holding === 'submitted' ? cleanPlace : '',
        department: type === 'found' && holding === 'submitted' ? cleanDepartment : '',
      });

      if (!res.ok) {
        setError(res.error || 'Could not submit your post. Your form data has been kept.');
        return;
      }

      onToast(
        'success',
        type === 'found' ? 'Found item posted successfully.' : 'Lost item posted successfully.',
      );
      resetForm();
      onClose();
      await onCreated();
    } finally {
      setSubmitting(false);
    }
  };

  const accentBg = type === 'found' ? 'bg-[#D96B4F] hover:bg-[#C2583D]' : 'bg-[#4A6B8A] hover:bg-[#3B5670]';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#1E293B]/45 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="glass-modal animate-sheet-in sm:animate-modal-in w-full max-w-xl max-h-[94dvh] sm:max-h-[90dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] shadow-[var(--shadow-float)] border border-white/80 overflow-hidden">
        <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[#E6EBF1] bg-white/80">
          <div className="w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <h2 id="report-modal-title" className="text-lg font-semibold text-[#1E293B]">
              {type === 'found' ? 'Report found item' : 'Report lost item'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              aria-label="Close form"
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#1E293B] hover:bg-black/5 transition-colors disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#EEF1F5]">
            <button
              type="button"
              onClick={() => setType('lost')}
              disabled={submitting}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all ${
                type === 'lost'
                  ? 'bg-[#4A6B8A] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              I Lost
            </button>
            <button
              type="button"
              onClick={() => setType('found')}
              disabled={submitting}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all ${
                type === 'found'
                  ? 'bg-[#D96B4F] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              I Found
            </button>
          </div>

          <div>
            <div className="flex items-baseline justify-between mb-2">
              <label htmlFor="report-photo" className="text-sm font-medium text-[#1E293B]">
                Photo {type === 'found' ? <span className="text-[#B42318]">*</span> : <span className="text-[#64748B] font-normal">(optional)</span>}
              </label>
              <span className="text-xs text-[#64748B]">Resized to max 800px JPEG</span>
            </div>

            <input
              ref={fileInputRef}
              id="report-photo"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              disabled={submitting || processingImage}
              className="sr-only"
            />

            {image ? (
              <div className="relative rounded-2xl overflow-hidden bg-[#EEF1F5] border border-[#E2E8F0]">
                <img
                  src={image.dataUrl}
                  alt="Selected item preview"
                  className="w-full h-48 object-cover"
                />
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border-t border-[#E6EBF1]">
                  <span className="text-xs text-[#64748B] tabular-nums">
                    {image.width}&times;{image.height}px &middot; {formatBytes(image.sizeBytes)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={submitting}
                      className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-[#4A6B8A] hover:bg-[#EAF0F6] transition-colors"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={() => setImage(null)}
                      disabled={submitting}
                      aria-label="Remove photo"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#B42318] hover:bg-[#FEF3F2] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={submitting || processingImage}
                className="w-full min-h-[112px] rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-[#F6F7FA] hover:bg-[#EEF2F7] hover:border-[#4A6B8A] transition-colors flex flex-col items-center justify-center gap-2 px-4 py-5 text-center disabled:opacity-60"
              >
                {processingImage ? (
                  <>
                    <Loader2 className="w-6 h-6 text-[#4A6B8A] animate-spin" />
                    <span className="text-sm font-medium text-[#475569]">Processing photo...</span>
                  </>
                ) : (
                  <>
                    <span className="w-11 h-11 rounded-2xl bg-white shadow-sm flex items-center justify-center text-[#4A6B8A]">
                      <Camera className="w-5 h-5" />
                    </span>
                    <span className="text-sm font-medium text-[#1E293B]">
                      {type === 'found' ? 'Add a photo (required)' : 'Add a photo (optional)'}
                    </span>
                    <span className="text-xs text-[#64748B]">Tap to take a picture or choose from gallery</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div>
            <label htmlFor="report-title" className="block text-sm font-medium text-[#1E293B] mb-1.5">
              Item title <span className="text-[#B42318]">*</span>
            </label>
            <input
              id="report-title"
              type="text"
              maxLength={80}
              placeholder={type === 'found' ? 'e.g. Blue Casio calculator' : 'e.g. Black leather wallet'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={submitting}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4A6B8A] transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="report-category" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                Category <span className="text-[#B42318]">*</span>
              </label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={submitting}
                className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] focus:bg-white focus:border-[#4A6B8A] transition-colors"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="report-location" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                Location <span className="text-[#B42318]">*</span>
              </label>
              <select
                id="report-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                disabled={submitting}
                className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] focus:bg-white focus:border-[#4A6B8A] transition-colors"
              >
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="report-date" className="block text-sm font-medium text-[#1E293B] mb-1.5">
              Date {type === 'found' ? 'found' : 'lost'} <span className="text-[#B42318]">*</span>
            </label>
            <input
              id="report-date"
              type="date"
              value={date}
              max={getTodayInputValue()}
              onChange={(e) => setDate(e.target.value)}
              disabled={submitting}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] focus:bg-white focus:border-[#4A6B8A] transition-colors"
            />
          </div>

          <div>
            <label htmlFor="report-description" className="block text-sm font-medium text-[#1E293B] mb-1.5">
              Description <span className="text-[#B42318]">*</span>
            </label>
            <textarea
              id="report-description"
              rows={3}
              maxLength={600}
              placeholder="Color, brand, stickers, or any identifying details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={submitting}
              className="w-full p-3.5 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4A6B8A] transition-colors resize-none"
            />
          </div>

          {type === 'found' && (
            <div className="rounded-2xl bg-[#FCEEE9]/60 border border-[#D96B4F]/20 p-4 space-y-3.5">
              <p className="text-sm font-medium text-[#1E293B]">
                Is it with you or submitted somewhere?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHolding('with_me')}
                  disabled={submitting}
                  className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-medium border transition-colors ${
                    holding === 'with_me'
                      ? 'bg-white border-[#D96B4F] text-[#B85035] shadow-sm'
                      : 'bg-white/60 border-transparent text-[#475569] hover:bg-white'
                  }`}
                >
                  With me
                </button>
                <button
                  type="button"
                  onClick={() => setHolding('submitted')}
                  disabled={submitting}
                  className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-medium border transition-colors ${
                    holding === 'submitted'
                      ? 'bg-white border-[#D96B4F] text-[#B85035] shadow-sm'
                      : 'bg-white/60 border-transparent text-[#475569] hover:bg-white'
                  }`}
                >
                  Submitted somewhere
                </button>
              </div>

              {holding === 'submitted' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label htmlFor="report-place" className="block text-xs font-medium text-[#1E293B] mb-1">
                      Place submitted <span className="text-[#B42318]">*</span>
                    </label>
                    <input
                      id="report-place"
                      type="text"
                      placeholder="e.g. Security desk"
                      value={place}
                      onChange={(e) => setPlace(e.target.value)}
                      disabled={submitting}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#D96B4F]"
                    />
                  </div>
                  <div>
                    <label htmlFor="report-dept" className="block text-xs font-medium text-[#1E293B] mb-1">
                      Department <span className="text-[#B42318]">*</span>
                    </label>
                    <input
                      id="report-dept"
                      type="text"
                      placeholder="e.g. Admin Office"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      disabled={submitting}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:border-[#D96B4F]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-[#E6EBF1] space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#1E293B]">Your contact info</h3>
              <p className="mt-1 text-xs text-[#64748B]">
                Your name, email, and phone number are visible to logged-in students.
              </p>
            </div>

            <div>
              <label htmlFor="report-name" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                Name <span className="text-[#B42318]">*</span>
              </label>
              <input
                id="report-name"
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={submitting}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4A6B8A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="report-email" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                  Email <span className="text-[#B42318]">*</span>
                </label>
                <input
                  id="report-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@campus.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4A6B8A]"
                />
              </div>
              <div>
                <label htmlFor="report-phone" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                  Phone <span className="text-[#64748B] font-normal">(optional)</span>
                </label>
                <input
                  id="report-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10 digits"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  disabled={submitting}
                  className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4A6B8A] tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E6EBF1]">
            <div>
              <label htmlFor="report-pin" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                4-digit PIN <span className="text-[#B42318]">*</span>
              </label>
              <input
                id="report-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="e.g. 1234"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                disabled={submitting}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] tracking-[0.25em] focus:bg-white focus:border-[#4A6B8A] tabular-nums"
              />
              <p className="mt-1 text-xs text-[#64748B]">Used later to mark this item as returned.</p>
            </div>
            <div>
              <label htmlFor="report-code" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                Campus code <span className="text-[#B42318]">*</span>
              </label>
              <input
                id="report-code"
                type="password"
                autoComplete="off"
                placeholder="Enter campus code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={submitting}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F6F7FA] border border-[#D9E0E8] text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#4A6B8A]"
              />
              <p className="mt-1 text-xs text-[#64748B]">Required to verify campus submissions.</p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl bg-[#FEF3F2] text-[#B42318] px-3.5 py-3 text-sm leading-snug"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2 pb-safe flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[48px] px-5 rounded-2xl bg-[#EEF1F5] hover:bg-[#E2E7EE] text-[#475569] font-medium text-sm transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || processingImage}
              className={`flex-1 min-h-[48px] px-5 rounded-2xl text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60 ${accentBg}`}
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'Posting...' : type === 'found' ? 'Post Found Item' : 'Post Lost Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
