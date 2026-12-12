"""مجموعة اختبار خارجية لطفل يقرأ في TestFlight، ومختبر واحد، وتقديم أحدث بناء لمراجعة الاختبار."""
import os, time
src=open(os.path.join(os.path.dirname(__file__),"asc_listing.py"),encoding="utf-8").read()
exec(src.split('T = {')[0])
EMAIL="kalenezi91@gmail.com"
app=api("GET",f"/v1/apps?filter[bundleId]={BUNDLE}")["data"][0];APP=app["id"]
# وصف الاختبار وبيانات مراجعة الاختبار
locs=api("GET",f"/v1/apps/{APP}/betaAppLocalizations")["data"]
desc="تطبيق طفل يقرأ من روضة الواحة: قصتان مصورتان بالصوت، وألعاب وتلوين ورسم، وركن للأهل."
if not [l for l in locs if l["attributes"]["locale"]=="ar-SA"]:
    api("POST","/v1/betaAppLocalizations",{"data":{"type":"betaAppLocalizations","attributes":{"locale":"ar-SA","description":desc,"feedbackEmail":"site@hotmail.com"},"relationships":{"app":{"data":{"type":"apps","id":APP}}}}},ok_fail=True)
rd=api("GET",f"/v1/apps/{APP}/betaAppReviewDetail")["data"]
api("PATCH",f"/v1/betaAppReviewDetails/{rd['id']}",{"data":{"type":"betaAppReviewDetails","id":rd["id"],"attributes":{"contactFirstName":"Ali","contactLastName":"AlEnezi","contactEmail":"site@hotmail.com","contactPhone":"+96551153554","demoAccountRequired":False,"notes":"No login or account. All content is inside the app and works offline."}}},ok_fail=True)
# المجموعة
groups=[g for g in api("GET",f"/v1/apps/{APP}/betaGroups")["data"] if not g["attributes"].get("isInternalGroup")]
if groups: G=groups[0]["id"]
else: G=api("POST","/v1/betaGroups",{"data":{"type":"betaGroups","attributes":{"name":"المختبرون"},"relationships":{"app":{"data":{"type":"apps","id":APP}}}}})["data"]["id"]
print("المجموعة",G)
# أحدث بناء صالح
b=api("GET",f"/v1/builds?filter[app]={APP}&filter[processingState]=VALID&sort=-uploadedDate&limit=1")["data"][0]
api("PATCH",f"/v1/builds/{b['id']}",{"data":{"type":"builds","id":b["id"],"attributes":{"usesNonExemptEncryption":False}}},ok_fail=True)
api("POST",f"/v1/betaGroups/{G}/relationships/builds",{"data":[{"type":"builds","id":b["id"]}]},ok_fail=True)
print("البناء",b["attributes"]["version"])
# المختبر
t=api("GET",f"/v1/betaTesters?filter[email]={EMAIL}")["data"]
if t:
    api("POST",f"/v1/betaGroups/{G}/relationships/betaTesters",{"data":[{"type":"betaTesters","id":t[0]["id"]}]},ok_fail=True)
else:
    api("POST","/v1/betaTesters",{"data":{"type":"betaTesters","attributes":{"email":EMAIL,"firstName":"Ali","lastName":"AlEnezi"},"relationships":{"betaGroups":{"data":[{"type":"betaGroups","id":G}]}}}},ok_fail=True)
print("المختبر أضيف",EMAIL)
# مراجعة الاختبار
r=api("POST","/v1/betaAppReviewSubmissions",{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":b["id"]}}}}},ok_fail=True)
print("مراجعة الاختبار", (r or {}).get("data",{}).get("attributes",{}).get("betaReviewState","موجودة مسبقًا أو تعذرت"))
