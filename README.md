# Vautext Brain

Vautext Brain is a private, self-hosted Markdown knowledge vault built with Nuxt 4,
Nuxt UI, Cloudflare Workers, and R2. One deployment represents one personal
vault. It does not require a database and keeps note content as portable
Markdown objects.

## Features

- Browse a folder tree and create, search, read, edit, and delete Markdown notes.
- Recover deleted notes from Trash or remove them permanently.
- Open notes quickly with a fuzzy Quick Switcher using `Cmd/Ctrl + O`.
- Run global navigation and appearance actions from the Command Palette using `Cmd/Ctrl + P`.
- Create or reopen a local-date Daily Note from home or the Command Palette.
- Start notes from built-in meeting, project brief, and literature templates.
- Read, source-edit, and split-preview workspace modes.
- Autosave existing notes after a short pause while retaining manual save shortcuts.
- Nuxt Content's MDC renderer with Shiki syntax highlighting for code blocks.
- Obsidian wikilinks, relative links, embeds, outgoing links, and derived backlinks.
- Interactive knowledge graph with connection search, filtering, and note navigation.
- Tag explorer with theme counts, filtering, and deep links to tagged notes.
- UUID v7 identifiers that remain stable when titles or logical paths change.
- Tags, canonical vault paths, and outgoing wikilinks stored as R2 object metadata.
- Authenticated binary attachment storage and server-side full-text search.
- Upload attachments from the editor by file picker, paste, or drag and drop.
- Optimistic concurrency with R2 ETags to prevent silent overwrites.
- Cloudflare Access authentication for the owner and service-token agents.
- Configurable authentication through whole-host Cloudflare Access or a one-owner Turso account.
- One-time owner registration protected by a deployment bootstrap secret.
- Installable PWA shell with responsive desktop and mobile navigation.
- Typed contracts shared by the Nuxt client and server.

## Architecture

```text
Browser or agent
      |
Cloudflare Access
      |
Nuxt Worker API
      |
NoteService -> NoteRepository -> R2
                              notes/{uuid-v7}.md
```

R2 is the source of truth. The Markdown body is stored unchanged in the object
body; title, path, tags, and timestamps are custom metadata. No R2 API key is
available to browser code because the Worker uses an R2 binding.

## Local development

Requirements: Node.js 22 or newer and pnpm.

```bash
pnpm install
NUXT_LOCAL_AUTH_BYPASS=true pnpm dev
```

Nuxt's Cloudflare development emulation creates a local R2 bucket. The auth
bypass only works in development builds. Never add a production bypass. Local
R2 data is isolated from the physical `my-open-vault` bucket in Cloudflare;
importing through a localhost URL only populates the local development store.

Wrangler needs local credentials to deploy or connect development tooling to a
remote binding. Keep these only in the ignored `.env` file or your shell:

```env
CLOUDFLARE_ACCOUNT_ID=your-cloudflare-account-id
CLOUDFLARE_API_TOKEN=your-scoped-cloudflare-api-token
```

The deployed Worker itself does not use those strings to access R2. Cloudflare
injects the authenticated `NOTES_BUCKET` binding configured in `wrangler.jsonc`.

To intentionally run the application locally against the physical R2 bucket,
use the isolated Wrangler `remote` environment:

```bash
NUXT_LOCAL_AUTH_BYPASS=true pnpm dev:remote
```

Normal `pnpm dev` and `pnpm test:e2e` continue using local emulated R2 storage.

## Authentication modes

`NUXT_AUTH_MODE` selects exactly one authentication boundary. It defaults to
`access`, preserving the original deployment model. Unknown modes and incomplete
mode configuration fail closed.

### Cloudflare Access

Use `NUXT_AUTH_MODE=access` and protect the entire public hostname with a
Cloudflare Access self-hosted application. Unauthenticated requests are stopped
at Cloudflare before they can reach Vautext Brain, so Cloudflare normally shows
its own identity-provider login instead of the application's `/login` page. The
Worker still verifies the Access JWT issuer, audience, owner email, and optional
service-token principal on every API request.

