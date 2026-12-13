(function(){
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const AR=n=>String(n).replace(/\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[d]);

// sound on/off (remembered on this phone)
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let muted=store.get("mute",false);
const mb=$("#muteBtn");const paintMute=()=>{if(mb){mb.textContent=muted?"🔇":"🔊";mb.setAttribute("aria-label",muted?"تشغيل الصوت":"كتم الصوت")}};paintMute();
if(mb)mb.onclick=()=>{muted=!muted;store.set("mute",muted);paintMute();if(muted&&cur)cur.pause();toast(muted?"الصوت مغلق 🔇":"الصوت يعمل 🔊")};

// story voice clips
let cur;function voice(k){if(muted)return;try{if(cur){cur.pause();cur.currentTime=0}cur=new Audio(`assets/voice/${k}.mp3`);cur.play().catch(()=>{})}catch(e){}}
window.storyVoice=voice;

// video / photo sheet
const sheet=document.createElement("div");sheet.className="sheet";sheet.setAttribute("role","dialog");
sheet.innerHTML='<div class="box"><button class="x" aria-label="إغلاق">✕</button><div class="sb"></div><div class="tt"></div></div>';
document.body.appendChild(sheet);
function open(html,t){if(cur)cur.pause();$(".sb",sheet).innerHTML=html;$(".tt",sheet).textContent=t||"";sheet.classList.add("on");document.body.style.overflow="hidden";const v=$("video",sheet);if(v)v.play().catch(()=>{})}
function close(){sheet.classList.remove("on");$(".sb",sheet).innerHTML="";document.body.style.overflow=""}
document.addEventListener("click",e=>{
  const v=e.target.closest("[data-v]");if(v){open(`<video src="assets/video/${v.dataset.v}.mp4" poster="assets/poster/${v.dataset.v}.jpg" controls playsinline autoplay></video>`,v.dataset.t);return}
  const g=e.target.closest("[data-img]");if(g){open(`<img src="${g.dataset.img}" alt="">`,"");return}
  if(e.target===sheet||e.target.closest(".sheet .x"))close();
  const c=e.target.closest(".cc");if(c){c.classList.remove("hop");void c.offsetWidth;c.classList.add("hop");if(c.dataset.voice)voice(c.dataset.voice);if(navigator.vibrate)navigator.vibrate(12)}
});
addEventListener("keydown",e=>{if(e.key==="Escape")close()});
// open a video straight from a shared link (e.g. idea.html#idea-show)
function openFromHash(){const h=decodeURIComponent(location.hash.slice(1));if(!/^[a-z0-9-]+$/.test(h))return;const v=document.querySelector(`[data-v="${h}"]`);if(v)open(`<video src="assets/video/${h}.mp4" poster="assets/poster/${h}.jpg" controls playsinline autoplay></video>`,v.dataset.t)}
openFromHash();addEventListener("hashchange",openFromHash);

// small toast
let tt;function toast(t){let el=$(".toast2");if(!el){el=document.createElement("div");el.className="toast2";document.body.appendChild(el)}el.textContent=t;el.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>el.classList.remove("on"),1800)}

// share (WhatsApp friendly)
document.addEventListener("click",async e=>{const s=e.target.closest("[data-share]");if(!s)return;
  const idea=$("#ideaText");const extra=s.closest(".famcard")&&idea&&idea.dataset.set?`\n💡 ${idea.textContent}`:"";
  const title=document.title,url=location.href.split("#")[0].split("?")[0],text=`${title}${extra}`;
  if(navigator.share){try{await navigator.share({title,text,url})}catch(err){}}
  else{location.href=`https://wa.me/?text=${encodeURIComponent(text+"\n"+url)}`}});

// family idea of the day
const IDEAS=["اطلبوا من طفلكم أن يحكي لكم قصة الفكرة الشقية بصوته 🎙️","حضّروا طبق عليّ الصحي على العشاء، ودعوا الطفل يختار الألوان 🥗","وقت غسل اليدين: الصابون هو لمعة وهي تطارد الجراثيم 🧼","اصنعوا مسرح عرائس من صندوق كرتون ومثّلوا القصة 🎭","لوّنوا صفحة من كتاب التلوين وعلّقوها على الثلاجة 🖍️","العبوا لعبة الذاكرة معًا وانظروا من يفوز 🃏","اسألوا طفلكم: لو جاءت الفكرة الشقية إلى بيتنا، فإلى أين ستذهب؟ 💡","شاهدوا قصة علي المتحركة قبل النوم 🌙","ارسموا نهاية جديدة للقصة في صفحة الرسم ✏️","اذهبوا إلى المخبز وتحدثوا عن الخباز في القصة 🥖","دعوا طفلكم يقلّد صوت الخباز وصوت الخياط 😄","عدّوا مع طفلكم الفواكه والخضار التي في الثلاجة 🍎","حمّلوا شهادة القارئ الصغير باسم طفلكم 🏆","اسألوا: ما أجمل شيء فعلته لمعة؟ ولماذا؟ 💧","اقرؤوا كتاب قصة عليّ صفحة صفحة، ودعوا الطفل يقلّب 📚","اصنعوا قبعة خباز من الورق ودعوا الطفل يلبسها 👨‍🍳"];
const ib=$("#ideaBtn");if(ib){let last=-1;ib.onclick=()=>{const el=$("#ideaText");let i;do{i=Math.random()*IDEAS.length|0}while(i===last&&IDEAS.length>1);last=i;el.classList.add("swap");setTimeout(()=>{el.textContent=IDEAS[i];el.dataset.set=1;el.classList.remove("swap")},220);if(navigator.vibrate)navigator.vibrate(10)}}

// install as app
let deferred;addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;const b=$("#installBtn");if(b){b.hidden=false;b.onclick=async()=>{deferred.prompt();deferred=null;b.hidden=true}}});
if("serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));

// reveal on scroll
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{threshold:.1});
$$(".rv").forEach(el=>io.observe(el));

// book reader
const book=$("#book");
if(book){const N=+book.dataset.pages,dir=book.dataset.dir;let i=0;const im=$("img",book);
  $("#bDots").innerHTML=Array.from({length:N},()=>"<i></i>").join("");
  const show=k=>{i=Math.max(0,Math.min(N-1,k));im.src=`${dir}/${String(i+1).padStart(2,"0")}.webp`;im.style.animation="none";void im.offsetWidth;im.style.animation="";
    $("#bNum").textContent=`صفحة ${AR(i+1)} من ${AR(N)}`;$$("#bDots i").forEach((d,k)=>d.classList.toggle("on",k===i));
    new Image().src=`${dir}/${String(Math.min(N,i+2)).padStart(2,"0")}.webp`};
  $("#bNext").onclick=()=>show(i+1);$("#bPrev").onclick=()=>show(i-1);
  let sx=null;book.addEventListener("touchstart",e=>sx=e.touches[0].clientX,{passive:true});
  book.addEventListener("touchend",e=>{if(sx===null)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40)show(i+(dx>0?1:-1));sx=null});
  show(0)}
})();
