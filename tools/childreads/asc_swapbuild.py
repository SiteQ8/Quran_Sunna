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
WN = "جولة تعريف عند أول فتح، وإعدادات جديدة: حجم النص والتباين العالي وتقليل الحركة، مع مشاركة التطبيق وتقييمه وإرسال الملاحظات، وواجهة أهدأ بأزرار وعناوين أنسب لشاشة الهاتف."
for loc in api("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations")["data"]:
    api("PATCH", f"/v1/appStoreVersionLocalizations/{loc['id']}", {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"], "attributes": {"whatsNew": WN}}}, ok_fail=True)
print("ما الجديد حُدّث")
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
