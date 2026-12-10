# KRIDAAN Admin

Private admin website for **KRIDAAN Collections**. It is a separate Next.js app; the storefront stays a fast static site.

What the owner can do (phone-friendly):

| Page | What it changes |
| --- | --- |
| **Dashboard** | overview and shortcuts |
| **Products** | search, filter by (sub)category, edit, delete; bulk: stock, New/Trending/Best seller/Featured, category, tags, delete |
| **Add / edit product** | photos (auto-resized, reorder, cover), name, category, price, MRP, details, filters, tags, display order, optional *Analyze with AI* |
| **Bulk upload** | photos become **drafts** (not on the website) → table or grid, select all / some, set price, MRP, category, stock, tags, sections for many at once, change any single draft, delete with confirmation, save, **publish selected** |
| **AI product assistant** | Bulk upload where every new photo is analysed by AI straight away (needs `ANTHROPIC_API_KEY`) |
| **Prices** | edit prices inline, or bulk: set ₹, ±%, ±₹, set % off MRP, show % off, end in 99 – with preview |
| **Categories** | main categories + sub-categories, photo, description, order, show/hide, delete (blocked while in use) |
| **Website content** | every home-page section: show/hide, drag to reorder, edit titles/text, product rows (category, tag, collection or hand-picked) |
| **Banners** | sliding top banners: one photo for both, or separate computer / phone photos, link, dates, order |
| **Offers & promotions** | % off offers with real matching products, dates, places to show (tiles, announcement bar, home, category tops), delete expired |
| **Announcement bar** | several messages, colours, links, dates |
| **Appearance** | ready-made colour themes, header style, logo, footer note |
| **Menus** | header and footer links |
| **Contact & social** | WhatsApp number, phone, email, address, map link, hours, social links |
| **Preview & publish** | publishing status of recent saves (Publishing / Published / Failed), *Publish again*, open website |
| **Settings** | what is switched on (mode, AI) – secrets are never shown |

## How saving works

Everything is stored in the storefront’s own files (`content/*.json` and `public/images/…`).

- **Live mode (GitHub)** – every *Save* becomes one commit on the storefront repository. Vercel redeploys the
  storefront automatically and the change is live in about a minute. Old photos stay in the Git history.
- **Test mode (local)** – when no GitHub token is set, the admin edits the storefront folder on this computer
  (`LOCAL_SITE_PATH`, default `../kridaan-collections`). Run the storefront with `npm run dev` to see changes instantly.

If two people save at the same moment, the admin re-reads and retries automatically.

Drafts are kept in `content/drafts.json`, which the storefront never reads. Their photos are stored under
`public/images/products/new/` so they are ready when published.

## AI photo analysis (optional)

*Analyze with AI* sends a resized copy of one photo to Claude and fills only **empty** fields with
suggestions (name, category, description, colours, occasions, tags, search words; fabric only when it is clearly
visible). Prices are never guessed, nothing is saved or published until you press Save/Publish, and the original
photo is not changed. Suggestions are marked *AI suggestion*.

- Set `ANTHROPIC_API_KEY` in the server environment (never in browser code). Without it the AI buttons are hidden
  and everything else works.
- `AI_MODEL` (optional) – defaults to `claude-opus-5-5`.
- Limits: signed-in admins only, 20 analyses per minute, photos ≤ 1.5 MB after resizing.
- Each analysis is a paid API call on your Anthropic account.

## Content files (one-time migration)

The website now uses extra files (`homepage.json`, `banners.json`, `promotions.json`, `announcements.json`,
`navigation.json`, `appearance.json`) and a category tree. If they are missing, the admin says so; create them once
from the storefront folder with `node scripts/migrate-content-v2.mjs` (already done for this copy).

## Run locally

```bash
npm install
cp .env.example .env.local   # then set ADMIN_PASSWORD and ADMIN_SESSION_SECRET
npm run dev                  # http://localhost:3200
```

## Go live (after the storefront is on GitHub + Vercel)

1. **Token** – GitHub → Settings → Developer settings → *Fine-grained tokens* → Generate.
   Repository access: *only* the storefront repo. Permissions: **Contents → Read and write** and
   **Commit statuses → Read** (for the publishing status). Nothing else.
2. **Deploy** – Vercel → *Add New Project* → import this admin repository (a separate Vercel project).
3. **Environment variables** (Vercel → Settings → Environment Variables):

   | Name | Value |
   | --- | --- |
   | `ADMIN_PASSWORD` | long, unique password |
   | `ADMIN_SESSION_SECRET` | 64 random hex characters |
   | `GITHUB_TOKEN` | the fine-grained token |
   | `GITHUB_REPO` | `owner/kridaan-collections` |
   | `GITHUB_BRANCH` | `main` |
   | `GITHUB_SITE_DIR` | empty (or the folder if the storefront is not at the repo root) |
   | `STOREFRONT_URL` | the public website address |
   | `ANTHROPIC_API_KEY` | optional – switches on AI photo analysis |

4. Open the admin URL, sign in, and check the dashboard says *Saving to the live website*.

## Security

- Every page, upload and save requires the signed, http-only session cookie (7 days). Changing
  `ADMIN_PASSWORD` signs everyone out.
- Login attempts are rate-limited; wrong passwords are slowed down.
- The admin can only write its own `content/*.json` files (products, categories, collections, site, homepage,
  banners, promotions, announcements, navigation, appearance, drafts) and images under
  `public/images/{products,banners,categories,promotions,brand}/` – nothing else in the repository. Each save
  commits only the files it changed, on top of the latest commit, so other changes in the repository are kept.
- Every save is validated on the server (lengths, prices, MRP > price, links, dates, known categories).
- Uploads are checked (JPG/PNG/WebP only, ≤ 3.5 MB after resizing in the browser).
- Pages are marked `noindex` and cannot be framed.
- The GitHub token and the Anthropic key never reach the browser.

## Scripts

`npm run dev` · `npm run build` · `npm start` · `npm run lint` · `npm run typecheck`
