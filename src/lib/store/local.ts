import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, rmdir, writeFile, copyFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { env } from "../env";
import { assertWritable, tokenExt, STAGED_TOKEN, type Change, type SaveRecord, type Store, type ImageExt } from "./types";

/** Edits the storefront files on this computer – for testing without GitHub. */
const STAGING = path.join(os.tmpdir(), "kridaan-admin-staging");

function abs(p: string) {
  const resolved = path.resolve(env.localSitePath, p);
  if (!resolved.startsWith(env.localSitePath + path.sep)) throw new Error("Path outside the site");
  return resolved;
}

async function read(p: string): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await readFile(abs(p)));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

export const localStore: Store = {
  mode: "local",
  target: `this computer (${env.localSitePath})`,

  async snapshot() {
    return {
      rev: "local",
      async readText(p) {
        const b = await read(p);
        return b ? new TextDecoder().decode(b) : null;
      },
    };
  },

  readFile: read,

  async stageImage(bytes: Uint8Array, ext: ImageExt) {
    await mkdir(STAGING, { recursive: true });
    const token = `lc.${randomUUID()}.${ext}`;
    await writeFile(path.join(STAGING, token), bytes);
    return token;
  },

  async commit(_rev, message, changes: Change[]) {
    for (const c of changes) {
      assertWritable(c.path);
      const target = abs(c.path);
      if ("text" in c) {
        const tmp = `${target}.${process.pid}.tmp`;
        await writeFile(tmp, c.text, "utf8");
        await rename(tmp, target);
      } else if ("staged" in c) {
        if (!STAGED_TOKEN.test(c.staged) || !c.staged.startsWith("lc.")) throw new Error("Invalid upload reference");
        if (!c.path.endsWith(`.${tokenExt(c.staged)}`)) throw new Error("Upload type mismatch");
        await mkdir(path.dirname(target), { recursive: true });
        await copyFile(path.join(STAGING, c.staged), target);
      } else {
        await rm(target, { force: true });
        await rmdir(path.dirname(target)).catch(() => {}); // only succeeds when the folder is now empty
      }
    }
    log.unshift({ id: String(log.length + 1), message: message.replace(/^admin: /, ""), date: new Date().toISOString(), state: "saved" });
    log.length = Math.min(log.length, 30);
    return { ok: true as const, rev: "local" };
  },

  async history(limit) {
    return log.slice(0, limit);
  },

  async republish() {
    // nothing to rebuild: the local website reads the files directly
  },
};

/** saves made since the admin started (test mode only) */
const log: SaveRecord[] = [];