Required private runtime values:

```env
NUXT_AUTH_MODE=access
NUXT_ALLOWED_EMAIL=owner@example.com
NUXT_ACCESS_TEAM_DOMAIN=your-team.cloudflareaccess.com
NUXT_ACCESS_AUDIENCE=your-access-application-aud-tag
```

### Turso owner account

Use `NUXT_AUTH_MODE=turso` when Vautext Brain should own login. This mode stores
one owner record in a remote Turso SQLite database. It never supports public
multi-user signup: `/register` is open only while `auth_owner` is empty, requires
a separate high-entropy bootstrap secret, and closes atomically after the first
successful insert.

Create a Turso database and a least-privilege token, then configure `.env` for
the migration command:

```env
NUXT_AUTH_MODE=turso
NUXT_TURSO_DATABASE_URL=https://your-database.turso.io
NUXT_TURSO_AUTH_TOKEN=your-database-token
NUXT_AUTH_SESSION_SECRET=<output of openssl rand -base64 32>
NUXT_AUTH_BOOTSTRAP_SECRET=<different output of openssl rand -base64 32>
```

Apply the versioned, idempotent schema before serving traffic:

```bash
pnpm migrate:auth
```

Deploy those values as Worker secrets, not plaintext Wrangler `vars`. Open
`/register`, create the owner, then remove or rotate
`NUXT_AUTH_BOOTSTRAP_SECRET`. Login continues without it once an owner exists.
Passwords are limited to 12-128 UTF-8 bytes and stored with versioned
PBKDF2-HMAC-SHA256 parameters, a random salt, and 600,000 iterations. Sessions
are signed for 12 hours and use an HTTP-only, `SameSite=Lax`, Secure `__Host-`
cookie.

Turso mode must be served only over HTTPS and must not sit behind a whole-host
Access policy, otherwise `/login` and the initial `/register` cannot be reached.
Configure Cloudflare rate limiting for `/api/auth/login` and
`/api/auth/register`; database-backed atomic limits provide an additional five
attempts per 15-minute window per source IP, plus an account-specific login
limit. Use a Workers plan whose CPU allowance can handle the configured PBKDF2
cost and benchmark login in the deployed environment.

Changing `NUXT_AUTH_SESSION_SECRET` invalidates every existing local session.
For intentional lost-password recovery, first back up the Turso database, delete
only `auth_owner` with the Turso shell, rotate the session secret, configure a
new bootstrap secret, and repeat `/register`. Pointing the app at a different
empty database also creates a fresh one-time bootstrap boundary.

Quality checks:

```bash
pnpm test
pnpm test:e2e
pnpm lint
pnpm typecheck
pnpm build
```

## Import an Obsidian vault

The importer traverses every non-hidden file. Markdown files are imported as
notes; all other files are uploaded as assets. Notes are idempotent by logical
path and use ETag-protected updates. Assets are skipped when their SHA-256
metadata matches the local file. Hidden folders such as `.obsidian` are ignored
and original Markdown bytes, including frontmatter and wikilinks, are preserved.
The final report gives created, updated, and unchanged counts separately for
notes and assets.

The rich-text editor is powered by Tiptap through Nuxt UI. Opening and reading a
note does not rewrite it. On rich-text edits, YAML frontmatter is kept outside
Tiptap and recombined byte-for-byte; Tiptap may normalize Markdown formatting in
the edited body while preserving its content semantics.

For a local development server:

```bash
pnpm import:vault -- /path/to/obsidian-vault --url http://127.0.0.1:3000
```

For a deployed Access-protected vault:

```bash
CLOUDFLARE_ACCESS_CLIENT_ID=... \
CLOUDFLARE_ACCESS_CLIENT_SECRET=... \
pnpm import:vault -- /path/to/obsidian-vault --url https://vault.example.com
```

## API

