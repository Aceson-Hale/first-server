import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

// The uploads folder sits in the project folder, next to app.js
export const UPLOADS_DIR = path.join(import.meta.dirname, '..', 'uploads');

// Saves a file and returns its URL. To switch to S3 or Cloudinary, change only
// this function and return the URL they give you.
export async function storeFile(buffer, filename) {
  await mkdir(UPLOADS_DIR, { recursive: true });
  await writeFile(path.join(UPLOADS_DIR, filename), buffer);
  return `/uploads/${filename}`;
}
