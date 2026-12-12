"""يرفع ملف AAB إلى Google Play عبر واجهة النشر الرسمية."""
import json, os, sys, time
import requests
from google.oauth2 import service_account
from google.auth.transport.requests import Request

PKG, AAB, TRACK = sys.argv[1], sys.argv[2], sys.argv[3]
info = json.loads(os.environ["PLAY_SERVICE_ACCOUNT"])
cred = service_account.Credentials.from_service_account_info(info, scopes=["https://www.googleapis.com/auth/androidpublisher"])
cred.refresh(Request())
H = {"Authorization": "Bearer " + cred.token}
B = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PKG}"

def ok(r):
    if r.status_code >= 300:
        sys.exit(f"{r.status_code} {r.text[:800]}")
    return r.json()

edit = ok(requests.post(B + "/edits", headers=H))["id"]
with open(AAB, "rb") as f:
    up = ok(requests.post(f"https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/{PKG}/edits/{edit}/bundles?uploadType=media",
                          headers={**H, "Content-Type": "application/octet-stream"}, data=f, timeout=600))
code = up["versionCode"]
notes = [{"language": "ar", "text": "الإصدار الأول من طفل يقرأ: قصص وألعاب وتلوين لأطفال الروضة."}]
for status in ("completed", "draft"):
    r = requests.put(f"{B}/edits/{edit}/tracks/{TRACK}", headers=H,
                     json={"track": TRACK, "releases": [{"versionCodes": [str(code)], "status": status, "releaseNotes": notes}]})
    if r.status_code < 300:
        c = requests.post(f"{B}/edits/{edit}:commit", headers=H)
        if c.status_code < 300:
            print(f"انرفع الإصدار {code} إلى {TRACK} بحالة {status}"); sys.exit(0)
        print("commit:", c.status_code, c.text[:400])
    else:
        print("track:", r.status_code, r.text[:400])
sys.exit("ما انرفع")
