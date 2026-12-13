"""صفحة طفل يقرأ في App Store: النصوص والصور والتصنيف والسعر والإتاحة والمراجعة، ثم التقديم."""
import re, base64, glob, hashlib, json, os, sys, time, urllib.request, urllib.error
import jwt

API = "https://api.appstoreconnect.apple.com"
BUNDLE = "com.eworldq8.childreads"
VERSION = "1.0.2"
REPLACE_SHOTS = True
HERE = os.path.dirname(os.path.abspath(__file__))
_k = os.environ["ASC_KEY_P8"].strip()
KEY = _k if "BEGIN" in _k else base64.b64decode(_k).decode()

def tok():
    n = int(time.time())
    return jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": n, "exp": n + 1100, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})

def api(method, path, body=None, ok_fail=False):
    url = path if path.startswith("http") else API + path
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + tok(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            t = r.read().decode(); return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        msg = e.read().decode()
        if ok_fail:
            print(f"  تنبيه {method} {path}: {e.code} {msg[:700]}"); return None
        sys.exit(f"{method} {path} فشل {e.code}: {msg[:1500]}")

T = {
 "name": "طفل يقرأ",
 "subtitle": "قصص وألعاب روضة الواحة",
 "promo": "قصص مصورة بصوت دافئ، وألعاب وتلوين ورسم لأطفال الروضة، ويعمل دون اتصال بالإنترنت.",
 "keywords": "قصص,أطفال,روضة,قراءة,تلوين,رسم,ألعاب تعليمية,حكايات,الكويت,عربي,أطفال الروضة,مسرح العرائس",
 "description": open(os.path.join(HERE, "description.txt"), encoding="utf-8").read().strip(),
 "notes": "الإصدار الأول من تطبيق طفل يقرأ.",
 "site": "https://alwaha-kholoud.3li.info/",
 "privacy": "https://alwaha-kholoud.3li.info/privacy.html",
}

app = api("GET", f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0]; APP = app["id"]
print("التطبيق", APP, app["attributes"].get("primaryLocale"))

# حقوق المحتوى: محتوى المبادرة نفسها
api("PATCH", f"/v1/apps/{APP}", {"data": {"type": "apps", "id": APP, "attributes": {"contentRightsDeclaration": "DOES_NOT_USE_THIRD_PARTY_CONTENT"}}}, ok_fail=True)

# معلومات التطبيق: الفئة، والاسم والعنوان الفرعي ورابط الخصوصية
_infos = api("GET", f"/v1/apps/{APP}/appInfos")["data"]
info = ([i for i in _infos if i["attributes"].get("appStoreState") != "READY_FOR_SALE"] or _infos)[0]
api("PATCH", f"/v1/appInfos/{info['id']}", {"data": {"type": "appInfos", "id": info["id"], "relationships": {
    "primaryCategory": {"data": {"type": "appCategories", "id": "EDUCATION"}},
    "secondaryCategory": {"data": {"type": "appCategories", "id": "BOOKS"}}}}}, ok_fail=True)
for loc in api("GET", f"/v1/appInfos/{info['id']}/appInfoLocalizations")["data"]:
    api("PATCH", f"/v1/appInfoLocalizations/{loc['id']}", {"data": {"type": "appInfoLocalizations", "id": loc["id"], "attributes": {
        "name": T["name"], "subtitle": T["subtitle"], "privacyPolicyUrl": T["privacy"]}}}, ok_fail=True)
    print("معلومات", loc["attributes"]["locale"])

# التصنيف العمري: لا لكل الأسئلة، وبدون فئة أطفال
def raw(method, path, body):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode(),
                                 headers={"Authorization": "Bearer " + tok(), "Content-Type": "application/json"})
    try:
        urllib.request.urlopen(req, timeout=120).read(); return []
    except urllib.error.HTTPError as e:
        return json.loads(e.read().decode() or "{}").get("errors", [{"detail": "?"}])
age = api("GET", f"/v1/appInfos/{info['id']}/ageRatingDeclaration")["data"]
ENUM = {"alcoholTobaccoOrDrugUseOrReferences","contests","gamblingSimulated","gunsOrOtherWeapons","horrorOrFearThemes",
        "matureOrSuggestiveThemes","medicalOrTreatmentInformation","profanityOrCrudeHumor","sexualContentGraphicAndNudity",
        "sexualContentOrNudity","violenceCartoonOrFantasy","violenceRealistic","violenceRealisticProlongedGraphicOrSadistic"}
