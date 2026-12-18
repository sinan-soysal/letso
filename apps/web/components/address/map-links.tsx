'use client';

interface MapLinksProps {
  lat: number;
  lng: number;
}

const googleMapsUrl = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

const appleMapsUrl = (lat: number, lng: number) =>
  `https://maps.apple.com/?ll=${lat},${lng}&q=Location`;

const yandexMapsUrl = (lat: number, lng: number) =>
  `https://yandex.com/maps/?pt=${lng},${lat}&z=15&l=map`;

function openMap(url: string) {
  if (typeof navigator !== 'undefined' && navigator.share) {
    navigator.share({ url }).catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function MapLinks({ lat, lng }: MapLinksProps) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
        Getting there
      </h3>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => openMap(googleMapsUrl(lat, lng))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
        >
          <GoogleMapsIcon />
          Google Maps
        </button>
        <button
          type="button"
          onClick={() => openMap(appleMapsUrl(lat, lng))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
        >
          <AppleMapsIcon />
          Apple Maps
        </button>
        <button
          type="button"
          onClick={() => openMap(yandexMapsUrl(lat, lng))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
        >
          <YandexMapsIcon />
          Yandex Maps
        </button>
      </div>
    </div>
  );
}

function GoogleMapsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
        fill="#34A853"
      />
      <path
        d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
        fill="#EA4335"
        fillOpacity="0.65"
      />
      <circle cx="12" cy="9" r="3.5" fill="#FFF" />
    </svg>
  );
}

function AppleMapsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="4" fill="#007AFF" />
      <path d="M12 6c-2.21 0-4 1.79-4 4 0 2.5 4 8 4 8s4-5.5 4-8c0-2.21-1.79-4-4-4z" fill="#FFF" />
      <circle cx="12" cy="10" r="1.5" fill="#007AFF" />
    </svg>
  );
}

function YandexMapsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#FC3F1D" />
      <path d="M12 6c-1.66 0-3 1.34-3 3 0 1.88 3 6 3 6s3-4.12 3-6c0-1.66-1.34-3-3-3z" fill="#FFF" />
      <circle cx="12" cy="9" r="1" fill="#FC3F1D" />
    </svg>
  );
}
