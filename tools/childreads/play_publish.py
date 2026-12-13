"""ينشر طفل يقرأ على Google Play: صفحة المتجر وصورها، ثم ملف AAB في مسار الاختبار الداخلي."""
import glob, json, os, sys
import requests
from google.oauth2 import service_account
from google.auth.transport.requests import Request

PKG = "com.eworldq8.childreads"
LANG = "ar"
HERE = os.path.dirname(os.path.abspath(__file__)) + "/play/"
AAB = sys.argv[1] if len(sys.argv) > 1 else ""
TRACK = "internal"

cred = service_account.Credentials.from_service_account_info(
    json.loads(os.environ["PLAY_SERVICE_ACCOUNT"]), scopes=["https://www.googleapis.com/auth/androidpublisher"])
cred.refresh(Request())
H = {"Authorization": "Bearer " + cred.token}
API = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PKG}"
UP = f"https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/{PKG}"


def call(method, url, **kw):
    r = requests.request(method, url, headers={**H, **kw.pop("headers", {})}, timeout=900, **kw)
    if r.status_code >= 300:
        try:
            msg = r.json().get("error", {}).get("message", "")
        except Exception:
            msg = r.text[:300]
        msg = msg.replace("@", " at ").replace(".com", " com")
        print(f"FAIL {method} {url.split(PKG)[-1].split('?')[0]} {r.status_code} :: {msg}")
        return None
    return r.json() if r.text else {}


listing = {"language": LANG, "title": "طفل يقرأ",
           "shortDescription": open(HERE + "short.txt", encoding="utf-8").read().strip(),
           "fullDescription": open(HERE + "description.txt", encoding="utf-8").read().strip()}
DETAILS = {"defaultLanguage": LANG, "contactEmail": "site@hotmail.com",
           "contactWebsite": "https://alwaha-kholoud.3li.info/", "contactPhone": "+96551153554"}
notes = [{"language": LANG, "text": "مقدمة متحركة لقصتي الفكرة الشقية وعلي في مستشفى جابر بصوت دافئ، وجولة تعريف عند أول فتح، وإعدادات لحجم النص والتباين العالي وتقليل الحركة، مع مشاركة التطبيق وتقييمه وإرسال الملاحظات، وأزرار وعناوين أنسب لشاشة الهاتف."}]


def publish(status):
    edit = call("POST", API + "/edits")
    if not edit:
        sys.exit("لا صلاحية على التطبيق أو التطبيق غير موجود")
    E = edit["id"]
    print("== try", status, "edit", E)
    print("details", bool(call("PUT", f"{API}/edits/{E}/details", json=DETAILS)))
    print("listing", bool(call("PUT", f"{API}/edits/{E}/listings/{LANG}", json=listing)))
    for kind, files in (("icon", [HERE + "icon-512.png"]), ("featureGraphic", [HERE + "feature-graphic.png"]),
                        ("phoneScreenshots", sorted(glob.glob(HERE + "phone/*.png")))):
        call("DELETE", f"{API}/edits/{E}/listings/{LANG}/{kind}")
        for f in files:
            with open(f, "rb") as fh:
                ok = call("POST", f"{UP}/edits/{E}/listings/{LANG}/{kind}?uploadType=media",
                          headers={"Content-Type": "image/png"}, data=fh)
            print(kind, os.path.basename(f), bool(ok))
    if AAB:
        with open(AAB, "rb") as fh:
            up = call("POST", f"{UP}/edits/{E}/bundles?uploadType=media",
                      headers={"Content-Type": "application/octet-stream"}, data=fh)
        if not up:
            return False
        code = up["versionCode"]
        print("bundle versionCode", code)
        plan = [(TRACK, "completed")] if status == "internal-only" else [(TRACK, "completed"), ("alpha", status)]
        for track, st in plan:
            if not call("PUT", f"{API}/edits/{E}/tracks/{track}", json={"track": track, "releases": [
                    {"name": "1.0.2 تجريبي", "versionCodes": [str(code)], "status": st, "releaseNotes": notes}]}):
                return False
            print("track", track, st)
    if call("POST", f"{API}/edits/{E}:commit") is None:
        return False
    print("COMMITTED", status)
    return True


for st in ("completed", "draft", "internal-only"):
    if publish(st):
        sys.exit(0)
print("== the bundle was refused, saving the store listing alone")
AAB = ""
if publish("listing-only"):
    sys.exit("حُفظت صفحة المتجر، أما الحزمة فلم ترفع")
sys.exit("لم يكتمل الحفظ")