SKIP = {"kidsAgeBand","ageRatingOverride","ageRatingOverrideV2","koreaAgeRatingOverride","developerAgeRatingInfoUrl","gracRatingClassificationNumber"}
attrs = {k: ("NONE" if k in ENUM else False) for k in age["attributes"] if k not in SKIP and not re.search(r"(Url|Number|Override)$", k)}
for k in ENUM: attrs.setdefault(k, "NONE")
for n in range(25):
    errs = raw("PATCH", f"/v1/ageRatingDeclarations/{age['id']}", {"data": {"type": "ageRatingDeclarations", "id": age["id"], "attributes": attrs}})
    if not errs: print("التصنيف العمري تم", json.dumps(attrs)); break
    for e in errs:
        k = (e.get("source") or {}).get("pointer", "").split("/")[-1]; d = e.get("detail", "")
        if not k: print("  خطأ", d); continue
        if "Expected a STRING" in d: attrs[k] = "NONE"
        elif "Expected a BOOLEAN" in d: attrs[k] = False
        elif "missing a required" in d: attrs[k] = "NONE" if k not in attrs else attrs[k]
        elif k in attrs:
            attrs[k] = False if attrs[k] == "NONE" else "NONE"
        print("  تصحيح", k, attrs.get(k), d[:120])
else:
    print("التصنيف العمري ما اكتمل", json.dumps(attrs))
raw("PATCH", f"/v1/ageRatingDeclarations/{age['id']}", {"data": {"type": "ageRatingDeclarations", "id": age["id"], "attributes": {"kidsAgeBand": None}}})

