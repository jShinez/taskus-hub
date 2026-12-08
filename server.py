#!/usr/bin/env python3
"""
TaskUs Hub - client management, deadlines, meetings, social media and alerts
for TaskUs Corporate Services N.V.

Runs with plain Python 3 (no installs needed):   python3 server.py
"""
import os, sys, re, json, sqlite3, secrets, hashlib, hmac, threading, time, socket
import calendar as pycal
import datetime as dt
import urllib.parse, urllib.request, urllib.error
import smtplib, ssl, mimetypes
mimetypes.add_type("application/manifest+json", ".webmanifest")
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from email.message import EmailMessage
from zoneinfo import ZoneInfo

APP_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.environ.get("HUB_DATA_DIR", os.path.join(APP_DIR, "data"))
STATIC_DIR = os.path.join(APP_DIR, "static")
DB_PATH = os.path.join(DATA_DIR, "taskus-hub.db")
CONFIG_PATH = os.path.join(DATA_DIR, "config.json")
# Hosting (Render): HUB_INITIAL_PASSWORD sets the temporary first password of the four directors, so no file with passwords is needed.
INITIAL_PW = os.environ.get("HUB_INITIAL_PASSWORD", "")
# Two-step verification is required for directors and staff unless HUB_REQUIRE_2FA is set to 0 (emergency switch).
REQUIRE_2FA = os.environ.get("HUB_REQUIRE_2FA", "1").strip().lower() not in ("0", "false", "no", "off")
# Web address used in password-reset emails, for example https://hub.taskuscs.com
PUBLIC_URL = os.environ.get("HUB_PUBLIC_URL", "").strip().rstrip("/")
RESET_MINUTES = 30
try:
    import segno  # optional: draws the QR code for authenticator apps
except Exception:
    segno = None

SERVICES = ["Freelance Accounting", "BTW Submission", "HR Support", "Management Consulting",
            "Internal Audit", "Project Management", "Software (ITSOFTLAB360)"]
CLIENT_TYPES = ["Corporate", "SME", "Start-up", "Individual"]
CLIENT_STATUS = ["prospect", "active", "on hold", "archived"]
ITEM_KINDS = ["deadline", "task"]
ITEM_STATUS = ["open", "in_progress", "done"]
PRIORITIES = ["low", "normal", "high"]
RECURRENCE = ["none", "weekly", "monthly", "quarterly", "yearly"]
MEETING_STATUS = ["scheduled", "held", "cancelled"]
PLATFORMS = ["Facebook", "Instagram", "Both"]
LANGS = ["EN", "NL", "Both"]
POST_STATUS = ["idea", "draft", "approved", "posted"]
ROLES = ["director", "staff", "client"]

DEFAULT_CONFIG = {
    "port": 8080,
    "host": "0.0.0.0",
    "timezone": "America/Paramaribo",
    "reminder_days": [7, 3, 1, 0],
    "digest_hour": 7,
    "digest_minute": 30,
    "secure_cookies": False,
    "gmail": {"enabled": False, "address": "", "app_password": ""},
    "whatsapp": {"enabled": False, "phone_number_id": "", "access_token": "", "template_name": "",
                 "template_language": "en"},
}

_cfg_lock = threading.Lock()
CONFIG = {}


def load_config():
    global CONFIG
    os.makedirs(DATA_DIR, exist_ok=True)
    cfg = json.loads(json.dumps(DEFAULT_CONFIG))
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH) as f:
                saved = json.load(f)
            for k, v in saved.items():
                if isinstance(v, dict) and isinstance(cfg.get(k), dict):
                    cfg[k].update(v)
                else:
                    cfg[k] = v
        except Exception as e:
            print("Warning: could not read config.json:", e)
    CONFIG = cfg
    save_config()


def save_config():
    with _cfg_lock:
        tmp = CONFIG_PATH + ".tmp"
        with open(tmp, "w") as f:
            json.dump(CONFIG, f, indent=2)
        try:
            os.chmod(tmp, 0o600)
        except OSError:
            pass
        os.replace(tmp, CONFIG_PATH)


def TZ():
    try:
        return ZoneInfo(CONFIG.get("timezone") or "America/Paramaribo")
    except Exception:
        return ZoneInfo("America/Paramaribo")


def now_local():
    return dt.datetime.now(TZ())


def today_local():
    return now_local().date()


def utcnow_s():
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


