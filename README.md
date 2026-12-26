# OpenBerlyx Community

A self-hosted community site for the open-source projects of
[gluedarwin](https://github.com/gluedarwin). It has real accounts, a projects
browser, release downloads, a source download and an issue form. All GitHub
data is fetched by the site's own server, and downloads are streamed through
it too, so the site has no GitHub iframes and opens no GitHub pop-ups.

It runs on a plain Node.js server, so you can host it on a Windows Server 2022
VPS (or any machine with Node.js).

## Features

- **Accounts:** register, sign in, sign out, change your password, edit your
  name and bio. Passwords are hashed with scrypt. Sessions use an HttpOnly
  cookie and are stored on the server.
- **Projects:** every public repository of `gluedarwin` with search, sort,
  stars, forks, language, topics and last update time.
- **Project page:**
  - Overview with the README, stats and metadata.
  - Releases with their assets and a download button for each asset.
  - Source code download as `.zip` or `.tar.gz`, for the default branch or
    for any release tag.
  - Issues list (open and closed) and a **New issue** form for signed-in
    users.
- **GitHub connection:** each user can save their own GitHub personal access
  token in Account settings. Tokens are encrypted on the server and used to
  open issues as that user. The server can also use a shared `GITHUB_TOKEN`.
- **Theme:** follows the operating system by default. When Windows switches
  to dark mode, the site switches to its dark theme. Users can override this
  in Account settings or with the theme button in the header (System / Light
  / Dark).
- **No demo data:** there are no fake users, posts, messages or groups. The
  database starts empty.

## Run it on Windows Server 2022

1. Install Node.js 20 LTS or newer from <https://nodejs.org/> (pick the
   Windows Installer `.msi`). Check it in a new PowerShell or Command Prompt:

   ```powershell
   node -v
   npm -v
   ```

2. Copy this project folder to the server, for example to
   `C:\apps\openberlyx-community`. Open a terminal in that folder.

3. Install the packages and build the site:

   ```powershell
   npm install
   npm run build
   ```

4. Optional: copy `.env.example` to `.env` and edit it. The defaults work
   without a `.env` file (port `3000`, GitHub user `gluedarwin`).

5. Start the server:

   ```powershell
   npm start
   ```

   Open <http://localhost:3000> in a browser on the server to check it. From
   another computer, open `http://<server-ip>:3000`.

6. Allow the port in Windows Defender Firewall, for example:

   ```powershell
   New-NetFirewallRule -DisplayName "OpenBerlyx Community" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
   ```

7. Keep it running after you close the terminal. The easy way is PM2:

   ```powershell
   npm install -g pm2
   pm2 start server/index.js --name openberlyx
   pm2 save
   npm install -g pm2-windows-startup
   pm2-startup install
   ```

   You can also use Windows Task Scheduler ("At startup") with the command
   `node C:\apps\openberlyx-community\server\index.js`, or a service tool such
   as NSSM. To start it at boot with Task Scheduler, set the "Start in" folder
   to the project folder.

### Put it behind HTTPS (optional but recommended)

Use IIS or Nginx as a reverse proxy to `http://localhost:3000` and add a TLS
certificate. When the public address is HTTPS, set `COOKIE_SECURE=1` in `.env`
so session cookies are marked `Secure`.

## Configuration (`.env`)

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `3000` | Port the server listens on. |
| `GITHUB_USER` | `gluedarwin` | GitHub account whose projects are shown. |
| `GITHUB_TOKEN` | empty | Optional server token. Raises GitHub API rate limits and lets signed-in users open issues without adding their own token. Needs permission to open issues on the repositories (classic token scope `repo`, or fine-grained "Issues: Read and write"). |
| `APP_SECRET` | auto | Secret used to encrypt saved GitHub tokens. If empty, a random key is created in `data/secret.key`. |
| `DATA_DIR` | `./data` | Folder for `db.json` and the secret key. |
| `COOKIE_SECURE` | `0` | Set to `1` when the site is served over HTTPS. |

The server reads `.env` from the project folder on startup.

## Data and backups

- Accounts, sessions and encrypted GitHub tokens live in `data/db.json`.
- Copy the whole `data` folder to back it up. Keep it private.
- To reset all accounts, stop the server and delete `data/db.json`.

## Create a GitHub token for issue creation

1. On GitHub, open **Settings → Developer settings → Personal access tokens**.
2. Create a fine-grained token limited to the repositories you want, with
   **Issues: Read and write** permission. Or create a classic token with the
   `repo` scope.
3. Paste it in **Account → GitHub connection** on the site, or put it in
   `.env` as `GITHUB_TOKEN` for the whole server.

## Development

```sh
npm install
npm run dev:server   # API server on http://localhost:3000 (or PORT from .env)
npm run dev          # Vite dev server on http://localhost:5173, proxies /api to port 3000
npm run typecheck
npm run build        # builds the client to dist/client
```

Run `npm run dev:server` in one terminal and `npm run dev` in a second
terminal. Keep `PORT=3000` (the default) when you use the Vite dev server.

## Project layout

- `server/index.js`: the Node server (Hono). Auth, account API, GitHub API
  proxy, download proxy and the static app.
- `src/`: the React app.
  - `src/pages/`: `Projects`, `Project`, `Login`, `Register`, `Account`,
    `NotFound`.
  - `src/lib/`: API client, app store (auth, toasts, theme), router, helpers.
  - `src/components/`: buttons, fields, notices and other shared pieces.
  - `src/styles.css`: design tokens, light and dark themes, component classes
    and README styles.
- `dist/client/`: build output served by the server.
