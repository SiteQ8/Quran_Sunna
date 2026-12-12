"""يضيف kalenezi91@gmail.com مختبرًا داخليًا لطفل يقرأ، بطلب علي."""
import os
src=open(os.path.join(os.path.dirname(__file__),"asc_listing.py"),encoding="utf-8").read()
exec(src.split('T = {')[0])
EMAIL="kalenezi91@gmail.com"
app=api("GET",f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0];APP=app["id"]
u=api("GET",f"/v1/users?filter[username]={EMAIL}&include=visibleApps")["data"]
inv=api("GET",f"/v1/userInvitations?filter[email]={EMAIL}")["data"]
print("عضو في الفريق" if u else "ليس عضوًا", "دعوة معلقة" if inv else "")
if u:
    U=u[0]["id"];a=u[0]["attributes"];print("الأدوار",a.get("roles"),"كل التطبيقات",a.get("allAppsVisible"))
    if not a.get("allAppsVisible"):
        api("POST",f"/v1/users/{U}/relationships/visibleApps",{"data":[{"type":"apps","id":APP}]},ok_fail=True);print("صار يرى التطبيق")
    gs=[g for g in api("GET",f"/v1/apps/{APP}/betaGroups")["data"] if g["attributes"].get("isInternalGroup")]
    G=gs[0]["id"] if gs else api("POST","/v1/betaGroups",{"data":{"type":"betaGroups","attributes":{"name":"الفريق","isInternalGroup":True,"hasAccessToAllBuilds":True},"relationships":{"app":{"data":{"type":"apps","id":APP}}}}})["data"]["id"]
    t=api("GET",f"/v1/betaTesters?filter[email]={EMAIL}")["data"]
    if t: r=api("POST",f"/v1/betaGroups/{G}/relationships/betaTesters",{"data":[{"type":"betaTesters","id":t[0]["id"]}]},ok_fail=True)
    else: r=api("POST","/v1/betaTesters",{"data":{"type":"betaTesters","attributes":{"email":EMAIL},"relationships":{"betaGroups":{"data":[{"type":"betaGroups","id":G}]}}}},ok_fail=True)
    print("أضيف للمجموعة الداخلية" if r is not None else "تعذرت الإضافة")
    print("البناءات في المجموعة",[b["attributes"]["version"] for b in api("GET",f"/v1/betaGroups/{G}/builds")["data"]])
elif inv:
    print("الدعوة تنتهي",inv[0]["attributes"].get("expirationDate"),"الأدوار",inv[0]["attributes"].get("roles"))
