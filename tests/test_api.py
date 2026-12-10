#!/usr/bin/env python3
"""Automatic checks for TaskUs Hub. Run:  python3 tests/test_api.py
Starts its own temporary copy of the server (your real data is never touched)."""
import os, sys, json, time, subprocess, tempfile, shutil, urllib.request, urllib.error, re, datetime as dt, http.cookiejar

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8123
BASE = "http://127.0.0.1:%d" % PORT
PASS = FAIL = 0


def check(name, cond, extra=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print("  ok   ", name)
    else:
        FAIL += 1
        print("  FAIL ", name, extra)


class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, method, path, body=None, hub=True, raw=False, headers=None, data=None, full=False):
        h = dict(headers or {})
        if hub:
            h["X-Hub"] = "1"
        if body is not None:
            data = json.dumps(body).encode()
            h["Content-Type"] = "application/json"
        elif data is not None:
            h["Content-Type"] = "application/octet-stream"
        req = urllib.request.Request(BASE + path, data=data, method=method, headers=h)
        try:
            r = self.op.open(req, timeout=20)
            txt = r.read()
            self.last_headers = r.headers
            return r.status, (txt if raw else json.loads(txt or b"{}"))
        except urllib.error.HTTPError as e:
            txt = e.read()
            self.last_headers = e.headers
            try:
                return e.code, json.loads(txt)
            except Exception:
                return e.code, txt


