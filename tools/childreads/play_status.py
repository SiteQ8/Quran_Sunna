"""يقرأ حالة طفل يقرأ في Google Play دون أي تغيير."""
import json, os
import requests
from google.oauth2 import service_account
from google.auth.transport.requests import Request
cred = service_account.Credentials.from_service_account_info(
    json.loads(os.environ["PLAY_SERVICE_ACCOUNT"]), scopes=["https://www.googleapis.com/auth/androidpublisher"])
cred.refresh(Request())
H = {"Authorization": "Bearer " + cred.token}
PKG = "com.eworldq8.childreads"
A = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PKG}"
def call(m, u, **kw):
    r = requests.request(m, u, headers=H, timeout=120, **kw)
    if r.status_code >= 300:
        try: msg = r.json().get("error", {}).get("message", "")
        except Exception: msg = r.text[:200]
        print("FAIL", m, u.split(PKG)[-1], r.status_code, "::", msg.replace("@", " at ")); return None
    return r.json() if r.text else {}
E = call("POST", A + "/edits")["id"]
d = call("GET", f"{A}/edits/{E}/details") or {}
print("DETAILS", d.get("defaultLanguage"), (d.get("contactEmail") or "").replace("@", " at "), d.get("contactWebsite"))
for l in (call("GET", f"{A}/edits/{E}/listings") or {}).get("listings", []):
    print("LISTING", l["language"], l.get("title"), len(l.get("shortDescription", "")), len(l.get("fullDescription", "")))
for k in ("icon", "featureGraphic", "phoneScreenshots"):
    print("IMAGES", k, len((call("GET", f"{A}/edits/{E}/listings/ar/{k}") or {}).get("images", [])))
for t in (call("GET", f"{A}/edits/{E}/tracks") or {}).get("tracks", []):
    for r in t.get("releases", []):
        print("TRACK", t["track"], r.get("name"), r.get("status"), r.get("versionCodes"))
te = call("GET", f"{A}/edits/{E}/testers/alpha") or {}
print("TESTERS alpha", [g.replace("@", " at ") for g in te.get("googleGroups", [])])
call("DELETE", f"{A}/edits/{E}")
