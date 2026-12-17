import { mkdir, writeFile, unlink } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

export const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));

const ALLOWED: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
};

// Saves an uploaded image and returns its public path, e.g. /api/uploads/courses/123.png
export async function saveImage(file: FormDataEntryValue | null, folder: 'exams' | 'categories' | 'questions' | 'brand'): Promise<string | null> {
  if (!file || typeof file === 'string' || file.size === 0) return null;
  const ext = ALLOWED[file.type];
  if (!ext) throw new Error('Only PNG, JPG, WEBP, GIF or SVG images are allowed');
  if (file.size > 5 * 1024 * 1024) throw new Error('Image must be under 5 MB');

  const dir = path.join(UPLOAD_ROOT, folder);
  await mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return `/api/uploads/${folder}/${name}`;
}

export async function deleteImage(publicPath: string | null | undefined) {
  if (!publicPath || !publicPath.startsWith('/api/uploads/')) return;
  const rel = publicPath.replace('/api/uploads/', '');
  const full = path.resolve(UPLOAD_ROOT, rel);
  if (!full.startsWith(UPLOAD_ROOT)) return;
  await unlink(full).catch(() => undefined);
}