# النسخة 1.0.0
vers = api("GET", f"/v1/apps/{APP}/appStoreVersions?filter[platform]=IOS")["data"]
ver = [v for v in vers if v["attributes"]["appStoreState"] in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED")]
ver = ver[0] if ver else api("POST", "/v1/appStoreVersions", {"data": {"type": "appStoreVersions", "attributes": {"platform": "IOS", "versionString": VERSION},
        "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}})["data"]
VID = ver["id"]
api("PATCH", f"/v1/appStoreVersions/{VID}", {"data": {"type": "appStoreVersions", "id": VID, "attributes": {
    "versionString": VERSION, "copyright": "2026 روضة الواحة", "releaseType": "AFTER_APPROVAL"}}}, ok_fail=True)
print("النسخة", VID)

for loc in api("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations")["data"]:
    a = {"description": T["description"], "keywords": T["keywords"], "promotionalText": T["promo"],
         "supportUrl": T["site"], "marketingUrl": T["site"]}
    api("PATCH", f"/v1/appStoreVersionLocalizations/{loc['id']}", {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"], "attributes": a}}, ok_fail=True)
    api("PATCH", f"/v1/appStoreVersionLocalizations/{loc['id']}", {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"], "attributes": {"whatsNew": "واجهة أهدأ وأكثر ترتيبًا: أزرار وعناوين بمقاسات أنسب لشاشة الهاتف، وقارئ القصة في سطر واحد، وتحديث أسماء فريق المبادرة."}}}, ok_fail=True)
    print("النصوص", loc["attributes"]["locale"])
    # الصور
    sets = api("GET", f"/v1/appStoreVersionLocalizations/{loc['id']}/appScreenshotSets?include=appScreenshots")
    have = {s["attributes"]["screenshotDisplayType"]: s for s in sets["data"]}
    done_shots = [x for x in sets.get("included", []) if x["type"] == "appScreenshots"
                  and (x["attributes"].get("assetDeliveryState") or {}).get("state") == "COMPLETE"]
    if "APP_IPHONE_67" in have and len(done_shots) >= 6 and not REPLACE_SHOTS:
        print("الصور موجودة"); continue
    if "APP_IPHONE_67" in have:
        api("DELETE", f"/v1/appScreenshotSets/{have['APP_IPHONE_67']['id']}")
    sid = api("POST", "/v1/appScreenshotSets", {"data": {"type": "appScreenshotSets", "attributes": {"screenshotDisplayType": "APP_IPHONE_67"},
        "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"]}}}}})["data"]["id"]
    for f in sorted(glob.glob(os.path.join(HERE, "shots", "*.png"))):
        data = open(f, "rb").read(); name = "childreads-" + os.path.basename(f)
        shot = api("POST", "/v1/appScreenshots", {"data": {"type": "appScreenshots", "attributes": {"fileName": name, "fileSize": len(data)},
            "relationships": {"appScreenshotSet": {"data": {"type": "appScreenshotSets", "id": sid}}}}})["data"]
        for op in shot["attributes"]["uploadOperations"]:
            part = data[op["offset"]:op["offset"] + op["length"]]
            rq = urllib.request.Request(op["url"], data=part, method=op["method"], headers={h["name"]: h["value"] for h in op.get("requestHeaders", [])})
            urllib.request.urlopen(rq, timeout=300).read()
        api("PATCH", f"/v1/appScreenshots/{shot['id']}", {"data": {"type": "appScreenshots", "id": shot["id"],
            "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})
        for _ in range(120):
            st = (api("GET", f"/v1/appScreenshots/{shot['id']}")["data"]["attributes"].get("assetDeliveryState") or {}).get("state")
            if st in ("COMPLETE", "FAILED"): break
            time.sleep(5)
        print("صورة", name, st)

# معلومات المراجعة
rd = api("GET", f"/v1/appStoreVersions/{VID}/appStoreReviewDetail", ok_fail=True)
review = {"contactFirstName": "Ali", "contactLastName": "AlEnezi", "contactEmail": "site@hotmail.com", "contactPhone": "+96551153554",
          "demoAccountRequired": False,
          "notes": "This app is not for the Kids Category. It is a reading app from a kindergarten (Al Waha) for families: two illustrated stories with narration and videos, simple games, coloring and drawing. No sign in, no ads, no analytics, no data collected; all content is inside the app and works offline. The Save buttons in coloring, drawing and the certificate open the iOS share sheet so the child can save the picture to Photos."}
if rd and rd.get("data"):
    api("PATCH", f"/v1/appStoreReviewDetails/{rd['data']['id']}", {"data": {"type": "appStoreReviewDetails", "id": rd["data"]["id"], "attributes": review}}, ok_fail=True)
else:
    api("POST", "/v1/appStoreReviewDetails", {"data": {"type": "appStoreReviewDetails", "attributes": review,
        "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": VID}}}}}, ok_fail=True)
print("معلومات المراجعة تمت")

# السعر: مجاني
pts = api("GET", f"/v1/apps/{APP}/appPricePoints?filter[territory]=KWT&limit=200")["data"]
free = [p for p in pts if float(p["attributes"].get("customerPrice") or 1) == 0][0]["id"]
api("POST", "/v1/appPriceSchedules", {"data": {"type": "appPriceSchedules", "relationships": {
    "app": {"data": {"type": "apps", "id": APP}}, "baseTerritory": {"data": {"type": "territories", "id": "KWT"}},
    "manualPrices": {"data": [{"type": "appPrices", "id": "${p0}"}]}}},
    "included": [{"type": "appPrices", "id": "${p0}", "attributes": {"startDate": None},
                  "relationships": {"appPricePoint": {"data": {"type": "appPricePoints", "id": free}}}}]}, ok_fail=True)
print("السعر مجاني")

# الإتاحة: كل الدول ما عدا الصين
terrs = [t["id"] for t in api("GET", "/v1/territories?limit=200")["data"]]
ta = [{"type": "territoryAvailabilities", "id": f"${{t{i}}}", "attributes": {"available": t != "CHN"},
       "relationships": {"territory": {"data": {"type": "territories", "id": t}}}} for i, t in enumerate(terrs)]
body = {"data": {"type": "appAvailabilities", "attributes": {"availableInNewTerritories": True},
    "relationships": {"app": {"data": {"type": "apps", "id": APP}},
                      "territoryAvailabilities": {"data": [{"type": "territoryAvailabilities", "id": x["id"]} for x in ta]}}},
    "included": ta}
if api("POST", "/v2/appAvailabilities", body, ok_fail=True) is None:
    body["included"] = ta + [{"type": "territories", "id": t} for t in terrs]
    api("POST", "/v2/appAvailabilities", body, ok_fail=True)
print("الإتاحة", len(terrs) - 1, "دولة")

# البناء: ينتظر لين يصير صالح ثم ينربط بالنسخة
bid = None
for _ in range(90):
    b = api("GET", f"/v1/builds?filter[app]={APP}&filter[preReleaseVersion.version]={VERSION}&sort=-uploadedDate&limit=1")["data"]
    if b and b[0]["attributes"]["processingState"] == "VALID":
        bid = b[0]["id"]; break
    print("ينتظر معالجة البناء", b[0]["attributes"]["processingState"] if b else "ما وصل")
    time.sleep(30)
if not bid: sys.exit("البناء ما صار صالح")
api("PATCH", f"/v1/builds/{bid}", {"data": {"type": "builds", "id": bid, "attributes": {"usesNonExemptEncryption": False}}}, ok_fail=True)
api("PATCH", f"/v1/appStoreVersions/{VID}/relationships/build", {"data": {"type": "builds", "id": bid}})
print("البناء انربط", bid)

# التقديم للمراجعة
sub = api("POST", "/v1/reviewSubmissions", {"data": {"type": "reviewSubmissions", "attributes": {"platform": "IOS"},
    "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}}, ok_fail=True)
if sub:
    s = sub["data"]["id"]
    it = api("POST", "/v1/reviewSubmissionItems", {"data": {"type": "reviewSubmissionItems", "relationships": {
        "reviewSubmission": {"data": {"type": "reviewSubmissions", "id": s}},
        "appStoreVersion": {"data": {"type": "appStoreVersions", "id": VID}}}}}, ok_fail=True)
    if it:
        done = api("PATCH", f"/v1/reviewSubmissions/{s}", {"data": {"type": "reviewSubmissions", "id": s, "attributes": {"submitted": True}}}, ok_fail=True)
        print("التقديم للمراجعة:", "تم" if done else "ما تم")
