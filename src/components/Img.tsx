/* eslint-disable @next/next/no-img-element */

// Small image with a text fallback (initials) when no image is uploaded.
export default function Img({ src, label, className = 'thumb', color }: { src?: string | null; label: string; className?: string; color?: string }) {
  if (src) return <img src={src} alt={label} className={className} />;
  const initials = label
    .replace(/[^A-Za-z0-9ऀ-ॿ ]/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <span className={className} style={color ? { background: color, color: '#fff' } : undefined} aria-label={label}>
      {initials || '•'}
    </span>
  );
}
