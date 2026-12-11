# Putting TaskUs Hub online with Render

Cost: about $7.25 a month (web service $7 + 1 GB disk $0.25), plus your domain. Prices checked 1 December 2026.

## Before you start
- GitHub account (you have it) and Render account signed in with GitHub (you have it).
- A payment card for Render.
- Access to the DNS settings of your TaskUs domain.
- A first password for the four directors: at least 12 characters, not used anywhere else. Write it down safely. Example shape: three random words, a number and a symbol.

## Step 1 - Put the files on GitHub
1. Unzip `taskus-hub-render.zip` on your Mac.
2. On github.com click **New repository**. Name: `taskus-hub`. Choose **Private**. Create it.
3. Click **uploading an existing file**. Drag in everything from inside the unzipped folder: `server.py`, `render.yaml`, `requirements.txt`, `README.md`, `start.command`, `.gitignore`, the `static` folder and the `tests` folder. Do not upload a `data` folder if you have one.
4. Click **Commit changes**.

Check: the repository front page must show `render.yaml` and `server.py` at the top level, not inside another folder.

## Step 2 - Create the service on Render
1. On dashboard.render.com click **New** and then **Blueprint**.
2. Choose the `taskus-hub` repository. If it is not listed, click **Configure account** and allow Render to see that repository.
3. Render reads `render.yaml`. It shows one web service `taskus-hub` with a 1 GB disk.
4. It asks for **HUB_INITIAL_PASSWORD**. Type the first password from "Before you start".
5. Click **Apply**. Add your card if asked.
6. Wait until the service says **Live** (a few minutes). Open the link at the top of the service page. It ends in `.onrender.com`.

The region is set to Virginia (US East). It cannot be changed after the service exists. If you want a different region, change `region:` in `render.yaml` before step 2.

## Step 3 - First login
1. Open the link. You see the TaskUs login page.
2. Log in as `shine@taskuscs.com` with the first password. You are asked to choose your own password at once.
3. Tell Jerome, Ben and Kim to log in with the first password and set their own straight away. Until they do, the first password works for their accounts, so send it to them only when they are ready.
4. Clients, deadlines and everything else start empty. No sample data is created on Render.

## Step 4 - Your own address (for example hub.yourdomain)
1. On Render open the service, then **Settings**, then **Custom Domains**, then **Add Custom Domain**. Type the address you want.
2. Render shows the DNS record to add (normally a CNAME). Add exactly that record at the company that manages your domain.
3. Back on Render click **Verify**. HTTPS is added automatically. It can take from a few minutes up to an hour.

## Step 5 - Switch on alerts
1. Create a Gmail **app password** (Google account, Security, 2-Step Verification must be on, then App passwords). On Render, **Environment**, add `HUB_GMAIL_ADDRESS` (the mailbox) and `HUB_GMAIL_APP_PASSWORD` (the app password). Then in the app open **Settings**, tick **Send emails through Gmail**, fill in **Send as** and **Client replies go to**, save and press the test button. Check the inbox.
2. WhatsApp can wait. It needs a Meta WhatsApp Business account and an approved message template.
3. Each person opens **Settings** and chooses which alerts they want.

## Step 6 - Safety routine
- The app keeps its own daily backup (last 14) on the disk. Render also snapshots the disk every day and keeps 7 days.
- Once a month: **Settings**, **Download all data**, and keep the file somewhere else (your Mac or Drive).
- Updating the software later: upload the changed files to GitHub. Render redeploys by itself. The site is unavailable for a few seconds each time.

## If something goes wrong
- Deploy failed: Render, service, **Logs**. Send me the last 20 lines.
- "Request not allowed" or you are logged out at once: the address must start with `https://`.
- Login page loads but nothing saves: check the service has the disk (Render, service, **Disks**).
- Forgot a password: press **Forgot password?** on the login page (needs Gmail from Step 5). Or another director resets it in **Team & logins**. If nobody can log in, it can be reset from the Render **Shell** on the service.
- Lost the phone with the authenticator app: log in with a backup code, or ask another director to press **Reset two-step** in **Team & logins**.
- All directors locked out of two-step: in Render, **Environment**, add `HUB_REQUIRE_2FA` with value `0`, save, log in and fix it, then delete that setting again.

## What was changed from version 2
Port from Render, secure cookies, first password from a setting instead of a file, a `/healthz` health check, `render.yaml`, `requirements.txt` (only the time-zone data) and `.gitignore`. The design and features are the same as version 2.
