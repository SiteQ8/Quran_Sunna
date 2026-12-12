"""يفعّل الرابط العام لمجموعة «المختبرون» في TestFlight ويطبع الرابط وحالة مراجعة الاختبار، بطلب علي."""
import os
src=open(os.path.join(os.path.dirname(__file__),"asc_listing.py"),encoding="utf-8").read()
exec(src.split('T = {')[0])
app=api("GET",f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0];APP=app["id"]
G=[g for g in api("GET",f"/v1/apps/{APP}/betaGroups")["data"] if not g["attributes"].get("isInternalGroup")][0]["id"]
latest=api("GET",f"/v1/builds?filter[app]={APP}&filter[processingState]=VALID&sort=-uploadedDate&limit=1")["data"][0]
api("POST",f"/v1/betaGroups/{G}/relationships/builds",{"data":[{"type":"builds","id":latest["id"]}]},ok_fail=True)
r=api("POST","/v1/betaAppReviewSubmissions",{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":latest["id"]}}}}},ok_fail=True)
api("PATCH",f"/v1/betaGroups/{G}",{"data":{"type":"betaGroups","id":G,"attributes":{"publicLinkEnabled":True,"publicLinkLimitEnabled":True,"publicLinkLimit":20}}},ok_fail=True)
g=api("GET",f"/v1/betaGroups/{G}")["data"]["attributes"]
print("الرابط العام",g.get("publicLink"),"مفعّل",g.get("publicLinkEnabled"))
for b in api("GET",f"/v1/builds?filter[app]={APP}&sort=-uploadedDate&limit=4&include=betaAppReviewSubmission")["data"]:
    s=api("GET",f"/v1/builds/{b['id']}/betaAppReviewSubmission",ok_fail=True)
    print("بناء",b["attributes"]["version"],"مراجعة الاختبار",((s or {}).get("data") or {}).get("attributes",{}).get("betaReviewState"))
