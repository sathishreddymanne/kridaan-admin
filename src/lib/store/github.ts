import "server-only";
import { env } from "../env";
import { assertWritable, tokenExt, STAGED_TOKEN, type Change, type CommitResult, type ImageExt, type PublishState, type SaveRecord, type Store } from "./types";

const API = "https://api.github.com";

class GitHubError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function gh<T>(path: string, init: RequestInit & { raw?: boolean } = {}): Promise<T> {
  const res = await fetch(`${API}/repos/${env.githubRepo}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${env.githubToken}`,
      Accept: init.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "kridaan-admin",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      msg = ((await res.json()) as { message?: string }).message ?? msg;
    } catch {}
    throw new GitHubError(res.status, `GitHub ${res.status}: ${msg}`);
  }
  if (init.raw) return (await res.arrayBuffer()) as T;
  return (await res.json()) as T;
}

const full = (p: string) => (env.githubSiteDir ? `${env.githubSiteDir}/${p}` : p);
const encodePath = (p: string) => p.split("/").map(encodeURIComponent).join("/");
const refPath = `/git/ref/heads/${encodeURIComponent(env.githubBranch)}`;

async function head(): Promise<string> {
  const ref = await gh<{ object: { sha: string } }>(refPath);
  return ref.object.sha;
}

async function readAt(path: string, rev: string): Promise<Uint8Array | null> {
  try {
    const buf = await gh<ArrayBuffer>(`/contents/${encodePath(full(path))}?ref=${rev}`, { raw: true });
    return new Uint8Array(buf);
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) return null;
    throw e;
  }
}

export const githubStore: Store = {
  mode: "github",
  target: `GitHub ${env.githubRepo} (${env.githubBranch})${env.githubSiteDir ? ` /${env.githubSiteDir}` : ""}`,

  async snapshot() {
    const rev = await head();
    return {
      rev,
      async readText(path) {
        const bytes = await readAt(path, rev);
        return bytes ? new TextDecoder().decode(bytes) : null;
      },
    };
  },

  async readFile(path) {
    return readAt(path, env.githubBranch);
  },

  async stageImage(bytes: Uint8Array, ext: ImageExt) {
    const blob = await gh<{ sha: string }>("/git/blobs", {
      method: "POST",
      body: JSON.stringify({ content: Buffer.from(bytes).toString("base64"), encoding: "base64" }),
    });
    return `gh.${blob.sha}.${ext}`;
  },

  async commit(rev: string, message: string, changes: Change[]): Promise<CommitResult> {
    const parent = await gh<{ tree: { sha: string } }>(`/git/commits/${rev}`);

    // deleting a path that is not in the tree is an error on GitHub – only delete what exists
    const removals = changes.filter((c) => "remove" in c);
    let existing = new Set<string>();
    if (removals.length) {
      const tree = await gh<{ tree: { path: string; type: string }[] }>(`/git/trees/${parent.tree.sha}?recursive=1`);
      existing = new Set(tree.tree.filter((t) => t.type === "blob").map((t) => t.path));
    }

    const entries = [];
    for (const c of changes) {
      assertWritable(c.path);
      const path = full(c.path);
      if ("text" in c) entries.push({ path, mode: "100644", type: "blob", content: c.text });
      else if ("staged" in c) {
        if (!STAGED_TOKEN.test(c.staged) || !c.staged.startsWith("gh.")) throw new Error("Invalid upload reference");
        if (!c.path.endsWith(`.${tokenExt(c.staged)}`)) throw new Error("Upload type mismatch");
        entries.push({ path, mode: "100644", type: "blob", sha: c.staged.slice(3, 43) });
      } else if (existing.has(path)) entries.push({ path, mode: "100644", type: "blob", sha: null });
    }
    if (!entries.length) return { ok: true, rev };

    const tree = await gh<{ sha: string }>("/git/trees", {
      method: "POST",
      body: JSON.stringify({ base_tree: parent.tree.sha, tree: entries }),
    });
    const commit = await gh<{ sha: string }>("/git/commits", {
      method: "POST",
      body: JSON.stringify({ message, tree: tree.sha, parents: [rev] }),
    });
    try {
      await gh(`/git/refs/heads/${encodeURIComponent(env.githubBranch)}`, {
        method: "PATCH",
        body: JSON.stringify({ sha: commit.sha, force: false }),
      });
    } catch (e) {
      // someone else saved in between (not a fast-forward) – caller re-reads and retries
      if (e instanceof GitHubError && (e.status === 422 || e.status === 409)) return { ok: false, conflict: true };
      throw e;
    }
    return { ok: true, rev: commit.sha };
  },

  async history(limit) {
    const q = new URLSearchParams({ sha: env.githubBranch, per_page: String(Math.min(30, limit)) });
    if (env.githubSiteDir) q.set("path", env.githubSiteDir);
    const commits = await gh<{ sha: string; commit: { message: string; committer: { date: string } } }[]>(`/commits?${q}`);
    return Promise.all(
      commits.map(async (c): Promise<SaveRecord> => {
        // Vercel (and other hosts) report the build result as a commit status
        let state: PublishState = "saved";
        let url: string | undefined;
        try {
          const st = await gh<{ state: string; total_count: number; statuses: { state: string; target_url: string | null }[] }>(`/commits/${c.sha}/status`);
          if (st.total_count > 0) {
            state = st.state === "success" ? "published" : st.state === "pending" ? "publishing" : "failed";
            url = st.statuses.find((x) => x.target_url?.startsWith("https://"))?.target_url ?? undefined;
          }
        } catch {}
        return { id: c.sha.slice(0, 7), message: c.commit.message.replace(/^admin: /, "").split(/\r?\n/)[0], date: c.commit.committer.date, state, url };
      }),
    );
  },

  async republish() {
    for (let attempt = 0; attempt < 3; attempt++) {
      const rev = await head();
      const parent = await gh<{ tree: { sha: string } }>(`/git/commits/${rev}`);
      const commit = await gh<{ sha: string }>("/git/commits", {
        method: "POST",
        body: JSON.stringify({ message: "admin: publish website again", tree: parent.tree.sha, parents: [rev] }),
      });
      try {
        await gh(`/git/refs/heads/${encodeURIComponent(env.githubBranch)}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }) });
        return;
      } catch (e) {
        if (!(e instanceof GitHubError && (e.status === 422 || e.status === 409))) throw e;
      }
    }
    throw new Error("Someone else saved at the same moment. Please try again.");
  },
};
