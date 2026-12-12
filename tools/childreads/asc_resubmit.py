"""يعيد تقديم طفل يقرأ للمراجعة بعد رد علي على أبل."""
import os, json
src=open(os.path.join(os.path.dirname(__file__),"asc_listing.py"),encoding="utf-8").read()
exec(src.split('T = {')[0])
app=api("GET",f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0];APP=app["id"]
ver=[v for v in api("GET",f"/v1/apps/{APP}/appStoreVersions")["data"] if v["attributes"]["versionString"]==VERSION][0];VID=ver["id"]
subs=api("GET",f"/v1/reviewSubmissions?filter[app]={APP}&limit=10")["data"]
un=[s for s in subs if s["attributes"]["state"]=="UNRESOLVED_ISSUES"]
done=None
if un:
    S=un[0]["id"]
    items=api("GET",f"/v1/reviewSubmissions/{S}/items")["data"]
    print("بنود التقديم",[i["attributes"].get("state") for i in items])
    for i in items:
        api("PATCH",f"/v1/reviewSubmissionItems/{i['id']}",{"data":{"type":"reviewSubmissionItems","id":i["id"],"attributes":{"resolved":True}}},ok_fail=True)
    if not items:
        api("POST","/v1/reviewSubmissionItems",{"data":{"type":"reviewSubmissionItems","relationships":{"reviewSubmission":{"data":{"type":"reviewSubmissions","id":S}},"appStoreVersion":{"data":{"type":"appStoreVersions","id":VID}}}}},ok_fail=True)
    done=api("PATCH",f"/v1/reviewSubmissions/{S}",{"data":{"type":"reviewSubmissions","id":S,"attributes":{"submitted":True}}},ok_fail=True)
if not done:
    for s in subs:
        if s["attributes"]["state"]=="READY_FOR_REVIEW":
            api("PATCH",f"/v1/reviewSubmissions/{s['id']}",{"data":{"type":"reviewSubmissions","id":s["id"],"attributes":{"canceled":True}}},ok_fail=True)
    S=api("POST","/v1/reviewSubmissions",{"data":{"type":"reviewSubmissions","attributes":{"platform":"IOS"},"relationships":{"app":{"data":{"type":"apps","id":APP}}}}},ok_fail=True)
    if S:
        S=S["data"]["id"]
        api("POST","/v1/reviewSubmissionItems",{"data":{"type":"reviewSubmissionItems","relationships":{"reviewSubmission":{"data":{"type":"reviewSubmissions","id":S}},"appStoreVersion":{"data":{"type":"appStoreVersions","id":VID}}}}},ok_fail=True)
        done=api("PATCH",f"/v1/reviewSubmissions/{S}",{"data":{"type":"reviewSubmissions","id":S,"attributes":{"submitted":True}}},ok_fail=True)
print("التقديم:", "تم" if done else "لم يتم")
print("حالة النسخة",api("GET",f"/v1/appStoreVersions/{VID}")["data"]["attributes"]["appStoreState"])
