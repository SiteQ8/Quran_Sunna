"""يحدّث ملاحظات المراجعة لطفل يقرأ."""
import os
src=open(os.path.join(os.path.dirname(__file__),"asc_listing.py"),encoding="utf-8").read()
exec(src.split('T = {')[0])
notes=open(os.path.join(HERE,"review_notes.txt"),encoding="utf-8").read().strip()
app=api("GET",f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0];APP=app["id"]
for v in api("GET",f"/v1/apps/{APP}/appStoreVersions")["data"]:
    print("نسخة",v["attributes"]["versionString"],v["attributes"]["appStoreState"])
    rd=api("GET",f"/v1/appStoreVersions/{v['id']}/appStoreReviewDetail",ok_fail=True)
    if rd and rd.get("data"):
        api("PATCH",f"/v1/appStoreReviewDetails/{rd['data']['id']}",{"data":{"type":"appStoreReviewDetails","id":rd["data"]["id"],"attributes":{"notes":notes}}})
        print("ملاحظات المراجعة تحدّثت",len(notes))
# 1797103077
