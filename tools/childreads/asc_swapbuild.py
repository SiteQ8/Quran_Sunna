"""ينتظر أحدث بناء للنسخة نفسها، ثم يسحب التقديم الحالي ويربط البناء الجديد ويعيد التقديم."""
import os, time
src = open(os.path.join(os.path.dirname(__file__), "asc_listing.py"), encoding="utf-8").read()
exec(src.split('T = {')[0])
APP = api("GET", f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0]["id"]
ver = [v for v in api("GET", f"/v1/apps/{APP}/appStoreVersions")["data"] if v["attributes"]["versionString"] == VERSION][0]
VID = ver["id"]
cur = api("GET", f"/v1/appStoreVersions/{VID}/build")["data"]
cur_no = int(cur["attributes"]["version"]) if cur else 0
print("النسخة", VERSION, ver["attributes"]["appStoreState"], "البناء الحالي", cur_no)
bid = None
for _ in range(90):
    b = api("GET", f"/v1/builds?filter[app]={APP}&filter[preReleaseVersion.version]={VERSION}&sort=-uploadedDate&limit=1")["data"]
    if b and int(b[0]["attributes"]["version"]) > cur_no and b[0]["attributes"]["processingState"] == "VALID":
        bid = b[0]["id"]; print("البناء الجديد", b[0]["attributes"]["version"]); break
    print("ينتظر البناء الجديد", b[0]["attributes"]["version"] if b else "-", b[0]["attributes"]["processingState"] if b else "")
    time.sleep(30)
if not bid:
    sys.exit("البناء الجديد لم يصل")
for s in api("GET", f"/v1/reviewSubmissions?filter[app]={APP}&limit=10")["data"]:
    if s["attributes"]["state"] in ("WAITING_FOR_REVIEW", "READY_FOR_REVIEW", "UNRESOLVED_ISSUES"):
        api("PATCH", f"/v1/reviewSubmissions/{s['id']}", {"data": {"type": "reviewSubmissions", "id": s["id"], "attributes": {"canceled": True}}}, ok_fail=True)
        print("سُحب التقديم", s["attributes"]["state"])
for _ in range(40):
    st = api("GET", f"/v1/appStoreVersions/{VID}")["data"]["attributes"]["appStoreState"]
    if st not in ("WAITING_FOR_REVIEW", "IN_REVIEW"): break
    print("ينتظر سحب التقديم", st); time.sleep(15)
import glob, hashlib, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
def replace_shots(loc):
    for DT, FOLDER in (("APP_IPHONE_67", "shots"), ("APP_IPAD_PRO_3GEN_129", "shots_ipad")):
        files = sorted(glob.glob(os.path.join(HERE, FOLDER, "*.png")))
        if not files: continue
        sets = api("GET", f"/v1/appStoreVersionLocalizations/{loc['id']}/appScreenshotSets")
        have = {x["attributes"]["screenshotDisplayType"]: x for x in sets["data"]}
        if DT in have:
            api("DELETE", f"/v1/appScreenshotSets/{have[DT]['id']}")
        sid = api("POST", "/v1/appScreenshotSets", {"data": {"type": "appScreenshotSets", "attributes": {"screenshotDisplayType": DT},
            "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"]}}}}})["data"]["id"]
        for f in files:
            data = open(f, "rb").read(); name = f"childreads-{FOLDER}-" + os.path.basename(f)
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

WN = "قصتان جديدتان بصوت طفل: صديقة الشمس مع فصول السنة، وصيادان في رحلة الأعداد نعدّ فيها من واحد إلى عشرة، مع مسابقة لكل قصة وشخصيات جديدة وصفحات تلوين ولعبتين جديدتين، ومكتبة تقرأ القصص للأطفال."
for loc in api("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations")["data"]:
    api("PATCH", f"/v1/appStoreVersionLocalizations/{loc['id']}", {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"], "attributes": {"whatsNew": WN}}}, ok_fail=True)
print("ما الجديد حُدّث")
exec("T = {" + src.split("T = {")[1].split("\n}\n")[0] + "\n}")
for loc in api("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations")["data"]:
    api("PATCH", f"/v1/appStoreVersionLocalizations/{loc['id']}", {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"], "attributes": {"description": T["description"], "keywords": T["keywords"], "promotionalText": T["promo"]}}}, ok_fail=True)
print("الوصف والكلمات حُدّثت")
try:
    rd = api("GET", f"/v1/appStoreVersions/{VID}/appStoreReviewDetail", ok_fail=True)
    if rd and rd.get("data"):
        api("PATCH", f"/v1/appStoreReviewDetails/{rd['data']['id']}", {"data": {"type": "appStoreReviewDetails", "id": rd["data"]["id"], "attributes": {"notes": open(os.path.join(HERE, "review_notes.txt"), encoding="utf-8").read().strip()}}}, ok_fail=True)
        print("ملاحظات المراجعة حُدّثت")
    for inf in api("GET", f"/v1/apps/{APP}/appInfos")["data"]:
        for il in api("GET", f"/v1/appInfos/{inf['id']}/appInfoLocalizations")["data"]:
            api("PATCH", f"/v1/appInfoLocalizations/{il['id']}", {"data": {"type": "appInfoLocalizations", "id": il["id"], "attributes": {"subtitle": T["subtitle"]}}}, ok_fail=True)
except Exception as e:
    print("تخطّي", e)
for loc in api("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations")["data"]:
    replace_shots(loc)

api("PATCH", f"/v1/builds/{bid}", {"data": {"type": "builds", "id": bid, "attributes": {"usesNonExemptEncryption": False}}}, ok_fail=True)
api("PATCH", f"/v1/appStoreVersions/{VID}/relationships/build", {"data": {"type": "builds", "id": bid}})
print("انربط البناء الجديد")
done = None
for _ in range(10):
    S = api("POST", "/v1/reviewSubmissions", {"data": {"type": "reviewSubmissions", "attributes": {"platform": "IOS"},
        "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}}, ok_fail=True)
    if S:
        S = S["data"]["id"]
        api("POST", "/v1/reviewSubmissionItems", {"data": {"type": "reviewSubmissionItems", "relationships": {
            "reviewSubmission": {"data": {"type": "reviewSubmissions", "id": S}},
            "appStoreVersion": {"data": {"type": "appStoreVersions", "id": VID}}}}}, ok_fail=True)
        done = api("PATCH", f"/v1/reviewSubmissions/{S}", {"data": {"type": "reviewSubmissions", "id": S, "attributes": {"submitted": True}}}, ok_fail=True)
        if done: break
    time.sleep(20)
print("التقديم:", "تم" if done else "لم يتم")
print("حالة النسخة", api("GET", f"/v1/appStoreVersions/{VID}")["data"]["attributes"]["appStoreState"])
# Mon Dec 21 16:36:33 UTC 2026
