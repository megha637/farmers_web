import { useState } from 'react';
import { Sprout } from 'lucide-react';

interface CropImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
}

export function CropImage({ src, alt, className = '' }: CropImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#E9EFE7] via-[#F2F4EE] to-[#E5DEC9] text-[#2F4A36] p-4 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-12 h-12 rounded-xl bg-white/80 border border-[#C7D4C3] flex items-center justify-center mb-2">
          <Sprout className="w-6 h-6 text-[#1B5E3A]" aria-hidden="true" />
        </div>
        <span className="text-xs font-medium text-[#3D5242] text-center line-clamp-1 max-w-[180px]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
