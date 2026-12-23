import { useEffect } from 'react';
import { X } from 'lucide-react';
import { getSafeHttpUrl } from '../lib/utils';

interface PhotoLightboxProps {
  src: string | null;
  alt: string;
  onClose: () => void;
}

export function PhotoLightbox({ src, alt, onClose }: PhotoLightboxProps) {
  const safeUrl = src ? getSafeHttpUrl(src) : null;

  useEffect(() => {
    if (!safeUrl) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [safeUrl, onClose]);

  if (!safeUrl) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-[#0F172A]/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`Zoomed photo of ${alt}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close photo preview"
        className="fixed top-4 right-4 z-10 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white backdrop-blur-sm transition-colors"
      >
        <X className="w-6 h-6" />
      </button>
      <img
        src={safeUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        className="max-w-full max-h-[88dvh] rounded-2xl object-contain shadow-2xl animate-modal-in"
      />
    </div>
  );
}
