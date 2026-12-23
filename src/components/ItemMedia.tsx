import { useEffect, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  CreditCard,
  KeyRound,
  Package,
  Shirt,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { getSafeHttpUrl } from '../lib/utils';
import type { ItemType } from '../types';

interface ItemMediaProps {
  src: string;
  alt: string;
  category: string;
  type: ItemType;
  className?: string;
  imgClassName?: string;
  compact?: boolean;
}

function getCategoryIcon(category: string) {
  switch (category) {
    case 'Electronics':
      return Smartphone;
    case 'ID Card':
      return CreditCard;
    case 'Keys':
      return KeyRound;
    case 'Wallet':
      return Wallet;
    case 'Books':
      return BookOpen;
    case 'Clothing':
      return Shirt;
    case 'Bag':
      return Briefcase;
    default:
      return Package;
  }
}

export function ItemMedia({
  src,
  alt,
  category,
  type,
  className = '',
  imgClassName = 'object-cover',
  compact = false,
}: ItemMediaProps) {
  const safeUrl = getSafeHttpUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [safeUrl]);

  const showFallback = !safeUrl || failed;
  const Icon = getCategoryIcon(category);

  if (showFallback) {
    const bgClass =
      type === 'found'
        ? 'bg-gradient-to-br from-[#FCEEE9] via-[#F9E3DA] to-[#F4D5C9] text-[#B85035]'
        : 'bg-gradient-to-br from-[#EAF0F6] via-[#DCE6F0] to-[#CDDCEB] text-[#3B5670]';

    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 ${bgClass} ${className}`}
        role="img"
        aria-label={`${alt} placeholder`}
      >
        <div
          className={`flex items-center justify-center rounded-2xl bg-white/70 shadow-sm ${
            compact ? 'w-10 h-10' : 'w-14 h-14'
          }`}
        >
          <Icon className={compact ? 'w-5 h-5' : 'w-7 h-7'} strokeWidth={1.75} />
        </div>
        {!compact && (
          <span className="text-xs font-medium tracking-tight opacity-85 px-3 text-center">
            {category || 'Item photo'}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#E8ECF2] ${className}`}>
      <img
        src={safeUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={`w-full h-full ${imgClassName}`}
      />
    </div>
  );
}