```text
GET    /api/notes
POST   /api/notes
GET    /api/notes/{noteId}
PUT    /api/notes/{noteId}
DELETE /api/notes/{noteId}
GET    /api/search?q={query}
GET    /api/trash
POST   /api/trash/{trashId}/restore
DELETE /api/trash/{trashId}
GET    /api/assets
GET    /api/assets/{assetPath...}
PUT    /api/assets/{assetPath...}
```

Create and update bodies contain `title`, `path`, `tags`, and Markdown
`content`. Updates, deletes, restores, and permanent deletes require the current ETag:

```http
If-Match: "current-r2-etag"
```

A stale ETag returns `409 Conflict`; an omitted ETag returns `428 Precondition
Required`. Request bodies are strict and Markdown content is limited to 1 MB.

Note paths are relative, slash-separated canonical paths ending in `.md`.
Absolute paths, traversal segments, backslashes, control characters, and
repeated separators are rejected. Creating or renaming to an existing path
returns `409 Conflict`. Duplicate checks are robust for the MVP's single writer;
simultaneous creates for the same logical path can still race because R2 does
not provide a transaction or unique secondary index.

`GET /api/search` performs full-text search on the server and returns at most 50
small ranked results with contextual snippets. Its document cache lives for 30
seconds and is invalidated by note mutations. Note summaries expose derived
outgoing wikilink targets. The shared parser recognizes aliases, headings, and
embeds while ignoring frontmatter and fenced code.

Deleting a note copies its exact Markdown to `trash/{trashId}.md` before it is
removed from the active note index. Restores preserve the original UUID, path,
timestamps, metadata, and body. A restore returns `409 Conflict` when another
active note has claimed the original path.

Asset paths follow the same canonical path rules but may use any file extension.
`PUT` accepts raw binary (up to 25 MB) and preserves its bytes; its `Content-Type`
is stored with the object. Asset summaries include path, MIME type, size, ETag,
upload time, and SHA-256 hash. `GET` returns the raw body with MIME, size, and
ETag headers. Notes, assets, and the search index all require the selected
authentication mode.

## Cloudflare deployment

1. Confirm that the existing `my-open-vault` R2 bucket is selected in
   `wrangler.jsonc`. To use another name, change `r2_buckets[0].bucket_name` in
   `wrangler.jsonc`. `binding: "NOTES_BUCKET"` is the stable runtime variable
   used by the Worker; `bucket_name` selects the physical Cloudflare bucket.
   Both notes (`notes/`) and attachments (`assets/`) are stored there.
2. Build and deploy with `pnpm deploy`.
3. For `access` mode, create one Cloudflare Access application covering every
   public hostname, including the `workers.dev` route if it remains enabled,
   and add an Allow policy for the vault owner. For `turso` mode, do not apply a
   whole-host Access policy; rely on the application's session middleware.
4. Configure the secrets required by the selected authentication mode. Example
   Access values:

```env
NUXT_ALLOWED_EMAIL=owner@example.com
NUXT_ACCESS_TEAM_DOMAIN=your-team.cloudflareaccess.com
NUXT_ACCESS_AUDIENCE=your-access-application-aud-tag
```

The server verifies the Access JWT signature, issuer, audience, expiration, and
owner identity. A public route that bypasses Access must not be exposed.

## Agent access

In `access` mode, create a Cloudflare Access service token and add a Service Auth
policy to the same Access application. Configure its signed principal:

```env
NUXT_ALLOWED_SERVICE_PRINCIPAL=service-token-common-name
```

The agent sends `CF-Access-Client-Id` and `CF-Access-Client-Secret` to the same
API. Vautext Brain stores neither credential. Keep them in the agent's secret
store and scope the Access policy to this application.

## Current scope

Backlinks are derived from outgoing-link metadata rather than persisted as a
separate graph. Very large link lists are marked as truncated so they never
prevent saving the original Markdown; the context panel warns when backlink
results may therefore be partial. Offline write synchronization remains outside
scope. Asset replacement is last-writer-wins. Markdown remains directly
readable from R2 without an application-specific body prefix.

## License

Vautext Brain is released under the MIT License.
