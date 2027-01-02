# Deploying Wordimals on TrueNAS SCALE (via GitHub)

GitHub builds the Docker image for you and stores it in the GitHub Container
Registry (ghcr.io). TrueNAS then pulls that public image as a Custom App. You
never need Docker on your own computer.

Replace `YOURUSER` with your GitHub username (lower-case) throughout.

## 1. Put the code on GitHub

1. On github.com create a **new empty repository** named `wordimals`
   (Public is simplest; no README, no .gitignore, no license).
2. Unpack `wordimals-source.tar.gz`, then from inside the `wordimals` folder:

   ```sh
   git init -b main
   git add -A
   git commit -m "Wordimals"
   git remote add origin https://github.com/YOURUSER/wordimals.git
   git push -u origin main
   ```

   (Use a personal access token or `gh auth login` when Git asks you to sign in.)

## 2. Let GitHub build the image

1. Open the repo's **Actions** tab. The "Build and publish image" workflow
   starts by itself on that first push. It takes about 3-6 minutes.
   If you don't see it, make sure Actions is enabled: Settings > Actions >
   General > "Allow all actions".
2. When it's green, the image exists at `ghcr.io/YOURUSER/wordimals:latest`.
3. **Make the image public** so TrueNAS can pull it without credentials:
   your GitHub profile > **Packages** > `wordimals` > Package settings >
   Danger zone > Change visibility > **Public**.
   (Keeping it private also works; see "Private image" below.)

## 3. Prepare storage on TrueNAS

Player history is stored in one small folder, so give it a dataset:

1. **Datasets** > create e.g. `tank/apps/wordimals` (generic apps preset).
2. Edit its permissions (**Edit** in the Permissions card): set owner user
   **apps** and group **apps** (UID/GID 568), apply recursively, save.

## 4. Create the app

**Apps > Discover Apps > Custom App** (top right; "Install via YAML" also
works, see the end). Fill in:

| Section | Field | Value |
| --- | --- | --- |
| Application | Name | `wordimals` |
| Image | Repository | `ghcr.io/YOURUSER/wordimals` |
| Image | Tag | `latest` |
| Image | Pull policy | Always pull an image even if it is present on the host |
| Security Context | Run as user / group | `568` / `568` |
| Environment | `HISTORY_MODE` | `profile` (or `device`, see below) |
| Networking | Port | container **8080**, node port **30080** (any free port above 9000) |
| Storage | Type: Host Path | host path `/mnt/tank/apps/wordimals`, mount path `/data` |

Labels vary slightly between TrueNAS releases, but the fields are the same.
Click **Install**. When the app shows **Running**, open
`http://YOUR-TRUENAS-IP:30080`.

`HISTORY_MODE`:
- `profile` - players type a name once; history is kept on the server and
  follows them across devices. No passwords.
- `device` - history stays in each browser; nothing is written to `/data`
  (you can then skip the storage mount).

## 5. Updating later

1. Change code, then `git add -A && git commit -m "..." && git push`.
   GitHub rebuilds `:latest`.
2. In TrueNAS open the app and press **Stop**, then **Start** (with pull policy
   "Always" this fetches the new image). If your release shows an **Update**
   button for the app, use that instead.
3. For repeatable versions, tag a release: `git tag v1.0.1 && git push --tags`
   builds `ghcr.io/YOURUSER/wordimals:1.0.1`; point the app's Tag at it.

Phones show an update on the **second** launch: the first one still opens the
saved copy while the new version downloads in the background.

## Troubleshooting

- **App stays "Deploying" / image pull fails with 401 or 403**: the package is
  still private. Make it public (step 2.3) or see below.
- **Container restarts, log says EACCES on /data**: fix the dataset owner (step
  3.2) or make sure the app runs as 568.
- **Name history doesn't persist**: confirm `HISTORY_MODE=profile` and that
  `/data` is a host-path mount, not ephemeral storage.
- **Health**: `http://IP:30080/api/config` returns JSON when the server is up.
- **Installed app opens black/blank**: the phone couldn't reach the server.
  Over HTTPS the app keeps a copy on the device and opens anyway; browsers
  don't allow that over plain `http://IP:port`.
- **Reverse proxy / HTTPS**: put it behind your usual proxy; the app is plain
  HTTP on 8080 and needs no special headers.

### Private image

Create a GitHub token (Settings > Developer settings > Personal access tokens
> classic) with only `read:packages`. In TrueNAS: Apps > Settings > Manage
Container Images > Registry credentials (name it `ghcr`, server `ghcr.io`,
username = GitHub user, password = the token), then choose it on the app.

### Install via YAML (alternative)

```yaml
services:
  wordimals:
    image: ghcr.io/YOURUSER/wordimals:latest
    pull_policy: always
    user: '568:568'
    restart: unless-stopped
    environment:
      HISTORY_MODE: profile
    ports:
      - '30080:8080'
    volumes:
      - /mnt/tank/apps/wordimals:/data
```

## Try it on a computer first (optional)

With Docker installed: `docker compose up -d --build`, then
http://localhost:8080.
