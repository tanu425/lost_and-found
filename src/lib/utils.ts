import type { AdminItem, CampusItem, ResizedImage } from '../types';

export function normalizeBtId(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

export function isValidBtId(raw: string): boolean {
  const normalized = normalizeBtId(raw);
  return /^(24|25|26)BT(?!0+$)\d{3,4}$/.test(normalized);
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getTodayInputValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTimeAgo(iso: string): string {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.max(1, Math.floor(diffSec / 60))}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    const d = Number(parts[2]);
    if (y && m && d) {
      const localDate = new Date(y, m - 1, d);
      if (!Number.isNaN(localDate.getTime())) {
        return localDate.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
      }
    }
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getSafeHttpUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getSafeMailtoUrl(email: string, itemTitle: string, itemType: string): string | null {
  const cleanEmail = email.replace(/[\r\n\s]/g, '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return null;
  const subject = encodeURIComponent(`Campus Lost & Found: ${itemType === 'found' ? 'Found' : 'Lost'} ${itemTitle}`);
  const body = encodeURIComponent(`Hi,\n\nI'm reaching out about your ${itemType} post "${itemTitle}" on Campus Lost & Found.\n`);
  return `mailto:${cleanEmail}?subject=${subject}&body=${body}`;
}

export interface ScoredMatch {
  item: CampusItem;
  score: number;
  reasons: string[];
}

function titleWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 0),
  );
}

export function findPossibleMatches(target: CampusItem, allItems: CampusItem[]): ScoredMatch[] {
  const oppositeType = target.type === 'lost' ? 'found' : 'lost';
  const targetWords = titleWords(target.title);
  const targetLocation = target.location.trim().toLowerCase();
  const targetCategory = target.category.trim().toLowerCase();

  const matches: ScoredMatch[] = [];

  for (const candidate of allItems) {
    if (candidate.id === target.id) continue;
    if (candidate.type !== oppositeType) continue;
    if (candidate.status !== 'open') continue;
    if (candidate.category.trim().toLowerCase() !== targetCategory) continue;

    let score = 0;
    const reasons: string[] = [];

    if (targetLocation && candidate.location.trim().toLowerCase() === targetLocation) {
      score += 2;
      reasons.push('Same location');
    }

    const candidateWords = titleWords(candidate.title);
    let sharedWords = 0;
    for (const word of targetWords) {
      if (candidateWords.has(word)) {
        sharedWords += 1;
      }
    }
    if (sharedWords > 0) {
      score += sharedWords;
      reasons.push(sharedWords === 1 ? '1 matching word' : `${sharedWords} matching words`);
    }

    if (score > 0) {
      matches.push({ item: candidate, score, reasons });
    }
  }

  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime();
  });

  return matches.slice(0, 3);
}

export function buildItemShareUrl(itemId: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#item-${encodeURIComponent(itemId)}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function shareOrCopyItemLink(item: Pick<CampusItem, 'id' | 'title' | 'type'>): Promise<'shared' | 'copied' | 'failed'> {
  const url = buildItemShareUrl(item.id);
  const label = item.type === 'found' ? 'Found' : 'Lost';

  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `${label}: ${item.title}`,
        text: `Check this ${item.type} item on Campus Lost & Found: ${item.title}`,
        url,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'failed';
      }
      // Fallback to copying link if share API rejects for non-cancel reasons
    }
  }

  const copied = await copyTextToClipboard(url);
  return copied ? 'copied' : 'failed';
}

export async function resizeImageToJpeg(file: File, maxDimension = 800, quality = 0.82): Promise<ResizedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPEG, PNG, or WebP).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not decode the selected image.'));
    image.src = dataUrl;
  });

  const sourceWidth = img.naturalWidth || img.width;
  const sourceHeight = img.naturalHeight || img.height;
  if (!sourceWidth || !sourceHeight) {
    throw new Error('Selected image has invalid dimensions.');
  }

  const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not process image in this browser.');
  }

  // Paint white backdrop before drawing so transparent PNG/WebP convert cleanly to JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const outputDataUrl = canvas.toDataURL('image/jpeg', quality);
  const commaIdx = outputDataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? outputDataUrl.slice(commaIdx + 1) : outputDataUrl;
  const approxBytes = Math.round((base64.length * 3) / 4);

  return {
    base64,
    dataUrl: outputDataUrl,
    width: targetWidth,
    height: targetHeight,
    sizeBytes: approxBytes,
  };
}

export function neutralizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportAdminItemsCsv(items: AdminItem[]): void {
  const headers = [
    'ID',
    'Type',
    'Status',
    'Title',
    'Category',
    'Location',
    'Date',
    'Description',
    'Holding',
    'Place',
    'Department',
    'Poster Name',
    'Poster Email',
    'Poster Phone',
    'Poster Student ID',
    'Likes',
    'Flags',
    'Comments Count',
    'Photo URL',
    'Created At',
  ];

  const rows = items.map((item) => [
    item.id,
    item.type,
    item.status,
    item.title,
    item.category,
    item.location,
    item.date,
    item.description,
    item.holding,
    item.place,
    item.department,
    item.name,
    item.email,
    item.phone,
    item.studentId ?? '',
    item.likes,
    item.flags,
    item.comments.length,
    item.photo,
    item.createdAt,
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(neutralizeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = getTodayInputValue();
  link.href = url;
  link.download = `campus-lost-and-found-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const clean = phone.trim();
  if (!clean) return true;
  return /^\d{10}$/.test(clean);
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

export function parseRouteHash(hash: string): { kind: 'home' } | { kind: 'admin' } | { kind: 'item'; id: string } {
  const cleaned = hash.trim();
  if (cleaned === '#admin') {
    return { kind: 'admin' };
  }
  if (cleaned.startsWith('#item-')) {
    const rawId = cleaned.slice('#item-'.length);
    try {
      const id = decodeURIComponent(rawId);
      if (id) return { kind: 'item', id };
    } catch {
      if (rawId) return { kind: 'item', id: rawId };
    }
  }
  return { kind: 'home' };
}
