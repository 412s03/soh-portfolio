/* =========================================================
   SOH NIIJIMA — Portfolio
   リンク先はここ（LINKS）だけ書きかえればOK。
   勤怠管理システムのデモは az-demo.js にあります。
   ========================================================= */
const LINKS = {
  eki: "https://eki-roulette.netlify.app/",
  sukibare: "https://sukibare.lovable.app/",
  molpa: "https://molpa.netlify.app/",
  mbti: "https://mbti-aisho-shindan.netlify.app/",
  oaiko: "https://oaiko.netlify.app/",
  az_site: "https://locabus-az.studio.site/",
  lepre: "https://lepre-nail.studio.site/",
  rentguard: "https://rentguard.studio.site/",
  github: "https://github.com/412s03",
};

/* ---------------------------------------------------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* スマホで見るためのアプリ。PCではQRを出し、スマホではそのまま開く */
const APPS = { eki: "えきルーレット東京", mbti: "MBTI相性診断", molpa: "モルパ！", oaiko: "おあいこ", sukibare: "スキバレ" };
const isPhone = matchMedia("(hover: none) and (pointer: coarse)").matches;

/* ---------- Links ---------- */
$$("[data-link]").forEach((a) => {
  const key = a.dataset.link;
  const url = LINKS[key];
  if (url && APPS[key] && !isPhone) {
    a.href = url;
    a.addEventListener("click", (e) => { e.preventDefault(); openQR(key, a); });
    const go = $(".work__go", a);
    if (go) go.innerHTML = 'QRコードで開く <i class="arr arr--out" aria-hidden="true"></i>';
    return;
  }
  if (url) { a.href = url; return; }
  a.removeAttribute("target");
  a.addEventListener("click", (e) => { e.preventDefault(); toast("リンクは準備中です"); });
});

let toastTimer;
function toast(text) {
  const t = $(".toast");
  t.textContent = text;
  t.classList.add("is-show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("is-show"), 2200);
}

$("[data-year]").textContent = new Date().getFullYear();

/* ---------- QR modal ---------- */
const qr = $("#qr");
let qrAnimation, qrTimer;
let qrFrom = null, qrUrl = "";
function openQR(key, from) {
  qrUrl = LINKS[key]; qrFrom = from;
  $(".qr__title", qr).textContent = APPS[key];
  $(".qr__code", qr).innerHTML = (window.QR_SVG || {})[key] || "";
  $(".qr__pc", qr).href = qrUrl;
  clearTimeout(qrTimer);
  qr.hidden = false;
  document.documentElement.style.overflow = "hidden";
  qrAnimation=requestAnimationFrame(() => qr.classList.add("is-open"));
  $(".qr__x", qr).focus();
}
function closeQR() {
  if (qr.hidden) return;
  cancelAnimationFrame(qrAnimation);
  qr.classList.remove("is-open");
  document.documentElement.style.overflow = "";
  qrTimer=setTimeout(() => { if (!qr.classList.contains("is-open")) qr.hidden = true; }, 300);
  qrFrom?.focus({ preventScroll: true });
}
$$("[data-qr-close]", qr).forEach((b) => b.addEventListener("click", closeQR));
addEventListener("keydown", (e) => { if (e.key === "Escape") closeQR(); });
$(".qr__copy", qr).addEventListener("click", () => {
  if(!navigator.clipboard?.writeText){toast(qrUrl);return}
  navigator.clipboard.writeText(qrUrl).then(() => toast("URLをコピーしました"), () => toast(qrUrl));
});

// Posters are immediately visible. Only play a deliberate preview.
let activeVideo;
let pending;
function stopPreview(){
  clearTimeout(pending);
  if(activeVideo){
    activeVideo.pause();
    // 再生が始まる前に離れたら、受信も止める（後に続く画像の回線をあける）
    if(activeVideo.src && activeVideo.readyState<3){activeVideo.removeAttribute('src');activeVideo.load()}
  }
  activeVideo=null;
}
function preview(video){
  if(reduced || document.hidden) return;
  stopPreview();
  if(!video.src) video.src=video.dataset.src;
  activeVideo=video;
  video.play().catch(()=>{});
}
const waiting=new Set();
let postersDone;
const postersReady=new Promise(done=>{postersDone=done});
const touchPreview=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(!isIntersecting){waiting.delete(target);if(activeVideo===target)stopPreview();continue}
    // 通り過ぎるだけの作品は読み込まない。画像がそろってから動かす
    waiting.add(target);
    setTimeout(async()=>{await postersReady;if(waiting.has(target)&&activeVideo!==target)preview(target)},450);
  }
},{rootMargin:'-100px 0px -100px 0px'});
// 作品の画像は、一覧に近づいたら5枚まとめて先に読み込む
const posters=new IntersectionObserver(async entries=>{
  if(!entries.some(e=>e.isIntersecting))return;
  posters.disconnect();
  await Promise.all($$('video[data-poster]').map(video=>new Promise(next=>{
    const img=new Image();
    img.fetchPriority='high';
    img.onload=img.onerror=()=>{video.poster=video.dataset.poster;next()};
    img.src=video.dataset.poster;
  })));
  postersDone();
},{rootMargin:'2000px 0px'});
for(const video of $$('video[data-src]')){
  if(video.dataset.poster)posters.observe(video);
  const card=video.closest('a');
  if(!card)continue;
  if(matchMedia('(hover:none)').matches){
    if(card.classList.contains('appc')&&!reduced)touchPreview.observe(video);
    continue;
  }
  card.addEventListener('pointerenter',()=>{clearTimeout(pending);pending=setTimeout(()=>preview(video),150)});
  card.addEventListener('pointerleave',stopPreview);
  card.addEventListener('focus',()=>{if(card.matches(':focus-visible'))preview(video)});
  card.addEventListener('blur',stopPreview);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview()});