# ---------------------------------------------------------------- database
SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL, title TEXT DEFAULT '', phone TEXT DEFAULT '', whatsapp TEXT DEFAULT '',
  pw_hash TEXT NOT NULL, pw_salt TEXT NOT NULL, must_change INTEGER DEFAULT 0,
  active INTEGER DEFAULT 1, client_id INTEGER, notify_email INTEGER DEFAULT 1,
  notify_whatsapp INTEGER DEFAULT 0, cal_token TEXT UNIQUE, created TEXT);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS clients(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, type TEXT DEFAULT 'SME', status TEXT DEFAULT 'active',
  industry TEXT DEFAULT '', email TEXT DEFAULT '', phone TEXT DEFAULT '', address TEXT DEFAULT '',
  notes TEXT DEFAULT '', owner_id INTEGER, created TEXT, is_sample INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS client_services(client_id INTEGER NOT NULL, service TEXT NOT NULL, PRIMARY KEY(client_id, service));
CREATE TABLE IF NOT EXISTS contacts(
  id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL, name TEXT NOT NULL, role TEXT DEFAULT '',
  email TEXT DEFAULT '', phone TEXT DEFAULT '', is_primary INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS items(
  id INTEGER PRIMARY KEY, client_id INTEGER, title TEXT NOT NULL, kind TEXT DEFAULT 'deadline',
  service TEXT DEFAULT '', due_date TEXT NOT NULL, status TEXT DEFAULT 'open', priority TEXT DEFAULT 'normal',
  owner_id INTEGER, recurrence TEXT DEFAULT 'none', anchor_day INTEGER, notes TEXT DEFAULT '',
  shared INTEGER DEFAULT 0, meeting_id INTEGER, source TEXT DEFAULT 'manual', completed_at TEXT,
  created TEXT, created_by INTEGER);
CREATE TABLE IF NOT EXISTS meetings(
  id INTEGER PRIMARY KEY, client_id INTEGER, title TEXT NOT NULL, start TEXT NOT NULL,
  duration_min INTEGER DEFAULT 60, location TEXT DEFAULT '', attendee_ids TEXT DEFAULT '[]',
  external_attendees TEXT DEFAULT '', agenda TEXT DEFAULT '', notes TEXT DEFAULT '', owner_id INTEGER,
  shared INTEGER DEFAULT 0, status TEXT DEFAULT 'scheduled', created TEXT);
CREATE TABLE IF NOT EXISTS posts(
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, platform TEXT DEFAULT 'Both', language TEXT DEFAULT 'Both',
  caption_en TEXT DEFAULT '', caption_nl TEXT DEFAULT '', scheduled_date TEXT, status TEXT DEFAULT 'idea',
  owner_id INTEGER, notes TEXT DEFAULT '', created TEXT);
CREATE TABLE IF NOT EXISTS notifications(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT, message TEXT NOT NULL, link TEXT DEFAULT '',
  created TEXT, read INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS alert_keys(key TEXT PRIMARY KEY, created TEXT);
CREATE TABLE IF NOT EXISTS alert_log(
  id INTEGER PRIMARY KEY, user_id INTEGER, channel TEXT, to_addr TEXT, subject TEXT, body TEXT,
  status TEXT, error TEXT DEFAULT '', created TEXT);
CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY, user_id INTEGER, text TEXT, created TEXT);
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS pw_resets(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires TEXT NOT NULL, used INTEGER DEFAULT 0, created TEXT);
CREATE TABLE IF NOT EXISTS login_challenges(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires TEXT NOT NULL, attempts INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_items_due ON items(due_date, status);
CREATE INDEX IF NOT EXISTS idx_items_client ON items(client_id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, read);
"""


def db():
    c = sqlite3.connect(DB_PATH, timeout=15)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys=ON")
    c.execute("PRAGMA journal_mode=WAL")
    return c


def rows(c, sql, args=()):
    return [dict(r) for r in c.execute(sql, args).fetchall()]


def one(c, sql, args=()):
    r = c.execute(sql, args).fetchone()
    return dict(r) if r else None


USER_COLUMNS_ADDED = [("totp_secret", "TEXT DEFAULT ''"), ("totp_pending", "TEXT DEFAULT ''"),
                      ("totp_enabled", "INTEGER DEFAULT 0"), ("totp_last", "INTEGER DEFAULT 0"),
                      ("backup_codes", "TEXT DEFAULT '[]'")]


def init_db():
    c = db()
    c.executescript(SCHEMA)
    have = {r["name"] for r in c.execute("PRAGMA table_info(users)").fetchall()}
    for col, decl in USER_COLUMNS_ADDED:  # upgrade an existing database in place, keeping all data
        if col not in have:
            c.execute("ALTER TABLE users ADD COLUMN %s %s" % (col, decl))
    c.commit()
    c.close()


def backup_db():
    """Daily safety copy, keeps the last 14."""
    try:
        bdir = os.path.join(DATA_DIR, "backups")
        os.makedirs(bdir, exist_ok=True)
        target = os.path.join(bdir, "taskus-hub-%s.db" % today_local().isoformat())
        if os.path.exists(target) or not os.path.exists(DB_PATH):
            return
        src = sqlite3.connect(DB_PATH)
        dst = sqlite3.connect(target)
        src.backup(dst)
        dst.close()
        src.close()
        files = sorted(f for f in os.listdir(bdir) if f.startswith("taskus-hub-") and f.endswith(".db"))
        for old in files[:-14]:
            os.remove(os.path.join(bdir, old))
    except Exception as e:
        print("Backup warning:", e)


# ---------------------------------------------------------------- security
def hash_pw(pw, salt=None):
    salt = salt or secrets.token_hex(16)
    h = hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 200_000).hex()
    return h, salt


def check_pw(pw, h, salt):
    return hmac.compare_digest(hash_pw(pw, salt)[0], h)


def temp_password():
    alphabet = "abcdefghijkmnpqrstuvwxyzACDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(alphabet) for _ in range(12))


def tok_hash(t):
    return hashlib.sha256(t.encode()).hexdigest()


# ----- two-step verification (TOTP, RFC 6238: 6 digits, 30 seconds, works with Google/Microsoft Authenticator)
import base64, struct


def totp_new_secret():
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def totp_code(secret, counter):
    key = base64.b32decode(secret + "=" * (-len(secret) % 8))
    d = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    o = d[-1] & 0x0F
    return "%06d" % ((struct.unpack(">I", d[o:o + 4])[0] & 0x7FFFFFFF) % 1000000)


def totp_match(secret, code, last=0, now=None):
    """Returns the matching time step (allowing one step of clock drift), or 0. A step already used is refused."""
    code = re.sub(r"\s+", "", str(code or ""))
    if not secret or not re.fullmatch(r"\d{6}", code):
        return 0
    step = int((now or time.time()) // 30)
    for ct in (step, step - 1, step + 1):
        if ct > (last or 0) and hmac.compare_digest(totp_code(secret, ct), code):
            return ct
    return 0


BACKUP_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"


def new_backup_codes():
    plain = ["%s-%s" % ("".join(secrets.choice(BACKUP_ALPHABET) for _ in range(4)),
                        "".join(secrets.choice(BACKUP_ALPHABET) for _ in range(4))) for _ in range(10)]
    return plain, [tok_hash(x) for x in plain]


def use_backup_code(c, u, code):
    code = re.sub(r"[\s-]+", "", str(code or "").lower())
    if len(code) != 8:
        return False
    h = tok_hash(code[:4] + "-" + code[4:])
    codes = json.loads(u.get("backup_codes") or "[]")
    if h not in codes:
        return False
    codes.remove(h)
    c.execute("UPDATE users SET backup_codes=? WHERE id=?", (json.dumps(codes), u["id"]))
    return True


def needs_2fa_setup(u):
    return bool(REQUIRE_2FA and u["role"] in ("director", "staff") and not u.get("totp_enabled"))


_login_fails = {}
_login_lock = threading.Lock()


def login_blocked(key):
    with _login_lock:
        cnt, first = _login_fails.get(key, (0, 0))
        if cnt >= 5 and time.time() - first < 600:
            return True
        if time.time() - first >= 600:
            _login_fails.pop(key, None)
        return False


def login_fail(key):
    with _login_lock:
        cnt, first = _login_fails.get(key, (0, time.time()))
        _login_fails[key] = (cnt + 1, first)


def login_ok(key):
    with _login_lock:
        _login_fails.pop(key, None)


# ---------------------------------------------------------------- validation helpers
class ApiError(Exception):
    def __init__(self, code, msg):
        self.code, self.msg = code, msg


DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
DT_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def S(body, key, maxlen=200, required=False):
    v = body.get(key)
    v = "" if v is None else str(v).strip()
    if required and not v:
        raise ApiError(400, "%s is required" % key.replace("_", " "))
    return v[:maxlen]


def E(body, key, allowed, default):
    v = body.get(key, default)
    if v in (None, ""):
        v = default
    if v not in allowed:
        raise ApiError(400, "Invalid %s" % key.replace("_", " "))
    return v


def D(body, key, required=False):
    v = S(body, key, 10, required)
    if not v:
        return None
    if not DATE_RE.match(v):
        raise ApiError(400, "%s must be a date (YYYY-MM-DD)" % key.replace("_", " "))
    try:
        dt.date.fromisoformat(v)
    except ValueError:
        raise ApiError(400, "%s is not a real date" % key.replace("_", " "))
    return v


def DT(body, key, required=False):
    v = S(body, key, 16, required)
    if not v:
        return None
    if not DT_RE.match(v):
        raise ApiError(400, "%s must be a date and time" % key.replace("_", " "))
    try:
        dt.datetime.fromisoformat(v)
    except ValueError:
        raise ApiError(400, "%s is not a real date/time" % key.replace("_", " "))
    return v


def I(body, key, default=None):
    v = body.get(key)
    if v in (None, ""):
        return default
    try:
        return int(v)
    except (TypeError, ValueError):
        raise ApiError(400, "Invalid %s" % key.replace("_", " "))


def B(body, key, default=0):
    v = body.get(key, default)
    return 1 if v in (True, 1, "1", "true", "on") else 0


def EM(body, key, required=False):
    v = S(body, key, 120, required).lower()
    if v and not EMAIL_RE.match(v):
        raise ApiError(400, "Please enter a valid email address")
    return v


def digits(s):
    return re.sub(r"\D", "", s or "")


def add_months(d, n, anchor=None):
    idx = d.year * 12 + d.month - 1 + n
    y, m = divmod(idx, 12)
    m += 1
    day = min(anchor or d.day, pycal.monthrange(y, m)[1])
    return dt.date(y, m, day)


def next_due(due, rec, anchor):
    if rec == "weekly":
        return due + dt.timedelta(days=7)
    if rec == "monthly":
        return add_months(due, 1, anchor)
    if rec == "quarterly":
        return add_months(due, 3, anchor)
    if rec == "yearly":
        return add_months(due, 12, anchor)
    return None


def log_act(c, uid, text):
    c.execute("INSERT INTO activity(user_id,text,created) VALUES(?,?,?)", (uid, text[:300], utcnow_s()))


# ---------------------------------------------------------------- notifications and delivery
def notify(c, user_id, kind, message, link="", urgent=False, key=None):
    """Create an in-app notification (once per key) and, if urgent, send by email/WhatsApp."""
    if user_id is None:
        return False
    u = one(c, "SELECT * FROM users WHERE id=? AND active=1 AND role!='client'", (user_id,))
    if not u:
        return False
    if key:
        try:
            c.execute("INSERT INTO alert_keys(key,created) VALUES(?,?)", ("%s|%s" % (key, user_id), utcnow_s()))
        except sqlite3.IntegrityError:
            return False
    c.execute("INSERT INTO notifications(user_id,kind,message,link,created) VALUES(?,?,?,?,?)",
              (user_id, kind, message[:500], link, utcnow_s()))
    if urgent:
        threading.Thread(target=dispatch, args=(user_id, "TaskUs Hub: " + message[:80], message), daemon=True).start()
    return True


def dispatch(user_id, subject, body):
    c = db()
    try:
        u = one(c, "SELECT * FROM users WHERE id=?", (user_id,))
        if not u:
            return
        if u["notify_email"] and u["email"]:
            send_email(c, u, subject, body)
        if u["notify_whatsapp"] and digits(u["whatsapp"]):
            send_whatsapp(c, u, body)
        c.commit()
    except Exception as e:
        print("dispatch error:", e)
    finally:
        c.close()


def _log_delivery(c, uid, channel, to, subject, body, status, error=""):
    c.execute("INSERT INTO alert_log(user_id,channel,to_addr,subject,body,status,error,created) VALUES(?,?,?,?,?,?,?,?)",
              (uid, channel, to, subject[:200], body[:3000], status, error[:300], utcnow_s()))


def send_email(c, u, subject, body, log_body=None):
    g = CONFIG["gmail"]
    shown = body if log_body is None else log_body  # what the alert record keeps (never a reset link)
    if not (g["enabled"] and g["address"] and g["app_password"]):
        _log_delivery(c, u["id"], "email", u["email"], subject, shown, "preview",
                      "Gmail is not connected yet - message shown here instead of being sent")
        return "preview"
    try:
        msg = EmailMessage()
        msg["From"] = "TaskUs Hub <%s>" % g["address"]
        msg["To"] = u["email"]
        msg["Subject"] = subject
        msg.set_content(body)
        ctx = ssl.create_default_context()
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, context=ctx, timeout=20) as s:
            s.login(g["address"], g["app_password"].replace(" ", ""))
            s.send_message(msg)
        _log_delivery(c, u["id"], "email", u["email"], subject, shown, "sent")
        return "sent"
    except Exception as e:
        _log_delivery(c, u["id"], "email", u["email"], subject, shown, "failed", str(e))
        return "failed"


def send_whatsapp(c, u, body):
    w = CONFIG["whatsapp"]
    to = digits(u["whatsapp"])
    if not (w["enabled"] and w["phone_number_id"] and w["access_token"]):
        _log_delivery(c, u["id"], "whatsapp", "+" + to, "", body, "preview",
                      "WhatsApp is not connected yet - message shown here instead of being sent")
        return "preview"
    try:
        if w.get("template_name"):
            flat = re.sub(r"\s*\n+\s*", " | ", body).strip()[:900]
            flat = re.sub(r" {4,}", "   ", flat)
            payload = {"messaging_product": "whatsapp", "to": to, "type": "template",
                       "template": {"name": w["template_name"], "language": {"code": w.get("template_language") or "en"},
                                    "components": [{"type": "body", "parameters": [{"type": "text", "text": flat}]}]}}
        else:
            payload = {"messaging_product": "whatsapp", "to": to, "type": "text",
                       "text": {"preview_url": False, "body": body[:3500]}}
        req = urllib.request.Request(
            "https://graph.facebook.com/v19.0/%s/messages" % w["phone_number_id"],
            data=json.dumps(payload).encode(), method="POST",
            headers={"Authorization": "Bearer " + w["access_token"], "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=20) as r:
            r.read()
        _log_delivery(c, u["id"], "whatsapp", "+" + to, "", body, "sent")
        return "sent"
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="ignore")[:250]
        _log_delivery(c, u["id"], "whatsapp", "+" + to, "", body, "failed", "HTTP %s %s" % (e.code, detail))
        return "failed"
    except Exception as e:
        _log_delivery(c, u["id"], "whatsapp", "+" + to, "", body, "failed", str(e))
        return "failed"


# ---------------------------------------------------------------- alert engine
def fmt_d(s):
    d = dt.date.fromisoformat(s)
    return d.strftime("%a %d %b")


def run_alerts():
    """Check everything and create the reminders that are due. Safe to run any time (never repeats a reminder)."""
    created = 0
    c = db()
    try:
        today = today_local()
        now = now_local().replace(tzinfo=None)
        days = sorted({int(x) for x in CONFIG.get("reminder_days", [7, 3, 1, 0])}, reverse=True)
        directors = [r["id"] for r in c.execute("SELECT id FROM users WHERE role='director' AND active=1")]

        for it in rows(c, """SELECT i.*, c.name AS client_name FROM items i LEFT JOIN clients c ON c.id=i.client_id
                             WHERE i.status!='done'"""):
            due = dt.date.fromisoformat(it["due_date"])
            left = (due - today).days
            who = (" for " + it["client_name"]) if it["client_name"] else ""
            label = "%s: %s%s" % ("Deadline" if it["kind"] == "deadline" else "Task", it["title"], who)
            link = "#/deadlines/%d" % it["id"]
            if left in days and left >= 0:
                if left == 0:
                    msg, urgent = "DUE TODAY - %s" % label, True
                elif left == 1:
                    msg, urgent = "Due tomorrow - %s" % label, False
                else:
                    msg, urgent = "Due in %d days (%s) - %s" % (left, fmt_d(it["due_date"]), label), False
                key = "item:%d:%s:d%d" % (it["id"], it["due_date"], left)
                if it["priority"] == "high" and left <= 1:
                    urgent = True
                created += notify(c, it["owner_id"], "due", msg, link, urgent, key)
            elif left < 0:
                msg = "OVERDUE by %d day%s - %s (was due %s)" % (-left, "" if left == -1 else "s", label, fmt_d(it["due_date"]))
                created += notify(c, it["owner_id"], "overdue", msg, link, left == -1,
                                  "item:%d:%s:over:%s" % (it["id"], it["due_date"], today.isoformat()))
                if left == -1 or left == -3:
                    owner = one(c, "SELECT name FROM users WHERE id=?", (it["owner_id"],))
                    esc = "Overdue (%s) - %s - owner: %s" % (fmt_d(it["due_date"]), label, owner["name"] if owner else "unassigned")
                    for d in directors:
                        if d != it["owner_id"]:
                            created += notify(c, d, "overdue", esc, link, False,
                                              "item:%d:%s:esc%d" % (it["id"], it["due_date"], -left))

        for m in rows(c, """SELECT m.*, c.name AS client_name FROM meetings m LEFT JOIN clients c ON c.id=m.client_id
                            WHERE m.status='scheduled' AND m.start >= ?""", (now.strftime("%Y-%m-%dT%H:%M"),)):
            start = dt.datetime.fromisoformat(m["start"])
            hrs = (start - now).total_seconds() / 3600
            people = set(json.loads(m["attendee_ids"] or "[]"))
            if m["owner_id"]:
                people.add(m["owner_id"])
            who = (" with " + m["client_name"]) if m["client_name"] else ""
            when = start.strftime("%a %d %b %H:%M")
            if 1 < hrs <= 24:
                for uid in people:
                    created += notify(c, uid, "meeting", "Meeting %s: %s%s at %s" % (
                        "today" if start.date() == now.date() else "tomorrow", m["title"], who, when),
                                      "#/meetings/%d" % m["id"], False, "meeting:%d:%s:24h" % (m["id"], m["start"]))
            if 0 < hrs <= 1:
                for uid in people:
                    created += notify(c, uid, "meeting", "Meeting in under 1 hour: %s%s at %s" % (m["title"], who, when),
                                      "#/meetings/%d" % m["id"], True, "meeting:%d:%s:1h" % (m["id"], m["start"]))

        for p in rows(c, "SELECT * FROM posts WHERE status!='posted' AND scheduled_date IS NOT NULL"):
            d = dt.date.fromisoformat(p["scheduled_date"])
            left = (d - today).days
            if left in (0, 1) and p["status"] in ("idea", "draft"):
                created += notify(c, p["owner_id"], "social",
                                  "Social post %s is still '%s' and goes out %s - needs approval: %s" %
                                  ("today" if left == 0 else "tomorrow", p["status"], p["platform"], p["title"]),
                                  "#/social", left == 0, "post:%d:%s:appr%d" % (p["id"], p["scheduled_date"], left))
            elif left == 0 and p["status"] == "approved":
                created += notify(c, p["owner_id"], "social", "Post it today (%s): %s" % (p["platform"], p["title"]),
                                  "#/social", False, "post:%d:%s:today" % (p["id"], p["scheduled_date"]))
            elif left < 0:
                created += notify(c, p["owner_id"], "social", "Social post missed its date (%s): %s" % (fmt_d(p["scheduled_date"]), p["title"]),
                                  "#/social", False, "post:%d:%s:late:%s" % (p["id"], p["scheduled_date"], today.isoformat()))
        c.commit()

        # daily digest
        n = now_local()
        due_t = n.replace(hour=int(CONFIG["digest_hour"]), minute=int(CONFIG["digest_minute"]), second=0, microsecond=0)
        sent_key = "digest:" + today.isoformat()
        if n >= due_t and n.hour < 18 and not one(c, "SELECT 1 FROM kv WHERE k=?", (sent_key,)):
            c.execute("INSERT INTO kv(k,v) VALUES(?,?)", (sent_key, utcnow_s()))
            c.commit()
            for u in rows(c, "SELECT * FROM users WHERE active=1 AND role!='client'"):
                text = build_digest(c, u, today)
                if text and (u["notify_email"] or u["notify_whatsapp"]):
                    if u["notify_email"]:
                        send_email(c, u, "TaskUs Hub - your day, %s" % today.strftime("%a %d %b"), text)
                    if u["notify_whatsapp"] and digits(u["whatsapp"]):
                        send_whatsapp(c, u, text)
            c.commit()
    except Exception as e:
        print("Alert engine error:", e)
    finally:
        c.close()
    return created


def build_digest(c, u, today):
    if today.weekday() >= 5:
        weekend = True
    else:
        weekend = False
    t0 = today.isoformat()
    t3 = (today + dt.timedelta(days=3)).isoformat()
    over = rows(c, """SELECT i.title,i.due_date,cl.name cn FROM items i LEFT JOIN clients cl ON cl.id=i.client_id
                      WHERE i.owner_id=? AND i.status!='done' AND i.due_date<? ORDER BY i.due_date""", (u["id"], t0))
    tod = rows(c, """SELECT i.title,cl.name cn FROM items i LEFT JOIN clients cl ON cl.id=i.client_id
                     WHERE i.owner_id=? AND i.status!='done' AND i.due_date=?""", (u["id"], t0))
    soon = rows(c, """SELECT i.title,i.due_date,cl.name cn FROM items i LEFT JOIN clients cl ON cl.id=i.client_id
                      WHERE i.owner_id=? AND i.status!='done' AND i.due_date>? AND i.due_date<=? ORDER BY i.due_date""",
                (u["id"], t0, t3))
    meets = [m for m in rows(c, """SELECT m.*, cl.name cn FROM meetings m LEFT JOIN clients cl ON cl.id=m.client_id
                                   WHERE m.status='scheduled' AND substr(m.start,1,10)=? ORDER BY m.start""", (t0,))
             if u["id"] in json.loads(m["attendee_ids"] or "[]") or m["owner_id"] == u["id"]]
    posts = rows(c, "SELECT title,platform,status FROM posts WHERE owner_id=? AND scheduled_date=? AND status!='posted'", (u["id"], t0))
    if weekend and not (over or tod or meets):
        return ""
    if not (over or tod or soon or meets or posts):
        return ""
    first = u["name"].split()[0]
    L = ["Good morning %s - your TaskUs day, %s" % (first, today.strftime("%A %d %B")), ""]
    if over:
        L.append("OVERDUE (%d)" % len(over))
        L += ["- %s%s (was due %s)" % (o["title"], " - " + o["cn"] if o["cn"] else "", fmt_d(o["due_date"])) for o in over[:10]]
        L.append("")
    if tod:
        L.append("DUE TODAY (%d)" % len(tod))
        L += ["- %s%s" % (o["title"], " - " + o["cn"] if o["cn"] else "") for o in tod]
        L.append("")
    if meets:
        L.append("MEETINGS TODAY")
        L += ["- %s %s%s" % (m["start"][11:16], m["title"], " - " + m["cn"] if m["cn"] else "") for m in meets]
        L.append("")
    if posts:
        L.append("SOCIAL POSTS TODAY")
        L += ["- %s (%s, %s)" % (p["title"], p["platform"], p["status"]) for p in posts]
        L.append("")
    if soon:
        L.append("COMING UP (next 3 days)")
        L += ["- %s: %s%s" % (fmt_d(o["due_date"]), o["title"], " - " + o["cn"] if o["cn"] else "") for o in soon]
        L.append("")
    L.append("TaskUs. On the record. On time.")
    return "\n".join(L)


def engine_loop():
    time.sleep(3)
    while True:
        try:
            run_alerts()
        except Exception as e:
            print("engine:", e)
        time.sleep(60)


# ---------------------------------------------------------------- calendar feed (.ics)
def ics_escape(s):
    return (s or "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\r", "").replace("\n", "\\n")


def ics_fold(line):
    b = line.encode()
    out, first = [], True
    while len(b) > 74:
        cut = 74 if first else 73
        while cut > 0 and (b[cut] & 0xC0) == 0x80:
            cut -= 1
        out.append(b[:cut].decode())
        b = b[cut:]
        first = False
    out.append(b.decode())
    return "\r\n ".join(out)


def build_ics(c, u):
    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TaskUs Corporate Services//TaskUs Hub//EN", "CALSCALE:GREGORIAN",
         "X-WR-CALNAME:TaskUs Hub - " + ics_escape(u["name"]), "X-WR-TIMEZONE:" + CONFIG["timezone"],
         "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"]
    horizon = (today_local() - dt.timedelta(days=30)).isoformat()
    for it in rows(c, """SELECT i.*, cl.name cn FROM items i LEFT JOIN clients cl ON cl.id=i.client_id
                         WHERE i.owner_id=? AND i.status!='done' AND i.due_date>=?""", (u["id"], horizon)):
        d = dt.date.fromisoformat(it["due_date"])
        L += ["BEGIN:VEVENT", "UID:item-%d@taskus-hub" % it["id"], "DTSTAMP:" + stamp,
              "DTSTART;VALUE=DATE:" + d.strftime("%Y%m%d"), "DTEND;VALUE=DATE:" + (d + dt.timedelta(days=1)).strftime("%Y%m%d"),
              "SUMMARY:" + ics_escape(("DEADLINE: " if it["kind"] == "deadline" else "TASK: ") + it["title"] +
                                      ((" (" + it["cn"] + ")") if it["cn"] else "")),
              "DESCRIPTION:" + ics_escape(it["notes"]), "TRANSP:TRANSPARENT",
              "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Due tomorrow", "TRIGGER:-PT15H", "END:VALARM", "END:VEVENT"]
    for m in rows(c, """SELECT m.*, cl.name cn FROM meetings m LEFT JOIN clients cl ON cl.id=m.client_id
                        WHERE m.status='scheduled' AND substr(m.start,1,10)>=?""", (horizon,)):
        if not (m["owner_id"] == u["id"] or u["id"] in json.loads(m["attendee_ids"] or "[]")):
            continue
        s = dt.datetime.fromisoformat(m["start"]).replace(tzinfo=TZ())
        e = s + dt.timedelta(minutes=m["duration_min"] or 60)
        f = lambda x: x.astimezone(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        L += ["BEGIN:VEVENT", "UID:meeting-%d@taskus-hub" % m["id"], "DTSTAMP:" + stamp, "DTSTART:" + f(s), "DTEND:" + f(e),
              "SUMMARY:" + ics_escape("MEETING: " + m["title"] + ((" (" + m["cn"] + ")") if m["cn"] else "")),
              "LOCATION:" + ics_escape(m["location"]), "DESCRIPTION:" + ics_escape(m["agenda"]),
              "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Meeting in 30 minutes", "TRIGGER:-PT30M", "END:VALARM", "END:VEVENT"]
    for p in rows(c, "SELECT * FROM posts WHERE owner_id=? AND status!='posted' AND scheduled_date>=?", (u["id"], horizon)):
        d = dt.date.fromisoformat(p["scheduled_date"])
        L += ["BEGIN:VEVENT", "UID:post-%d@taskus-hub" % p["id"], "DTSTAMP:" + stamp,
              "DTSTART;VALUE=DATE:" + d.strftime("%Y%m%d"), "DTEND;VALUE=DATE:" + (d + dt.timedelta(days=1)).strftime("%Y%m%d"),
              "SUMMARY:" + ics_escape("POST (%s): %s" % (p["platform"], p["title"])), "TRANSP:TRANSPARENT", "END:VEVENT"]
    L.append("END:VCALENDAR")
    return ("\r\n".join(ics_fold(x) for x in L) + "\r\n").encode()


# ---------------------------------------------------------------- routing
ROUTES = []


def route(method, pattern, roles=("director", "staff")):
    rx = re.compile("^" + pattern + "$")

    def deco(fn):
        ROUTES.append((method, rx, fn, roles))
        return fn
    return deco


class Ctx:
    def __init__(self, c, user, body, query, handler):
        self.c, self.user, self.body, self.query, self.handler = c, user, body, query, handler


def need_director(ctx):
    if ctx.user["role"] != "director":
        raise ApiError(403, "Only directors can do this")


def valid_user_id(c, uid, allow_none=True):
    if uid in (None, ""):
        if allow_none:
            return None
        raise ApiError(400, "Owner is required")
    r = one(c, "SELECT id FROM users WHERE id=? AND active=1 AND role!='client'", (uid,))
    if not r:
        raise ApiError(400, "Unknown team member")
    return r["id"]


def valid_client_id(c, cid):
    if cid in (None, ""):
        return None
    if not one(c, "SELECT id FROM clients WHERE id=?", (cid,)):
        raise ApiError(400, "Unknown client")
    return cid


def public_user(u):
    d = {k: u[k] for k in ("id", "name", "email", "role", "title", "phone", "whatsapp", "must_change",
                           "notify_email", "notify_whatsapp", "client_id")}
    d["totp_enabled"] = int(bool(u.get("totp_enabled")))
    d["needs_2fa"] = int(needs_2fa_setup(u))
    d["two_step_required"] = int(bool(REQUIRE_2FA and u["role"] in ("director", "staff")))
    d["backup_codes_left"] = len(json.loads(u.get("backup_codes") or "[]")) if u.get("totp_enabled") else 0
    return d


def start_session(ctx, u):
    token = secrets.token_urlsafe(32)
    exp = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=14)).strftime("%Y-%m-%d %H:%M:%S")
    ctx.c.execute("DELETE FROM sessions WHERE expires < ?", (utcnow_s(),))
    ctx.c.execute("INSERT INTO sessions(token_hash,user_id,expires) VALUES(?,?,?)", (tok_hash(token), u["id"], exp))
    ctx.handler.set_cookie = token
    return {"user": public_user(u)}


def utc_in(minutes):
    return (dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=minutes)).strftime("%Y-%m-%d %H:%M:%S")


# ----- auth
@route("POST", r"/api/login", roles=None)
def r_login(ctx):
    email = EM(ctx.body, "email", True)
    pw = str(ctx.body.get("password", ""))
    ip = ctx.handler.client_address[0]
    key = ip + "|" + email
    if login_blocked(key):
        raise ApiError(429, "Too many attempts. Please wait 10 minutes and try again.")
    u = one(ctx.c, "SELECT * FROM users WHERE email=? AND active=1", (email,))
    if not u or not check_pw(pw, u["pw_hash"], u["pw_salt"]):
        login_fail(key)
        raise ApiError(401, "Email or password is not correct")
    if u.get("totp_enabled"):
        # Password is right; now ask for the code from the authenticator app (or a backup code).
        ch = secrets.token_urlsafe(32)
        ctx.c.execute("DELETE FROM login_challenges WHERE expires < ? OR user_id=?", (utcnow_s(), u["id"]))
        ctx.c.execute("INSERT INTO login_challenges(token_hash,user_id,expires) VALUES(?,?,?)", (tok_hash(ch), u["id"], utc_in(5)))
        return {"two_step": True, "challenge": ch}
    login_ok(key)
    return start_session(ctx, u)


@route("POST", r"/api/login/verify", roles=None)
def r_login_verify(ctx):
    ch = str(ctx.body.get("challenge", ""))
    code = str(ctx.body.get("code", "")).strip()
    row = one(ctx.c, "SELECT * FROM login_challenges WHERE token_hash=?", (tok_hash(ch),)) if ch else None
    if not row or row["expires"] < utcnow_s():
        raise ApiError(401, "Your login has timed out. Please log in again.")
    u = one(ctx.c, "SELECT * FROM users WHERE id=? AND active=1", (row["user_id"],))
    if not u or not u.get("totp_enabled"):
        raise ApiError(401, "Your login has timed out. Please log in again.")
    key = ctx.handler.client_address[0] + "|" + u["email"]
    if login_blocked(key) or row["attempts"] >= 5:
        ctx.c.execute("DELETE FROM login_challenges WHERE token_hash=?", (row["token_hash"],))
        ctx.c.commit()
        raise ApiError(429, "Too many attempts. Please wait 10 minutes and try again.")
    step = totp_match(u["totp_secret"], code, u["totp_last"])
    if step:
        ctx.c.execute("UPDATE users SET totp_last=? WHERE id=?", (step, u["id"]))
    elif not use_backup_code(ctx.c, u, code):
        ctx.c.execute("UPDATE login_challenges SET attempts=attempts+1 WHERE token_hash=?", (row["token_hash"],))
        ctx.c.commit()
        login_fail(key)
        raise ApiError(401, "That code is not correct. Check the newest code in your authenticator app.")
    else:
        log_act(ctx.c, u["id"], "Logged in with a backup code")
    ctx.c.execute("DELETE FROM login_challenges WHERE token_hash=?", (row["token_hash"],))
    login_ok(key)
    return start_session(ctx, one(ctx.c, "SELECT * FROM users WHERE id=?", (u["id"],)))


# ----- forgot password: emailed one-time link
def _reset_base_url():
    return PUBLIC_URL or lan_urls()[0]


def _send_reset_email(uid, link):
    c = db()
    try:
        u = one(c, "SELECT * FROM users WHERE id=?", (uid,))
        body = ("Hello %s,\n\nSomeone (hopefully you) asked to reset your TaskUs Hub password.\n\n"
                "Open this link within %d minutes to choose a new password:\n%s\n\n"
                "The link works once. If you did not ask for this, ignore this email - your password stays the same.\n\nTaskUs Hub"
                % (u["name"].split(" ")[0], RESET_MINUTES, link))
        send_email(c, u, "Reset your TaskUs Hub password", body,
                   log_body="Password reset link sent (the link itself is not stored here).")
        c.commit()
    except Exception as e:
        print("Reset email error:", repr(e))
    finally:
        c.close()


@route("POST", r"/api/password/forgot", roles=None)
def r_pw_forgot(ctx):
    email = EM(ctx.body, "email", True)
    ip = ctx.handler.client_address[0]
    for key in ("forgot|" + ip, "forgot|" + email):
        if login_blocked(key):
            raise ApiError(429, "Too many requests. Please wait 10 minutes and try again.")
        login_fail(key)  # counts requests: at most 5 per 10 minutes
    u = one(ctx.c, "SELECT * FROM users WHERE email=? AND active=1", (email,))
    if u:
        token = secrets.token_urlsafe(32)
        ctx.c.execute("DELETE FROM pw_resets WHERE user_id=? OR expires < ?", (u["id"], utcnow_s()))
        ctx.c.execute("INSERT INTO pw_resets(token_hash,user_id,expires,created) VALUES(?,?,?,?)",
                      (tok_hash(token), u["id"], utc_in(RESET_MINUTES), utcnow_s()))
        log_act(ctx.c, u["id"], "Asked for a password reset link")
        ctx.c.commit()
        link = "%s/#/reset/%s" % (_reset_base_url(), token)
        threading.Thread(target=_send_reset_email, args=(u["id"], link), daemon=True).start()
    # Same answer whether or not the email has a login, so nobody can test which emails exist.
    return {"ok": True}


@route("POST", r"/api/password/reset", roles=None)
def r_pw_reset(ctx):
    token = str(ctx.body.get("token", ""))
    new = str(ctx.body.get("new", ""))
    row = one(ctx.c, "SELECT * FROM pw_resets WHERE token_hash=?", (tok_hash(token),)) if token else None
    if not row or row["used"] or row["expires"] < utcnow_s():
        raise ApiError(400, "This reset link has expired or was already used. Please ask for a new one.")
    u = one(ctx.c, "SELECT * FROM users WHERE id=? AND active=1", (row["user_id"],))
    if not u:
        raise ApiError(400, "This reset link has expired or was already used. Please ask for a new one.")
    if len(new) < 10:
        raise ApiError(400, "New password must be at least 10 characters")
    h, s = hash_pw(new)
    ctx.c.execute("UPDATE users SET pw_hash=?, pw_salt=?, must_change=0 WHERE id=?", (h, s, u["id"]))
    ctx.c.execute("UPDATE pw_resets SET used=1 WHERE user_id=?", (u["id"],))
    ctx.c.execute("DELETE FROM sessions WHERE user_id=?", (u["id"],))
    ctx.c.execute("DELETE FROM login_challenges WHERE user_id=?", (u["id"],))
    log_act(ctx.c, u["id"], "Reset password with an emailed link")
    return {"ok": True, "email": u["email"]}


# ----- two-step verification set-up
ANY_ROLE = ("director", "staff", "client")


@route("POST", r"/api/2fa/setup", roles=ANY_ROLE)
def r_2fa_setup(ctx):
    secret = totp_new_secret()
    ctx.c.execute("UPDATE users SET totp_pending=? WHERE id=?", (secret, ctx.user["id"]))
    label = urllib.parse.quote("TaskUs Hub:" + ctx.user["email"])
    uri = "otpauth://totp/%s?secret=%s&issuer=%s&digits=6&period=30" % (label, secret, urllib.parse.quote("TaskUs Hub"))
    qr = ""
    if segno:
        try:
            qr = segno.make(uri, error="m").svg_data_uri(scale=5, border=2)
        except Exception:
            qr = ""
    return {"secret": " ".join(secret[i:i + 4] for i in range(0, len(secret), 4)), "uri": uri, "qr": qr}


@route("POST", r"/api/2fa/enable", roles=ANY_ROLE)
def r_2fa_enable(ctx):
    u = ctx.user
    if u.get("totp_enabled") and not check_pw(str(ctx.body.get("password", "")), u["pw_hash"], u["pw_salt"]):
        raise ApiError(400, "Your password is not correct")
    if not u.get("totp_pending"):
        raise ApiError(400, "Please start the set-up again")
    step = totp_match(u["totp_pending"], ctx.body.get("code", ""))
    if not step:
        raise ApiError(400, "That code is not correct. Type the 6-digit code your authenticator app shows now.")
    plain, hashed = new_backup_codes()
    ctx.c.execute("""UPDATE users SET totp_secret=?, totp_pending='', totp_enabled=1, totp_last=?, backup_codes=? WHERE id=?""",
                  (u["totp_pending"], step, json.dumps(hashed), u["id"]))
    keep = tok_hash(ctx.handler.get_cookie() or "")
    ctx.c.execute("DELETE FROM sessions WHERE user_id=? AND token_hash!=?", (u["id"], keep))
    log_act(ctx.c, u["id"], "Turned on two-step verification")
    return {"ok": True, "backup_codes": plain}


@route("POST", r"/api/2fa/backup-codes", roles=ANY_ROLE)
def r_2fa_codes(ctx):
    u = ctx.user
    if not u.get("totp_enabled"):
        raise ApiError(400, "Two-step verification is not on")
    if not check_pw(str(ctx.body.get("password", "")), u["pw_hash"], u["pw_salt"]):
        raise ApiError(400, "Your password is not correct")
    plain, hashed = new_backup_codes()
    ctx.c.execute("UPDATE users SET backup_codes=? WHERE id=?", (json.dumps(hashed), u["id"]))
    log_act(ctx.c, u["id"], "Made new backup codes")
    return {"backup_codes": plain}


@route("POST", r"/api/2fa/disable", roles=ANY_ROLE)
def r_2fa_disable(ctx):
    u = ctx.user
    if REQUIRE_2FA and u["role"] in ("director", "staff"):
        raise ApiError(400, "Two-step verification is required for the TaskUs team. Use 'Move to a new phone' instead.")
    if not check_pw(str(ctx.body.get("password", "")), u["pw_hash"], u["pw_salt"]):
        raise ApiError(400, "Your password is not correct")
    ctx.c.execute("UPDATE users SET totp_secret='', totp_pending='', totp_enabled=0, totp_last=0, backup_codes='[]' WHERE id=?", (u["id"],))
    log_act(ctx.c, u["id"], "Turned off two-step verification")
    return {"ok": True}


@route("POST", r"/api/logout", roles=None)
def r_logout(ctx):
    ck = ctx.handler.get_cookie()
    if ck:
        ctx.c.execute("DELETE FROM sessions WHERE token_hash=?", (tok_hash(ck),))
    ctx.handler.clear_cookie = True
    return {"ok": True}


@route("GET", r"/api/me", roles=("director", "staff", "client"))
def r_me(ctx):
    u = dict(public_user(ctx.user))
    if ctx.user["role"] != "client":
        u["cal_path"] = "/cal/%s.ics" % ctx.user["cal_token"]
        u["unread"] = one(ctx.c, "SELECT COUNT(*) n FROM notifications WHERE user_id=? AND read=0", (ctx.user["id"],))["n"]
    else:
        cl = one(ctx.c, "SELECT name FROM clients WHERE id=?", (ctx.user["client_id"],))
        u["client_name"] = cl["name"] if cl else ""
    u["lan_urls"] = lan_urls()
    return u


@route("POST", r"/api/password", roles=("director", "staff", "client"))
def r_password(ctx):
    old, new = str(ctx.body.get("old", "")), str(ctx.body.get("new", ""))
    if not check_pw(old, ctx.user["pw_hash"], ctx.user["pw_salt"]):
        raise ApiError(400, "Your current password is not correct")
    if len(new) < 10:
        raise ApiError(400, "New password must be at least 10 characters")
    if new == old:
        raise ApiError(400, "Please choose a different password")
    h, s = hash_pw(new)
    ctx.c.execute("UPDATE users SET pw_hash=?, pw_salt=?, must_change=0 WHERE id=?", (h, s, ctx.user["id"]))
    keep = tok_hash(ctx.handler.get_cookie() or "")
    ctx.c.execute("DELETE FROM sessions WHERE user_id=? AND token_hash!=?", (ctx.user["id"], keep))
    return {"ok": True}


@route("PUT", r"/api/me/prefs")
def r_prefs(ctx):
    b = ctx.body
    name = S(b, "name", 80, True)
    ctx.c.execute("UPDATE users SET name=?, phone=?, whatsapp=?, notify_email=?, notify_whatsapp=? WHERE id=?",
                  (name, S(b, "phone", 40), S(b, "whatsapp", 40), B(b, "notify_email", 1), B(b, "notify_whatsapp", 0), ctx.user["id"]))
    return {"ok": True}


@route("POST", r"/api/me/calendar-token")
def r_cal_token(ctx):
    t = secrets.token_urlsafe(24)
    ctx.c.execute("UPDATE users SET cal_token=? WHERE id=?", (t, ctx.user["id"]))
    return {"cal_path": "/cal/%s.ics" % t}


# ----- meta
@route("GET", r"/api/meta")
def r_meta(ctx):
    return {"services": SERVICES, "client_types": CLIENT_TYPES, "client_status": CLIENT_STATUS,
            "users": rows(ctx.c, "SELECT id,name,role,title FROM users WHERE active=1 AND role!='client' ORDER BY name"),
            "clients": rows(ctx.c, "SELECT id,name,status FROM clients WHERE status!='archived' ORDER BY name"),
            "today": today_local().isoformat(), "timezone": CONFIG["timezone"]}


# ----- clients
def client_fields(ctx, existing=None):
    b = ctx.body
    services = b.get("services", [])
    if not isinstance(services, list) or any(s not in SERVICES for s in services):
        raise ApiError(400, "Invalid service selection")
    return {
        "name": S(b, "name", 120, True), "type": E(b, "type", CLIENT_TYPES, "SME"),
        "status": E(b, "status", CLIENT_STATUS, "active"), "industry": S(b, "industry", 80),
        "email": EM(b, "email"), "phone": S(b, "phone", 40), "address": S(b, "address", 200),
        "notes": S(b, "notes", 4000), "owner_id": valid_user_id(ctx.c, I(b, "owner_id")),
    }, list(dict.fromkeys(services))


@route("GET", r"/api/clients")
def r_clients(ctx):
    q = (ctx.query.get("q") or [""])[0].strip().lower()
    st = (ctx.query.get("status") or [""])[0]
    out = rows(ctx.c, """SELECT c.*, u.name AS owner_name,
        (SELECT COUNT(*) FROM items i WHERE i.client_id=c.id AND i.status!='done') AS open_items,
        (SELECT COUNT(*) FROM items i WHERE i.client_id=c.id AND i.status!='done' AND i.due_date<?) AS overdue_items,
        (SELECT MIN(i.due_date) FROM items i WHERE i.client_id=c.id AND i.status!='done') AS next_due
        FROM clients c LEFT JOIN users u ON u.id=c.owner_id ORDER BY c.name COLLATE NOCASE""", (today_local().isoformat(),))
    svc = {}
    for r in ctx.c.execute("SELECT client_id, service FROM client_services"):
        svc.setdefault(r["client_id"], []).append(r["service"])
    res = []
    for c in out:
        c["services"] = svc.get(c["id"], [])
        if st and c["status"] != st:
            continue
        if not st and c["status"] == "archived":
            continue
        if q and q not in (c["name"] + " " + c["industry"] + " " + c["email"]).lower():
            continue
        res.append(c)
    return res


@route("POST", r"/api/clients")
def r_client_new(ctx):
    f, services = client_fields(ctx)
    cur = ctx.c.execute("""INSERT INTO clients(name,type,status,industry,email,phone,address,notes,owner_id,created)
                           VALUES(:name,:type,:status,:industry,:email,:phone,:address,:notes,:owner_id,:created)""",
                        dict(f, created=utcnow_s()))
    cid = cur.lastrowid
    for s in services:
        ctx.c.execute("INSERT INTO client_services VALUES(?,?)", (cid, s))
    log_act(ctx.c, ctx.user["id"], "Added client: " + f["name"])
    return {"id": cid}


@route("GET", r"/api/clients/(?P<id>\d+)")
def r_client(ctx, id):
    c = one(ctx.c, "SELECT c.*, u.name owner_name FROM clients c LEFT JOIN users u ON u.id=c.owner_id WHERE c.id=?", (id,))
    if not c:
        raise ApiError(404, "Client not found")
    c["services"] = [r["service"] for r in ctx.c.execute("SELECT service FROM client_services WHERE client_id=? ORDER BY service", (id,))]
    c["contacts"] = rows(ctx.c, "SELECT * FROM contacts WHERE client_id=? ORDER BY is_primary DESC, name", (id,))
    c["items"] = rows(ctx.c, """SELECT i.*, u.name owner_name FROM items i LEFT JOIN users u ON u.id=i.owner_id
                                WHERE i.client_id=? ORDER BY (i.status='done'), i.due_date LIMIT 200""", (id,))
    c["meetings"] = rows(ctx.c, "SELECT * FROM meetings WHERE client_id=? ORDER BY start DESC LIMIT 50", (id,))
    if ctx.user["role"] == "director":
        c["portal_users"] = rows(ctx.c, "SELECT id,name,email,active FROM users WHERE client_id=? AND role='client'", (id,))
    return c


@route("PUT", r"/api/clients/(?P<id>\d+)")
def r_client_edit(ctx, id):
    if not one(ctx.c, "SELECT id FROM clients WHERE id=?", (id,)):
        raise ApiError(404, "Client not found")
    f, services = client_fields(ctx)
    ctx.c.execute("""UPDATE clients SET name=:name,type=:type,status=:status,industry=:industry,email=:email,phone=:phone,
                     address=:address,notes=:notes,owner_id=:owner_id WHERE id=:id""", dict(f, id=id))
    ctx.c.execute("DELETE FROM client_services WHERE client_id=?", (id,))
    for s in services:
        ctx.c.execute("INSERT INTO client_services VALUES(?,?)", (id, s))
    log_act(ctx.c, ctx.user["id"], "Updated client: " + f["name"])
    return {"ok": True}


@route("POST", r"/api/clients/(?P<id>\d+)/contacts")
def r_contact_new(ctx, id):
    if not one(ctx.c, "SELECT id FROM clients WHERE id=?", (id,)):
        raise ApiError(404, "Client not found")
    b = ctx.body
    prim = B(b, "is_primary")
    if prim:
        ctx.c.execute("UPDATE contacts SET is_primary=0 WHERE client_id=?", (id,))
    cur = ctx.c.execute("INSERT INTO contacts(client_id,name,role,email,phone,is_primary) VALUES(?,?,?,?,?,?)",
                        (id, S(b, "name", 100, True), S(b, "role", 80), EM(b, "email"), S(b, "phone", 40), prim))
    return {"id": cur.lastrowid}


@route("PUT", r"/api/contacts/(?P<id>\d+)")
def r_contact_edit(ctx, id):
    ct = one(ctx.c, "SELECT * FROM contacts WHERE id=?", (id,))
    if not ct:
        raise ApiError(404, "Contact not found")
    b = ctx.body
    prim = B(b, "is_primary")
    if prim:
        ctx.c.execute("UPDATE contacts SET is_primary=0 WHERE client_id=?", (ct["client_id"],))
    ctx.c.execute("UPDATE contacts SET name=?,role=?,email=?,phone=?,is_primary=? WHERE id=?",
                  (S(b, "name", 100, True), S(b, "role", 80), EM(b, "email"), S(b, "phone", 40), prim, id))
    return {"ok": True}


@route("DELETE", r"/api/contacts/(?P<id>\d+)")
def r_contact_del(ctx, id):
    ctx.c.execute("DELETE FROM contacts WHERE id=?", (id,))
    return {"ok": True}


@route("POST", r"/api/clients/(?P<id>\d+)/portal-user")
def r_portal_user(ctx, id):
    need_director(ctx)
    cl = one(ctx.c, "SELECT * FROM clients WHERE id=?", (id,))
    if not cl:
        raise ApiError(404, "Client not found")
    name, email = S(ctx.body, "name", 80, True), EM(ctx.body, "email", True)
    if one(ctx.c, "SELECT id FROM users WHERE email=?", (email,)):
        raise ApiError(400, "That email already has a login")
    pw = temp_password()
    h, s = hash_pw(pw)
    ctx.c.execute("""INSERT INTO users(name,email,role,pw_hash,pw_salt,must_change,client_id,created)
                     VALUES(?,?,?,?,?,1,?,?)""", (name, email, "client", h, s, id, utcnow_s()))
    log_act(ctx.c, ctx.user["id"], "Created client login for %s (%s)" % (cl["name"], email))
    return {"email": email, "temp_password": pw}


# ----- items
def item_fields(ctx):
    b = ctx.body
    kind = E(b, "kind", ITEM_KINDS, "deadline")
    rec = E(b, "recurrence", RECURRENCE, "none")
    due = D(b, "due_date", True)
    svc = S(b, "service", 60)
    if svc and svc not in SERVICES:
        raise ApiError(400, "Invalid service")
    return {"title": S(b, "title", 160, True), "kind": kind, "service": svc, "due_date": due,
            "status": E(b, "status", ITEM_STATUS, "open"), "priority": E(b, "priority", PRIORITIES, "normal"),
            "owner_id": valid_user_id(ctx.c, I(b, "owner_id")), "client_id": valid_client_id(ctx.c, I(b, "client_id")),
            "recurrence": rec, "notes": S(b, "notes", 4000), "shared": B(b, "shared")}


ITEM_SQL = """SELECT i.*, c.name AS client_name, u.name AS owner_name FROM items i
              LEFT JOIN clients c ON c.id=i.client_id LEFT JOIN users u ON u.id=i.owner_id"""


@route("GET", r"/api/items")
def r_items(ctx):
    q = ctx.query
    where, args = [], []
    g = lambda k: (q.get(k) or [""])[0]
    if g("owner"):
        where.append("i.owner_id=?"); args.append(int(g("owner")) if g("owner").isdigit() else -1)
    if g("client"):
        where.append("i.client_id=?"); args.append(int(g("client")) if g("client").isdigit() else -1)
    if g("kind") in ITEM_KINDS:
        where.append("i.kind=?"); args.append(g("kind"))
    if g("service") in SERVICES:
        where.append("i.service=?"); args.append(g("service"))
    st = g("status")
    if st == "active":
        where.append("i.status!='done'")
    elif st in ITEM_STATUS:
        where.append("i.status=?"); args.append(st)
    if g("from") and DATE_RE.match(g("from")):
        where.append("i.due_date>=?"); args.append(g("from"))
    if g("to") and DATE_RE.match(g("to")):
        where.append("i.due_date<=?"); args.append(g("to"))
    sql = ITEM_SQL + (" WHERE " + " AND ".join(where) if where else "") + " ORDER BY (i.status='done'), i.due_date, i.id LIMIT 1000"
    return rows(ctx.c, sql, args)


@route("GET", r"/api/items/(?P<id>\d+)")
def r_item(ctx, id):
    it = one(ctx.c, ITEM_SQL + " WHERE i.id=?", (id,))
    if not it:
        raise ApiError(404, "Not found")
    return it


@route("POST", r"/api/items")
def r_item_new(ctx):
    f = item_fields(ctx)
    anchor = dt.date.fromisoformat(f["due_date"]).day
    cur = ctx.c.execute("""INSERT INTO items(client_id,title,kind,service,due_date,status,priority,owner_id,recurrence,anchor_day,
                           notes,shared,source,created,created_by)
                           VALUES(:client_id,:title,:kind,:service,:due_date,:status,:priority,:owner_id,:recurrence,:anchor,
                           :notes,:shared,'manual',:created,:by)""",
                        dict(f, anchor=anchor, created=utcnow_s(), by=ctx.user["id"]))
    if f["owner_id"] and f["owner_id"] != ctx.user["id"]:
        notify(ctx.c, f["owner_id"], "assigned", "%s assigned you: %s (due %s)" % (ctx.user["name"], f["title"], fmt_d(f["due_date"])),
               "#/deadlines/%d" % cur.lastrowid)
    log_act(ctx.c, ctx.user["id"], "Added %s: %s" % (f["kind"], f["title"]))
    return {"id": cur.lastrowid}


@route("PUT", r"/api/items/(?P<id>\d+)")
def r_item_edit(ctx, id):
    old = one(ctx.c, "SELECT * FROM items WHERE id=?", (id,))
    if not old:
        raise ApiError(404, "Not found")
    f = item_fields(ctx)
    anchor = dt.date.fromisoformat(f["due_date"]).day if f["due_date"] != old["due_date"] else old["anchor_day"]
    done_at = old["completed_at"]
    if f["status"] == "done" and old["status"] != "done":
        return complete(ctx, id, f)
    if f["status"] != "done":
        done_at = None
    ctx.c.execute("""UPDATE items SET client_id=:client_id,title=:title,kind=:kind,service=:service,due_date=:due_date,
                     status=:status,priority=:priority,owner_id=:owner_id,recurrence=:recurrence,anchor_day=:anchor,
                     notes=:notes,shared=:shared,completed_at=:done WHERE id=:id""",
                  dict(f, anchor=anchor, done=done_at, id=id))
    if f["owner_id"] and f["owner_id"] != old["owner_id"] and f["owner_id"] != ctx.user["id"]:
        notify(ctx.c, f["owner_id"], "assigned", "%s assigned you: %s (due %s)" % (ctx.user["name"], f["title"], fmt_d(f["due_date"])),
               "#/deadlines/%d" % id)
    log_act(ctx.c, ctx.user["id"], "Updated %s: %s" % (f["kind"], f["title"]))
    return {"ok": True}


def complete(ctx, id, fields=None):
    it = one(ctx.c, "SELECT * FROM items WHERE id=?", (id,))
    if not it:
        raise ApiError(404, "Not found")
    if it["status"] == "done":
        return {"ok": True, "next_id": None}
    if fields:
        anchor = dt.date.fromisoformat(fields["due_date"]).day if fields["due_date"] != it["due_date"] else it["anchor_day"]
        ctx.c.execute("""UPDATE items SET client_id=:client_id,title=:title,kind=:kind,service=:service,due_date=:due_date,
                         priority=:priority,owner_id=:owner_id,recurrence=:recurrence,notes=:notes,shared=:shared,
                         anchor_day=:anchor WHERE id=:id""",
                      dict(fields, id=id, anchor=anchor))
        it = one(ctx.c, "SELECT * FROM items WHERE id=?", (id,))
    ctx.c.execute("UPDATE items SET status='done', completed_at=? WHERE id=?", (utcnow_s(), id))
    next_id, next_date = None, None
    if it["recurrence"] != "none":
        nd = next_due(dt.date.fromisoformat(it["due_date"]), it["recurrence"], it["anchor_day"])
        if nd:
            next_date = nd.isoformat()
            cur = ctx.c.execute("""INSERT INTO items(client_id,title,kind,service,due_date,status,priority,owner_id,recurrence,
                                   anchor_day,notes,shared,source,created,created_by)
                                   VALUES(?,?,?,?,?,'open',?,?,?,?,?,?,'recurring',?,?)""",
                                (it["client_id"], it["title"], it["kind"], it["service"], next_date, it["priority"], it["owner_id"],
                                 it["recurrence"], it["anchor_day"], it["notes"], it["shared"], utcnow_s(), ctx.user["id"]))
            next_id = cur.lastrowid
    log_act(ctx.c, ctx.user["id"], "Completed %s: %s" % (it["kind"], it["title"]))
    return {"ok": True, "next_id": next_id, "next_date": next_date}


@route("POST", r"/api/items/(?P<id>\d+)/complete")
def r_item_complete(ctx, id):
    return complete(ctx, id)


@route("DELETE", r"/api/items/(?P<id>\d+)")
def r_item_del(ctx, id):
    it = one(ctx.c, "SELECT title FROM items WHERE id=?", (id,))
    if not it:
        raise ApiError(404, "Not found")
    ctx.c.execute("DELETE FROM items WHERE id=?", (id,))
    log_act(ctx.c, ctx.user["id"], "Deleted item: " + it["title"])
    return {"ok": True}


# ----- meetings
def meeting_fields(ctx):
    b = ctx.body
    ids = b.get("attendee_ids", [])
    if not isinstance(ids, list):
        raise ApiError(400, "Invalid attendees")
    clean = []
    for x in ids:
        try:
            clean.append(valid_user_id(ctx.c, int(x), False))
        except (TypeError, ValueError):
            raise ApiError(400, "Invalid attendee")
    dur = I(b, "duration_min", 60)
    if dur < 5 or dur > 1440:
        raise ApiError(400, "Duration must be between 5 and 1440 minutes")
    return {"title": S(b, "title", 160, True), "start": DT(b, "start", True), "duration_min": dur,
            "location": S(b, "location", 160), "attendee_ids": json.dumps(sorted(set(clean))),
            "external_attendees": S(b, "external_attendees", 300), "agenda": S(b, "agenda", 3000),
            "notes": S(b, "notes", 8000), "owner_id": valid_user_id(ctx.c, I(b, "owner_id")),
            "client_id": valid_client_id(ctx.c, I(b, "client_id")), "shared": B(b, "shared"),
            "status": E(b, "status", MEETING_STATUS, "scheduled")}


MEET_SQL = """SELECT m.*, c.name AS client_name, u.name AS owner_name FROM meetings m
              LEFT JOIN clients c ON c.id=m.client_id LEFT JOIN users u ON u.id=m.owner_id"""


def meeting_out(c, m):
    m["attendee_ids"] = json.loads(m["attendee_ids"] or "[]")
    m["followups"] = rows(c, """SELECT i.id,i.title,i.due_date,i.status,u.name owner_name FROM items i
                                LEFT JOIN users u ON u.id=i.owner_id WHERE i.meeting_id=? ORDER BY i.due_date""", (m["id"],))
    return m


@route("GET", r"/api/meetings")
def r_meetings(ctx):
    g = lambda k: (ctx.query.get(k) or [""])[0]
    where, args = [], []
    if g("client") and g("client").isdigit():
        where.append("m.client_id=?"); args.append(int(g("client")))
    if g("when") == "upcoming":
        where.append("substr(m.start,1,10)>=?"); args.append(today_local().isoformat())
    elif g("when") == "past":
        where.append("substr(m.start,1,10)<?"); args.append(today_local().isoformat())
    order = "m.start DESC" if g("when") == "past" else "m.start"
    res = rows(ctx.c, MEET_SQL + (" WHERE " + " AND ".join(where) if where else "") + " ORDER BY " + order + " LIMIT 500", args)
    for m in res:
        m["attendee_ids"] = json.loads(m["attendee_ids"] or "[]")
    return res


@route("GET", r"/api/meetings/(?P<id>\d+)")
def r_meeting(ctx, id):
    m = one(ctx.c, MEET_SQL + " WHERE m.id=?", (id,))
    if not m:
        raise ApiError(404, "Meeting not found")
    return meeting_out(ctx.c, m)


@route("POST", r"/api/meetings")
def r_meeting_new(ctx):
    f = meeting_fields(ctx)
    cur = ctx.c.execute("""INSERT INTO meetings(client_id,title,start,duration_min,location,attendee_ids,external_attendees,
                           agenda,notes,owner_id,shared,status,created)
                           VALUES(:client_id,:title,:start,:duration_min,:location,:attendee_ids,:external_attendees,
                           :agenda,:notes,:owner_id,:shared,:status,:created)""", dict(f, created=utcnow_s()))
    for uid in set(json.loads(f["attendee_ids"])) | ({f["owner_id"]} if f["owner_id"] else set()):
        if uid != ctx.user["id"]:
            notify(ctx.c, uid, "meeting", "%s added you to a meeting: %s on %s" % (
                ctx.user["name"], f["title"], dt.datetime.fromisoformat(f["start"]).strftime("%a %d %b %H:%M")),
                "#/meetings/%d" % cur.lastrowid)
    log_act(ctx.c, ctx.user["id"], "Scheduled meeting: " + f["title"])
    return {"id": cur.lastrowid}


@route("PUT", r"/api/meetings/(?P<id>\d+)")
def r_meeting_edit(ctx, id):
    if not one(ctx.c, "SELECT id FROM meetings WHERE id=?", (id,)):
        raise ApiError(404, "Meeting not found")
    f = meeting_fields(ctx)
    ctx.c.execute("""UPDATE meetings SET client_id=:client_id,title=:title,start=:start,duration_min=:duration_min,
                     location=:location,attendee_ids=:attendee_ids,external_attendees=:external_attendees,agenda=:agenda,
                     notes=:notes,owner_id=:owner_id,shared=:shared,status=:status WHERE id=:id""", dict(f, id=id))
    log_act(ctx.c, ctx.user["id"], "Updated meeting: " + f["title"])
    return {"ok": True}


@route("DELETE", r"/api/meetings/(?P<id>\d+)")
def r_meeting_del(ctx, id):
    m = one(ctx.c, "SELECT title FROM meetings WHERE id=?", (id,))
    if not m:
        raise ApiError(404, "Meeting not found")
    ctx.c.execute("DELETE FROM meetings WHERE id=?", (id,))
    ctx.c.execute("UPDATE items SET meeting_id=NULL WHERE meeting_id=?", (id,))
    log_act(ctx.c, ctx.user["id"], "Deleted meeting: " + m["title"])
    return {"ok": True}


@route("POST", r"/api/meetings/(?P<id>\d+)/followups")
def r_followup(ctx, id):
    m = one(ctx.c, "SELECT * FROM meetings WHERE id=?", (id,))
    if not m:
        raise ApiError(404, "Meeting not found")
    b = ctx.body
    title = S(b, "title", 160, True)
    due = D(b, "due_date", True)
    owner = valid_user_id(ctx.c, I(b, "owner_id")) or ctx.user["id"]
    cur = ctx.c.execute("""INSERT INTO items(client_id,title,kind,due_date,owner_id,anchor_day,meeting_id,source,created,created_by,shared)
                           VALUES(?,?,'task',?,?,?,?,'meeting',?,?,0)""",
                        (m["client_id"], title, due, owner, dt.date.fromisoformat(due).day, id, utcnow_s(), ctx.user["id"]))
    if owner != ctx.user["id"]:
        notify(ctx.c, owner, "assigned", "%s gave you a follow-up from '%s': %s (due %s)" % (
            ctx.user["name"], m["title"], title, fmt_d(due)), "#/deadlines/%d" % cur.lastrowid)
    return {"id": cur.lastrowid}


# ----- social posts
def post_fields(ctx):
    b = ctx.body
    return {"title": S(b, "title", 160, True), "platform": E(b, "platform", PLATFORMS, "Both"),
            "language": E(b, "language", LANGS, "Both"), "caption_en": S(b, "caption_en", 2200),
            "caption_nl": S(b, "caption_nl", 2200), "scheduled_date": D(b, "scheduled_date"),
            "status": E(b, "status", POST_STATUS, "idea"), "owner_id": valid_user_id(ctx.c, I(b, "owner_id")),
            "notes": S(b, "notes", 1000)}


@route("GET", r"/api/social")
def r_posts(ctx):
    return rows(ctx.c, """SELECT p.*, u.name owner_name FROM posts p LEFT JOIN users u ON u.id=p.owner_id
                          ORDER BY (p.scheduled_date IS NULL), p.scheduled_date, p.id LIMIT 1000""")


@route("POST", r"/api/social")
def r_post_new(ctx):
    f = post_fields(ctx)
    cur = ctx.c.execute("""INSERT INTO posts(title,platform,language,caption_en,caption_nl,scheduled_date,status,owner_id,notes,created)
                           VALUES(:title,:platform,:language,:caption_en,:caption_nl,:scheduled_date,:status,:owner_id,:notes,:created)""",
                        dict(f, created=utcnow_s()))
    return {"id": cur.lastrowid}


@route("PUT", r"/api/social/(?P<id>\d+)")
def r_post_edit(ctx, id):
    if not one(ctx.c, "SELECT id FROM posts WHERE id=?", (id,)):
        raise ApiError(404, "Post not found")
    f = post_fields(ctx)
    ctx.c.execute("""UPDATE posts SET title=:title,platform=:platform,language=:language,caption_en=:caption_en,
                     caption_nl=:caption_nl,scheduled_date=:scheduled_date,status=:status,owner_id=:owner_id,notes=:notes
                     WHERE id=:id""", dict(f, id=id))
    return {"ok": True}


@route("DELETE", r"/api/social/(?P<id>\d+)")
def r_post_del(ctx, id):
    ctx.c.execute("DELETE FROM posts WHERE id=?", (id,))
    return {"ok": True}


# ----- dashboard
@route("GET", r"/api/dashboard")
def r_dashboard(ctx):
    c = ctx.c
    t = today_local()
    t0, t7 = t.isoformat(), (t + dt.timedelta(days=7)).isoformat()
    mine = (ctx.query.get("mine") or [""])[0] == "1"
    ow = " AND i.owner_id=%d" % ctx.user["id"] if mine else ""
    overdue = rows(c, ITEM_SQL + " WHERE i.status!='done' AND i.due_date<?" + ow + " ORDER BY i.due_date LIMIT 50", (t0,))
    soon = rows(c, ITEM_SQL + " WHERE i.status!='done' AND i.due_date>=? AND i.due_date<=?" + ow + " ORDER BY i.due_date, i.priority DESC LIMIT 50", (t0, t7))
    meets = []
    for m in rows(c, MEET_SQL + " WHERE m.status='scheduled' AND substr(m.start,1,10)>=? AND substr(m.start,1,10)<=? ORDER BY m.start", (t0, t7)):
        m["attendee_ids"] = json.loads(m["attendee_ids"] or "[]")
        if not mine or ctx.user["id"] in m["attendee_ids"] or m["owner_id"] == ctx.user["id"]:
            meets.append(m)
    pw = " AND p.owner_id=%d" % ctx.user["id"] if mine else ""
    posts = rows(c, """SELECT p.*, u.name owner_name FROM posts p LEFT JOIN users u ON u.id=p.owner_id
                       WHERE p.status!='posted' AND p.scheduled_date<=? """ + pw + " ORDER BY p.scheduled_date LIMIT 30", (t7,))
    workload = rows(c, """SELECT u.id, u.name,
        (SELECT COUNT(*) FROM items i WHERE i.owner_id=u.id AND i.status!='done') AS open_items,
        (SELECT COUNT(*) FROM items i WHERE i.owner_id=u.id AND i.status!='done' AND i.due_date<?) AS overdue,
        (SELECT COUNT(*) FROM items i WHERE i.owner_id=u.id AND i.status!='done' AND i.due_date>=? AND i.due_date<=?) AS this_week
        FROM users u WHERE u.active=1 AND u.role!='client' ORDER BY u.name""", (t0, t0, t7))
    stats = {"clients_active": one(c, "SELECT COUNT(*) n FROM clients WHERE status='active'")["n"],
             "prospects": one(c, "SELECT COUNT(*) n FROM clients WHERE status='prospect'")["n"],
             "open_items": one(c, "SELECT COUNT(*) n FROM items i WHERE i.status!='done'" + ow)["n"],
             "done_30d": one(c, "SELECT COUNT(*) n FROM items WHERE status='done' AND completed_at>=?",
                             ((dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=30)).strftime("%Y-%m-%d %H:%M:%S"),))["n"]}
    return {"today": t0, "overdue": overdue, "soon": soon, "meetings": meets, "posts": posts, "workload": workload, "stats": stats}


# ----- notifications and logs
@route("GET", r"/api/notifications")
def r_notifs(ctx):
    items = rows(ctx.c, "SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 150", (ctx.user["id"],))
    unread = one(ctx.c, "SELECT COUNT(*) n FROM notifications WHERE user_id=? AND read=0", (ctx.user["id"],))["n"]
    return {"items": items, "unread": unread}


@route("POST", r"/api/notifications/read")
def r_notifs_read(ctx):
    ids = ctx.body.get("ids")
    if ids == "all":
        ctx.c.execute("UPDATE notifications SET read=1 WHERE user_id=?", (ctx.user["id"],))
    elif isinstance(ids, list):
        for i in ids:
            if isinstance(i, int):
                ctx.c.execute("UPDATE notifications SET read=1 WHERE id=? AND user_id=?", (i, ctx.user["id"]))
    return {"ok": True}


@route("GET", r"/api/alert-log")
def r_alert_log(ctx):
    if ctx.user["role"] == "director":
        return rows(ctx.c, """SELECT a.*, u.name user_name FROM alert_log a LEFT JOIN users u ON u.id=a.user_id
                              ORDER BY a.id DESC LIMIT 200""")
    return rows(ctx.c, """SELECT a.*, u.name user_name FROM alert_log a LEFT JOIN users u ON u.id=a.user_id
                          WHERE a.user_id=? ORDER BY a.id DESC LIMIT 100""", (ctx.user["id"],))


@route("POST", r"/api/alerts/run")
def r_alerts_run(ctx):
    need_director(ctx)
    ctx.c.commit()
    n = run_alerts()
    return {"created": n}


@route("GET", r"/api/activity")
def r_activity(ctx):
    need_director(ctx)
    return rows(ctx.c, """SELECT a.*, u.name user_name FROM activity a LEFT JOIN users u ON u.id=a.user_id
                          ORDER BY a.id DESC LIMIT 200""")


# ----- team
@route("GET", r"/api/users")
def r_users(ctx):
    need_director(ctx)
    return rows(ctx.c, """SELECT u.id,u.name,u.email,u.role,u.title,u.phone,u.whatsapp,u.active,u.client_id,u.totp_enabled,
                          c.name client_name FROM users u LEFT JOIN clients c ON c.id=u.client_id
                          ORDER BY (u.role='client'), u.name""")


@route("POST", r"/api/users")
def r_user_new(ctx):
    need_director(ctx)
    b = ctx.body
    role = E(b, "role", ["director", "staff"], "staff")
    email = EM(b, "email", True)
    if one(ctx.c, "SELECT id FROM users WHERE email=?", (email,)):
        raise ApiError(400, "That email already has a login")
    pw = temp_password()
    h, s = hash_pw(pw)
    cur = ctx.c.execute("""INSERT INTO users(name,email,role,title,phone,whatsapp,pw_hash,pw_salt,must_change,cal_token,created)
                           VALUES(?,?,?,?,?,?,?,?,1,?,?)""",
                        (S(b, "name", 80, True), email, role, S(b, "title", 80), S(b, "phone", 40), S(b, "whatsapp", 40),
                         h, s, secrets.token_urlsafe(24), utcnow_s()))
    log_act(ctx.c, ctx.user["id"], "Added team login: %s (%s)" % (email, role))
    return {"id": cur.lastrowid, "email": email, "temp_password": pw}


@route("PUT", r"/api/users/(?P<id>\d+)")
def r_user_edit(ctx, id):
    need_director(ctx)
    u = one(ctx.c, "SELECT * FROM users WHERE id=?", (id,))
    if not u:
        raise ApiError(404, "User not found")
    b = ctx.body
    active = B(b, "active", 1)
    role = u["role"] if u["role"] == "client" else E(b, "role", ["director", "staff"], u["role"])
    if id == ctx.user["id"] and (not active or role != "director"):
        raise ApiError(400, "You cannot remove your own director access")
    ctx.c.execute("UPDATE users SET name=?,title=?,phone=?,whatsapp=?,role=?,active=? WHERE id=?",
                  (S(b, "name", 80, True), S(b, "title", 80), S(b, "phone", 40), S(b, "whatsapp", 40), role, active, id))
    if not active:
        ctx.c.execute("DELETE FROM sessions WHERE user_id=?", (id,))
    log_act(ctx.c, ctx.user["id"], "Updated login: " + u["email"])
    return {"ok": True}


@route("POST", r"/api/users/(?P<id>\d+)/reset-password")
def r_user_reset(ctx, id):
    need_director(ctx)
    u = one(ctx.c, "SELECT * FROM users WHERE id=?", (id,))
    if not u:
        raise ApiError(404, "User not found")
    pw = temp_password()
    h, s = hash_pw(pw)
    ctx.c.execute("UPDATE users SET pw_hash=?, pw_salt=?, must_change=1 WHERE id=?", (h, s, id))
    ctx.c.execute("DELETE FROM sessions WHERE user_id=?", (id,))
    log_act(ctx.c, ctx.user["id"], "Reset password for " + u["email"])
    return {"email": u["email"], "temp_password": pw}


@route("POST", r"/api/users/(?P<id>\d+)/reset-2fa")
def r_user_reset_2fa(ctx, id):
    need_director(ctx)
    u = one(ctx.c, "SELECT * FROM users WHERE id=?", (id,))
    if not u:
        raise ApiError(404, "User not found")
    ctx.c.execute("UPDATE users SET totp_secret='', totp_pending='', totp_enabled=0, totp_last=0, backup_codes='[]' WHERE id=?", (id,))
    ctx.c.execute("DELETE FROM sessions WHERE user_id=?", (id,))
    ctx.c.execute("DELETE FROM login_challenges WHERE user_id=?", (id,))
    log_act(ctx.c, ctx.user["id"], "Switched off two-step verification for " + u["email"])
    return {"ok": True}


# ----- settings
def masked_config():
    c = json.loads(json.dumps(CONFIG))
    if c["gmail"]["app_password"]:
        c["gmail"]["app_password"] = "********"
    if c["whatsapp"]["access_token"]:
        c["whatsapp"]["access_token"] = "********"
    c.pop("secure_cookies", None)
    return c


@route("GET", r"/api/settings")
def r_settings(ctx):
    need_director(ctx)
    return masked_config()


@route("PUT", r"/api/settings")
def r_settings_save(ctx):
    need_director(ctx)
    b = ctx.body
    try:
        ZoneInfo(S(b, "timezone", 60, True))
    except Exception:
        raise ApiError(400, "Unknown timezone (example: America/Paramaribo)")
    days = b.get("reminder_days", [])
    if not isinstance(days, list) or not days or any(not isinstance(x, int) or x < 0 or x > 60 for x in days):
        raise ApiError(400, "Reminder days must be whole numbers between 0 and 60")
    hh, mm = I(b, "digest_hour", 7), I(b, "digest_minute", 30)
    if not (0 <= hh <= 23 and 0 <= mm <= 59):
        raise ApiError(400, "Invalid digest time")
    g, w = b.get("gmail") or {}, b.get("whatsapp") or {}
    CONFIG["timezone"] = S(b, "timezone", 60)
    CONFIG["reminder_days"] = sorted(set(days), reverse=True)
    CONFIG["digest_hour"], CONFIG["digest_minute"] = hh, mm
    CONFIG["gmail"]["enabled"] = B(g, "enabled") == 1
    CONFIG["gmail"]["address"] = EM(g, "address")
    pw = str(g.get("app_password", ""))
    if pw and pw != "********":
        CONFIG["gmail"]["app_password"] = pw.strip()
    CONFIG["whatsapp"]["enabled"] = B(w, "enabled") == 1
    CONFIG["whatsapp"]["phone_number_id"] = digits(S(w, "phone_number_id", 40))
    tk = str(w.get("access_token", ""))
    if tk and tk != "********":
        CONFIG["whatsapp"]["access_token"] = tk.strip()
    CONFIG["whatsapp"]["template_name"] = re.sub(r"[^a-z0-9_]", "", S(w, "template_name", 80).lower())
    CONFIG["whatsapp"]["template_language"] = re.sub(r"[^A-Za-z_]", "", S(w, "template_language", 10)) or "en"
    save_config()
    log_act(ctx.c, ctx.user["id"], "Changed system settings")
    return {"ok": True}


@route("POST", r"/api/settings/test")
def r_settings_test(ctx):
    need_director(ctx)
    ch = ctx.body.get("channel")
    u = ctx.user
    if ch == "email":
        st = send_email(ctx.c, u, "TaskUs Hub test message", "This is a test from TaskUs Hub. If you can read this, email alerts work.")
    elif ch == "whatsapp":
        if not digits(u["whatsapp"]):
            raise ApiError(400, "Add your WhatsApp number under My settings first")
        st = send_whatsapp(ctx.c, u, "TaskUs Hub test: if you can read this, WhatsApp alerts work.")
    else:
        raise ApiError(400, "Unknown channel")
    last = one(ctx.c, "SELECT error FROM alert_log ORDER BY id DESC LIMIT 1")
    return {"status": st, "detail": (last or {}).get("error", "")}


@route("GET", r"/api/export")
def r_export(ctx):
    need_director(ctx)
    out = {"exported": utcnow_s()}
    for t in ["clients", "client_services", "contacts", "items", "meetings", "posts", "activity"]:
        out[t] = rows(ctx.c, "SELECT * FROM %s" % t)
    return out


@route("DELETE", r"/api/sample-data")
def r_sample_del(ctx):
    need_director(ctx)
    ids = [r["id"] for r in ctx.c.execute("SELECT id FROM clients WHERE is_sample=1")]
    for i in ids:
        ctx.c.execute("DELETE FROM items WHERE client_id=?", (i,))
        ctx.c.execute("DELETE FROM meetings WHERE client_id=?", (i,))
        ctx.c.execute("DELETE FROM contacts WHERE client_id=?", (i,))
        ctx.c.execute("DELETE FROM client_services WHERE client_id=?", (i,))
        ctx.c.execute("DELETE FROM users WHERE client_id=?", (i,))
        ctx.c.execute("DELETE FROM clients WHERE id=?", (i,))
    ctx.c.execute("DELETE FROM posts WHERE notes='SAMPLE post'")
    ctx.c.execute("DELETE FROM items WHERE notes='SAMPLE item'")
    ctx.c.execute("DELETE FROM meetings WHERE notes='SAMPLE meeting'")
    log_act(ctx.c, ctx.user["id"], "Removed sample data (%d sample clients)" % len(ids))
    return {"removed_clients": len(ids)}


# ----- client portal
def portal_client(ctx):
    cl = one(ctx.c, "SELECT * FROM clients WHERE id=?", (ctx.user["client_id"],))
    if not cl:
        raise ApiError(404, "Your company record was not found")
    return cl


@route("GET", r"/api/portal", roles=("client",))
def r_portal(ctx):
    cl = portal_client(ctx)
    t = today_local().isoformat()
    deadlines = rows(ctx.c, """SELECT id,title,service,due_date,status FROM items WHERE client_id=? AND shared=1
                               AND (status!='done' OR due_date>=?) ORDER BY (status='done'), due_date LIMIT 100""",
                     (cl["id"], (today_local() - dt.timedelta(days=60)).isoformat()))
    meetings = rows(ctx.c, """SELECT id,title,start,duration_min,location FROM meetings WHERE client_id=? AND shared=1
                              AND status='scheduled' AND substr(start,1,10)>=? ORDER BY start LIMIT 50""", (cl["id"], t))
    reqs = rows(ctx.c, """SELECT id,title,status,created FROM items WHERE client_id=? AND source='portal' ORDER BY id DESC LIMIT 30""", (cl["id"],))
    owner = one(ctx.c, "SELECT name,email,phone FROM users WHERE id=?", (cl["owner_id"],)) if cl["owner_id"] else None
    return {"client": {"name": cl["name"]}, "deadlines": deadlines, "meetings": meetings, "requests": reqs,
            "contact": owner, "today": t}


@route("POST", r"/api/portal/request", roles=("client",))
def r_portal_request(ctx):
    cl = portal_client(ctx)
    title = S(ctx.body, "title", 120, True)
    details = S(ctx.body, "details", 2000)
    owner = cl["owner_id"] or (one(ctx.c, "SELECT id FROM users WHERE role='director' AND active=1 ORDER BY id")["id"])
    due = (today_local() + dt.timedelta(days=2)).isoformat()
    cur = ctx.c.execute("""INSERT INTO items(client_id,title,kind,due_date,owner_id,anchor_day,notes,source,created,created_by,priority)
                           VALUES(?,?,'task',?,?,?,?,'portal',?,?,'high')""",
                        (cl["id"], "Client request: " + title, due, owner, dt.date.fromisoformat(due).day,
                         "From %s (%s)\n\n%s" % (ctx.user["name"], ctx.user["email"], details), utcnow_s(), ctx.user["id"]))
    notify(ctx.c, owner, "request", "New request from %s: %s" % (cl["name"], title), "#/deadlines/%d" % cur.lastrowid, urgent=True)
    return {"id": cur.lastrowid}


# ---------------------------------------------------------------- seed data
def seed():
    c = db()
    try:
        if one(c, "SELECT id FROM users LIMIT 1"):
            return
        team = [("Shine Zacharia", "shine@taskuscs.com", "Manager", "+597 746 5119"),
                ("Jerome Mariappan", "jerome@taskuscs.com", "CEO & Managing Director", ""),
                ("Ben Becker", "ben@taskuscs.com", "Director of Business Automation", "+597 720 1134"),
                ("Kim Jagernath-Relyveld", "kim@taskuscs.com", "Director of Projects and Compliance", "+597 861 7452")]
        lines = ["TaskUs Hub - first logins (created %s)" % utcnow_s(),
                 "Each person must change this password the first time they log in.",
                 "Delete this file once everyone has logged in.", ""]
        ids = {}
        for name, email, title, phone in team:
            pw = INITIAL_PW or temp_password()
            h, s = hash_pw(pw)
            cur = c.execute("""INSERT INTO users(name,email,role,title,phone,pw_hash,pw_salt,must_change,cal_token,created)
                               VALUES(?,?,?,?,?,?,?,1,?,?)""",
                            (name, email, "director", title, phone, h, s, secrets.token_urlsafe(24), utcnow_s()))
            ids[email] = cur.lastrowid
            lines.append("%-26s %-24s %s" % (name, email, pw))
        sample = seed_sample(c, ids)
        if INITIAL_PW:
            lines = (["TaskUs Hub - sample client login (for testing the client portal):"] + sample) if sample else []
        elif sample:
            lines += ["", "Sample client login (for testing the client portal):"] + sample
        path = os.path.join(DATA_DIR, "first-logins.txt")
        if lines:
            with open(path, "w") as f:
                f.write("\n".join(lines) + "\n")
            try:
                os.chmod(path, 0o600)
            except OSError:
                pass
        c.commit()
        if INITIAL_PW:
            print("\n  First run: the four director accounts were created with the password from HUB_INITIAL_PASSWORD (must be changed at first login).\n")
        else:
            print("\n  First run: logins were written to  %s\n" % path)
    finally:
        c.close()


def seed_sample(c, ids):
    if os.environ.get("HUB_NO_SAMPLE"):
        return []
    S_, J, B_, K = ids["shine@taskuscs.com"], ids["jerome@taskuscs.com"], ids["ben@taskuscs.com"], ids["kim@taskuscs.com"]
    t = today_local()
    d = lambda n: (t + dt.timedelta(days=n)).isoformat()
    now = utcnow_s()
    clients = [
        ("SAMPLE - Palm Trading N.V.", "SME", "active", "Wholesale", "finance@palm-sample.test", S_,
         ["Freelance Accounting", "BTW Submission"]),
        ("SAMPLE - Marowijne Logistics N.V.", "Corporate", "active", "Transport", "office@marowijne-sample.test", K,
         ["Internal Audit", "Project Management", "HR Support"]),
        ("SAMPLE - Sunrise Bakery VOF", "SME", "active", "Food", "hello@sunrise-sample.test", B_,
         ["Freelance Accounting", "HR Support", "Software (ITSOFTLAB360)"]),
        ("SAMPLE - Kasimex Start-up", "Start-up", "prospect", "Technology", "team@kasimex-sample.test", J,
         ["Management Consulting"]),
        ("SAMPLE - Coppename Hotel N.V.", "Corporate", "active", "Hospitality", "gm@coppename-sample.test", J,
         ["Management Consulting", "Internal Audit", "BTW Submission"]),
    ]
    cids = []
    for name, typ, st, ind, em, owner, svcs in clients:
        cur = c.execute("""INSERT INTO clients(name,type,status,industry,email,phone,address,notes,owner_id,created,is_sample)
                           VALUES(?,?,?,?,?,?,?,?,?,?,1)""",
                        (name, typ, st, ind, em, "+597 000 0000", "Paramaribo, Suriname", "SAMPLE record for testing.", owner, now))
        cids.append(cur.lastrowid)
        for s in svcs:
            c.execute("INSERT INTO client_services VALUES(?,?)", (cur.lastrowid, s))
        c.execute("INSERT INTO contacts(client_id,name,role,email,phone,is_primary) VALUES(?,?,?,?,?,1)",
                  (cur.lastrowid, "Sample Contact", "Finance Manager", em, "+597 000 0000"))
    P, M, SU, KA, CO = cids
    items = [
        (P, "BTW return - monthly", "deadline", "BTW Submission", d(-2), "high", S_, "monthly"),
        (P, "Monthly bookkeeping close", "deadline", "Freelance Accounting", d(3), "normal", S_, "monthly"),
        (M, "Internal control review - fieldwork", "deadline", "Internal Audit", d(6), "high", K, "none"),
        (M, "Project status report to board", "deadline", "Project Management", d(1), "normal", K, "monthly"),
        (SU, "Payroll run", "deadline", "HR Support", d(0), "high", B_, "monthly"),
        (SU, "ITSOFTLAB360 HRMS setup - go-live check", "task", "Software (ITSOFTLAB360)", d(9), "normal", B_, "none"),
        (CO, "BTW return - monthly", "deadline", "BTW Submission", d(12), "normal", J, "monthly"),
        (CO, "Send consulting proposal", "task", "Management Consulting", d(2), "normal", J, "none"),
        (KA, "Follow up on discovery meeting", "task", "Management Consulting", d(-1), "normal", J, "none"),
        (M, "Quarterly management accounts", "deadline", "Freelance Accounting", d(25), "normal", S_, "quarterly"),
    ]
    for cid, title, kind, svc, due, pr, owner, rec in items:
        c.execute("""INSERT INTO items(client_id,title,kind,service,due_date,priority,owner_id,recurrence,anchor_day,notes,shared,source,created)
                     VALUES(?,?,?,?,?,?,?,?,?,'SAMPLE item',?, 'manual',?)""",
                  (cid, title, kind, svc, due, pr, owner, rec, dt.date.fromisoformat(due).day, 1 if kind == "deadline" else 0, now))
    meets = [(P, "Monthly review with Palm Trading", d(1), "10:00", 60, "TaskUs office", S_, [S_, J], 1),
             (M, "Audit kick-off", d(4), "14:00", 90, "Client site", K, [K, B_], 1),
             (KA, "Discovery call", d(0), "16:00", 45, "Video call", J, [J, S_], 0)]
    for cid, title, day, hm, dur, loc, owner, att, shared in meets:
        c.execute("""INSERT INTO meetings(client_id,title,start,duration_min,location,attendee_ids,agenda,notes,owner_id,shared,created)
                     VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
                  (cid, title, day + "T" + hm, dur, loc, json.dumps(att), "SAMPLE agenda", "SAMPLE meeting", owner, shared, now))
    posts = [("Introducing TaskUs - on the record, on time", "Both", "Both", "idea", d(2), S_,
              "Your business should focus on growth. Not on administration.", "Uw bedrijf moet focussen op groei. Niet op administratie."),
             ("Service spotlight: BTW Submission", "Facebook", "Both", "draft", d(4), S_,
              "Never miss a BTW deadline again.", "Mis nooit meer een BTW-deadline."),
             ("Meet the team: Kim", "Instagram", "EN", "approved", d(6), K, "Meet Kim, Director of Projects and Compliance.", ""),
             ("ITSOFTLAB360 - software that follows your law", "Both", "Both", "approved", d(0), B_,
              "Software that follows your law.", "Software die uw wet volgt.")]
    for title, plat, lang, st, day, owner, en, nl in posts:
        c.execute("""INSERT INTO posts(title,platform,language,caption_en,caption_nl,scheduled_date,status,owner_id,notes,created)
                     VALUES(?,?,?,?,?,?,?,?,'SAMPLE post',?)""", (title, plat, lang, en, nl, day, st, owner, now))
    pw = temp_password()
    h, s = hash_pw(pw)
    c.execute("""INSERT INTO users(name,email,role,pw_hash,pw_salt,must_change,client_id,created)
                 VALUES('Sample Client User','client@sample.test','client',?,?,0,?,?)""", (h, s, P, now))
    return ["%-26s %-24s %s" % ("Sample Client User", "client@sample.test", pw)]


# ---------------------------------------------------------------- HTTP server
def lan_urls():
    port = CONFIG["port"]
    urls = ["http://localhost:%d" % port]
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        if ip and not ip.startswith("127."):
            urls.append("http://%s:%d" % (ip, port))
    except Exception:
        pass
    return urls


SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin",
    "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                               "font-src https://fonts.gstatic.com; img-src 'self' data:; script-src 'self'; "
                               "frame-ancestors 'none'",
}


class Handler(BaseHTTPRequestHandler):
    server_version = "TaskUsHub"
    protocol_version = "HTTP/1.1"
    set_cookie = None
    clear_cookie = False

    def log_message(self, fmt, *args):
        if os.environ.get("HUB_VERBOSE"):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def get_cookie(self):
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == "hub_session":
                return v
        return None

    def _send(self, code, body, ctype="application/json", extra=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        elif isinstance(body, str):
            body = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in SECURITY_HEADERS.items():
            self.send_header(k, v)
        sec = "; Secure" if CONFIG.get("secure_cookies") else ""
        if self.set_cookie:
            self.send_header("Set-Cookie", "hub_session=%s; HttpOnly; SameSite=Lax; Path=/; Max-Age=%d%s" % (self.set_cookie, 14 * 86400, sec))
        if self.clear_cookie:
            self.send_header("Set-Cookie", "hub_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0%s" % sec)
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        self.handle_any("GET")

    def do_POST(self):
        self.handle_any("POST")

    def do_PUT(self):
        self.handle_any("PUT")

    def do_DELETE(self):
        self.handle_any("DELETE")

    def handle_any(self, method):
        self.set_cookie, self.clear_cookie = None, False
        parsed = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed.path)
        if path == "/healthz" and method in ("GET", "HEAD"):
            return self._send(200, {"ok": True})
        if path.startswith("/cal/") and method in ("GET",):
            return self.serve_ics(path)
        if method in ("GET",) and not path.startswith("/api/"):
            return self.serve_static(path)
        if not path.startswith("/api/"):
            return self._send(404, {"error": "Not found"})
        try:
            body = {}
            if method in ("POST", "PUT", "DELETE"):
                try:
                    n = int(self.headers.get("Content-Length") or 0)
                except ValueError:
                    n = 0
                if n > 1_000_000:
                    self.close_connection = True
                    raise ApiError(413, "Request too large")
                raw = self.rfile.read(n) if n else b""
                if self.headers.get("X-Hub") != "1":
                    raise ApiError(403, "Request not allowed")
                if raw:
                    try:
                        body = json.loads(raw)
                    except ValueError:
                        raise ApiError(400, "Invalid request")
                    if not isinstance(body, dict):
                        raise ApiError(400, "Invalid request")
            query = urllib.parse.parse_qs(parsed.query)
            for m, rx, fn, roles in ROUTES:
                if m != method:
                    continue
                mt = rx.match(path)
                if not mt:
                    continue
                c = db()
                try:
                    user = self.current_user(c)
                    if roles is not None:
                        if not user:
                            raise ApiError(401, "Please log in")
                        if user["role"] not in roles:
                            raise ApiError(403, "You do not have access to this")
                        if user["must_change"] and path not in ("/api/password", "/api/me", "/api/logout"):
                            raise ApiError(403, "Please set a new password first")
                        if needs_2fa_setup(user) and path not in ("/api/me", "/api/logout", "/api/password", "/api/2fa/setup", "/api/2fa/enable"):
                            raise ApiError(403, "Please set up two-step verification first")
                    ctx = Ctx(c, user, body, query, self)
                    result = fn(ctx, **{k: int(v) for k, v in mt.groupdict().items()})
                    c.commit()
                    return self._send(200, result)
                except ApiError:
                    c.rollback()
                    raise
                finally:
                    c.close()
            raise ApiError(404, "Not found")
        except ApiError as e:
            self._send(e.code, {"error": e.msg})
        except Exception as e:
            print("Server error:", repr(e))
            self._send(500, {"error": "Something went wrong on the server"})

    def current_user(self, c):
        tk = self.get_cookie()
        if not tk:
            return None
        s = one(c, "SELECT * FROM sessions WHERE token_hash=? AND expires>?", (tok_hash(tk), utcnow_s()))
        if not s:
            return None
        return one(c, "SELECT * FROM users WHERE id=? AND active=1", (s["user_id"],))

    def serve_static(self, path):
        if path in ("/", ""):
            path = "/index.html"
        full = os.path.normpath(os.path.join(STATIC_DIR, path.lstrip("/")))
        if not full.startswith(STATIC_DIR + os.sep) or not os.path.isfile(full):
            return self._send(404, "Not found", "text/plain")
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        with open(full, "rb") as f:
            self._send(200, f.read(), ctype)

    def serve_ics(self, path):
        m = re.match(r"^/cal/([A-Za-z0-9_\-]{20,})\.ics$", path)
        if not m:
            return self._send(404, "Not found", "text/plain")
        c = db()
        try:
            u = one(c, "SELECT * FROM users WHERE cal_token=? AND active=1 AND role!='client'", (m.group(1),))
            if not u:
                return self._send(404, "Not found", "text/plain")
            self._send(200, build_ics(c, u), "text/calendar; charset=utf-8")
        finally:
            c.close()


def main():
    load_config()
    if INITIAL_PW and len(INITIAL_PW) < 12:
        raise SystemExit("HUB_INITIAL_PASSWORD must be at least 12 characters.")
    if os.environ.get("HUB_PORT") or os.environ.get("PORT"):
        CONFIG["port"] = int(os.environ.get("HUB_PORT") or os.environ["PORT"])  # Render sets PORT
    if os.environ.get("HUB_SECURE_COOKIES"):
        CONFIG["secure_cookies"] = os.environ["HUB_SECURE_COOKIES"].lower() in ("1", "true", "yes")
    if os.environ.get("HUB_HOST"):
        CONFIG["host"] = os.environ["HUB_HOST"]
    init_db()
    seed()
    backup_db()
    threading.Thread(target=engine_loop, daemon=True).start()
    srv = ThreadingHTTPServer((CONFIG["host"], CONFIG["port"]), Handler)
    print("\n  TaskUs Hub is running.\n")
    for u in lan_urls():
        print("   ", u)
    print("\n  Press Ctrl+C to stop.\n")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n  Stopped.")


if __name__ == "__main__":
    main()
