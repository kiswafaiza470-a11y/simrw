import React, { useEffect, useState } from 'react';

interface AvatarBadgeProps {
  src?: string;
  name: string;
  sizeClass?: string;
  textClass?: string;
  roundedClass?: string;
  ringClass?: string;
  className?: string;
}

function getInitials(name: string): string {
  const parts = String(name || 'W')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'W';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  src,
  name,
  sizeClass = 'w-9 h-9',
  textClass = 'text-xs',
  roundedClass = 'rounded-xl',
  ringClass = 'ring-2 ring-[#DBEAFE] dark:ring-slate-700',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const trimmedSrc = typeof src === 'string' ? src.trim() : '';

  if (trimmedSrc && !imgFailed) {
    return (
      <img
        src={trimmedSrc}
        alt={name}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} ${roundedClass} ${ringClass} object-cover object-top shrink-0 bg-white dark:bg-slate-800 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} ${roundedClass} ${ringClass} bg-[#1D4ED8] bg-gradient-to-br from-[#1D4ED8] to-[#1E3A8A] text-white font-bold ${textClass} flex items-center justify-center shrink-0 select-none shadow-xs ${className}`}
    >
      {getInitials(name)}
    </div>
  );
};
