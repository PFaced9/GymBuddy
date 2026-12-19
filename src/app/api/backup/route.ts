import { del, get, list, put } from "@vercel/blob";
import { handleBackup, MAX_BODY_BYTES, type BlobStore } from "@/lib/cloud-backup/server";

// A private Blob store: files are only readable through this route (which checks the backup key), never by URL.
const store: BlobStore = {
  async put(path, body) {
    await put(path, body, { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
  },
  async get(path) {
    const r = await get(path, { access: "private", useCache: false }); // a restore must see the newest backup, not a cached one
    return r && r.statusCode === 200 ? await new Response(r.stream).text() : null;
  },
  async list(prefix) {
    const names: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor });
      names.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return names;
  },
  async del(paths) {
    await del(paths);
  },
};

async function run(req: Request): Promise<Response> {
  const declared = Number(req.headers.get("content-length")) || null;
  // Don't read a body we are going to refuse for its size.
  const body = req.method === "POST" && (declared ?? 0) <= MAX_BODY_BYTES ? await req.text() : null;
  const res = await handleBackup(
    { method: req.method, key: req.headers.get("x-backup-key"), body, contentLength: declared, force: req.headers.get("x-backup-force") === "1" },
    { backupKey: process.env.BACKUP_KEY, store, now: new Date() },
  );
  return new Response(res.body, { status: res.status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

export const GET = run;
export const POST = run;
