"""يربط أحدث بناء صالح بنسخة طفل يقرأ دون تقديمها للمراجعة."""
import os, time
src=open(os.path.join(os.path.dirname(__file__),"asc_listing.py"),encoding="utf-8").read()
exec(src.split('T = {')[0])
app=api("GET",f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0];APP=app["id"]
ver=[v for v in api("GET",f"/v1/apps/{APP}/appStoreVersions")["data"] if v["attributes"]["versionString"]==VERSION][0];VID=ver["id"]
for _ in range(40):
    b=api("GET",f"/v1/builds?filter[app]={APP}&sort=-uploadedDate&limit=1")["data"][0]
    if b["attributes"]["processingState"]=="VALID": break
    print("ينتظر معالجة البناء",b["attributes"]["version"],b["attributes"]["processingState"]);time.sleep(30)
api("PATCH",f"/v1/builds/{b['id']}",{"data":{"type":"builds","id":b["id"],"attributes":{"usesNonExemptEncryption":False}}},ok_fail=True)
api("PATCH",f"/v1/appStoreVersions/{VID}/relationships/build",{"data":{"type":"builds","id":b["id"]}})
print("النسخة",ver["attributes"]["appStoreState"],"انربط البناء",b["attributes"]["version"])
