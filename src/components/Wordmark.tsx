interface WordmarkProps {
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}

export function Wordmark({ tone = 'dark', size = 'md' }: WordmarkProps) {
  const topColor = tone === 'light' ? 'text-white' : 'text-[#1E293B]';
  const ampColor = tone === 'light' ? 'text-[#FFD6C8]' : 'text-[#D96B4F]';
  const bottomColor = tone === 'light' ? 'text-white/95' : 'text-[#4A6B8A]';

  const textClass =
    size === 'sm'
      ? 'text-[15px] leading-[1.02]'
      : size === 'lg'
        ? 'text-[30px] leading-[0.98]'
        : 'text-[19px] leading-[1.0]';

  return (
    <span
      className={`inline-flex flex-col font-bold tracking-[-0.03em] select-none whitespace-nowrap shrink-0 ${textClass}`}
      aria-label="Lost and Found"
    >
      <span className={topColor}>
        Lost <span className={ampColor}>&amp;</span>
      </span>
      <span className={bottomColor}>Found</span>
    </span>
  );
}
