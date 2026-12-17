/* eslint-disable @next/next/no-img-element */
// SetuX two-pencil mark on a white tile + "SetuX" wordmark.
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg role="img" aria-label="SetuX लोगो" width={size} height={size} viewBox="0 0 100 100" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 20 70 70" stroke="#45B058" strokeWidth="14" strokeLinecap="butt" />
      <path d="M65 75 75 65 84 84Z" fill="#45B058" stroke="#45B058" strokeWidth="2" />
      <path d="M80 20 30 70" stroke="#F5A524" strokeWidth="14" strokeLinecap="butt" />
      <path d="M35 75 25 65 16 84Z" fill="#F5A524" stroke="#F5A524" strokeWidth="2" />
      <path d="M15 15 25 25M85 15 75 25" stroke="#16201A" strokeWidth="3" opacity="0.35" />
    </svg>
  );
}

export default function Logo({ box = 46, dark = true, text = 22, name = 'SetuX', logoUrl }: { box?: number; dark?: boolean; text?: number; name?: string; logoUrl?: string | null }) {
  const isSetuX = name.trim().toLowerCase() === 'setux';
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 10, color: dark ? '#fff' : '#16201A' }}>
      <span className="logo-tile" style={{ width: box, height: box, borderRadius: Math.round(box * 0.3), boxShadow: dark ? '0 4px 12px rgba(0,0,0,0.12)' : undefined, border: dark ? undefined : '1px solid #E3E8E4', overflow: 'hidden' }}>
        {logoUrl ? <img src={logoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <LogoMark size={Math.round(box * 0.74)} />}
      </span>
      <span className="wm" style={{ fontSize: text }}>
        {isSetuX ? <>Setu<span style={{ color: dark ? '#FFF4C2' : '#2F8F46' }}>X</span></> : name}
      </span>
    </span>
  );
}
