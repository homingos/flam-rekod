import 'server-only';
import { serverEnv } from '../env.ts';
import { blob } from '../storage/index.ts';
import { httpUrl } from '../format.ts';
import { store } from './store/index.ts';
import { setPlaneUrl, shareTokenFor } from './reports.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Files a rekod as a work item in the one Plane project the env names, once:
 *  the issue's link is stored on the report and handed back after that, unless
 *  Plane answers 404 for it (deleted), when a new one is filed in its place.
 *  ponytail: two clicks racing can still file twice; the second link wins. */
export async function createPlaneIssue(ws: string, id: string): Promise<{ url: string } | { message: string }> {
  const { PLANE_URL, PLANE_API_KEY: key, PLANE_WORKSPACE_SLUG: slug, PLANE_PROJECT_ID: project, BETTER_AUTH_URL,
    PLANE_CF_ACCESS_CLIENT_ID: cfId, PLANE_CF_ACCESS_CLIENT_SECRET: cfSecret, STORAGE_DRIVER } = serverEnv();
  if (!PLANE_URL || !key || !slug || !project) return { message: 'Plane is not set up on this server.' };
  // shareTokenFor checks the id's shape and the workspace first.
  const token = await shareTokenFor(ws, id);
  const row = token && (await store().getReport(ws, id));
  if (!row || !token) return { message: 'Rekod not found.' };

  const base = PLANE_URL.replace(/\/$/, '');
  const api = `${base}/api/v1/workspaces/${slug}/projects/${project}/issues/`;
  const headers = {
    'X-API-Key': key,
    'Content-Type': 'application/json',
    ...(cfId && cfSecret ? { 'CF-Access-Client-Id': cfId, 'CF-Access-Client-Secret': cfSecret } : {}),
  };
  if (row.planeUrl) {
    // Only a 404 means the ticket was deleted. Anything else (Plane down,
    // Access) keeps the stored link: a hiccup must not file a duplicate.
    const was = await fetch(`${api}${row.planeUrl.split('/').pop()}/`, { headers, redirect: 'manual' }).catch(() => null);
    if (was?.status !== 404) return { url: row.planeUrl };
  }

  const link = `${BETTER_AUTH_URL.replace(/\/$/, '')}/c/${token}`;
  // The rekod link, the picture and the page: nothing else (16 Dec 2026). The
  // picture is the screenshot itself or a video's first frame, and only from
  // resource-svc, whose URLs are public and never expire; an S3 URL is signed
  // for an hour and would leave a broken image in the ticket.
  const shot = row.type === 'screenshot';
  const picKey = row.assets.find((a) => a.kind === (shot ? 'screenshot' : 'poster'))?.key;
  const pic = STORAGE_DRIVER === 'resource' && picKey ? await blob().presignDownload(picKey) : null;
  const res = await fetch(api, {
    method: 'POST',
    // A redirect here is never Plane: it is Cloudflare Access's login page, which would answer 200 in HTML.
    redirect: 'manual',
    headers,
    body: JSON.stringify({
      name: (row.title || row.project || 'Rekod').slice(0, 255),
      description_html:
        `<p><a href="${esc(link)}">Open the rekod</a></p>` +
        (pic ? `<p><a href="${esc(link)}"><img src="${esc(pic)}" alt="${shot ? 'Screenshot' : 'First frame of the video'}"></a></p>` : '') +
        (row.pageUrl ? `<p>Page: ${httpUrl(row.pageUrl) ? `<a href="${esc(row.pageUrl)}">${esc(row.pageUrl)}</a>` : esc(row.pageUrl)}</p>` : ''),
    }),
  });
  if (res.status >= 300 && res.status < 400) {
    console.error('Plane create redirected', res.status, res.headers.get('location'));
    return { message: 'Plane is behind Cloudflare Access, which turned this server away: set PLANE_CF_ACCESS_CLIENT_ID and _SECRET.' };
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || typeof body?.id !== 'string') {
    console.error('Plane create failed', res.status, body);
    return { message: `Plane refused it (${res.status}).` };
  }
  const url = `${base}/${slug}/projects/${project}/issues/${body.id}`;
  // Filed but not saved: say so rather than let the next click file a duplicate unseen.
  if (!(await setPlaneUrl(ws, id, url))) console.error('Plane issue filed but not saved on', id, url);
  return { url };
}
