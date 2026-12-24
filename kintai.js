/* 事例ページの動き。体験デモ本体は az-demo.js（ポートフォリオのトップと同じファイル）。 */
(() => {
  const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const press = (list, on) => list.forEach((b) => b.setAttribute("aria-pressed", b === on));

  /* ---------- 冒頭：スクロールに合わせて、3台のスマホが開きながら上がる ---------- */
  const stage = $("#hero-view"), [heroL, heroC, heroR] = $$("figure", stage), still = matchMedia("(prefers-reduced-motion:reduce)");
  const fan = () => {
    if (still.matches) { [heroL, heroC, heroR].forEach((f) => (f.style.transform = "")); return; }
    const r = stage.getBoundingClientRect(); if (r.bottom < -200) return;
    const p = Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight + r.height * .5))), open = 1 + p * .35;
    heroL.style.transform = `translateX(calc(-50% - var(--off)*${open.toFixed(3)})) translateY(${(-p * 40).toFixed(1)}px) rotate(${(-6 - p * 4).toFixed(2)}deg)`;
    heroR.style.transform = `translateX(calc(-50% + var(--off)*${open.toFixed(3)})) translateY(${(-p * 40).toFixed(1)}px) rotate(${(6 + p * 4).toFixed(2)}deg)`;
    heroC.style.transform = `translateX(-50%) translateY(${(-p * 70).toFixed(1)}px) scale(${(1 + p * .04).toFixed(3)})`;
  };
  stage.addEventListener("click", () => $("#demo").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }));   // 冒頭の絵を押した人は、動くデモへ
  fan(); addEventListener("resize", fan); still.addEventListener("change", fan);

  let wait = 0; addEventListener("scroll", () => { if (!wait) wait = requestAnimationFrame(() => { wait = 0; fan(); }); }, { passive: true });

  /* ---------- 以前のグループLINEと、今の画面の切り替え ---------- */
  const chat = $("#chat"), fresh = $("#chatnew"), swaps = $$("[data-swap]");
  chat.scrollTop = chat.scrollHeight;                       // トークは最新の投稿から開く
  swaps.forEach((b) => b.addEventListener("click", () => { const now = b.dataset.swap === "new"; chat.hidden = now; fresh.hidden = !now; press(swaps, b); swaps.forEach((x) => x.classList.remove("nudge")); }));

  /* ---------- 2回の作り変え：順番に上がってくる ---------- */
  if ("IntersectionObserver" in window && !still.matches) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.remove("is-wait"); io.unobserve(e.target); } }), { threshold: .12 });
    $$(".ver > li").forEach((li, i) => { li.style.transitionDelay = matchMedia("(min-width:1280px)").matches ? i * .14 + "s" : "0s"; li.classList.add("is-wait"); io.observe(li); });
  }

  /* ---------- 役割の切り替え ---------- */
  const roles = $$("[data-role]"), table = $(".can"), see = $(".see"), SEEN = ["自分だけ", "全員", "全員"];
  const setRole = (i) => { press(roles, roles[i]); table.dataset.on = see.dataset.on = i; $(".see__t b").textContent = SEEN[i]; };
  roles.forEach((b, i) => b.addEventListener("click", () => setRole(i))); setRole(0);

  /* ---------- 1日 / 0.5日の判定（体験デモと同じ条件） ---------- */
  const FULL_JOBS = ["ロケ", "ロケハン", "移動日"], mini = $("#mini"), days = $("#days"), jobs = $$("input", mini), names = (a) => a.map((j) => "「" + j + "」").join("");
  const judge = () => {
    const js = jobs.filter((x) => x.checked).map((x) => x.value), full = js.filter((j) => FULL_JOBS.indexOf(j) >= 0), v = !js.length ? 0 : full.length ? 1 : 0.5, mixed = full.length < js.length;
    days.dataset.v = v; $("b", days).textContent = v || "–";
    $(".days__why").textContent = !v ? "その日にした仕事を選んでください。"
      : v < 1 ? (js.length === 1 ? names(js) + "だけの日は、0.5日分。" : "0.5日分の仕事だけなら、いくつ選んでも0.5日分。")
      : mixed ? (full.length > 1 ? "1日分の仕事が入っているので、何を足しても1日分。" : names(full) + "が入っているので、1日分。ほかの仕事を足しても変わりません。")
      : full.length > 1 ? "1日分の仕事は、重なっても1日分。" : names(full) + "の日は、1日分。";
    $(".days__next").textContent = !v ? "" : v < 1 ? "「ロケ」を足すと？" : mixed ? (full.length > 1 ? "1日分の仕事を全部" : names(full) + "を") + "外すと？" : "代わりに「積み込み」だけを選ぶと？";
  };
  jobs.forEach((x) => { x.checked = x.value === "積み込み"; if (x.value === "ロケ") x.parentElement.classList.add("nudge"); });
  mini.classList.add("is-fresh"); judge();
  mini.addEventListener("change", () => { mini.classList.remove("is-fresh"); judge(); });

  /* ---------- 前回の番組・車両を呼び出す ---------- */
  const again = $("#again");
  $("button", again).addEventListener("click", () => {
    again.classList.remove("is-fresh"); again.classList.add("is-in");
    $$(".got b", again).forEach((b, i) => { b.textContent = ["CM撮影（飲料）", "マイクロバス (2468)"][i]; });
    $(".got__n").textContent = "番組と車両が、一度に入りました。";
  });

  /* ---------- 同僚の記録を押すと、断られる ---------- */
  const SAY = ["見せません。", "気になりますよね。", "でも、見せません。", "自分の仕事に集中しましょう。"], seeNote = $(".see__n"), seeFirst = seeNote.innerHTML, seeSay = $(".see__s");
  let knocks = 0;
  $$(".see li").forEach((li) => {
    const name = $("span", li).firstChild.textContent, q = document.createElement("q"); q.className = "say"; q.setAttribute("aria-hidden", "true"); li.append(q);
    li.tabIndex = 0; li.setAttribute("role", "button"); li.setAttribute("aria-label", name + "さんの勤務記録を見る");
    const ask = () => {
      const mine = li.classList.contains("is-me"), open = see.dataset.on !== "0", no = !mine && !open;
      q.textContent = mine ? "自分の記録は、いつでもどうぞ。" : open ? "集計に必要なので、見えます。" : SAY[Math.min(knocks, 3)];
      seeSay.textContent = q.textContent;
      if (no && ++knocks >= 4) seeNote.innerHTML = "<b>" + knocks + "回押しましたね。こうして気になるから、見せないことにしました。</b>名前と日数は架空です。";
      li.classList.remove("is-no", "is-say"); void li.offsetWidth; li.classList.add("is-say"); li.classList.toggle("is-no", no);
      clearTimeout(li.t); li.t = setTimeout(() => li.classList.remove("is-say", "is-no"), 1900);
    };
    li.addEventListener("click", ask);
    li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ask(); } });
  });
  roles.forEach((b, i) => b.addEventListener("click", () => { knocks = 0; seeNote.innerHTML = seeFirst; }));

  /* ---------- 深夜0時から6時に開くと、時計が24時から29時台になる ---------- */
  const two = (n) => String(n).padStart(2, "0"), clock = (d) => { const h = d.getHours(); return (h < 6 ? h + 24 : two(h)) + ":" + two(d.getMinutes()); };
  const big = $(".late__n"), foot = $(".late > p:last-child"), [big0, foot0] = [big.textContent, foot.textContent], nightBtn = $("#night"), nightGo = $("#night-go");
  let tryNight = false;
  const drawNight = () => {
    const d = new Date(), real = d.getHours() < 6, is = real || tryNight, t = real ? clock(d) : "26:" + two(d.getMinutes());
    document.documentElement.classList.toggle("is-night", is);
    $(".late26 b").textContent = t; big.textContent = is ? t : big0;
    foot.textContent = real ? "今は" + t + "。ロケの現場なら、まだ「今日」のうちです。" : is ? "夜中の2:" + two(d.getMinutes()) + "は、現場では" + t + "。まだ「今日」のうちです。" : foot0;
    nightBtn.hidden = real; nightBtn.textContent = is ? "もとに戻す" : "このページも、26時にしてみる"; nightGo.hidden = !is;
  };
  nightBtn.addEventListener("click", () => { tryNight = !tryNight; drawNight(); });
  drawNight(); setInterval(drawNight, 15000);

  /* ---------- 手元のスマホの報告が、この画面に届く（受け渡しは netlify/functions/room.mjs） ---------- */
  const live = $("#live"), row = $(".is-y", live), box = $(".live__c", live), relink = $("#live-again"), kinds = $$(".live__j button", live), ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", WAIT = 180000;
  let sent = 0;
  const arrive = (job) => {
    const add = job === "ロケ" ? 1 : .5, set = (n) => { $("b", row).textContent = n; $("i", row).style.setProperty("--d", n); };
    set(16); row.classList.remove("is-new"); live.classList.remove("is-send", "is-fresh"); void live.offsetWidth; live.classList.add("is-send");
    const r = row.getBoundingClientRect(); if (r.bottom > innerHeight - 20 || r.top < 80) row.scrollIntoView({ block: "center", behavior: still.matches ? "auto" : "smooth" });
    clearTimeout(sent); sent = setTimeout(() => {
      set(16 + add); $("em", row).textContent = "+" + add; row.classList.add("is-new");
      $(".live__a", live).textContent = clock(new Date()) + "　山田さんの「" + job + "」が届いて、16日分から" + (16 + add) + "日分になりました。";
    }, still.matches ? 50 : 900);
  };
  kinds.forEach((b) => b.addEventListener("click", () => press(kinds, b)));
  $("#live-go").addEventListener("click", () => arrive(kinds.find((b) => b.getAttribute("aria-pressed") === "true").dataset.job));

  let room = "", seq = 0, timer = 0, end = 0, miss = 0, busy = false, shown = false;
  const api = async (b) => { const r = await fetch("/api/room?r=" + room, b ? { method: "POST", body: JSON.stringify(b), keepalive: true } : { cache: "no-store" }); if (!r.ok) throw Error(r.status); return r.json(); };
  const state = (s, t) => { box.dataset.s = s; $("span", box).textContent = t; };
  const stop = () => { clearInterval(timer); timer = 0; };
  const lost = (t) => { stop(); state("off", t); relink.hidden = false; };
  const tick = async () => {                                // 見えている間だけ、1.5秒ごとに確かめる。3分で止める
    if (busy || document.hidden || !shown) return;
    if (Date.now() > end) return lost("待ち時間が終わりました");
    busy = true;
    try {
      const v = await api(); miss = 0;
      if (!v.ok) lost("つながりませんでした");
      else if (v.seq > seq) { seq = v.seq; end = Date.now() + WAIT; state("ok", "届きました。上の表で、山田さんの日数が増えます"); arrive(v.job); }
      else if (v.hello && !seq && box.dataset.s !== "ok") { end = Date.now() + WAIT; state("ok", "スマホがつながりました。報告を待っています"); }
    } catch { if (++miss > 2) lost("つながりませんでした"); }
    busy = false;
  };
  const start = async () => {
    stop(); relink.hidden = true; seq = miss = 0; end = Date.now() + WAIT;
    room = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => ABC[x % 32]).join(""); live.dataset.room = room;
    const m = window.makeQR(new URL("kintai-r.html", location.href).href + "#" + room), n = m.length + 8;
    $(".qr", live).innerHTML = '<svg viewBox="0 0 ' + n + " " + n + '" shape-rendering="crispEdges" role="img" aria-label="報告画面を開くQRコード"><path fill="#fff" d="M0 0h' + n + "v" + n + 'H0z"/><path d="' + m.map((r, y) => r.map((d, x) => (d ? "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z" : "")).join("")).join("") + '"/></svg>';
    try { await api({ do: "open" }); state("wait", "スマホで読み取られるのを待っています"); if (live.dataset.mode === "qr") timer = setInterval(tick, 1500); }
    catch { room = ""; live.dataset.mode = "only"; }        // 受け渡し所がない場所では、この画面だけの体験にする
  };
  relink.addEventListener("click", start);
  addEventListener("pagehide", () => { if (room) api({ do: "close" }).catch(() => {}); });
  addEventListener("pageshow", (e) => { if (e.persisted && room) lost("つながりませんでした"); });
  if (matchMedia("(max-width:899px)").matches) live.dataset.mode = "phone";
  else if (!location.protocol.startsWith("http")) live.dataset.mode = "only";
  else new IntersectionObserver((es) => es.forEach((e) => { shown = e.isIntersecting; if (shown && !room && live.dataset.mode === "qr") start(); }), { rootMargin: "100px 0px" }).observe($(".live__in", live));

  /* ---------- 体験デモ：?role=manager で社長の画面から開く ---------- */
  if (new URLSearchParams(location.search).get("role") === "manager") $('[data-azrole="森"]').click();
})();
