/* جولة تلقائية تُستخدم فقط في نسخة تسجيل الشاشة لمراجعة أبل */
(function(){
  const K="demoStep";
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const q=s=>document.querySelector(s);
  let dot;
  function finger(x,y){
    if(!dot){dot=document.createElement("div");dot.style.cssText="position:fixed;z-index:99999;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(28,72,160,.35);border:3px solid rgba(255,255,255,.9);box-shadow:0 2px 10px rgba(0,0,0,.25);pointer-events:none;transition:left .45s ease,top .45s ease,transform .15s";document.body.appendChild(dot)}
    dot.style.left=x+"px";dot.style.top=y+"px";
  }
  async function tap(sel,dx=0,dy=0){
    const el=typeof sel==="string"?q(sel):sel;if(!el)return;
    el.scrollIntoView({block:"center",behavior:"smooth"});await wait(900);
    const r=el.getBoundingClientRect();const x=r.left+r.width/2+dx,y=r.top+r.height/2+dy;
    finger(x,y);await wait(550);dot.style.transform="scale(.75)";
    const o={bubbles:true,clientX:x,clientY:y,pointerId:1,isPrimary:true,pointerType:"touch"};
    el.dispatchEvent(new PointerEvent("pointerdown",o));el.dispatchEvent(new PointerEvent("pointerup",o));el.click();
    await wait(150);dot.style.transform="";
  }
  async function scroll(y){const b=document.getElementById("appScroll")||window;b.scrollTo({top:y,behavior:"smooth"});await wait(1400)}
  function go(url,next){sessionStorage.setItem(K,next);location.href=url}
  const page=(location.pathname.split("/").pop()||"index.html");
  const step=sessionStorage.getItem(K)||"start";
  const T={
    "index.html":async()=>{await wait(3500);await scroll(500);await wait(800);await scroll(1100);await wait(800);await scroll(0);await tap('a.scard[href="idea.html"]');go("idea.html","idea")},
    "idea.html":async()=>{await wait(2500);await tap('.cc[data-voice="idea"]');await wait(3500);await tap('.cc[data-voice="baker"]');await wait(3500);
      await tap('.step[data-v="idea-show"]');await wait(7000);await tap('.sheet .x');await wait(800);await scroll((document.getElementById('appScroll')||document.body).scrollHeight*0.55);await wait(1500);go("ali.html","ali")},
    "ali.html":async()=>{await wait(2500);await tap('.cc[data-voice="lamaa"]');await wait(3500);const nx=[...document.querySelectorAll("#book button")].find(b=>b.textContent.includes("التالية"));
      if(nx){await tap(nx);await wait(1500);await tap(nx);await wait(1500)}go("play.html#games","play")},
    "play.html":async()=>{await wait(3500);await tap('.gcard[data-g="mem"]');await wait(4500);const c=document.querySelectorAll(".mc");if(c[0]){await tap(c[0]);await wait(700);await tap(c[1]);await wait(2000)}
      await tap('#g-mem [data-back]');await wait(1500);await tap('.gcard[data-g="food"]');await wait(6500);await tap('#fYes');await wait(4000);await tap('#g-food [data-back]');await wait(1200);
      await tap('.tabs button[data-p="color"]');await wait(4000);const sw=document.querySelectorAll("#colPal button");if(sw[3])await tap(sw[3]);await tap('#colCanvas',-40,60);await wait(1200);if(sw[6])await tap(sw[6]);await tap('#colCanvas',60,-120);await wait(2500);
      await tap('.tabs button[data-p="draw"]');await wait(4000);await tap('#drawCanvas');await wait(2500);go("family.html","family")},
    "family.html":async()=>{await wait(2500);await tap('#ideaBtn');await wait(2500);await scroll(900);await wait(1500);await scroll(1800);await wait(2000);sessionStorage.setItem(K,"done");await scroll(0);go("index.html","done")},
  };
  window.addEventListener("load",()=>{if(step==="done")return;const f=T[page];if(f)f()});
})();
