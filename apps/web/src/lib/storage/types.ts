/**
 * BlobStore is the seam: another bucket API is one file satisfying it plus one
 * entry in the registry in index.ts. The server only signs; bytes go
 * browser/extension <-> bucket directly.
 */
export type BlobStore = {
  /** `key` is the one we would like; the returned `key` is the one to store —
   *  a store that picks its own paths (resource.ts) answers with a different
   *  one. `headers` are ones the PUT must carry for the signature to match. */
  presignUpload(key: string, bytes: number, mime: string): Promise<Upload>;
  presignDownload(key: string, seconds?: number): Promise<string>;
  removeObject(key: string): Promise<void>;
  readJson<T>(key: string): Promise<T>;
};

export type Upload = { url: string; key: string; headers?: Record<string, string> };