def main():
    tmp = tempfile.mkdtemp()
    # The main checks run with two-step switched off; security_checks() below runs a second copy with it required.
    env = dict(os.environ, HUB_DATA_DIR=tmp, HUB_PORT=str(PORT), HUB_HOST="127.0.0.1", HUB_REQUIRE_2FA="0")
    srv = subprocess.Popen([sys.executable, os.path.join(ROOT, "server.py")], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen(BASE + "/", timeout=1); break
            except Exception:
                time.sleep(.2)
        logins = open(os.path.join(tmp, "first-logins.txt")).read()
        pw = {m.group(1): m.group(2) for m in re.finditer(r"(\S+@\S+)\s+(\S+)\s*$", logins, re.M)}
        from zoneinfo import ZoneInfo
        today = dt.datetime.now(ZoneInfo("America/Paramaribo")).date()  # the app works in Suriname time, not UTC
        print("\nLogin and security")
        a = Client()
        s, r = a.call("GET", "/api/me"); check("not logged in -> 401", s == 401)
        s, r = a.call("POST", "/api/login", {"email": "shine@taskuscs.com", "password": "wrong"}); check("wrong password rejected", s == 401)
        s, r = a.call("POST", "/api/login", {"email": "shine@taskuscs.com", "password": pw["shine@taskuscs.com"]}, hub=False); check("login without X-Hub header refused", s == 403)
        s, r = a.call("POST", "/api/login", {"email": "shine@taskuscs.com", "password": pw["shine@taskuscs.com"]}); check("login ok", s == 200 and r["user"]["must_change"] == 1)
        s, r = a.call("GET", "/api/clients"); check("must change password before using app", s == 403)
        s, r = a.call("POST", "/api/password", {"old": pw["shine@taskuscs.com"], "new": "short"}); check("short password refused", s == 400)
        s, r = a.call("POST", "/api/password", {"old": pw["shine@taskuscs.com"], "new": "A-much-better-pass-1"}); check("password changed", s == 200)
        s, r = a.call("GET", "/api/clients"); check("clients list works after change", s == 200 and len(r) == 5, str(r)[:100])
        for i in range(6):
            s, r = Client().call("POST", "/api/login", {"email": "ben@taskuscs.com", "password": "nope%d" % i})
        check("lock-out after repeated failures", s == 429, str(s))

        print("\nClients")
        s, r = a.call("POST", "/api/clients", {"name": "Test Co N.V.", "type": "SME", "status": "active", "services": ["BTW Submission", "Internal Audit"]}); check("create client", s == 200)
        cid = r["id"]
        s, r = a.call("POST", "/api/clients", {"name": "Bad", "services": ["Fake service"]}); check("invalid service refused", s == 400)
        s, r = a.call("POST", "/api/clients", {"name": ""}); check("empty name refused", s == 400)
        s, r = a.call("POST", "/api/clients", {"name": "X", "email": "not-an-email"}); check("bad email refused", s == 400)
        s, r = a.call("GET", "/api/clients/%d" % cid); check("client detail has services", s == 200 and sorted(r["services"]) == ["BTW Submission", "Internal Audit"])
        s, r = a.call("POST", "/api/clients/%d/contacts" % cid, {"name": "Jane Doe", "email": "jane@test.co", "is_primary": True}); check("add contact", s == 200)
        s, r = a.call("PUT", "/api/clients/%d" % cid, {"name": "Test Co N.V.", "status": "on hold", "services": ["BTW Submission"]}); check("edit client", s == 200)
        s, r = a.call("GET", "/api/clients?status=archived"); check("filter by status", s == 200 and all(c["status"] == "archived" for c in r))
        s, r = a.call("POST", "/api/clients/%d/portal-user" % cid, {"name": "Jane", "email": "jane@test.co"}); check("director creates client login", s == 200 and len(r["temp_password"]) == 12)
        cpw = r["temp_password"]

        print("\nDeadlines, tasks, recurrence")
        d0 = (today).isoformat()
        s, r = a.call("POST", "/api/items", {"title": "BTW return", "kind": "deadline", "due_date": "2027-01-31", "client_id": cid, "recurrence": "monthly", "owner_id": 1, "shared": True}); check("create recurring deadline", s == 200)
        iid = r["id"]
        s, r = a.call("POST", "/api/items", {"title": "x", "due_date": "2027-02-30"}); check("impossible date refused", s == 400)
        s, r = a.call("POST", "/api/items", {"title": "x", "due_date": "01/02/2027"}); check("wrong date format refused", s == 400)
        s, r = a.call("POST", "/api/items", {"title": "x", "due_date": d0, "priority": "urgent!"}); check("bad priority refused", s == 400)
        s, r = a.call("POST", "/api/items/%d/complete" % iid); check("complete creates next month, clamped to month end", s == 200 and r["next_date"] == "2027-02-28", str(r))
        nid = r["next_id"]
        s, r = a.call("POST", "/api/items/%d/complete" % nid); check("next one keeps anchor day 31 -> Mar 31", r.get("next_date") == "2027-03-31", str(r))
        s, r = a.call("POST", "/api/items/%d/complete" % iid); check("completing twice does not duplicate", s == 200 and r.get("next_id") is None, str(r))
        s, r = a.call("POST", "/api/items", {"title": "Quarterly", "due_date": "2026-11-30", "recurrence": "quarterly"}); qid = r["id"]
        s, r = a.call("POST", "/api/items/%d/complete" % qid); check("quarterly: Nov 30 -> Feb 28", r.get("next_date") == "2027-02-28", str(r))
        s, r = a.call("POST", "/api/items", {"title": "Yearly leap", "due_date": "2028-02-29", "recurrence": "yearly"}); yid = r["id"]
        s, r = a.call("POST", "/api/items/%d/complete" % yid); check("yearly leap day -> Feb 28 next year", r.get("next_date") == "2029-02-28", str(r))
        s, r = a.call("POST", "/api/items", {"title": "Weekly", "due_date": "2026-12-28", "recurrence": "weekly"}); wid = r["id"]
        s, r = a.call("POST", "/api/items/%d/complete" % wid); check("weekly +7 days", r.get("next_date") == "2027-01-04", str(r))
        s, r = a.call("PUT", "/api/items/%d" % nid, {"title": "BTW return", "due_date": "2027-03-31", "status": "open", "client_id": cid, "recurrence": "monthly"}); check("reopen via edit", s == 200)
        s, r = a.call("GET", "/api/items?status=done"); check("filter done items", s == 200 and all(i["status"] == "done" for i in r) and len(r) >= 3)
        s, r = a.call("GET", "/api/items?owner=abc"); check("junk filter value does not crash", s == 200)
        s, r = a.call("GET", "/api/items?client=%d&status=active" % cid); check("filter by client", s == 200 and all(i["client_id"] == cid for i in r))

        print("\nMeetings")
        t = (today + dt.timedelta(days=2)).isoformat() + "T10:00"
        s, r = a.call("POST", "/api/meetings", {"title": "Review", "start": t, "duration_min": 45, "client_id": cid, "attendee_ids": [1, 2], "owner_id": 1, "shared": True}); check("create meeting", s == 200); mid = r["id"]
        from zoneinfo import ZoneInfo
        soon = (dt.datetime.now(ZoneInfo("America/Paramaribo")) + dt.timedelta(minutes=40)).strftime("%Y-%m-%dT%H:%M")
        _now = dt.datetime.now(ZoneInfo("America/Paramaribo"))
        _later = min(_now + dt.timedelta(hours=5), _now.replace(hour=23, minute=59))  # keep it on today's date even late in the evening
        later = max(_later, _now + dt.timedelta(minutes=90)).strftime("%Y-%m-%dT%H:%M")
        s, r = a.call("POST", "/api/meetings", {"title": "Starts soon", "start": soon, "owner_id": 1}); check("create meeting starting in 40 min", s == 200)
        s, r = a.call("POST", "/api/meetings", {"title": "Later today", "start": later, "owner_id": 1}); check("create meeting in 5 hours", s == 200)
        s, r = a.call("POST", "/api/meetings", {"title": "Bad", "start": "tomorrow"}); check("bad start refused", s == 400)
        s, r = a.call("POST", "/api/meetings", {"title": "Bad", "start": t, "duration_min": 0}); check("zero length refused", s == 400)
        s, r = a.call("POST", "/api/meetings", {"title": "Bad", "start": t, "attendee_ids": [999]}); check("unknown attendee refused", s == 400)
        s, r = a.call("POST", "/api/meetings/%d/followups" % mid, {"title": "Send minutes", "due_date": "2027-01-10", "owner_id": 2}); check("add follow-up task", s == 200)
        s, r = a.call("GET", "/api/meetings/%d" % mid); check("meeting shows follow-up", s == 200 and len(r["followups"]) == 1 and r["attendee_ids"] == [1, 2])
        s, r = a.call("GET", "/api/meetings?when=upcoming"); check("upcoming list", s == 200 and any(m["id"] == mid for m in r))

        print("\nSocial")
        s, r = a.call("POST", "/api/social", {"title": "Launch post", "platform": "Both", "scheduled_date": d0, "status": "draft", "owner_id": 1, "caption_nl": "Hallo"}); check("create post", s == 200); pid = r["id"]
        s, r = a.call("PUT", "/api/social/%d" % pid, {"title": "Launch post", "platform": "Instagram", "scheduled_date": d0, "status": "approved", "owner_id": 1}); check("move post to approved", s == 200)
        s, r = a.call("POST", "/api/social", {"title": "x", "platform": "TikTok"}); check("bad platform refused", s == 400)

        print("\nAlerts engine")
        s, r = a.call("POST", "/api/items", {"title": "Due today item", "due_date": d0, "owner_id": 1, "priority": "high"}); tid = r["id"]
        s, r = a.call("POST", "/api/items", {"title": "Overdue item", "due_date": (today - dt.timedelta(days=1)).isoformat(), "owner_id": 1}); 
        s, r = a.call("POST", "/api/alerts/run"); first = r["created"]; check("engine creates alerts", s == 200 and first > 0, str(r))
        s, r = a.call("POST", "/api/alerts/run"); check("running again creates no duplicates", r["created"] == 0, str(r))
        s, n = a.call("GET", "/api/notifications"); msgs = " | ".join(x["message"] for x in n["items"])
        check("due-today alert present", "DUE TODAY" in msgs and "Due today item" in msgs)
        check("overdue alert present", "OVERDUE by 1 day" in msgs)
        check("meeting within 24h alert says today", "Meeting today: Later today" in msgs, msgs[:400])
        check("meeting within 1h alert", "Meeting in under 1 hour: Starts soon" in msgs)
        check("meeting more than 24h away has no alert yet", "Review" not in msgs)
        check("post approval/today alert", "Launch post" in msgs)
        time.sleep(1.5)
        s, lg = a.call("GET", "/api/alert-log"); check("urgent alert logged as email preview (Gmail not connected)", any(l["channel"] == "email" and l["status"] == "preview" for l in lg), str(lg)[:200])
        s, r = a.call("POST", "/api/notifications/read", {"ids": "all"}); s, n = a.call("GET", "/api/notifications"); check("mark all read", n["unread"] == 0)
        # other director got escalation for overdue
        b = Client(); b.call("POST", "/api/login", {"email": "jerome@taskuscs.com", "password": pw["jerome@taskuscs.com"]})
        b.call("POST", "/api/password", {"old": pw["jerome@taskuscs.com"], "new": "Another-good-pass-2"})
        s, n2 = b.call("GET", "/api/notifications"); check("directors get overdue escalation", any("Overdue" in x["message"] and "owner" in x["message"] for x in n2["items"]), str(n2)[:300])

        print("\nCalendar feed")
        s, me = a.call("GET", "/api/me"); s, ics = a.call("GET", me["cal_path"], raw=True)
        txt = ics.decode(); check("ics feed served", s == 200 and txt.startswith("BEGIN:VCALENDAR") and "END:VCALENDAR" in txt)
        check("ics has deadline, meeting and post", "DEADLINE: Due today item" in txt and "MEETING: Review" in txt and "POST (Instagram): Launch post" in txt)
        check("ics lines use CRLF and stay under 76 bytes", "\r\n" in txt and all(len(l.encode()) <= 75 for l in txt.split("\r\n")))
        s, r = a.call("GET", "/cal/not-a-real-token-not-a-real-token.ics", raw=True); check("wrong calendar token -> 404", s == 404)
        s, r = a.call("POST", "/api/me/calendar-token"); s2, old = a.call("GET", me["cal_path"], raw=True); check("regenerated token invalidates old link", s2 == 404)

        print("\nClient portal and permissions")
        c = Client()
        s, r = c.call("POST", "/api/login", {"email": "jane@test.co", "password": cpw}); check("client login", s == 200 and r["user"]["role"] == "client")
        s, r = c.call("POST", "/api/password", {"old": cpw, "new": "Client-new-pass-3"}); check("client sets password", s == 200)
        for path in ["/api/clients", "/api/items", "/api/meetings", "/api/social", "/api/users", "/api/dashboard", "/api/meta", "/api/settings", "/api/export", "/api/activity", "/api/alert-log"]:
            s, r = c.call("GET", path); check("client blocked from " + path, s == 403, "got %s" % s)
        s, r = c.call("POST", "/api/items", {"title": "hack", "due_date": d0}); check("client cannot create items", s == 403)
        s, r = c.call("GET", "/api/portal"); check("portal loads", s == 200 and r["client"]["name"] == "Test Co N.V.")
        titles = [x["title"] for x in r["deadlines"]]
        check("portal shows only shared deadlines", "BTW return" in titles and "Due today item" not in titles, str(titles))
        check("portal hides internal fields", all(set(x.keys()) <= {"id", "title", "service", "due_date", "status"} for x in r["deadlines"]))
        check("portal shows shared meeting", any(m["title"] == "Review" for m in r["meetings"]))
        s, r = c.call("POST", "/api/portal/request", {"title": "Need a payslip copy", "details": "March"}); check("client sends request", s == 200)
        s, r = c.call("GET", "/api/portal"); check("request listed for client", any("payslip" in x["title"] for x in r["requests"]))
        s, n = a.call("GET", "/api/notifications"); check("account manager notified of request", any("Need a payslip copy" in x["message"] for x in n["items"]))
        # staff can't do director things
        s, r = a.call("POST", "/api/users", {"name": "Sam Staff", "email": "sam@taskuscs.com", "role": "staff"}); check("director adds staff", s == 200); spw = r["temp_password"]
        st = Client(); st.call("POST", "/api/login", {"email": "sam@taskuscs.com", "password": spw}); st.call("POST", "/api/password", {"old": spw, "new": "Staff-new-pass-4"})
        for path in ["/api/users", "/api/settings", "/api/export", "/api/activity"]:
            s, r = st.call("GET", path); check("staff blocked from " + path, s == 403, "got %s" % s)
        s, r = st.call("GET", "/api/clients"); check("staff can see clients", s == 200)
        s, r = st.call("POST", "/api/alerts/run"); check("staff cannot run alert engine", s == 403)
        s, r = a.call("PUT", "/api/users/1", {"name": "Shine", "role": "staff", "active": True}); check("director cannot demote self", s == 400)
        s, r = a.call("PUT", "/api/users/1", {"name": "Shine", "role": "director", "active": False}); check("director cannot deactivate self", s == 400)

        print("\nSettings")
        s, r = a.call("GET", "/api/settings"); check("settings load, secrets masked", s == 200 and r["gmail"]["app_password"] == "")
        s, r = a.call("PUT", "/api/settings", {"timezone": "America/Paramaribo", "reminder_days": [10, 5, 1, 0], "digest_hour": 7, "digest_minute": 30,
                                                 "gmail": {"enabled": True, "address": "alerts@taskuscs.com", "app_password": "abcd efgh ijkl mnop"}, "whatsapp": {"enabled": False}}); check("save settings", s == 200)
        s, r = a.call("GET", "/api/settings"); check("app password never sent back", r["gmail"]["app_password"] == "********" and "abcd" not in json.dumps(r))
        s, r = a.call("PUT", "/api/settings", {"timezone": "Mars/Base", "reminder_days": [1]}); check("bad timezone refused", s == 400)
        s, r = a.call("PUT", "/api/settings", {"timezone": "America/Paramaribo", "reminder_days": [-3]}); check("bad reminder days refused", s == 400)
        s, r = a.call("PUT", "/api/settings", {"timezone": "America/Paramaribo", "reminder_days": [7, 3, 1, 0], "gmail": {"enabled": False, "address": "alerts@taskuscs.com", "app_password": "********"}}); 
        cfg = json.load(open(os.path.join(tmp, "config.json"))); check("saved password kept when masked value sent back", cfg["gmail"]["app_password"] == "abcd efgh ijkl mnop")
        s, r = a.call("POST", "/api/settings/test", {"channel": "whatsapp"}); check("whatsapp test needs a number first", s == 400)

        print("\nExport, activity, sample removal")
        s, r = a.call("GET", "/api/export"); check("export has data", s == 200 and len(r["clients"]) >= 6 and len(r["items"]) > 10)
        s, r = a.call("GET", "/api/activity"); check("activity record kept", s == 200 and len(r) > 5)
        s, r = a.call("DELETE", "/api/sample-data"); check("remove sample data", s == 200 and r["removed_clients"] == 5, str(r))
        s, r = a.call("GET", "/api/clients"); check("only real client remains", [c["name"] for c in r] == ["Test Co N.V."], str([c["name"] for c in r]))
        s, r = a.call("GET", "/api/items?client=%d" % cid); check("real client's items untouched", s == 200 and len(r) >= 3)
        s, r = Client().call("POST", "/api/login", {"email": "client@sample.test", "password": "x"}); check("sample client login removed", s == 401)

        print("\nStatic files and path safety")
        s, r = a.call("GET", "/", raw=True); check("home page served", s == 200 and b"TaskUs Hub" in r)
        s, r = a.call("GET", "/app.js", raw=True); check("app.js served", s == 200)
        s, r = a.call("GET", "/../server.py", raw=True); check("path traversal blocked", s == 404)
        s, r = a.call("GET", "/%2e%2e/server.py", raw=True); check("encoded traversal blocked", s == 404)
        s, r = a.call("GET", "/data/taskus-hub.db", raw=True); check("database not downloadable", s == 404)
        s, r = a.call("POST", "/api/logout"); s, r = a.call("GET", "/api/me"); check("logout ends session", s == 401)
    finally:
        srv.terminate()
        try:
            srv.wait(5)
        except Exception:
            srv.kill()
        shutil.rmtree(tmp, ignore_errors=True)
    security_checks()
    feature_checks()
    print("\n%d passed, %d failed" % (PASS, FAIL))
    sys.exit(1 if FAIL else 0)


# ---------------------------------------------------------------- forgot password + two-step verification
import base64, hashlib, hmac, sqlite3, struct
from zoneinfo import ZoneInfo


def totp(secret, step):
    key = base64.b32decode(secret.replace(" ", "") + "=" * (-len(secret.replace(" ", "")) % 8))
    d = hmac.new(key, struct.pack(">Q", step), hashlib.sha1).digest()
    o = d[-1] & 15
    return "%06d" % ((struct.unpack(">I", d[o:o + 4])[0] & 0x7FFFFFFF) % 1000000)


def security_checks():
    global BASE
    sys.path.insert(0, ROOT)
    import server as S
    check("authenticator codes match the RFC 6238 test value",
          S.totp_code(base64.b32encode(b"12345678901234567890").decode(), 1) == "287082")
    port = PORT + 1
    old_base, BASE = BASE, "http://127.0.0.1:%d" % port
    tmp = tempfile.mkdtemp()
    first = "First-password-2026"
    env = dict(os.environ, HUB_DATA_DIR=tmp, HUB_PORT=str(port), HUB_HOST="127.0.0.1", HUB_NO_SAMPLE="1",
               HUB_INITIAL_PASSWORD=first, HUB_PUBLIC_URL="https://hub.example.test")
    env.pop("HUB_REQUIRE_2FA", None)
    srv = subprocess.Popen([sys.executable, os.path.join(ROOT, "server.py")], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    dbp = os.path.join(tmp, "taskus-hub.db")
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen(BASE + "/healthz", timeout=1); break
            except Exception:
                time.sleep(.2)
        print("\nTwo-step verification")
        a = Client()
        s, r = a.call("POST", "/api/login", {"email": "shine@taskuscs.com", "password": first}); check("first login", s == 200 and r["user"]["must_change"] == 1)
        s, r = a.call("POST", "/api/password", {"old": first, "new": "Shine-own-pass-2026"}); check("own password set", s == 200)
        s, r = a.call("GET", "/api/me"); check("team login must set up two-step", s == 200 and r["needs_2fa"] == 1 and r["two_step_required"] == 1)
        s, r = a.call("GET", "/api/clients"); check("app blocked until two-step is set up", s == 403 and "two-step" in r["error"])
        s, r = a.call("POST", "/api/2fa/disable", {"password": "Shine-own-pass-2026"}); check("team cannot switch two-step off", s in (400, 403))
        s, setup = a.call("POST", "/api/2fa/setup"); check("set-up gives key and authenticator link", s == 200 and setup["uri"].startswith("otpauth://totp/") and len(setup["secret"].replace(" ", "")) == 32)
        if S.segno:
            check("set-up gives a QR code picture", setup["qr"].startswith("data:image/svg+xml"))
        s, r = a.call("POST", "/api/2fa/enable", {"code": "000000"}); check("wrong set-up code refused", s == 400)
        step = int(time.time() // 30)
        s, r = a.call("POST", "/api/2fa/enable", {"code": totp(setup["secret"], step)}); check("two-step turned on", s == 200 and len(r["backup_codes"]) == 10)
        backup = r["backup_codes"]
        s, r = a.call("GET", "/api/clients"); check("app works after set-up", s == 200)
        s, r = a.call("GET", "/api/me"); check("status shows on with 10 backup codes", r["totp_enabled"] == 1 and r["backup_codes_left"] == 10 and r["needs_2fa"] == 0)
        s, r = a.call("POST", "/api/logout")
        b = Client()
        s, r = b.call("POST", "/api/login", {"email": "shine@taskuscs.com", "password": "Shine-own-pass-2026"}); check("password alone asks for a code", s == 200 and r.get("two_step") and "user" not in r)
        ch = r["challenge"]
        s, r = b.call("GET", "/api/me"); check("no session before the code", s == 401)
        s, r = b.call("POST", "/api/login/verify", {"challenge": ch, "code": totp(setup["secret"], step)}); check("a code already used is refused", s == 401)
        s, r = b.call("POST", "/api/login/verify", {"challenge": "made-up", "code": totp(setup["secret"], step + 1)}); check("made-up challenge refused", s == 401)
        s, r = b.call("POST", "/api/login/verify", {"challenge": ch, "code": totp(setup["secret"], step + 1)}); check("right code logs in", s == 200 and r["user"]["email"] == "shine@taskuscs.com")
        s, r = b.call("GET", "/api/clients"); check("session works after code", s == 200)
        s, r = b.call("POST", "/api/login/verify", {"challenge": ch, "code": totp(setup["secret"], step + 1)}); check("challenge works only once", s == 401)
        c2 = Client()
        s, r = c2.call("POST", "/api/login", {"email": "shine@taskuscs.com", "password": "Shine-own-pass-2026"})
        s, r = c2.call("POST", "/api/login/verify", {"challenge": r["challenge"], "code": backup[0].upper().replace("-", " ")}); check("backup code logs in", s == 200)
        c3 = Client()
        s, r = c3.call("POST", "/api/login", {"email": "shine@taskuscs.com", "password": "Shine-own-pass-2026"})
        s, r = c3.call("POST", "/api/login/verify", {"challenge": r["challenge"], "code": backup[0]}); check("backup code works only once", s == 401)
        s, r = b.call("GET", "/api/me"); check("backup codes left goes down", r["backup_codes_left"] == 9)
        s, r = b.call("POST", "/api/2fa/backup-codes", {"password": "wrong"}); check("new backup codes need password", s == 400)
        s, r = b.call("POST", "/api/2fa/backup-codes", {"password": "Shine-own-pass-2026"}); check("new backup codes made", s == 200 and len(r["backup_codes"]) == 10 and r["backup_codes"][1] not in backup)
        s, r = b.call("POST", "/api/2fa/setup"); s2, r2 = b.call("POST", "/api/2fa/enable", {"code": totp(r["secret"], int(time.time() // 30))}); check("moving phone needs password", s2 == 400)

        # Ben: lock-out after wrong codes, then a director resets his two-step
        k = Client()
        k.call("POST", "/api/login", {"email": "ben@taskuscs.com", "password": first}); k.call("POST", "/api/password", {"old": first, "new": "Ben-own-pass-2026"})
        s, bs = k.call("POST", "/api/2fa/setup"); k.call("POST", "/api/2fa/enable", {"code": totp(bs["secret"], int(time.time() // 30))})
        k2 = Client()
        s, r = k2.call("POST", "/api/login", {"email": "ben@taskuscs.com", "password": "Ben-own-pass-2026"}); bch = r["challenge"]
        for i in range(6):
            s, r = k2.call("POST", "/api/login/verify", {"challenge": bch, "code": "11111%d" % i})
        check("too many wrong codes are blocked", s == 429, str(s))
        s, users = b.call("GET", "/api/users"); ben = [u for u in users if u["email"] == "ben@taskuscs.com"][0]
        check("team list shows two-step status", ben["totp_enabled"] == 1)
        s, r = b.call("POST", "/api/users/%d/reset-2fa" % ben["id"]); check("director resets someone's two-step", s == 200)
        s, r = k.call("GET", "/api/me"); check("that person is logged out", s == 401)
        con = sqlite3.connect(dbp); row = con.execute("SELECT totp_enabled, totp_secret, backup_codes FROM users WHERE email='ben@taskuscs.com'").fetchone(); con.close()
        check("their codes are cleared", row == (0, "", "[]"), str(row))

        print("\nForgot password")
        f = Client()
        s, r = f.call("POST", "/api/password/forgot", {"email": "nobody@taskuscs.com"}); check("unknown email gets the same answer", s == 200 and r == {"ok": True})
        s, r = f.call("POST", "/api/password/forgot", {"email": "Jerome@TaskUsCS.com"}); check("reset link asked", s == 200 and r == {"ok": True})
        time.sleep(1)
        con = sqlite3.connect(dbp)
        n = con.execute("SELECT COUNT(*) FROM pw_resets p JOIN users u ON u.id=p.user_id WHERE u.email='jerome@taskuscs.com'").fetchone()[0]
        logged = con.execute("SELECT body FROM alert_log WHERE subject LIKE 'Reset your%'").fetchall()
        con.close()
        check("one reset link stored, only as a hash", n == 1)
        check("reset email recorded without the link", len(logged) == 1 and "/#/reset/" not in logged[0][0], str(logged))
        for i in range(5):
            s, r = Client().call("POST", "/api/password/forgot", {"email": "kim@taskuscs.com"})
        check("reset requests are limited", s == 429, str(s))
        token = "test-reset-token-1234567890abcdef"
        con = sqlite3.connect(dbp)
        jid = con.execute("SELECT id FROM users WHERE email='jerome@taskuscs.com'").fetchone()[0]
        con.execute("INSERT INTO pw_resets(token_hash,user_id,expires) VALUES(?,?,?)", (hashlib.sha256(token.encode()).hexdigest(), jid, "2999-01-01 00:00:00"))
        con.execute("INSERT INTO pw_resets(token_hash,user_id,expires) VALUES(?,?,?)", (hashlib.sha256(b"expired-token-1234567890abcdef").hexdigest(), jid, "2000-01-01 00:00:00"))
        con.commit(); con.close()
        j = Client()
        j.call("POST", "/api/login", {"email": "jerome@taskuscs.com", "password": first})
        s, r = f.call("POST", "/api/password/reset", {"token": "expired-token-1234567890abcdef", "new": "Jerome-new-pass-2026"}); check("expired link refused", s == 400)
        s, r = f.call("POST", "/api/password/reset", {"token": token, "new": "short"}); check("short new password refused", s == 400)
        s, r = f.call("POST", "/api/password/reset", {"token": token, "new": "Jerome-new-pass-2026"}); check("password reset with link", s == 200)
        s, r = f.call("POST", "/api/password/reset", {"token": token, "new": "Jerome-other-pass-2026"}); check("link works only once", s == 400)
        s, r = j.call("GET", "/api/me"); check("old sessions ended by reset", s == 401)
        s, r = Client().call("POST", "/api/login", {"email": "jerome@taskuscs.com", "password": first}); check("old password stops working", s == 401)
        s, r = Client().call("POST", "/api/login", {"email": "jerome@taskuscs.com", "password": "Jerome-new-pass-2026"}); check("new password works, no forced change", s == 200 and r["user"]["must_change"] == 0)
        s, r = f.call("POST", "/api/password/reset", {"token": "", "new": "Jerome-new-pass-2026"}); check("empty link refused", s == 400)
    finally:
        srv.terminate()
        try:
            srv.wait(5)
        except Exception:
            srv.kill()
        shutil.rmtree(tmp, ignore_errors=True)
        BASE = old_base


# ---------------------------------------------------------------- hardening, uploads, quick add, reports
import zipfile, io, struct as _struct, zlib

PNG = (b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89"
       b"\x00\x00\x00\rIDATx\x9cc\xf8\xff\xff?\x00\x05\xfe\x02\xfe\xa7\x9a\xb2\x8e\x00\x00\x00\x00IEND\xaeB`\x82")


def make_docx(good=True):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("[Content_Types].xml", "<Types/>")
        z.writestr("word/document.xml" if good else "other/readme.xml", "<doc/>")
    return b.getvalue()


def feature_checks():
    global BASE
    sys.path.insert(0, ROOT)
    import server as S
    port = PORT + 2
    old_base, BASE = BASE, "http://127.0.0.1:%d" % port
    tmp = tempfile.mkdtemp()
    first = "First-password-2026"
    env = dict(os.environ, HUB_DATA_DIR=tmp, HUB_PORT=str(port), HUB_HOST="127.0.0.1", HUB_NO_SAMPLE="1", HUB_INITIAL_PASSWORD=first,
               HUB_REQUIRE_2FA="0", HUB_TRUST_PROXY="1", HUB_UPLOAD_QUOTA_MB="1")
    srv = subprocess.Popen([sys.executable, os.path.join(ROOT, "server.py")], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    dbp = os.path.join(tmp, "taskus-hub.db")

    def login(email, pw, ip=None):
        c = Client()
        s, r = c.call("POST", "/api/login", {"email": email, "password": pw}, headers={"X-Forwarded-For": ip} if ip else None)
        return c, s, r
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen(BASE + "/healthz", timeout=1); break
            except Exception:
                time.sleep(.2)
        print("\nHardening")
        # headers as they are on the live site (HTTPS), checked on a second copy with secure cookies switched on
        tmp2 = tempfile.mkdtemp(); port2 = port + 1
        env2 = dict(env, HUB_DATA_DIR=tmp2, HUB_PORT=str(port2), HUB_SECURE_COOKIES="1")
        srv2 = subprocess.Popen([sys.executable, os.path.join(ROOT, "server.py")], env=env2, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        try:
            for _ in range(50):
                try:
                    urllib.request.urlopen("http://127.0.0.1:%d/healthz" % port2, timeout=1); break
                except Exception:
                    time.sleep(.2)
            BASE = "http://127.0.0.1:%d" % port2
            h2 = Client(); s, r = h2.call("POST", "/api/login", {"email": "shine@taskuscs.com", "password": first})
            ck = h2.last_headers.get("Set-Cookie", "")
            check("login sets a Strict, Secure, HttpOnly cookie", s == 200 and "SameSite=Strict" in ck and "Secure" in ck and "HttpOnly" in ck, ck)
            check("HSTS header sent", "max-age=31536000" in (h2.last_headers.get("Strict-Transport-Security") or ""))
            csp = h2.last_headers.get("Content-Security-Policy", "")
        finally:
            BASE = "http://127.0.0.1:%d" % port
            srv2.terminate(); shutil.rmtree(tmp2, ignore_errors=True)
        a, s, r = login("shine@taskuscs.com", first, "10.0.0.1")
        check("strict content security policy", "object-src 'none'" in csp and "base-uri 'self'" in csp and "frame-ancestors 'none'" in csp)
        check("extra browser protections", "camera=()" in (h2.last_headers.get("Permissions-Policy") or "") and h2.last_headers.get("X-Content-Type-Options") == "nosniff")
        s, r = a.call("POST", "/api/password", {"old": first, "new": "Password12345"}); check("common password refused", s == 400 and "too easy" in r["error"])
        for weak in ("taskus2026!!", "aaaaaaaaaaaa", "1234567890123", "shine@taskuscs.com"):
            s, r = a.call("POST", "/api/password", {"old": first, "new": weak}); check("weak password refused: " + weak, s == 400)
        s, r = a.call("POST", "/api/password", {"old": first, "new": "Shine-own-pass-2026"}); check("good password accepted", s == 200)
        PW = "Shine-own-pass-2026"
        # lock-out is per visitor, so an attacker cannot lock the real person out
        for i in range(7):
            s, r = Client().call("POST", "/api/login", {"email": "shine@taskuscs.com", "password": "bad%d" % i}, headers={"X-Forwarded-For": "6.6.6.6"})
        check("attacker address is blocked after 5 tries", s == 429, str(s))
        c2, s, r = login("shine@taskuscs.com", PW, "7.7.7.7"); check("real person on another address still logs in", s == 200)
        s, r = Client().call("POST", "/api/login", {"email": "shine@taskuscs.com", "password": PW}, headers={"X-Forwarded-For": "6.6.6.6"}); check("blocked address stays blocked even with the right password", s == 429)
        s, r = Client().call("POST", "/api/login", {"email": "kim@taskuscs.com", "password": "x"}, headers={"X-Forwarded-For": "not-an-ip"}); check("fake address header is ignored safely", s == 401)
        for i in range(32):
            s, r = Client().call("POST", "/api/login", {"email": "jerome@taskuscs.com", "password": "bad"}, headers={"X-Forwarded-For": "20.0.%d.%d" % (i // 200, i % 200 + 1)})
        check("one account cannot be guessed from many addresses", s == 429, str(s))
        cj, s, r = login("jerome@taskuscs.com", first, "21.0.0.1"); check("account-wide cap blocks even the right password for a while", s == 429)
        # login record
        s, log = c2.call("GET", "/api/login-log"); check("director sees the login record", s == 200 and any(l["result"] == "wrong password" for l in log) and any(l["result"] == "ok" for l in log) and all("ip" in l for l in log))
        check("login record shows real addresses", any(l["ip"] == "6.6.6.6" for l in log) and any(l["ip"] == "7.7.7.7" for l in log))
        con = sqlite3.connect(dbp); con.row_factory = sqlite3.Row
        ben_pw = None
        # staff cannot read the record: make a staff user
        s, r = c2.call("POST", "/api/users", {"name": "Sam Staff", "email": "sam@taskuscs.com", "role": "staff"}); check("director adds staff", s == 200)
        sam_pw = r["temp_password"]
        sm, s, r = login("sam@taskuscs.com", sam_pw, "8.8.8.8"); sm.call("POST", "/api/password", {"old": sam_pw, "new": "Sam-own-pass-2026"})
        s, r = sm.call("GET", "/api/login-log"); check("staff cannot read the login record", s == 403)
        s, r = sm.call("GET", "/api/users"); check("staff cannot list logins", s == 403)
        s, r = sm.call("GET", "/api/settings"); check("staff cannot read settings", s == 403)
        s, r = sm.call("POST", "/api/backup/prepare", {"password": "Sam-own-pass-2026"}); check("staff cannot make a backup", s == 403)
        # sign out other devices
        d1, s, r = login("shine@taskuscs.com", PW, "10.0.0.2"); d2, s, r = login("shine@taskuscs.com", PW, "10.0.0.3")
        s, r = d1.call("POST", "/api/sessions/revoke-others"); check("sign out other devices", s == 200 and r["signed_out"] >= 2)
        s, r = d2.call("GET", "/api/me"); check("other device is logged out", s == 401)
        s, r = d1.call("GET", "/api/me"); check("this device stays logged in", s == 200)
        # idle timeout
        con.execute("UPDATE sessions SET last_seen=? WHERE token_hash IN (SELECT token_hash FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.email='sam@taskuscs.com')", ("2000-01-01 00:00:00",)); con.commit()
        s, r = sm.call("GET", "/api/me"); check("idle session is ended", s == 401)
        # sizes and floods
        s, r = d1.call("POST", "/api/clients", data=b"x" * 1_200_000); check("oversized request refused", s == 413)
        s, r = d1.call("POST", "/api/clients", {"name": "X"}, hub=False); check("no cross-site header, no write", s == 403)
        flood = Client(); last = 0
        for i in range(640):
            last, _ = flood.call("GET", "/api/me", headers={"X-Forwarded-For": "9.9.9.9"})
        check("request flood is slowed down", last == 429, str(last))
        s, r = d1.call("GET", "/api/me"); check("flood from one address does not affect others", s == 200)

        print("\nClients, owners and standard deadlines")
        s, r = d1.call("POST", "/api/users", {"name": "Ben Becker2", "email": "ben2@taskuscs.com", "role": "staff"}); ben2 = None
        s, users = d1.call("GET", "/api/users"); ben = [u for u in users if u["email"] == "ben@taskuscs.com"][0]
        s, r = d1.call("POST", "/api/clients", {"name": "Palm Trading N.V.", "type": "SME", "status": "active", "owner_id": ben["id"], "services": ["BTW Submission", "HR Support"]}); palm = r["id"]
        s, r = d1.call("POST", "/api/clients", {"name": "Kasimex Start-up", "type": "Start-up", "status": "active", "services": ["Freelance Accounting"]}); kas = r["id"]
        t = dt.datetime.now(ZoneInfo("America/Paramaribo")).date()
        s, r = d1.call("POST", "/api/items", {"title": "No owner given", "due_date": t.isoformat(), "client_id": palm}); iid = r["id"]
        s, it = d1.call("GET", "/api/items/%d" % iid); check("item with no owner goes to the client's account manager", it["owner_id"] == ben["id"])
        s, r = d1.call("POST", "/api/items", {"title": "Internal thing", "due_date": t.isoformat()}); s, it = d1.call("GET", "/api/items/%d" % r["id"])
        check("item with no client goes to whoever adds it", it["owner_id"] == 1)
        s, r = d1.call("POST", "/api/items/%d/snooze" % iid, {"days": 3}); check("snooze moves the date", s == 200 and r["due_date"] == (t + dt.timedelta(days=3)).isoformat(), str(r))
        s, r = d1.call("POST", "/api/items/%d/snooze" % iid, {"date": "2000-01-01"}); check("cannot snooze into the past", s == 400)
        s, r = d1.call("POST", "/api/items/%d/snooze" % iid, {"days": 0}); check("bad snooze refused", s == 400)
        s, lst = d1.call("GET", "/api/clients/%d/standard-deadlines" % palm); check("standard deadlines offered for the client's services only", [x["title"] for x in lst] == ["BTW return", "Payroll run", "Annual contract and leave review"], str(lst))
        s, r = d1.call("POST", "/api/clients/%d/standard-deadlines" % palm, {"items": [{"title": "BTW return", "due_date": (t + dt.timedelta(days=10)).isoformat()}, {"title": "Payroll run", "due_date": (t + dt.timedelta(days=12)).isoformat()}]}); check("standard deadlines created", s == 200 and r["created"] == 2)
        s, r = d1.call("POST", "/api/clients/%d/standard-deadlines" % palm, {"items": [{"title": "BTW return", "due_date": (t + dt.timedelta(days=10)).isoformat()}]}); check("creating them twice adds nothing", r["created"] == 0)
        s, lst = d1.call("GET", "/api/clients/%d/standard-deadlines" % palm); check("already-created ones are marked", [x["exists"] for x in lst] == [True, True, False])
        s, r = d1.call("POST", "/api/clients/%d/standard-deadlines" % palm, {"items": [{"title": "Hack", "due_date": t.isoformat()}]}); check("unknown standard deadline refused", s == 400)
        s, r = d1.call("POST", "/api/clients/%d/standard-deadlines" % palm, {"items": [{"title": "Payroll run", "due_date": "garbage"}]}); check("bad date refused", s in (200, 400) and (s == 400 or r["created"] == 0))

        print("\nQuick add and search")
        def prev(text):
            return d1.call("POST", "/api/quick-add", {"text": text, "preview": True})
        s, r = prev("BTW Palm Trading every month on the 15th"); check("quick add understands client, repeat and day", s == 200 and r["kind"] == "deadline" and r["recurrence"] == "monthly" and r["client_name"] == "Palm Trading N.V." and r["due_date"].endswith("-15"), str(r))
        s, r = prev("call Kasimex tomorrow 10:30"); check("quick add makes a meeting from a call with a time", r["kind"] == "meeting" and r["client_name"] == "Kasimex Start-up" and r["due_date"] == (t + dt.timedelta(days=1)).isoformat(), str(r))
        s, r = prev("payroll end of month for Ben urgent"); check("quick add reads end of month, owner and urgency", r["kind"] == "deadline" and "high priority" in r["summary"] and "for Ben" in r["summary"], str(r))
        s, r = prev("send invoice friday"); check("quick add understands a weekday", s == 200 and dt.date.fromisoformat(r["due_date"]).weekday() == 4 and dt.date.fromisoformat(r["due_date"]) > t, str(r))
        s, r = prev("buy coffee"); check("no date means today, and it says so", r["date_guessed"] is True and r["due_date"] == t.isoformat())
        s, r = prev("review 32/13/2026"); check("impossible date refused", s == 400)
        s, r = prev("x" * 301); check("overlong line refused", s == 400)
        s, r = prev("   "); check("empty line refused", s == 400)
        s, r = d1.call("POST", "/api/quick-add", {"text": "+ follow up Kasimex 2027-03-01"}); check("quick add creates the item", s == 200 and r["kind"] == "task", str(r))
        qid = r["id"]; s, it = d1.call("GET", "/api/items/%d" % qid); check("created with the right client and date", it["client_id"] == kas and it["due_date"] == "2027-03-01" and it["title"] == "Follow up", str(it))
        s, r = d1.call("DELETE", "/api/items/%d" % qid); check("undo removes it", s == 200)
        s, r = d1.call("POST", "/api/quick-add", {"text": "meeting Palm Trading 2027-03-02 14:00"}); mid = r["id"]; s, m = d1.call("GET", "/api/meetings/%d" % mid); check("quick-added meeting has the right time", m["start"] == "2027-03-02T14:00" and m["owner_id"] == ben["id"], str(m))
        s, r = d1.call("POST", "/api/quick-add", {"text": "<script>alert(1)</script> tomorrow"}); check("script text is kept as plain text", s == 200)
        s, r = d1.call("GET", "/api/search?q=palm"); check("search finds the client and its items", s == 200 and any(c["name"] == "Palm Trading N.V." for c in r["clients"]) and len(r["items"]) >= 1)
        s, r = d1.call("GET", "/api/search?q=%25%25"); check("search treats % as text, not a wildcard", s == 200 and r["clients"] == [] and r["items"] == [])
        s, r = d1.call("GET", "/api/search?q=a"); check("one-letter search returns nothing", r["clients"] == [])
        s, r = d1.call("GET", "/api/search?q=%27%20OR%201%3D1%20--"); check("search is safe against SQL tricks", s == 200 and r["clients"] == [])
        s, r = Client().call("GET", "/api/search?q=palm"); check("search needs a login", s == 401)

        print("\nFiles and images")
        s, r = d1.call("POST", "/api/files?entity=client&id=%d&name=logo.png" % palm, data=PNG); check("upload a PNG", s == 200, str(r)); fpng = r["id"]
        s, r = d1.call("GET", "/api/files?entity=client&id=%d" % palm); check("file list shows it", s == 200 and len(r) == 1 and r[0]["name"] == "logo.png" and r[0]["kind"] == "image")
        s, body = d1.call("GET", "/api/files/%d/view" % fpng, raw=True); h = d1.last_headers
        check("image comes back unchanged with safe headers", body == PNG and h.get("Content-Type") == "image/png" and "sandbox" in h.get("Content-Security-Policy", "") and h.get("X-Content-Type-Options") == "nosniff" and h.get("Content-Disposition", "").startswith("inline"))
        s, body = d1.call("GET", "/api/files/%d/download" % fpng, raw=True); check("download forces a save", d1.last_headers.get("Content-Disposition", "").startswith("attachment"))
        s, r = Client().call("GET", "/api/files/%d/download" % fpng, raw=True); check("download needs a login", s == 401)
        bad = [("fake.png", b"<html><script>alert(1)</script></html>"), ("page.html", b"<html></html>"), ("pic.svg", b"<svg onload=alert(1)></svg>"),
               ("run.exe", b"MZ\x90\x00"), ("script.js", b"alert(1)"), ("noext", b"hello"), ("empty.txt", b""), ("fake.pdf", b"not a pdf"),
               ("bin.txt", b"hello\x00world"), ("fake.docx", make_docx(False)), ("zip.docx", b"PK\x03\x04junk"), ("macro.docm", make_docx(True)), ("evil.png.exe", PNG)]
        for name, data in bad:
            s, r = d1.call("POST", "/api/files?entity=client&id=%d&name=%s" % (palm, urllib.parse.quote(name)), data=data if data else b""); check("refused: " + name, s == 400, "%s %s" % (s, str(r)[:80]))
        s, r = d1.call("POST", "/api/files?entity=client&id=%d&name=notes.pdf" % palm, data=b"%PDF-1.4\n%fake\n"); check("upload a PDF", s == 200)
        s, r = d1.call("POST", "/api/files?entity=client&id=%d&name=letter.docx" % palm, data=make_docx(True)); check("upload a Word file", s == 200)
        s, r = d1.call("POST", "/api/files?entity=client&id=%d&name=%s" % (palm, urllib.parse.quote("../../etc/passwd.txt")), data=b"hello"); check("path in the file name is stripped", s == 200)
        s, lst = d1.call("GET", "/api/files?entity=client&id=%d" % palm); check("stored name is clean", any(f["name"] == "passwd.txt" for f in lst))
        stored = os.listdir(os.path.join(tmp, "uploads")); check("files are stored under random names", all(re.fullmatch(r"[0-9a-f]{32}\.bin", f) for f in stored) and len(stored) == 4, str(stored))
        s, r = d1.call("POST", "/api/files?entity=client&id=9999&name=a.txt", data=b"hello"); check("upload to missing client refused", s == 404)
        s, r = d1.call("POST", "/api/files?entity=user&id=1&name=a.txt", data=b"hello"); check("upload to a wrong kind of parent refused", s == 400)
        s, r = d1.call("POST", "/api/files?entity=client&id=%d&name=big.txt" % palm, data=b"a" * (11 * 1024 * 1024)); check("file over 10 MB refused", s == 413)
        s, r = d1.call("POST", "/api/files?entity=client&id=%d&name=a.txt" % palm, data=b"hello", hub=False); check("upload without the header refused", s == 403)
        s, r = d1.call("POST", "/api/files?entity=client&id=%d&name=half.txt" % palm, data=b"a" * 700_000); check("storage quota: first big file fits", s == 200, str(r))
        s, r = d1.call("POST", "/api/files?entity=client&id=%d&name=half2.txt" % palm, data=b"a" * 700_000); check("storage quota: second one is refused", s == 400 and "full" in r["error"], str(r))
        s, r = d1.call("PUT", "/api/files/%d" % fpng, {"name": "logo.exe"}); check("rename cannot change the file type", s == 400)
        s, r = d1.call("PUT", "/api/files/%d" % fpng, {"name": "Palm logo.png"}); check("rename keeps the type", s == 200)
        # items and meetings
        s, r = d1.call("POST", "/api/files?entity=item&id=%d&name=work.txt" % iid, data=b"hello"); fitem = r["id"]
        s, r = d1.call("POST", "/api/files?entity=meeting&id=%d&name=agenda.txt" % mid, data=b"hello"); check("files on items and meetings", s == 200)
        before = len(os.listdir(os.path.join(tmp, "uploads")))
        s, r = d1.call("DELETE", "/api/items/%d" % iid); after = len(os.listdir(os.path.join(tmp, "uploads"))); check("deleting an item deletes its files from disk", s == 200 and after == before - 1)
        s, r = d1.call("DELETE", "/api/files/%d" % fpng); s2, body = d1.call("GET", "/api/files/%d/download" % fpng, raw=True); check("deleted file is gone", s == 200 and s2 == 404)

        print("\nClient portal files")
        s, r = d1.call("POST", "/api/clients/%d/portal-user" % palm, {"name": "Pia Palm", "email": "pia@palm.test"}); pia_pw = r["temp_password"]
        s, r = d1.call("POST", "/api/clients/%d/portal-user" % kas, {"name": "Kas Kasimex", "email": "kas@kasimex.test"}); kas_pw = r["temp_password"]
        pia, s, r = login("pia@palm.test", pia_pw, "30.0.0.1"); pia.call("POST", "/api/password", {"old": pia_pw, "new": "Pia-own-pass-2026"})
        kasu, s, r = login("kas@kasimex.test", kas_pw, "30.0.0.2"); kasu.call("POST", "/api/password", {"old": kas_pw, "new": "Kas-own-pass-2026"})
        s, lst = d1.call("GET", "/api/files?entity=client&id=%d" % palm); pdf = [f for f in lst if f["name"] == "notes.pdf"][0]["id"]; docx = [f for f in lst if f["name"] == "letter.docx"][0]["id"]
        s, r = pia.call("GET", "/api/files/%d/download" % pdf, raw=True); check("client cannot open a file that is not shared", s == 404)
        s, r = d1.call("PUT", "/api/files/%d" % pdf, {"shared": True}); check("staff shares a file", s == 200)
        s, body = pia.call("GET", "/api/files/%d/download" % pdf, raw=True); check("client can open a shared file", s == 200 and body.startswith(b"%PDF"))
        s, r = kasu.call("GET", "/api/files/%d/download" % pdf, raw=True); check("another client cannot open it", s == 404)
        s, r = pia.call("GET", "/api/files/%d/download" % docx, raw=True); check("unshared file stays hidden from the client", s == 404)
        s, p = pia.call("GET", "/api/portal"); check("portal lists only shared files", [f["name"] for f in p["files"]] == ["notes.pdf"], str(p.get("files")))
        s, r = pia.call("POST", "/api/files?entity=client&id=%d&name=a.txt" % palm, data=b"hello"); check("client cannot use the staff upload", s == 403)
        s, r = pia.call("GET", "/api/files?entity=client&id=%d" % palm); check("client cannot list files the staff way", s == 403)
        s, r = pia.call("DELETE", "/api/files/%d" % pdf); check("client cannot delete a staff file", s == 403)
        s, r = pia.call("POST", "/api/portal/files?name=invoice.pdf", data=b"%PDF-1.4\nmine"); check("client sends a file", s == 200); mine = r["id"]
        s, r = pia.call("POST", "/api/portal/files?name=virus.exe", data=b"MZ"); check("client cannot send a risky file", s == 400)
        s, lst = d1.call("GET", "/api/files?entity=client&id=%d" % palm); mf = [f for f in lst if f["id"] == mine][0]; check("staff sees it marked as from the client", mf["uploaded_by_client"] and mf["shared"] == 1)
        s, n = d1.call("GET", "/api/notifications"); s2, n2 = Client().call("GET", "/api/me")
        con2 = sqlite3.connect(dbp); cnt = con2.execute("SELECT COUNT(*) FROM notifications WHERE message LIKE '%sent a file%'").fetchone()[0]; con2.close(); check("account manager is told about the file", cnt == 1)
        s, r = kasu.call("DELETE", "/api/portal/files/%d" % mine); check("another client cannot delete it", s == 404)
        s, r = pia.call("DELETE", "/api/portal/files/%d" % mine); check("client removes their own file", s == 200)
        s, r = d1.call("POST", "/api/files?entity=meeting&id=%d&name=shared.txt" % mid, data=b"hello"); fm = r["id"]; d1.call("PUT", "/api/files/%d" % fm, {"shared": True})
        s, r = pia.call("GET", "/api/files/%d/download" % fm, raw=True); check("file on an unshared meeting stays hidden from the client", s == 404)

        print("\nReports, backup and weekly summary")
        s, r = d1.call("POST", "/api/items", {"title": "On time one", "due_date": t.isoformat(), "client_id": kas}); a1 = r["id"]
        s, r = d1.call("POST", "/api/items", {"title": "Late one", "due_date": (t - dt.timedelta(days=3)).isoformat(), "client_id": kas}); a2 = r["id"]
        d1.call("POST", "/api/items/%d/complete" % a1); d1.call("POST", "/api/items/%d/complete" % a2)
        s, rep = d1.call("GET", "/api/reports?months=3"); sm_ = rep["summary"]
        check("report counts finished work and on-time share", s == 200 and sm_["done"] >= 2 and sm_["on_time_pct"] is not None and 0 <= sm_["on_time_pct"] <= 99)
        kr = [c for c in rep["clients"] if c["name"] == "Kasimex Start-up"][0]; check("client row has the on-time maths", kr["done"] == 2 and kr["on_time_pct"] == 50, str(kr))
        check("report has all sections", all(k in rep for k in ("by_month", "people", "clients", "services", "posts", "summary")) and len(rep["by_month"]) == 3)
        s, r = d1.call("GET", "/api/reports?months=999"); check("report period is capped", s == 200 and len(r["by_month"]) == 24)
        s, r = sm.call("GET", "/api/reports"); s2, r2 = login("sam@taskuscs.com", "Sam-own-pass-2026", "8.8.8.8")[1:]; 
        s, r = pia.call("GET", "/api/reports"); check("client cannot read reports", s == 403)
        s, r = d1.call("POST", "/api/backup/prepare", {"password": "wrong"}); check("backup needs the right password", s == 400)
        s, r = d1.call("POST", "/api/backup/prepare", {"password": PW}); check("backup link made", s == 200 and r["url"].startswith("/api/backup/"))
        url = r["url"]
        s, z = sm.call("GET", url, raw=True); check("another person cannot use the backup link", s in (401, 404))
        s, z = d1.call("GET", url, raw=True); names = zipfile.ZipFile(io.BytesIO(z)).namelist() if s == 200 else []
        check("backup zip holds the database and the uploaded files", "taskus-hub.db" in names and any(n.startswith("files/") for n in names) and "READ-ME.txt" in names, str(names)[:200])
        s, z = d1.call("GET", url, raw=True); check("backup link works only once", s == 404)
        S.DB_PATH = dbp
        c3 = S.db(); text = S.build_weekly(c3, dt.date.today()); c3.close()
        check("weekly summary lists overdue, due this week and meetings", "OVERDUE" in text and "DUE THIS WEEK" in text and "MEETINGS THIS WEEK" in text)
    finally:
        srv.terminate()
        try:
            srv.wait(5)
        except Exception:
            srv.kill()
        shutil.rmtree(tmp, ignore_errors=True)
        BASE = old_base



if __name__ == "__main__":
    main()
