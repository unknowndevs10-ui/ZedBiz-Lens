import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

const PHOTOS = {
  market: {
    src: 'https://images.unsplash.com/photo-1734255026082-82fdc81991f0?auto=format&fit=crop&w=1000&q=76',
    alt: 'Produce seller working at an open-air market stall',
    label: 'Market trading',
  },
  retail: {
    src: 'https://images.unsplash.com/photo-1687422808311-a776f467a468?auto=format&fit=crop&w=1000&q=76',
    alt: 'Shop owner behind the counter of a neighborhood retail store',
    label: 'Local retail',
  },
};

export function businessPhotoFor(profile = {}) {
  const descriptor = `${profile.businessType || ''} ${profile.activity || ''} ${profile.businessName || ''}`.toLowerCase();
  return /market|trader|agri|farm|produce|tomato/.test(descriptor) ? 'market' : 'retail';
}

/** Photo surfaces are decorative and degrade to a calm branded fallback offline. */
export default function BusinessPhoto({ type = 'retail', alt, className = '', loading = 'lazy', children, shade = false }) {
  const photo = PHOTOS[type] || PHOTOS.retail;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [photo.src]);

  return (
    <div className={`business-photo relative isolate overflow-hidden bg-surface ${className}`}>
      {!failed ? (
        <img
          src={photo.src}
          alt={alt ?? photo.alt}
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-surface" aria-hidden="true">
          <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/70 bg-white/70 text-brand"><ImageOff size={20} /></span>
        </div>
      )}
      {shade && <div className="absolute inset-0 bg-[#102B29]/45" aria-hidden="true" />}
      {children}
    </div>
  );
}