/* ---------- 事例ページへのカード：見えたときに、LINEの後ろから今の画面が出てくる ---------- */
const caseCard = $("[data-cs]");
if (caseCard && !reduced && caseCard.getBoundingClientRect().top > innerHeight * .6) {
  caseCard.classList.add("is-wait");
  const caseObs = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    caseCard.classList.remove("is-wait");
    caseObs.disconnect();
  }, { threshold: .25 });
  caseObs.observe($(".cs__v", caseCard));
}

/* ---------- Header ---------- */
const header = $(".header");
let lastY = scrollY, switchAt = null;
document.querySelectorAll("[data-azrole]").forEach(b=>b.addEventListener("click",()=>{
  switchAt=scrollY;
  if(scrollY>480) header.classList.add("is-hidden");
}));
addEventListener("scroll", () => {
  const y = scrollY;
  header.classList.toggle("is-scrolled", y > 10);
  if(switchAt!==null && Math.abs(y-switchAt)<24 && y>480)return;
  switchAt=null;
  if(y>480 && Math.abs(y-lastY)<6)return;
  header.classList.toggle("is-hidden", y > lastY && y > 480 && !document.body.classList.contains("menu-open"));
  lastY = y;
}, { passive: true });

const navLinks = $$(".nav a[href^='#']");
let secObs;
function trackSection(){
  secObs?.disconnect();
  const line=Math.round(innerHeight*.3);
  secObs=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      for(const link of navLinks){
        const current=link.hash==='#'+entry.target.id;
        link.classList.toggle('is-current',current);
        if(current)link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      }
    }
  },{rootMargin:'-'+line+'px 0px -'+Math.max(0,innerHeight-line-2)+'px 0px'});
  for(const section of $$('main>section'))secObs.observe(section);
}
trackSection();
addEventListener('resize',trackSection);

/* ---------- Mobile menu ---------- */
const burger = $(".burger");
const drawer = $("#drawer");
function setMenu(open) {
  burger.setAttribute("aria-expanded", open);
  burger.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
  document.body.classList.toggle("menu-open", open);
  document.documentElement.style.overflow = open ? "hidden" : "";
  for(const item of $$("main, footer"))item.inert=open;
  drawer.inert=!open;
  if(open){
    drawer.hidden=false;
    requestAnimationFrame(()=>{
      if(drawer.inert)return;
      drawer.classList.add('is-open');
      drawer.querySelector('a').focus({preventScroll:true});
    });
  }else{
    drawer.classList.remove('is-open');
    setTimeout(()=>{if(drawer.inert)drawer.hidden=true},350);
  }
}
matchMedia('(min-width:861px)').addEventListener('change',e=>{
  if(e.matches && !drawer.hidden)setMenu(false);
});
burger.addEventListener("click", () => setMenu(burger.getAttribute("aria-expanded") !== "true"));
$$("#drawer a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
addEventListener("keydown", (e) => { if(e.key==="Escape" && burger.getAttribute("aria-expanded")==="true"){setMenu(false);burger.focus()} });

console.log("%cSOH NIIJIMA%c\nコンソールまで見てくれてありがとうございます。HTML / CSS / JavaScript だけで書いています。",
  "font: 600 24px Inter, sans-serif; color: #2865D9; padding: 6px 0;", "font: 13px sans-serif; color: #44484F;");

// Keep keyboard navigation inside the QR dialog until it closes.
qr.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const controls = $$('button, a[href]', qr).filter(el => el.tabIndex >= 0);
  const first = controls[0], last = controls.at(-1);
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault(); last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault(); first.focus();
  }
});
