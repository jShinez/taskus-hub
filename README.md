# TaskUs Hub

One place for TaskUs Corporate Services N.V.: clients, deadlines and tasks, meetings,
social media planning and alerts. Colours and tagline follow the TaskUs brochure.

## Start it (Mac)
1. Double-click **start.command**. (First time: right-click > Open, then confirm.)
   It needs Python 3, which a Mac asks you to install automatically if missing.
2. A window shows two addresses. Open the first one (http://localhost:8080) in your browser.
3. Open the second one (http://192.168...:8080) on your iPhone while on the same Wi-Fi.
   In Safari: Share > Add to Home Screen, and it behaves like an app.
4. Log in with the passwords in **data/first-logins.txt**. Everyone must choose a new
   password on first login. Delete that file afterwards.

Stop it by closing the window (or Ctrl+C). To keep alerts running, leave it running.

## What is inside
- **Dashboard** - overdue, this week, meetings, social posts, team workload.
- **Clients** - profile, contacts, service lines (the 6 + ITSOFTLAB360), account manager, portal logins.
- **Deadlines & tasks** - owner, priority, status, repeat (weekly, monthly, quarterly, yearly).
  Ticking a repeating item done creates the next one automatically. List and month views.
  Templates for BTW return, payroll run, audits and more (you choose the dates).
- **Meetings** - agenda, notes, attendees, follow-ups that become tasks.
- **Social media** - Idea > Draft > Approved > Posted board and calendar, English and Dutch captions.
- **Alerts** - in-app bell; urgent items and a 07:30 morning summary by email and WhatsApp;
  a calendar link for your phone; a record of everything sent and every change made.
- **Client portal** - clients see only deadlines/meetings you tick "show to client", and can send requests.
- **Roles** - Director (everything, logins, settings), Staff, Client.

## Connect email and WhatsApp (Settings > Company settings)
Until connected, alerts show as "Preview" in Alerts > Emails & WhatsApp. Nothing is lost.
- **Gmail**: use a Gmail address, turn on 2-Step Verification, create an *App password*, paste it in.
- **WhatsApp**: needs a WhatsApp Business Cloud API account (Meta). Paste the Phone number ID and
  token. To message people first you need an approved template with one variable.

## Safety
- Passwords are stored scrambled; 10+ characters required; 5 wrong tries locks that login for 10 minutes.
- **Today** page (opens first): overdue, today, this week, client requests and social posts, each with a tick and a Later button.
- **Press /** anywhere: search clients, deadlines, meetings and files, or type a line to add it, for example
  "BTW Palm Trading every month on the 15th" or "call Kasimex tomorrow 10:30". Every add has an Undo.
- **Files and images** on clients, deadlines and meetings (10 MB each, content is checked). Clients can send and receive files in their portal.
- **Standard deadlines** per client (BTW, payroll, bookkeeping and more), created in one step, with repeat.
- **Reports**: on-time rate, team workload, clients, service lines, social media. Export CSV or print to PDF.
- **Monday week-ahead email** for directors, daily summary for everyone, monthly backup reminder, one-click full backup (needs your password).
- **Security**: lock-out per visitor, idle logout, login record, HSTS, strict content rules, security emails, upload checks.
- **Forgot password?** on the login page emails a one-time reset link (valid 30 minutes). Needs Gmail set up in Settings.
- **Two-step verification**: a 6-digit code from Google or Microsoft Authenticator after the password. Required for
  directors and staff, optional for clients. Everyone gets 10 one-time backup codes. A director can reset someone's
  two-step from Team & logins. Emergency switch: set HUB_REQUIRE_2FA=0.
- A copy of the database is saved daily in data/backups (last 14 kept).
- **Before real client data or hosting online**: put it behind HTTPS (a hosting provider or
  Caddy/Cloudflare), set "secure_cookies": true in data/config.json. On home Wi-Fi it is plain HTTP.
- "Settings > Remove sample data" deletes only the SAMPLE clients.

## Check it works
`python3 tests/test_api.py` runs 109 automatic checks on a temporary copy.

## Files
server.py (the whole system) - static/ (screens) - data/ (your database, created on first run) - tests/

## Version 2 - new design (1 December 2026)
- Uses the official TaskUs logo files (static/img). Colours follow the logo: deep teal #113D4B, teal #1B8A8F, amber #E8A33D. Headings and text are Inter.
- Dark sidebar, glass cards, animated dashboard (counters, progress ring, "Up next" timeline, workload bars).
- Branded login page with a "Request a demo" button (opens an email to shine@taskuscs.com; nothing is stored).
- "Take the tour" button in the sidebar: a six-step guided tour for showing the software to clients.
- Splash screen and logo app icon when added to a phone home screen.
- Data, alerts, logins and permissions are unchanged from version 1. The only server change is one extra number on the dashboard (open_items).
