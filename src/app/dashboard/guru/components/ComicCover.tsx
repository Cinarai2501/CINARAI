'use client';

import { useEffect, useState } from 'react';

interface Props {
  comicId: number;
  src: string;
  alt: string;
  className: string;
}

export function ComicCover({ comicId, src, alt, className }: Props) {
  const fallbackSrc = Number.isInteger(comicId) && comicId >= 1 && comicId <= 6
    ? `/comics/komik-${comicId}/cover.png`
    : null;
  const primarySrc = src || fallbackSrc || '';
  const [imageSrc, setImageSrc] = useState(primarySrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setImageSrc(primarySrc);
    setFailed(false);
  }, [primarySrc]);

  if (failed || !imageSrc) {
    return <BookPlaceholder />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imageSrc}
      alt={alt}
      className={className}
      onError={() => {
        if (fallbackSrc && imageSrc !== fallbackSrc) {
          setImageSrc(fallbackSrc);
          return;
        }
        setFailed(true);
      }}
    />
  );
}

function BookPlaceholder() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-6 w-6 text-blue-600"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 7v14m0-14C10.5 5.7 8.5 5 5 5H3v13h3c2.5 0 4.5.7 6 2m0-13c1.5-1.3 3.5-2 7-2h2v13h-3c-2.5 0-4.5.7-6 2" />
    </svg>
  );
}
