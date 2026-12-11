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
- **Roles** - Director / Admin (everything, logins, roles, settings), Manager, Account Manager, Staff, Read-only, your own roles, and Client.

## Connect email and WhatsApp (Settings > Company settings)
Until connected, alerts show as "Preview" in Alerts > Emails & WhatsApp. Nothing is lost.
- **Gmail**: turn on 2-Step Verification, create an *App password*, and put it in Render > Environment as
  `HUB_GMAIL_APP_PASSWORD` with the mailbox in `HUB_GMAIL_ADDRESS` (or type it in Settings when running on a Mac).
  "Send as" can be an alias such as hub@taskuscs.com; "Client replies go to" sets the Reply-To for client emails.

## Email to clients
- Client page > Edit: **Language for emails** (NL or EN) and **Email allowed** (records who ticked it and when).
- Meeting: tick **Email the client an invitation**. The main contact and any email addresses under "Others attending"
  get an invitation with a calendar file, then a new one if the time or place changes, a cancellation if it is
  cancelled or deleted, and a reminder 24 hours before (only between 07:00 and 20:00).
- **Email client** button on the client page: a one-off email, only to that client's own addresses, signed with your name.
- **Create login** emails a welcome link (valid 72 hours) to choose a password; **Welcome email** sends it again.
- Every meeting email has a stop link; clients can also switch emails off or on in their portal.
- Limits: 30 client emails an hour and 300 a day (Render env `HUB_CLIENT_MAIL_HOUR` / `HUB_CLIENT_MAIL_DAY`).
  Over the limit an email waits and goes out by itself when there is room. Welcome emails are never held.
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
`python3 tests/test_api.py` runs 420 automatic checks on a temporary copy.

## Files
server.py (the whole system) - static/ (screens) - data/ (your database, created on first run) - tests/

## Version 2 - new design (1 December 2026)
- Uses the official TaskUs logo files (static/img). Colours follow the logo: deep teal #113D4B, teal #1B8A8F, amber #E8A33D. Headings and text are Inter.
- Dark sidebar, glass cards, animated dashboard (counters, progress ring, "Up next" timeline, workload bars).
- Branded login page with a "Request a demo" button (opens an email to shine@taskuscs.com; nothing is stored).
- "Take the tour" button in the sidebar: a six-step guided tour for showing the software to clients.
- Splash screen and logo app icon when added to a phone home screen.
- Data, alerts, logins and permissions are unchanged from version 1. The only server change is one extra number on the dashboard (open_items).

## Update 4 (11 December 2026)
- **Today page**: a To-do card with three tabs: My list (private), Shared (the whole team) and Assigned to me (your open deadlines and tasks).
  Ticked to-dos stay visible for 7 days. Beside it, a Clients card with the total number of clients and every client name.
- **Industry** on a client is now a list (Retail, Banking / Finance, Mining, Construction, Hospitality, Healthcare, Oil and Gas, Education,
  Transport / Logistics, Agriculture, IT, Other). "+ Add a new industry" adds one for everyone. Industries already typed on clients stay in the list.
- **By account manager**: the Clients page filters by account manager and industry, can group the cards by account manager, and shows the count.
  Deadlines & tasks has a filter "Clients of ...".
- **Several people per deadline or task**: tick one or more people. Everyone ticked gets the reminders and sees it under Mine. Existing items keep their owner.
- **Report filters**: client, account manager, industry, service, client status, status (not done, overdue, done) and a date range, plus a list of
  the matching deadlines and tasks with CSV export.
- **Social media**: images on a post (up to 10, never shown to clients), a thumbnail on the board, and a **Workflow** button (directors):
  a responsible person and a number of days per stage. Moving a post on hands it to that person with a stage deadline; a person or date picked by hand wins.
  Starting days: Idea 3, Draft 2, Approved 2. Late stages remind the responsible person.
- **Roles and permissions** (Team & logins): tick what each role may do, add your own roles. Directors always have everything and are the only ones
  who manage logins, roles and settings. Staff logins made before this update became Manager, so they keep everything they could do.

## Update 5 (11 December 2026)
- **Install as an app**: TaskUs Hub can be put on a computer or phone with the TaskUs HUB icon and opens in its own window.
  Chrome and Edge (Windows, Mac, Android) show their own Install window; iPhone, iPad and Safari on a Mac get the steps instead.
  A friendly offer appears once after logging in ("Not now" is remembered on that device). The Install app button stays in the
  sidebar, in Settings > App on this device, on the login page and in the client portal. Browsers never install anything silently:
  the person always confirms once. Firefox on a computer cannot install apps.
- **Offline page**: without internet the installed app shows "No internet - try again" instead of a browser error. Nothing else is stored on the device.
- **Welcome email for team logins**: Add team member can email a link (valid 72 hours) to choose a password, like client logins. Team & logins has a Welcome email button.
- **Feedback**: a Send feedback button on every screen (sidebar, phone top bar, client portal): Something is wrong, Correction, New idea or Comment,
  with up to 3 screenshots (paste or upload). Directors have a Feedback inbox: status New / In progress / Done and a reply the sender sees
  (team in Settings > My feedback, clients in their portal). Clients only see their own feedback.
- **Who gets feedback**: every active director by default; Settings > Company settings > "Feedback and error reports go to" picks other team members.
  They get an in-app alert, and an email once Gmail is connected.
- **Automatic error reports**: when a screen or the server hits an error, a report goes to the same people without anyone doing anything.
  Reports keep no passwords, email addresses, links with tokens or documents. The same error is counted, not emailed again; at most 50 new
  reports and 10 emails a day, and 10 reports an hour from one internet address.
