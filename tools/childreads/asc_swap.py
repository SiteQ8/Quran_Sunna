"""يسحب نسخة طفل يقرأ من المراجعة، يربط أحدث بناء، ويقدمها من جديد."""
import os, sys, time, json
src=open(os.path.join(os.path.dirname(__file__),"asc_listing.py"),encoding="utf-8").read()
exec(src.split('T = {')[0])
app=api("GET",f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0];APP=app["id"]
ver=[v for v in api("GET",f"/v1/apps/{APP}/appStoreVersions")["data"] if v["attributes"]["versionString"]==VERSION][0];VID=ver["id"]
latest=api("GET",f"/v1/builds?filter[app]={APP}&filter[processingState]=VALID&sort=-uploadedDate&limit=1")["data"][0]
cur=(api("GET",f"/v1/appStoreVersions/{VID}/build").get("data") or {}).get("id")
print("النسخة",ver["attributes"]["appStoreState"],"البناء الحالي",cur,"الأحدث",latest["id"],latest["attributes"]["version"])
if cur==latest["id"]: print("البناء الأحدث مربوط"); sys.exit(0)
for s in api("GET",f"/v1/reviewSubmissions?filter[app]={APP}&limit=10")["data"]:
    if s["attributes"]["state"] in ("WAITING_FOR_REVIEW","READY_FOR_REVIEW"):
        api("PATCH",f"/v1/reviewSubmissions/{s['id']}",{"data":{"type":"reviewSubmissions","id":s["id"],"attributes":{"canceled":True}}},ok_fail=True)
for _ in range(40):
    st=api("GET",f"/v1/appStoreVersions/{VID}")["data"]["attributes"]["appStoreState"]
    if st in ("DEVELOPER_REJECTED","PREPARE_FOR_SUBMISSION","REJECTED"): break
    time.sleep(10)
print("بعد السحب",st)
api("PATCH",f"/v1/builds/{latest['id']}",{"data":{"type":"builds","id":latest["id"],"attributes":{"usesNonExemptEncryption":False}}},ok_fail=True)
api("PATCH",f"/v1/appStoreVersions/{VID}/relationships/build",{"data":{"type":"builds","id":latest["id"]}})
print("انربط البناء",latest["attributes"]["version"])
sub=api("POST","/v1/reviewSubmissions",{"data":{"type":"reviewSubmissions","attributes":{"platform":"IOS"},"relationships":{"app":{"data":{"type":"apps","id":APP}}}}})["data"]["id"]
api("POST","/v1/reviewSubmissionItems",{"data":{"type":"reviewSubmissionItems","relationships":{"reviewSubmission":{"data":{"type":"reviewSubmissions","id":sub}},"appStoreVersion":{"data":{"type":"appStoreVersions","id":VID}}}}})
api("PATCH",f"/v1/reviewSubmissions/{sub}",{"data":{"type":"reviewSubmissions","id":sub,"attributes":{"submitted":True}}})
print("قُدّمت للمراجعة من جديد",sub[:8])
