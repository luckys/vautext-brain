# Vautext Brain

Vautext Brain is a private, self-hosted Markdown knowledge vault built with Nuxt
4, Nuxt UI, Cloudflare Workers, R2, and Turso. One deployment is one owner's
vault. Markdown and attachments stay in R2; Turso stores OAuth owner,
transaction, throttle, and revocable session records.

## Features

- Create, search, edit, tag, link, graph, trash, restore, and import notes.
- Portable Markdown in R2 with UUID v7 IDs and optimistic ETag concurrency.
- Binary attachments and browser folder/file import.
- GitHub OAuth for one configured numeric GitHub owner.
- Opaque, 12-hour, individually revocable application sessions.

## Architecture

```text
Owner browser -> GitHub OAuth + Vautext session -> Nuxt Worker API
                                                    |
                                     Notes/assets -> R2
                                     OAuth/session -> Turso
```

R2 is the note source of truth. No R2 key reaches browser code; the Worker uses
the `NOTES_BUCKET` binding from `wrangler.jsonc`.

## Local development

Requirements: Node.js 22 or newer and pnpm.

```bash
pnpm install
pnpm dev
```

`pnpm dev` uses the remote R2 binding so the same vault is available from every
computer. Cloudflare credentials and the development GitHub OAuth App must be
configured before starting it. `pnpm dev:remote` remains an equivalent explicit
alias.

For isolated development with emulated R2, run:

```bash
NUXT_LOCAL_AUTH_BYPASS=true pnpm dev:local
```

The bypass is guarded by `import.meta.dev` and cannot run in a production build.
Bind bypass servers only to loopback. E2E tests use local emulated R2; never
combine the bypass with a remote or production R2 binding. Notes previously
created in an emulated bucket remain on that computer and are not automatically
migrated to remote R2.

## GitHub owner authentication

There is no public registration, password login, or service-token/agent login.
`/register` always redirects to `/login`. Authorization compares GitHub's stable
numeric user ID with one deployment secret; login and email are metadata only.

Create dedicated no-scope GitHub OAuth Apps for development and production.
Each app must have one exact callback URL:

- development: `http://127.0.0.1:3000/api/auth/github/callback`
- production: `https://vault.example.com/api/auth/github/callback`

Configure private runtime values (Worker secrets in production):

```env
NUXT_APP_ORIGIN=https://vault.example.com
NUXT_GITHUB_CLIENT_ID=github-oauth-client-id
NUXT_GITHUB_CLIENT_SECRET=github-oauth-client-secret
NUXT_GITHUB_OWNER_ID=12345678
NUXT_TURSO_DATABASE_URL=https://your-database.turso.io
NUXT_TURSO_AUTH_TOKEN=your-least-privilege-database-token
```

`NUXT_APP_ORIGIN` must be the bare canonical HTTPS origin in production. The
OAuth callback is always `${NUXT_APP_ORIGIN}/api/auth/github/callback`; alias
hosts do not change it. OAuth access tokens exist only in callback memory and
are never stored or sent to the browser. There is no public registration: the
first successful callback from the configured ID creates the singleton binding.

Run the versioned, idempotent migration before starting auth locally and before
deploying code that depends on a new migration:

```bash
pnpm migrate:auth
```

### Owner rotation and revocation

**Sign out** atomically revokes the current session in Turso. If Turso is
unavailable, logout clears the browser cookie but reports an error because a
copied session may remain valid until its 12-hour expiry. For an incident,
revoke every row in `auth_github_session` and rotate the OAuth client secret.
Owner rotation is explicit: revoke all sessions, change `NUXT_GITHUB_OWNER_ID`,
and deliberately replace the singleton `auth_github_owner` binding in Turso
before deployment. A config/database mismatch fails closed and never rebinds.

## Browser vault import

Sign in as the owner and choose **Import** in the browser. Choose **Files** to select individual
`.md`, `.markdown`, or `.txt` files for a one-time copy. Plain text is converted
to Markdown paths and existing paths are skipped. Import does not retain access
to the source files; choose **Folder** in the same dialog when a directory should
remain linked bidirectionally while the app is open. Both flows use the browser's owner session. There is no
command-line credential or service-token importer.

## Browser folder sync

Open **Import** in the sidebar, then choose **Folder** to link the vault root directory. The
directory handle and a per-root sync manifest are stored in IndexedDB; file
contents are not copied into the manifest. After reload, the browser may require
you to grant access again with the explicit **Grant access** action. With access
granted, sync runs immediately and about every five seconds while the app is
open. The existing **Sync** action reconciles the linked folder before refreshing
the note list.

Nested paths stay relative to the selected root. `.md`, `.markdown`, and `.txt`
files are synchronized as `.md` note paths; hidden and unsupported entries are
ignored. Concurrent local and remote edits preserve local content in a
timestamped conflict copy on both sides, then make the remote version canonical
at the original path. Optimistic ETags prevent blind remote overwrites.

This first version does **not propagate deletions**: if a known file or note is
missing on one side, the existing side restores it. Sync only runs in the linked
browser profile while this page is open, requires the File System Access API in
a secure context (HTTPS or `localhost`, not an HTTP LAN address), and has no
background-service guarantee. Brave disables this writable filesystem API;
use Chrome or Edge for linked-folder sync. Linking grants the site read/write
access to supported files under the selected directory; use a dedicated vault
folder, review conflict copies, unlink when no longer needed, and revoke the
site's filesystem permission in browser settings if access should end.

## API

```text
GET/POST       /api/notes
GET/PUT/DELETE /api/notes/{noteId}
GET            /api/search?q={query}
GET            /api/trash
POST           /api/trash/{trashId}/restore
DELETE         /api/trash/{trashId}
GET/PUT        /api/assets/{assetPath...}
```

All vault APIs require a valid owner session. Unsafe requests also require the
exact configured Origin. Updates, deletes, restores, and permanent deletes need
the current `If-Match` ETag. Note JSON is strict and limited to 1 MB; binary
assets are limited to 25 MB. Paths reject traversal, backslashes, controls, and
non-canonical separators.

## Cloudflare deployment and OAuth cutover

1. Verify the `NOTES_BUCKET` R2 binding and physical bucket in `wrangler.jsonc`.
2. Create the production OAuth App with the exact production callback.
3. Add app-origin, GitHub, numeric owner-ID, and Turso values as Worker secrets.
4. Run `pnpm migrate:auth` against production Turso and verify migration v2.
5. Build/deploy with `pnpm deploy`.
6. Add Cloudflare rate-limiting rules for `/api/auth/github/*` and repeated
   authentication failures on protected `/api/*` routes before exposing the
   hostname. The application also throttles OAuth by connecting IP, but edge
   rules prevent public requests from creating avoidable Worker/Turso cost.
7. Smoke-test unauthenticated redirect, wrong-owner rejection, owner login,
   protected API, and logout.
8. Only then remove the old Cloudflare Access application and obsolete
   Access/password secrets. Login, authorize, and callback must remain public;
   application middleware protects the vault.

Cutover invalidates old JWT sessions. Migration v1 SQL remains in the migrator
only for fresh-install/upgrade history and rollback compatibility. Rolling old
code back would reactivate legacy credential/Access paths against retained v1
tables; restore the old edge and secret controls before any such rollback.

## Quality checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm test:e2e:auth
pnpm build
```

## License

MIT
