const MAP: Record<string, [string, string]> = { paid: ['badge-solid', 'सफल'], failed: ['badge-red', 'असफल'], created: ['badge-yellow', 'लंबित'] };

export default function StatusBadge({ status }: { status: string }) {
  const [cls, label] = MAP[status] ?? ['', status];
  return <span className={`badge ${cls}`}>{label}</span>;
}
