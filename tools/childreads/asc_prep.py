"""يجهز توقيع تطبيق طفل يقرأ عبر واجهة App Store Connect: معرف الحزمة، ملف التوزيع، سجل التطبيق."""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error
import jwt

KID, ISS = os.environ["ASC_KEY_ID"], os.environ["ASC_ISSUER_ID"]
_k = os.environ["ASC_KEY_P8"].strip()
KEY = _k if "BEGIN" in _k else base64.b64decode(_k).decode()
BUNDLE, NAME = os.environ["BUNDLE_ID"], os.environ["APP_NAME"]
API = "https://api.appstoreconnect.apple.com"

def tok():
    now = int(time.time())
    return jwt.encode({"iss": ISS, "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"}, KEY, algorithm="ES256", headers={"kid": KID, "typ": "JWT"})

def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": "Bearer " + tok(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read()
            return r.status, json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")

# 1) معرف الحزمة
st, d = call("GET", f"/v1/bundleIds?filter[identifier]={BUNDLE}")
ids = [x for x in d.get("data", []) if x["attributes"]["identifier"] == BUNDLE]
if ids:
    bid = ids[0]["id"]; print("bundle id موجود", bid)
else:
    st, d = call("POST", "/v1/bundleIds", {"data": {"type": "bundleIds", "attributes": {"identifier": BUNDLE, "name": "ChildReads", "platform": "IOS"}}})
    if st >= 300: sys.exit(f"bundle id فشل {st} {d}")
    bid = d["data"]["id"]; print("bundle id انسجل", bid)

# 2) الشهادة اللي في الـ p12 (بالرقم التسلسلي)
serial = os.environ["CERT_SERIAL"].upper().lstrip("0")
st, d = call("GET", "/v1/certificates?limit=200")
cert = None
for c in d.get("data", []):
    s = (c["attributes"].get("serialNumber") or "").upper().lstrip("0")
    if s == serial: cert = c["id"]
if not cert: sys.exit("ما لقيت الشهادة في الحساب، الرقم " + serial)
print("الشهادة", cert)

# 3) ملف توزيع جديد للتطبيق
pname = "ChildReads AppStore " + time.strftime("%Y%m%d%H%M")
st, d = call("POST", "/v1/profiles", {"data": {"type": "profiles", "attributes": {"name": pname, "profileType": "IOS_APP_STORE"},
    "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bid}}, "certificates": {"data": [{"type": "certificates", "id": cert}]}}}})
if st >= 300: sys.exit(f"ملف التوزيع فشل {st} {d}")
content = base64.b64decode(d["data"]["attributes"]["profileContent"])
uuid = d["data"]["attributes"]["uuid"]
p = os.path.expanduser("~/Library/MobileDevice/Provisioning Profiles")
os.makedirs(p, exist_ok=True)
open(f"{p}/{uuid}.mobileprovision", "wb").write(content)
print("ملف التوزيع", pname, uuid)
with open(os.environ["GITHUB_ENV"], "a") as f:
    f.write(f"PROFILE_NAME={pname}\n")

# 4) سجل التطبيق
st, d = call("GET", f"/v1/apps?filter[bundleId]={BUNDLE}")
if d.get("data"):
    print("سجل التطبيق موجود", d["data"][0]["id"])
else:
    st, d = call("POST", "/v1/apps", {"data": {"type": "apps", "attributes": {"bundleId": BUNDLE, "name": NAME, "primaryLocale": "ar-SA", "sku": "childreads-1"}}})
    print("محاولة إنشاء سجل التطبيق:", st, json.dumps(d, ensure_ascii=False)[:600])
    with open(os.environ["GITHUB_ENV"], "a") as f:
        f.write(f"APP_RECORD={'yes' if st < 300 else 'no'}\n")
