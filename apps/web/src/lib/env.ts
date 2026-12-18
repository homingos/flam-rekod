import { z } from 'zod';

/**
 * Server-only settings, checked on first use rather than at import, so a build
 * (which imports every route) needs none of them, and a missing value fails
 * with its name instead of a blank 500.
 */
const list = z.string().optional().transform((s) =>
  // Strip quotes: a dashboard (Vercel) keeps `""` literally, which read as one domain named `""`.
  (s ?? '').split(',').map((x) => x.trim().replace(/^["']|["']$/g, '').trim().toLowerCase()).filter(Boolean));
const flag = z.string().optional().transform((s) => s === 'true' || s === '1');
/** An optional value where `NAME=` (empty) means unset, as .env.example writes it. */
const unsetIfEmpty = (t: z.ZodType<string, string | undefined>) =>
  z.string().optional().transform((s) => s || undefined).pipe(t.optional());

const schema = z.object({
  // z.url() rejects a MongoDB seed list (mongodb://h1:27017,h2:27017/db).
  DATABASE_URL: z.string().refine(
    (u) => /^mongodb(\+srv)?:\/\/[^\s/]+/.test(u) || z.url().safeParse(u).success,
    'must be a postgres:// or mongodb:// URL',
  ),

  BETTER_AUTH_SECRET: z.string().min(32, 'at least 32 characters — `openssl rand -base64 32`'),
  BETTER_AUTH_URL: z.url(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  /** true: nobody new can sign up, by any method. */
  DISABLE_SIGNUP: flag,
  /** Comma-separated. Empty means any domain. */
  ALLOWED_EMAIL_DOMAINS: list,
  /** Comma-separated emails that may open /admin. Empty: nobody can. */
  ADMIN_EMAILS: list,

  // Required when STORAGE_DRIVER is s3 (the default); checked below.
  S3_ENDPOINT: unsetIfEmpty(z.url()),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: unsetIfEmpty(z.string()),
  S3_ACCESS_KEY_ID: unsetIfEmpty(z.string()),
  S3_SECRET_ACCESS_KEY: unsetIfEmpty(z.string()),
  /** Required when STORAGE_DRIVER is resource, e.g. https://fi.development.flamapis.com/resource-svc */
  RESOURCE_SVC_URL: unsetIfEmpty(z.url()),

  /** Plane (plane.so): all four set turns on the "Plane issue" button on a rekod.
   *  URL is the Plane origin, e.g. https://plane.flamapp.net; the key is a PAT. */
  PLANE_URL: unsetIfEmpty(z.url()),
  PLANE_API_KEY: unsetIfEmpty(z.string()),
  PLANE_WORKSPACE_SLUG: unsetIfEmpty(z.string()),
  PLANE_PROJECT_ID: unsetIfEmpty(z.string().uuid()),
  /** Cloudflare Access service token, when Plane sits behind Access (plane.flamapp.net does). */
  PLANE_CF_ACCESS_CLIENT_ID: unsetIfEmpty(z.string()),
  PLANE_CF_ACCESS_CLIENT_SECRET: unsetIfEmpty(z.string()),

  /** e.g. 0.3.0. Older extensions (or ones sending no version) get a 426
   *  "please update" from /api/v1. Unset: every version is accepted. */
  MIN_EXTENSION_VERSION: unsetIfEmpty(z.string().regex(/^\d+(\.\d+)*$/)),
  /** Bucket adapter: s3 (default, any S3-compatible bucket) or resource (resource-svc). */
  STORAGE_DRIVER: unsetIfEmpty(z.enum(['s3', 'resource'])),
}).superRefine((e, ctx) => {
  const need = e.STORAGE_DRIVER === 'resource' ? (['RESOURCE_SVC_URL'] as const)
    : (['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const);
  for (const k of need) if (!e[k]) ctx.addIssue({ code: 'custom', path: [k], message: `required for STORAGE_DRIVER=${e.STORAGE_DRIVER ?? 's3'}` });
});

export type ServerEnv = z.infer<typeof schema>;

let parsed: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (parsed) return parsed;
  const r = schema.safeParse(process.env);
  if (!r.success) {
    const names = r.error.issues.map((i) => `${i.path.join('.')} (${i.message})`).join(', ');
    throw new Error(`Missing or invalid server env: ${names}. See apps/web/.env.example.`);
  }
  return (parsed = r.data);
}
