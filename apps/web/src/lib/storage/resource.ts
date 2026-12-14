import 'server-only';
import { serverEnv } from '../env.ts';
import type { BlobStore } from './types.ts';

/**
 * Flam's resource-svc (the Talking Avatar dashboard's upload API): it holds the
 * bucket credentials and hands out a V2 signed PUT. What that costs, measured
 * against fi.development on 11 Dec 2026:
 * - resource-svc picks the path (`original/videos/<random>.<ext>`), so the key
 *   stored is the one it answers with, not keyFor()'s.
 * - The bucket is public: anyone can list and read every file. presignDownload
 *   returns the plain public URL — there is no private read and no expiry, so
 *   a share link protects nothing, which is why Stop sharing was removed.
 * - There is no delete endpoint: removeObject only logs, and files outlive
 *   their rekod.
 * - No size is signed in: the per-file cap is checked at create, not enforced.
 * - The PUT must carry X-Goog-Meta-Filename equal to the name sent here
 *   (403 otherwise), and Content-Type equal to `mime`.
 */

const PUBLIC = 'https://storage.googleapis.com/';
const base = () => serverEnv().RESOURCE_SVC_URL!.replace(/\/$/, '');

async function presignUpload(key: string, _bytes: number, mime: string) {
  const name = key.split('/').pop()!;
  const res = await fetch(`${base()}/api/v1/resources/metadata`, {
    method: 'POST',
    body: JSON.stringify({ file_name: name, type: mime }),
  });
  const body = await res.json().catch(() => null);
  const { signed_url: url, resource_url: at } = body?.data ?? {};
  if (!res.ok || typeof url !== 'string' || typeof at !== 'string' || !at.startsWith(PUBLIC)) {
    throw new Error(`resource-svc presign ${name}: ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
  }
  // Stored as `<bucket>/<path>`; presignDownload puts the host back.
  return { url, key: at.slice(PUBLIC.length), headers: { 'X-Goog-Meta-Filename': name } };
}

const presignDownload = async (key: string) => PUBLIC + key;

async function removeObject(key: string) {
  // ponytail: resource-svc has no delete. Loud, not thrown: deleteReports()
  // settles every removal, so a throw would vanish. Add one when the API does.
  console.error(`resource-svc has no delete; ${PUBLIC + key} is orphaned (and public).`);
}

async function readJson<T>(key: string): Promise<T> {
  const res = await fetch(PUBLIC + key);
  if (!res.ok) throw new Error(`storage read ${key}: ${res.status}`);
  return res.json() as Promise<T>;
}

export const resourceStore: BlobStore = { presignUpload, presignDownload, removeObject, readJson };
