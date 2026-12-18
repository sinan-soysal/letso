'use client';

import { useState } from 'react';
import Image from 'next/image';

interface ImageSliderProps {
  photos: { url: string }[];
  alt: string;
  className?: string;
  onImageClick?: (index: number) => void;
}

export function ImageSlider({ photos, alt, className = '', onImageClick }: ImageSliderProps) {
  const [current, setCurrent] = useState(0);

  if (photos.length === 0) return null;

  const hasMultiple = photos.length > 1;

  return (
    <div className={`group relative overflow-hidden ${className}`}>
      <Image
        fill
        src={photos[current].url}
        alt={`${alt} ${current + 1}`}
        className="object-cover"
        sizes="100vw"
        onClick={() => onImageClick?.(current)}
        style={{ cursor: onImageClick ? 'pointer' : undefined }}
      />

      {onImageClick && (
        <div className="pointer-events-none absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/25" />
      )}

      {hasMultiple && (
        <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
          {photos.map((_, i) => (
            <button
              key={i}
              onClick={(e) => {
                e.stopPropagation();
                setCurrent(i);
              }}
              className={`h-1.5 w-1.5 rounded-full transition-colors ${
                i === current ? 'bg-white' : 'bg-white/50'
              }`}
              aria-label={`Go to image ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
