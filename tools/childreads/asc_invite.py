"""يرسل دعوة جديدة لـ kalenezi91@gmail.com للانضمام لفريق App Store Connect، لتطبيقي طفل يقرأ وسُنّتي فقط، بطلب علي."""
import os
src=open(os.path.join(os.path.dirname(__file__),"asc_listing.py"),encoding="utf-8").read()
exec(src.split('T = {')[0])
EMAIL="kalenezi91@gmail.com"
apps=[api("GET",f"/v1/apps?filter[bundleId]={b}")["data"][0]["id"] for b in (BUNDLE,"com.eworldq8.sunnati")]
for i in api("GET",f"/v1/userInvitations?filter[email]={EMAIL}")["data"]:
    api("DELETE",f"/v1/userInvitations/{i['id']}",ok_fail=True)
r=api("POST","/v1/userInvitations",{"data":{"type":"userInvitations","attributes":{"email":EMAIL,"firstName":"Ali","lastName":"AlEnezi","roles":["MARKETING"],"allAppsVisible":False,"provisioningAllowed":False},
  "relationships":{"visibleApps":{"data":[{"type":"apps","id":a} for a in apps]}}}},ok_fail=True)
print("الدعوة أرسلت" if r else "تعذرت الدعوة", (r or {}).get("data",{}).get("attributes",{}).get("expirationDate"))
