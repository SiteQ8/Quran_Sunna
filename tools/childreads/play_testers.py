"""ينسخ مجموعات المختبرين من سنتي وعتيق إلى طفل يقرأ."""
import json, os, sys
import requests
from google.oauth2 import service_account
from google.auth.transport.requests import Request

cred = service_account.Credentials.from_service_account_info(
    json.loads(os.environ["PLAY_SERVICE_ACCOUNT"]), scopes=["https://www.googleapis.com/auth/androidpublisher"])
cred.refresh(Request())
H = {"Authorization": "Bearer " + cred.token}
BASE = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/"


def call(m, url, **kw):
    r = requests.request(m, url, headers=H, timeout=120, **kw)
    if r.status_code >= 300:
        try:
            msg = r.json().get("error", {}).get("message", "")
        except Exception:
            msg = r.text[:200]
        print("FAIL", m, url.split("applications/")[-1], r.status_code, "::", msg.replace("@", " at "))
        return None
    return r.json() if r.text else {}


groups = set()
for pkg in ("com.eworldq8.sunnati", "com.eworldq8.ateeq"):
    e = call("POST", BASE + pkg + "/edits")
    if not e:
        continue
    E = e["id"]
    tracks = call("GET", f"{BASE}{pkg}/edits/{E}/tracks") or {}
    for t in tracks.get("tracks", []):
        name = t["track"]
        te = call("GET", f"{BASE}{pkg}/edits/{E}/testers/{name}")
        g = (te or {}).get("googleGroups", [])
        print(pkg, name, "groups:", [x.replace("@", " at ") for x in g])
        groups.update(g)
    call("DELETE", f"{BASE}{pkg}/edits/{E}")

print("union:", [x.replace("@", " at ") for x in sorted(groups)])
if not groups:
    sys.exit("no groups found")
PKG = "com.eworldq8.childreads"
e = call("POST", BASE + PKG + "/edits"); E = e["id"]
for name in ("internal", "alpha"):
    r = call("PUT", f"{BASE}{PKG}/edits/{E}/testers/{name}", json={"googleGroups": sorted(groups)})
    print("childreads", name, "set:", bool(r))
c = call("POST", f"{BASE}{PKG}/edits/{E}:commit")
print("COMMIT", bool(c is not None))
