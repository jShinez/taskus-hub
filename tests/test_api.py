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

    def call(self, method, path, body=None, hub=True, raw=False):
        h = {}
        if hub:
            h["X-Hub"] = "1"
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            h["Content-Type"] = "application/json"
        req = urllib.request.Request(BASE + path, data=data, method=method, headers=h)
        try:
            r = self.op.open(req, timeout=20)
            txt = r.read()
            return r.status, (txt if raw else json.loads(txt or b"{}"))
        except urllib.error.HTTPError as e:
            txt = e.read()
            try:
                return e.code, json.loads(txt)
            except Exception:
                return e.code, txt


def main():
    tmp = tempfile.mkdtemp()
    env = dict(os.environ, HUB_DATA_DIR=tmp, HUB_PORT=str(PORT), HUB_HOST="127.0.0.1")
    srv = subprocess.Popen([sys.executable, os.path.join(ROOT, "server.py")], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen(BASE + "/", timeout=1); break
            except Exception:
                time.sleep(.2)
        logins = open(os.path.join(tmp, "first-logins.txt")).read()
        pw = {m.group(1): m.group(2) for m in re.finditer(r"(\S+@\S+)\s+(\S+)\s*$", logins, re.M)}
        today = dt.date.today()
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
        later = (dt.datetime.now(ZoneInfo("America/Paramaribo")) + dt.timedelta(hours=5)).strftime("%Y-%m-%dT%H:%M")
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
    print("\n%d passed, %d failed" % (PASS, FAIL))
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
