import { readFile } from 'fs/promises';
import path from 'path';
import { UPLOAD_ROOT } from '@/lib/upload';

const TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

// Serves uploaded course / category images.
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path || [];
  const full = path.resolve(UPLOAD_ROOT, ...parts);
  if (!full.startsWith(UPLOAD_ROOT + path.sep)) return new Response('Not found', { status: 404 });
  const type = TYPES[path.extname(full).toLowerCase()];
  if (!type) return new Response('Not found', { status: 404 });
  try {
    const data = await readFile(full);
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': type,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        ...(type === 'image/svg+xml' ? { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" } : {}),
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
