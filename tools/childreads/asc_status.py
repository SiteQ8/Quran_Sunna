"""حالة طفل يقرأ في App Store Connect: النسخ والبناء المرتبط والتقديم."""
import os, sys
sys.argv=[sys.argv[0]]
src=open(os.path.join(os.path.dirname(__file__),"asc_listing.py"),encoding="utf-8").read()
head=src.split('T = {')[0]
exec(head)
app=api("GET",f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0];APP=app["id"]
for v in api("GET",f"/v1/apps/{APP}/appStoreVersions?include=build")["data"]:
    b=api("GET",f"/v1/appStoreVersions/{v['id']}/build").get("data")
    print("نسخة",v["attributes"]["versionString"],v["attributes"]["appStoreState"],"بناء",(b or {}).get("attributes",{}).get("version"))
for s in api("GET",f"/v1/reviewSubmissions?filter[app]={APP}&limit=5")["data"]:
    print("تقديم",s["id"][:8],s["attributes"].get("state"),s["attributes"].get("submittedDate"))
for b in api("GET",f"/v1/builds?filter[app]={APP}&sort=-uploadedDate&limit=5")["data"]:
    print("بناء مرفوع",b["attributes"]["version"],b["attributes"]["processingState"],b["attributes"]["uploadedDate"])
# 1797092681
# 1797093634
for b in api("GET",f"/v1/builds?filter[app]={APP}&sort=-uploadedDate&limit=4")["data"]:
    s=api("GET",f"/v1/builds/{b['id']}/betaAppReviewSubmission",ok_fail=True)
    print("اختبار بناء",b["attributes"]["version"],((s or {}).get("data") or {}).get("attributes",{}).get("betaReviewState"))
# 1797099480
