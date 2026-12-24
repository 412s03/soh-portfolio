/* =========================================================
   勤怠管理 — 実際のシステム（Google Apps Script の Webアプリ）の画面と操作を、
   ダミーデータでブラウザだけで動くように再現したデモ。
   画面の組み立て（HTML/CSS）は本番のコードをもとにしています。
   サーバー通信（google.script.run）の部分だけ、ブラウザ内の処理に置きかえています。
   名前・番組名・車両ナンバーはすべてダミーです。
   ========================================================= */
(() => {
  const root = document.querySelector("[data-azdemo]");
  if (!root) return;
  const Q = (s) => root.querySelector(s);
  const $ = (id) => root.querySelector("#az-" + id);

  /* ---------- 日付 ---------- */
  const WD = ["日", "月", "火", "水", "木", "金", "土"];
  const pad = (n) => ("0" + n).slice(-2);
  const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const T0 = new Date(); T0.setHours(0, 0, 0, 0);
  const TODAY = ymd(T0);
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function jsq(s) { return esc(String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'")); }
  function md(ds) { const p = String(ds).split("-"); return p.length === 3 ? Number(p[1]) + "/" + Number(p[2]) : ds; }
  function wd(ds) { return WD[new Date(ds + "T00:00:00").getDay()]; }
  // Sample clock advances when the departure is submitted.
  const nowHM = () => S.me === "森" || CHECKS[S.me]?.["出発"] ? "19:45" : "07:10";

  // 締めは「16日〜翌月15日」で1サイクル（本番の設定と同じ）
  function cycle(offset) {
    const s = T0.getDate() >= 16 ? new Date(T0.getFullYear(), T0.getMonth(), 16) : new Date(T0.getFullYear(), T0.getMonth() - 1, 16);
    s.setMonth(s.getMonth() + offset);
    const e = new Date(s.getFullYear(), s.getMonth() + 1, 15);
    return { start: ymd(s), end: ymd(e), label: (s.getMonth() + 1) + "月16日〜" + (e.getMonth() + 1) + "月15日" };
  }

  /* ---------- 設定・マスタ（本番の「設定」シートと同じ項目） ---------- */
  const JOBS = ["ロケ", "ロケハン", "移動日", "搬入出", "積み替え", "積み込み", "ばらし", "送迎のみ", "その他"];
  const FULL_JOBS = ["ロケ", "ロケハン", "移動日"];
  const PROGRAMS = ["ドラマ「夜明けの駅」", "バラエティ「週末さんぽ」", "CM撮影（飲料）", "映画「青い坂道」"];
  const VEHICLES = ["ハイエース (1234)", "ロケバス (5678)", "マイクロバス (2468)", "機材トラック (1357)"];
  const STAFF = [
    { name: "森", role: "社長" },
    { name: "中島", role: "管理者" },
    { name: "山田", role: "社員" },
    { name: "田中", role: "社員" },
    { name: "小川", role: "社員" },
  ];
  const CONFIG = [
    { item: "締め開始日", value: "16", note: "16なら 16日〜翌月15日 が1サイクル", locked: true },
    { item: "連勤の注意ライン", value: "7", note: "この日数以上の連勤で「気になるスタッフ」に表示" },
    { item: "稼働内容の選択肢", value: JOBS.join(","), note: "報告画面に出る稼働内容。カンマ区切りで足したり消したりできます（「その他」は必ず残ります）" },
    { item: "1日になる稼働内容", value: FULL_JOBS.join(","), note: "これを1つでも選んだ日は「1日」、それ以外は「0.5日」になります。カンマ区切り" },
  ];
  const DECL = "本日の運転にあたり、酒気帯びでないことを確認しました。";

  /* ---------- ダミーの稼働データを作る（毎回同じになるよう、名前と日付から決める） ---------- */
  function rnd(seed) { let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; }
  const typeOf = (jobs) => (jobs.some((j) => FULL_JOBS.indexOf(j) >= 0) ? "1日" : "0.5日");
  const hoursOf = (s, e) => { const a = s.split(":"), b = e.split(":"); return Math.round(((+b[0] * 60 + +b[1]) - (+a[0] * 60 + +a[1])) / 15) / 4; };
  let uid = 0;
  const RECORDS = {};
  function mkRec(name, ds, o) {
    const r = Object.assign({ id: "r" + (++uid), name, date: ds, memo: "", bonus: 0 }, o);
    r.type = typeOf(r.job.split(/,\s*/)); r.hours = hoursOf(r.start, r.end);
    (RECORDS[name] = RECORDS[name] || []).push(r); return r;
  }
  (function seed() {
    const from = new Date(cycle(-1).start + "T00:00:00");
    STAFF.forEach((s, si) => {
      for (let d = new Date(from); d < T0; d = addDays(d, 1)) {
        const ds = ymd(d), x = rnd(s.name + ds), daysAgo = Math.round((T0 - d) / 86400000);
        const streak = s.name === "田中" && daysAgo <= 8;               // 田中さんは連勤中（気になるスタッフに出る）
        if (!(s.name === "山田" && daysAgo === 1) && !streak && x < (s.role === "社長" ? 0.55 : 0.38)) continue;
        const half = x > 0.9;
        const st = 4 + Math.floor(rnd(ds + s.name + "s") * 4), len = half ? 5 : 10 + Math.floor(rnd(ds + s.name + "e") * 5);
        mkRec(s.name, ds, {
          start: pad(st) + ":" + (x > 0.5 ? "30" : "00"), end: pad(st + len) + ":" + (x > 0.7 ? "15" : "00"),
          program: PROGRAMS[(si + Math.floor(daysAgo / 6)) % PROGRAMS.length],
          vehicle: VEHICLES[si % VEHICLES.length],
          job: half ? "積み込み" : (x > 0.75 ? "ロケ, 積み込み" : "ロケ"),
        });
      }
    });
    const mori = RECORDS["森"] || [], last = mori[mori.length - 1];
    if (last) last.bonus = 0.5;                                          // 特別加算の例
  })();

  // 今日の動き（本番では出発・帰着チェックの記録から作られる）
  const CHECKS = {
    "田中": { "出発": { time: "6:15", round: "06:15", files: "dep" } },
    "中島": { "出発": { time: "5:45", round: "05:45", files: "dep" }, "帰着": { time: "17:20", round: "17:15", files: "ret" } },
  };
  (function () {
    const n = RECORDS["中島"] || [];
    if (!n.some((r) => r.date === TODAY)) mkRec("中島", TODAY, { start: "05:45", end: "17:15", program: PROGRAMS[2], vehicle: VEHICLES[1], job: "ロケ" });
  })();

  // 申請（小川さんの修正申請が1件、承認待ち）
  const REQS = [];
  (function () {
    const list = RECORDS["小川"] || [], r = list[list.length - 2] || list[list.length - 1];
    if (!r) return;
    REQS.push({ reqId: "q1", name: "小川", kind: "修正", targetDate: r.date, recId: r.id, status: "承認待ち",
      at: md(ymd(addDays(T0, -1))) + " 21:04", reason: "終了時刻を間違えました",
      after: { end: "19:30", job: "ロケ, 積み込み" },
      diff: "終了：" + r.end + " → 19:30\n稼働内容：" + r.job + " → ロケ, 積み込み" });
    const y = RECORDS["山田"] || [], yr = y[y.length - 3];
    if (yr) REQS.push({ reqId: "q0", name: "山田", kind: "修正", targetDate: yr.date, recId: yr.id, status: "承認", at: "", note: "" });
  })();

  /* ---------- 画面の状態 ---------- */
  const S = { f: {}, me: "山田", tab: "me", offset: 0, aoffset: 0, target: null, sel: null, bonusName: null, unlock: {}, form: null, chk: null };

  function home() {
    const meS = STAFF.find((s) => s.name === S.me);
    const viewing = S.target || S.me, isSelf = viewing === S.me;
    const cyc = cycle(S.offset);
    const recs = (RECORDS[viewing] || []).filter((r) => r.date >= cyc.start && r.date <= cyc.end);
    const full = recs.filter((r) => r.type === "1日").length, half = recs.filter((r) => r.type !== "1日").length;
    const bonus = recs.reduce((a, r) => a + (r.bonus || 0), 0);
    const all = (RECORDS[viewing] || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const latest = all[0] ? { label: md(all[0].date), program: all[0].program, vehicle: all[0].vehicle } : null;
    return {
      me: { name: meS.name, role: meS.role, admin: meS.role !== "社員", boss: meS.role === "社長" },
      isSelf, viewing, offset: S.offset, cycle: cyc, records: recs, total: full + half * 0.5 + bonus, full, half, bonus,
      today: TODAY, checks: CHECKS[viewing] || {}, todayReported: (RECORDS[viewing] || []).some((r) => r.date === TODAY),
      requests: REQS.filter((q) => q.name === viewing), notices: [], pendingCount: REQS.filter((q) => q.status === "承認待ち").length,
      programs: PROGRAMS, vehicles: VEHICLES, jobs: JOBS, fullJobs: FULL_JOBS, latest, declaration: DECL,
    };
  }
  function admin() {
    const cyc = cycle(S.aoffset), dates = [], heat = [];
    for (let i = 13; i >= 0; i--) dates.push(addDays(T0, -i).getDate());
    STAFF.forEach((s) => {
      const by = {}; (RECORDS[s.name] || []).forEach((r) => (by[r.date] = (by[r.date] || 0) + r.hours));
      heat.push({ name: s.name, hours: dates.map((_, k) => by[ymd(addDays(T0, k - 13))] || 0) });
    });
    const totals = STAFF.map((s) => {
      const rs = (RECORDS[s.name] || []).filter((r) => r.date >= cyc.start && r.date <= cyc.end);
      const full = rs.filter((r) => r.type === "1日").length, half = rs.length - full, bonus = rs.reduce((a, r) => a + (r.bonus || 0), 0);
      return { name: s.name, full, half, bonus, pay: full + half * 0.5 + bonus };
    });
    const days = {}; STAFF.forEach((s) => (days[s.name] = (RECORDS[s.name] || []).filter((r) => r.date >= cyc.start && r.date <= cyc.end).slice().reverse()));
    const alerts = [];
    STAFF.forEach((s) => {
      let n = 0; for (let d = addDays(T0, -1); (RECORDS[s.name] || []).some((r) => r.date === ymd(d)); d = addDays(d, -1)) n++;
      if (CHECKS[s.name] && CHECKS[s.name]["出発"]) n++;
      if (n >= 7) alerts.push({ name: s.name, text: n + "連勤になっています" });
    });
    return {
      today: TODAY, cycle: cyc, offset: S.aoffset, dates, heat, totals, days, alerts,
      todayList: STAFF.map((s) => { const c = CHECKS[s.name] || {}; return { name: s.name, dep: c["出発"], ret: c["帰着"], reported: (RECORDS[s.name] || []).some((r) => r.date === TODAY) }; }),
      pending: REQS.filter((q) => q.status === "承認待ち"), canDecide: STAFF.find((s) => s.name === S.me).role === "社長",
      staff: STAFF, myName: S.me, config: CONFIG,
    };
  }

  /* ---------- 共通部品 ---------- */
  let toastT;
  function toast(t) { const x = $("toast"); x.textContent = t; x.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => x.classList.remove("on"), 2600); }
  // 本番は alert / confirm / prompt（スマホでは標準のダイアログ）。デモでは画面の中に同じ形で出す
  function dlg(text, btns, input) {
    return new Promise((res) => {
      const d = $("dlg");
      d.innerHTML = '<div class="azp-dlg-in"><p id="az-question">' + esc(text).replace(/\n/g, "<br>") + "</p>" + (input ? '<input type="text" id="az-dlgin" aria-labelledby="az-question" placeholder="' + esc(input) + '">' : "")
        + '<div class="azp-dlg-b">' + btns.map((b, i) => '<button data-i="' + i + '"' + (i === btns.length - 1 ? ' class="d"' : "") + ">" + esc(b) + "</button>").join("") + "</div></div>";
      const from=document.activeElement;
      d.classList.remove("hidden");
      const fields=[...d.querySelectorAll('input,button')];
      fields[0].focus({preventScroll:true});
      d.onkeydown=e=>{
        if(e.key==="Escape"){e.preventDefault();d.querySelector("button").click()}
        if(e.key==="Enter" && e.target.tagName==="INPUT" && !e.isComposing){e.preventDefault();fields.at(-1).click()}
        if(e.key==="Tab"){
          e.preventDefault();
          fields[(fields.indexOf(e.target)+(e.shiftKey?-1:1)+fields.length)%fields.length].focus();
        }
      };
      d.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const i = +b.dataset.i, v = input ? $("dlgin").value : null; d.classList.add("hidden"); from?.focus({preventScroll:true}); res(input ? (i === btns.length - 1 ? v : null) : i === btns.length - 1); };
    });
  }
  const alert2 = (t) => dlg(t, ["OK"]);
  const confirm2 = (t) => dlg(t, ["キャンセル", "OK"]);
  function openSheet(h) { $("sheetIn").innerHTML = h; $("sheet").classList.remove("hidden"); $("sheet").scrollTop = 0; }
  function closeSheet() { cancelShot(); $("sheet").classList.add("hidden"); }
  function head(t) { return '<div class="row" style="margin-bottom:6px"><div class="ttl" style="margin:0;font-size:18px">' + t + '</div><button class="x" data-a="closeSheet" aria-label="閉じる">×</button></div>'; }
  function busy(fn) { const b = $("busy"); b.classList.add("on"); setTimeout(() => { b.classList.remove("on"); fn(); }, 380); }
  const scrollTop = () => { Q(".azp-scroll").scrollTop = 0; };

  /* ---------- 描画 ---------- */
  let H, A;
  function render() {
    root.classList.toggle("manager", S.me==="森");
    Q(".azp-time").textContent=nowHM();
    H = home(); A = H.me.admin ? admin() : null;
    renderTop();
    ({ me: renderHome, all: renderAll, req: renderReq, staff: renderStaff })[S.tab]();
    const other = S.tab === "me" && !H.isSelf;
    Q(".azp").classList.toggle("other", other);
    $("back").classList.toggle("hidden", !other);
    renderGuide();
  }
  function renderTop() {
    const me = H.me;
    let h = '<div class="hd"><div><div class="sub">勤怠管理</div><div class="nm">' + esc(me.name) + ' さん</div></div><span class="badge">' + esc(me.role) + "</span></div>"
      + '<div class="own"><span>🔒</span><span>' + (me.admin
        ? "<b>" + esc(me.name) + "さん専用の" + (me.boss ? "社長" : "管理者") + "ページ</b>です。全員の稼働を直せるので、このURLは誰にも教えないでください。"
        : "<b>" + esc(me.name) + "さん専用のページ</b>です。見られるのはあなたの稼働だけです。URLは人に教えないでください。") + "</span></div>";
    if (me.admin) {
      const n = A.pending.length;
      h += '<div class="tabs">' + [["me", "自分"], ["all", "全体"], ["req", "申請"], ["staff", "社員・設定"]]
        .map((t) => '<button class="tab' + (S.tab === t[0] ? " on" : "") + '" data-a="go" data-v="' + t[0] + '">' + t[1] + (t[0] === "req" && n ? '<span class="dot">' + n + "</span>" : "") + "</button>").join("") + "</div>";
      if (S.tab !== "me") h += '<div class="note info" style="font-size:13px">🔒 「全体」「申請」「社員・設定」は、社長と管理者だけに出るタブです。社員のページにはありません。</div>';
    }
    $("top").innerHTML = h;
  }

  const STEP_HINT = ["出発前に", "帰着後に", "稼働を報告"];
  function todayCard() {
    const dep = H.checks["出発"], ret = H.checks["帰着"], rep = H.todayReported;
    const next = !dep && !rep ? "dep" : !ret && !rep ? "ret" : !rep ? "rep" : "done";
    const step = (n, key, label, done, right, act) => '<button class="st' + (done ? " done" : next === key ? " now" : "") + '"' + (act ? ' data-a="' + act + '"' : " disabled") + ">"
      + '<span class="c">' + (done ? "✓" : n) + '</span><span class="t">' + label + '</span><span class="r">' + right + "</span></button>";
    let h = '<div class="card"><div class="ttl" style="margin:0;font-size:17px">' + md(H.today) + "（" + wd(H.today) + '）</div><div class="steps">'
      + step(1, "dep", "出発チェック", !!dep, dep ? dep.time + "　写真 ›" : STEP_HINT[0], dep ? "photoDep" : next === "dep" ? "checkDep" : "")
      + step(2, "ret", "帰着チェック", !!ret, ret ? ret.time + "　写真 ›" : STEP_HINT[1], ret ? "photoRet" : dep && !rep ? "checkRet" : "")
      + step(3, "rep", "稼働を報告", rep, rep ? "済み" : STEP_HINT[2], rep ? "pickToday" : next === "rep" ? "reportNew" : "")
      + "</div>";
    if(next==="ret" && S.me==="山田")h+='<div class="note info">デモの時刻が19:45に進みました。</div>';
    if (next === "dep") h += '<button class="bigbtn" data-a="checkDep">① 出発チェックをする</button>';
    else if (next === "ret") h += '<button class="bigbtn" data-a="checkRet">② 帰着チェックをする</button>';
    else if (next === "rep") h += '<button class="bigbtn" data-a="reportNew">③ 稼働を報告する</button>';
    else h += '<div class="alldone">本日の報告は完了です</div>';
    if (next === "dep" || next === "ret") h += '<button class="linkbtn" data-a="reportNew">稼働だけ報告（別の日など）</button>';
    else if (next === "done") h += '<button class="linkbtn" data-a="reportNew">別の日の稼働を報告</button>';
    return h + "</div>";
  }

  function renderHome() {
    let h = "";
    if (!H.isSelf) h += '<div class="viewbar"><span>' + esc(H.viewing) + ' さんのページを見ています</span><button data-a="backToMe">戻る</button></div>';
    if (H.isSelf && H.me.admin && H.pendingCount) h += '<button class="alertbar" data-a="go" data-v="req">承認待ちの申請が ' + H.pendingCount + " 件あります　›</button>";
    if (H.isSelf) h += todayCard();
    else h += '<button class="btn w" style="margin:0 0 12px" data-a="reportNew">' + esc(H.viewing) + " さんの稼働を代わりに追加</button>";
    h += '<div class="card"><div class="row"><div class="sub">' + (H.isSelf ? "" : esc(H.viewing) + "さん　") + (H.offset === 0 ? "今月の稼働" : H.offset === -1 ? "先月の稼働" : -H.offset + "か月前の稼働") + "（" + esc(H.cycle.label) + "）</div>"
      + '<div class="cnav"><button data-a="moveCycle" data-v="-1" aria-label="前の期間"' + (H.offset <= -1 ? " disabled" : "") + '>‹</button> <button data-a="moveCycle" data-v="1"' + (H.offset >= 0 ? " disabled" : "") + ' aria-label="次の期間">›</button></div></div>'
      + '<div class="big">' + H.total + '<span style="font-size:18px"> 日</span></div>'
      + '<div class="sub">1日 × ' + H.full + "　／　0.5日 × " + H.half + (H.bonus ? "　／　特別加算 +" + H.bonus + "日" : "") + "</div></div>";
    const byDate = {}; H.records.forEach((r) => (byDate[r.date] = byDate[r.date] || []).push(r));
    const s = new Date(H.cycle.start + "T00:00:00"), e = new Date(H.cycle.end + "T00:00:00");
    h += '<div class="card"><div class="cal">' + WD.map((w) => '<div class="h">' + w + "</div>").join("");
    for (let i = 0; i < s.getDay(); i++) h += '<div class="d out"></div>';
    for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
      const ds = ymd(d), rs = byDate[ds]; let c = "d";
      if (rs) c += rs.some((r) => String(r.type).indexOf("0.5") < 0) ? " full" : " half";
      if (ds === H.today) c += " today";
      if (ds === S.sel) c += " sel";
      h += '<div class="' + c + '" data-a="pick" data-v="' + ds + '">' + d.getDate() + (ds === H.today ? "<small>今日</small>" : "") + "</div>";
    }
    h += '</div><div class="legend"><span><i style="background:var(--g1)"></i>1日</span><span><i style="background:var(--g2);border:1px solid var(--g1)"></i>0.5日</span>'
      + '<span><i style="background:#fff;border:2px solid #1e1e1c"></i>今日</span></div><div class="hint">日付を押すと、その日の内容が見られます</div></div>';
    if (S.sel) {
      const rs = byDate[S.sel] || [];
      h += '<div class="card" id="az-detail"><div class="ttl">' + md(S.sel) + "（" + wd(S.sel) + "）</div>";
      if (!rs.length) h += '<div class="sub">この日の報告はありません。</div>';
      rs.forEach((r) => {
        const half = String(r.type).indexOf("0.5") >= 0;
        h += '<div class="rec"><div class="row"><span class="pill ' + (half ? "warn" : "ok") + '">' + esc(r.type) + '</span><span class="sub">'
          + esc(r.start) + " 〜 " + esc(r.end) + (r.hours ? "（" + r.hours + "時間）" : "") + "</span></div>"
          + '<div style="margin-top:6px;font-weight:600">' + esc(r.program) + "</div>"
          + '<div class="sub">' + esc(r.vehicle) + '</div><div class="sub">' + esc(r.job) + "</div>"
          + (r.memo ? '<div class="sub">備考：' + esc(r.memo) + "</div>" : "")
          + (r.bonus ? '<div class="sub" style="color:var(--pri);font-weight:600">特別加算 +' + r.bonus + "日</div>" : "");
        if (H.me.admin) h += '<div class="g3"><button class="btn w" data-a="reportDirect" data-v="' + r.id + '">直接修正</button><button class="btn w" data-a="bonus" data-v="' + r.id + '">特別加算</button><button class="btn w dan" data-a="delDirect" data-v="' + r.id + '">削除</button></div>';
        else h += '<div class="g2"><button class="btn w" data-a="reportReq" data-v="' + r.id + '">修正を申請</button><button class="btn w dan" data-a="delReq" data-v="' + r.id + '">削除を申請</button></div>';
        h += "</div>";
      });
      h += "</div>";
    }
    if (H.requests.length) {
      h += '<div class="card"><div class="ttl">申請・変更の状況</div>';
      H.requests.forEach((q) => {
        const c = q.status === "承認" ? "ok" : q.status === "却下" ? "dan" : "warn";
        h += '<div class="row" style="padding:6px 0;border-top:1px solid var(--line)"><span>' + md(q.targetDate) + " の" + esc(q.kind) + '</span><span class="pill ' + c + '">' + esc(q.status) + "</span></div>"
          + (q.note ? '<div class="sub">社長より：' + esc(q.note) + "</div>" : "");
      });
      h += "</div>";
    }
    $("view").innerHTML = h;
  }

  /* ---------- 報告フォーム ---------- */
  function nowRound() { return "19:45"; }
  function timePick(p, val, maxH) {
    const m = String(val || "").match(/(\d{1,2}):(\d{2})/); let hh = m ? +m[1] : 8; const mm = m ? Math.floor(+m[2] / 15) * 15 : 0; if (hh > maxH) hh = maxH;
    let h = '<div class="tp"><select aria-label="' + (p==="s"?"開始":"終了") + '（時）" id="az-f_' + p + 'h">';
    for (let i = 0; i <= maxH; i++) h += '<option value="' + i + '"' + (i === hh ? " selected" : "") + ">" + i + " 時</option>";
    return h + '</select><select aria-label="' + (p==="s"?"開始":"終了") + '（分）" id="az-f_' + p + 'm">' + [0, 15, 30, 45].map((x) => '<option value="' + x + '"' + (x === mm ? " selected" : "") + ">" + pad(x) + " 分</option>").join("") + "</select></div>";
  }
  const tv = (p) => pad($("f_" + p + "h").value) + ":" + pad($("f_" + p + "m").value);
  function programPick(cur) {
    const inList = cur && PROGRAMS.indexOf(cur) >= 0, isNew = cur && !inList;
    return '<select id="az-f_program" data-ch="prog"><option value="">選んでください</option>' + PROGRAMS.map((x) => "<option" + (x === cur ? " selected" : "") + ">" + esc(x) + "</option>").join("")
      + '<option value="__new"' + (isNew ? " selected" : "") + '>＋ 新しい番組を入力</option></select><input type="text" id="az-f_programNew" class="mt6' + (isNew ? "" : " hidden") + '" aria-label="番組名" placeholder="番組名" value="' + (isNew ? esc(cur) : "") + '">';
  }
  function vehiclePick(cur) {
    const inList = cur && VEHICLES.indexOf(cur) >= 0, isNew = cur && !inList;
    return '<select id="az-f_vehicle" data-ch="veh"><option value="">選んでください</option>' + VEHICLES.map((x) => "<option" + (x === cur ? " selected" : "") + ">" + esc(x) + "</option>").join("")
      + '<option value="__new"' + (isNew ? " selected" : "") + '>＋ 新しい車両を入力</option></select>'
      + '<div id="az-f_vNew" class="' + (isNew ? "" : "hidden") + '"><div class="g2 mt6"><input type="text" id="az-f_vName" aria-label="車両名（例：スタバス）" placeholder="車両名（例：スタバス）"><input type="tel" id="az-f_vPlate" inputmode="numeric" maxlength="4" aria-label="ナンバー4桁" placeholder="ナンバー4桁"></div>'
      + '<label class="unk"><input type="checkbox" id="az-f_vUnk">ナンバーがわからない</label></div>';
  }
  const findRec = (id) => Object.values(RECORDS).flat().find((x) => x.id === id);
  function openReport(mode, id) {
    const r = id ? findRec(id) : null;
    let date = H.today, st = "08:00", en = nowRound();
    if (r) { date = r.date; st = r.start; en = r.end; }
    else if (H.isSelf) { if (H.checks["出発"]) st = H.checks["出発"].round; if (H.checks["帰着"]) en = H.checks["帰着"].round; }
    const rj = r ? r.job.split(/,\s*/) : [], other = rj.filter((j) => JOBS.indexOf(j) < 0).join(", ");
    S.form = { mode, id };
    let h = head({ new: "稼働を報告", req: "修正を申請", direct: "報告を直接修正" }[mode]);
    if (!H.isSelf) h += '<div class="note warn" style="margin-top:6px">' + esc(H.viewing) + " さんの報告を" + (r ? "修正します" : "代わりに追加します") + "</div>";
    if (r) h += '<div class="sub">' + md(r.date) + "（" + wd(r.date) + "）の報告</div>";
    if (mode === "new" && H.latest) h += '<button class="btn w ghost" data-a="copyLatest">' + (H.latest.label===md(ymd(addDays(T0,-1)))?"昨日":"前回") + "（" + H.latest.label + "）の番組・車両を使う</button>";
    h += '<label class="l" for="az-f_date">稼働日</label><input type="date" id="az-f_date" value="' + date + '">'
      + '<div class="g2"><div><label class="l">開始</label>' + timePick("s", st, 23) + '</div><div><label class="l">終了（深夜は24時〜）</label>' + timePick("e", en, 32) + "</div></div>";
    if (!r && H.isSelf && H.checks["出発"]) h += '<div class="note info" id="az-autofill"><b>チェック時刻を自動入力</b><br>出発 07:10 → 開始 07:15（15分単位）' + (H.checks["帰着"] ? '<br>帰着 19:45 → 終了 19:45' : '')+'</div>';
    h += '<label class="l" for="az-f_program">番組名</label>' + programPick(r ? r.program : "") + '<label class="l" for="az-f_vehicle">車両</label>' + vehiclePick(r ? r.vehicle : "")
      + '<label class="l">稼働内容（複数選べます）</label><div class="chips">'
      + JOBS.map((j) => '<label class="chip"><input type="checkbox" name="az-job" value="' + j + '"' + (rj.indexOf(j) >= 0 ? " checked" : "") + "><span>" + j + "</span></label>").join("") + "</div>"
      + '<input type="text" id="az-f_jobOther" class="mt6" aria-label="「その他」の内容（例：空港送迎）" placeholder="「その他」の内容（例：空港送迎）" value="' + esc(other) + '">'
      + '<div id="az-badge" class="badge2"></div><label class="l" for="az-f_memo">備考（任意）</label><textarea id="az-f_memo" rows="2">' + esc(r ? r.memo : "") + "</textarea>";
    if (mode === "req") h += '<label class="l" for="az-f_reason">修正の理由（任意）</label><input type="text" id="az-f_reason" aria-label="例：終了時刻を間違えました" placeholder="例：終了時刻を間違えました">';
    h += '<button class="btn pri w" id="az-f_send" style="margin-top:20px" data-a="sendReport">' + { new: "報告を送信する", req: "確認画面へ進む", direct: "この内容で修正する" }[mode] + "</button>";
    openSheet('<div id="az-f_body">' + h + '</div><div id="az-f_conf" class="hidden"></div>');
    badge();
  }
  function copyLatest() {
    const L = H.latest; if (!L) return;
    for(const [id,v] of [["f_program",L.program],["f_vehicle",L.vehicle]]){
      const el=$(id);
      if(![...el.options].some(o=>o.value===v)) el.add(new Option(v,v));
    }
    $("f_program").value = L.program; $("f_vehicle").value = L.vehicle;
    $("f_programNew").classList.add("hidden"); $("f_vNew").classList.add("hidden");
    toast("番組と車両を反映しました");
  }
  function badge() {
    const js = [...root.querySelectorAll("input[name=az-job]:checked")].map((x) => x.value), b = $("badge"); if (!b) return;
    b.textContent = !js.length ? "稼働内容を選ぶと、1日か0.5日かが自動で決まります" : "この報告は「" + (js.some((j) => FULL_JOBS.indexOf(j) >= 0) ? "1日" : "0.5日") + "」として数えます";
  }
  function collectReport() {
    const pv = $("f_program").value, program = pv === "__new" ? $("f_programNew").value.trim() : pv;
    let vehicle = $("f_vehicle").value;
    if (vehicle === "__new") { const n = $("f_vName").value.trim(), p = $("f_vPlate").value.trim(); vehicle = n ? n + " (" + ($("f_vUnk").checked || !p ? "不明" : p) + ")" : ""; }
    const jobs = [...root.querySelectorAll("input[name=az-job]:checked")].map((x) => x.value);
    const other = $("f_jobOther").value.trim();
    return { date: $("f_date").value, start: tv("s"), end: tv("e"), program, vehicle, jobs, job: jobs.concat(other ? [other] : []).join(", "), memo: $("f_memo").value.trim() };
  }
  async function sendReport() {
    const p = collectReport(), F = S.form;
    if(!p.date || p.end<=p.start) return alert2("日付と開始・終了時刻を確認してください。");
    if (!p.program) return alert2("番組名を選んでください。");
    if (!p.vehicle) return alert2("車両を選んでください。");
    if (!p.jobs.length) return alert2("稼働内容を1つ以上選んでください。");
    const who = H.viewing;
    if (F.mode === "new") {
      const ex = (RECORDS[who] || []).find((r) => r.date === p.date);
      if (ex) {
        if (H.me.admin) { if (!(await confirm2(md(p.date) + " はすでに報告があります。\n\n" + ex.start + "〜" + ex.end + "　" + ex.program + "\n\n今の内容で上書きしますか？"))) return; Object.assign(ex, p, { type: typeOf(p.jobs), hours: hoursOf(p.start, p.end) }); closeSheet(); toast("上書きしました"); render(); return; }
        await alert2(md(p.date) + " はすでに報告があります。\n内容を変えたいときは、カレンダーでその日を押して「修正を申請」してください。");
        closeSheet(); S.sel = p.date; render(); return;
      }
      const b = $("f_send"); b.disabled = true; b.textContent = "送信中…";
      busy(() => { mkRec(who, p.date, p); closeSheet(); toast("報告しました。お疲れさまでした"); render(); });
    } else if (F.mode === "req") {
      showReqConfirm(p);
    } else {
      const r = findRec(F.id); Object.assign(r, p, { type: typeOf(p.jobs), hours: hoursOf(p.start, p.end) });
      busy(() => { closeSheet(); toast("修正しました"); render(); });
    }
  }
  const FIELD_LABEL = [["date", "稼働日"], ["type", "区分"], ["start", "開始"], ["end", "終了"], ["program", "番組"], ["vehicle", "車両"], ["job", "稼働内容"], ["memo", "備考"]];
  const showVal = (k, v) => (!v ? "なし" : k === "date" ? md(v) + "（" + wd(v) + "）" : v);
  function showReqConfirm(p) {
    const F = S.form, r = findRec(F.id), after = Object.assign({}, p, { type: typeOf(p.jobs) });
    const diffs = FIELD_LABEL.filter((f) => String(r[f[0]] || "") !== String(after[f[0]] || ""));
    if (!diffs.length) return alert2("変更された項目がありません。\n直したい項目を変えてから進んでください。");
    F.pending = { p, reason: $("f_reason").value, diffs, r };
    let h = head("申請内容の確認") + '<div class="sub" style="margin-bottom:6px">' + md(r.date) + "（" + wd(r.date) + "）の報告を、次のように変更する申請をします。</div>";
    diffs.forEach((f) => { h += '<div class="cmp"><div class="k">' + f[1] + '</div><div class="b">' + esc(showVal(f[0], r[f[0]])) + '</div><div class="a">→ ' + esc(showVal(f[0], after[f[0]])) + "</div></div>"; });
    if (F.pending.reason) h += '<div class="cmp"><div class="k">理由</div><div>' + esc(F.pending.reason) + "</div></div>";
    h += '<button class="btn pri w" style="margin-top:16px" data-a="sendReq">この内容で申請を確定する</button><button class="btn w" data-a="backToForm">戻って直す</button>';
    $("f_conf").innerHTML = h; $("f_body").classList.add("hidden"); $("f_conf").classList.remove("hidden"); $("sheet").scrollTop = 0;
  }
  function sendReq() {
    const P = S.form.pending;
    busy(() => {
      REQS.unshift({ reqId: "q" + (++uid), name: H.viewing, kind: "修正", targetDate: P.r.date, recId: P.r.id, status: "承認待ち", at: md(TODAY) + " " + nowHM(), reason: P.reason,
        after: Object.assign({}, P.p), diff: P.diffs.map((f) => f[1] + "：" + showVal(f[0], P.r[f[0]]) + " → " + showVal(f[0], f[0] === "type" ? typeOf(P.p.jobs) : P.p[f[0]])).join("\n") });
      S.f.req = 1; doneSheet("修正の申請を送りました", "社長が承認すると、カレンダーに反映されます。<br>結果はホームの「申請・変更の状況」で確認できます。");
      render();
    });
  }
  function doneSheet(title, text) { openSheet('<div class="done-ic">✓</div><div class="done-t">' + title + '</div><div class="done-s">' + text + '</div><button class="btn pri w" style="margin-top:16px" data-a="closeSheet">閉じる</button>'); }
  function delReq(id) {
    const r = findRec(id);
    openSheet(head("削除の申請") + '<div class="sub">この日の報告を削除する申請をします。社長が承認すると、この報告は消えます。</div>'
      + '<div class="sumbox"><b>' + md(r.date) + "（" + wd(r.date) + "）</b>　" + esc(r.type) + "<br>" + esc(r.start) + " 〜 " + esc(r.end) + "　" + esc(r.program) + '<br><span class="sub">' + esc(r.vehicle) + "　" + esc(r.job) + "</span></div>"
      + '<label class="l" for="az-d_reason">削除する理由（任意）</label><input type="text" id="az-d_reason" aria-label="例：日付を間違えて報告しました" placeholder="例：日付を間違えて報告しました">'
      + '<button class="btn danfill w" style="margin-top:16px" data-a="sendDelReq" data-v="' + id + '">削除を申請する</button><button class="btn w" data-a="closeSheet">やめる</button>');
  }
  function sendDelReq(id) {
    const r = findRec(id), reason = $("d_reason").value;
    busy(() => {
      REQS.unshift({ reqId: "q" + (++uid), name: H.viewing, kind: "削除", targetDate: r.date, recId: id, status: "承認待ち", at: md(TODAY) + " " + nowHM(), reason, diff: r.start + "〜" + r.end + "　" + r.program + " の報告を削除" });
      S.f.req = 1; doneSheet("削除の申請を送りました", "社長が承認すると、この報告は消えます。<br>結果はホームの「申請・変更の状況」で確認できます。"); render();
    });
  }
  async function delDirect(id) {
    if (!(await confirm2("この報告を削除しますか？\n（記録は残るので、あとから戻すこともできます）"))) return;
    const r = findRec(id); RECORDS[r.name] = RECORDS[r.name].filter((x) => x.id !== id); S.sel = null; toast("削除しました"); render();
  }
  function openBonus(id) {
    const r = findRec(id);
    openSheet(head("特別加算") + '<div class="sub" style="margin-bottom:10px">' + esc(r.name) + " さん　" + md(r.date) + "（" + wd(r.date) + "）</div>"
      + '<div class="g3">' + [[0, "なし"], [0.5, "+0.5日"], [1, "+1日"]].map((v) => '<button class="btn' + (Number(r.bonus) === v[0] ? " on" : "") + '" data-a="saveBonus" data-v="' + id + "|" + v[0] + '">' + v[1] + "</button>").join("") + "</div>"
      + '<div class="hint" style="margin-top:12px">特別加算は、本人のページと管理者にだけ表示されます。締めPDFの合計日数にも入ります。</div>');
  }

  /* ---------- 出発・帰着チェック（カメラの代わりに見本の写真を使います） ---------- */
  const SHOT = {
    "免許証": "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#3a3a3c"/><g transform="rotate(0 160 100)"><rect x="40" y="36" width="240" height="140" rx="12" fill="#eef5ea"/><rect x="40" y="148" width="240" height="20" fill="#9cc79a"/><rect x="56" y="58" width="58" height="72" rx="4" fill="#b9c7cf"/><circle cx="85" cy="81" r="13" fill="#53708e"/><path d="M62 123v-6q23-35 46 0v6" fill="#53708e"/><text x="164" y="125" font-size="11" fill="#476178">SAMPLE</text><rect x="128" y="62" width="120" height="9" rx="4" fill="#9fb2a7"/><rect x="128" y="82" width="90" height="9" rx="4" fill="#9fb2a7"/><rect x="128" y="102" width="110" height="9" rx="4" fill="#9fb2a7"/><text x="160" y="196" font-size="11" fill="#fff" text-anchor="middle" font-family="sans-serif"></text></g></svg>'),
    "検知器": "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#2c2c2e"/><rect x="120" y="20" width="80" height="160" rx="18" fill="#111" stroke="#48484a" stroke-width="3"/><rect x="132" y="44" width="56" height="40" rx="6" fill="#a6f0b0"/><text x="160" y="70" font-size="17" font-weight="700" fill="#0b3d14" text-anchor="middle" font-family="monospace">0.00</text><text x="160" y="80" font-size="7" fill="#0b3d14" text-anchor="middle" font-family="sans-serif">mg/L</text><circle cx="160" cy="118" r="11" fill="#3a3a3c"/><text x="160" y="196" font-size="11" fill="#fff" text-anchor="middle" font-family="sans-serif"></text></svg>'),
  };
  function shotBox(role, how) { return '<button class="btn w" id="az-c_btn_' + role + '" data-a="pickImg" data-v="' + role + '">' + how + '</button><img id="az-c_prev_' + role + '" class="prev hidden" alt="' + role + 'の写真">'; }
  function openCheck(kind) {
    S.chk = { kind, photos: {} };
    const dep = kind === "出発";
    const step = (n,title)=>'<div class="step"><div class="sn">'+n+'</div><b>'+title+'</b></div>';
    let h = head(kind + "チェック");
    if(dep) h+=step(1,"免許証を撮影")+shotBox("免許証","カメラを起動");
    h+=step(dep?2:1,"アルコール検知器の結果を追加")+shotBox("検知器","測定結果を撮影");
    if(dep) h+=step(3,"確認")+'<label class="decl"><input type="checkbox" id="az-c_ok"><span>'+esc(DECL)+'</span></label>';
    h+='<button class="btn pri w" id="az-c_send" data-a="sendCheck">'+kind+'を記録</button><div class="hint">撮影体験用の見本です。カメラは起動しません。</div>';
    openSheet(h);
  }
  function pickImg(role) {
    S.chk.pending=role;
    const panel=document.createElement("div");
    panel.className="viewfinder";
    panel.innerHTML='<button class="camera-close" data-a="cancelShot">戻る</button><p>'+ (role==="免許証"?"免許証":"検知器の表示")+'を枠に合わせます</p><div class="lens"><img alt="" src="'+SHOT[role]+'"><i></i></div><p>撮影シミュレーション</p><button class="shutter" data-a="capture" aria-label="シャッター"></button><b>タップして撮影</b>';
    Q(".azp").append(panel); panel.querySelector(".shutter").focus({preventScroll:true});
  }
  function cancelShot(){Q(".viewfinder")?.remove()}
  function capture(){
    const role=S.chk.pending;
    cancelShot();
    S.chk.photos[role]=SHOT[role];
    const img=$("c_prev_"+role);
    img.src=SHOT[role];img.classList.remove("hidden");
    const button=$("c_btn_"+role);
    button.textContent="✓ 撮影済み　撮り直す";
    button.focus({preventScroll:true});
    $("sheet").scrollTop=role==="免許証"?0:$("sheet").scrollHeight;
  }
  async function sendCheck() {
    const C = S.chk, dep = C.kind === "出発";
    if (dep && !C.photos["免許証"]) return alert2("免許証の写真を撮影してください。");
    if (!C.photos["検知器"]) return alert2("検知器の結果の画像を追加してください。");
    if (dep && !$("c_ok").checked) return alert2("確認欄にチェックを入れてください。");
    const b = $("c_send"); b.disabled = true; b.textContent = "送信中…";
    busy(() => {
      const m = dep ? 435 : 1185;
      const rec = { time: dep?"07:10":"19:45", round: pad(Math.floor(m / 60)) + ":" + pad(m % 60), files: dep ? "dep" : "ret" };
      (CHECKS[H.viewing] = CHECKS[H.viewing] || {})[C.kind] = rec;
      render();
      if (dep) { closeSheet(); toast("07:10　いってらっしゃい！"); return; }
      openSheet(head("帰着チェック完了") + "<p>" + rec.time + " に記録しました。</p>"
        + (H.todayReported ? '<p class="sub">今日の稼働はもう報告済みです。</p><button class="btn w" data-a="closeSheet">閉じる</button>'
          : '<p class="sub">最後に、今日の稼働を報告してください。</p><button class="bigbtn" data-a="reportFromSheet">③ 稼働を報告する</button><button class="btn w" data-a="closeSheet">あとで</button>'));
    });
  }
  function photo(kind) {
    const srcs = kind === "dep" ? [SHOT["免許証"], SHOT["検知器"]] : [SHOT["検知器"]];
    openSheet(head("写真") + '<div class="sub">' + (kind === "dep" ? "出発チェック" : "帰着チェック") + "</div>" + srcs.map((s) => '<img class="prev" src="' + s + '" alt="チェックの写真">').join(""));
  }

  /* ---------- 全体（管理者） ---------- */
  const heatColor = (x) => (x <= 0 ? "" : x < 10 ? "var(--h1)" : x < 13 ? "var(--h2)" : "var(--h3)");
  function renderAll() {
    let h = '<button class="btn w pri" style="margin:0 0 12px" data-a="previewClosing">締めファイルの見本を見る</button><div class="card"><div class="ttl">今日の動き　' + md(A.today) + "（" + wd(A.today) + '）</div><table class="tb"><tr><th>社員</th><th>出発</th><th>帰着</th><th>報告</th></tr>'
      + A.todayList.map((t) => '<tr><td><button class="lnk" style="font-size:14px" data-a="viewPerson" data-v="' + esc(t.name) + '">' + esc(t.name) + "</button></td>"
        + "<td>" + (t.dep ? '<button class="lnk" data-a="photo" data-v="dep">' + t.dep.time + "</button>" : "") + "</td>"
        + "<td>" + (t.ret ? '<button class="lnk" data-a="photo" data-v="ret">' + t.ret.time + "</button>" : t.dep ? '<span class="pill info">稼働中</span>' : "") + "</td>"
        + "<td>" + (t.reported ? '<span class="ok-t">✓</span>' : "") + "</td></tr>").join("")
      + '</table><div class="hint">空欄の人は、今日はまだ動きがありません（休みの人を含む）。時刻を押すと写真が見られます。</div></div>';
    if (A.alerts.length) h += '<div class="card"><div class="ttl">気になるスタッフ</div>' + A.alerts.map((a) => '<div class="note dan"><b>' + esc(a.name) + "さん</b>　" + esc(a.text) + "</div>").join("") + "</div>";
    h += '<div class="card"><div class="ttl">直近2週間の拘束時間</div><div class="hm"><div></div>' + A.dates.map((d) => '<div class="dl">' + d + "</div>").join("");
    A.heat.forEach((r) => { h += '<div class="n">' + esc(r.name) + "</div>" + r.hours.map((x) => '<div class="c" style="' + (x ? "background:" + heatColor(x) : "") + '"></div>').join(""); });
    h += '</div><div class="legend"><span><i style="background:var(--h1)"></i>10時間未満</span><span><i style="background:var(--h2)"></i>10〜13時間</span><span><i style="background:var(--h3)"></i>13時間以上</span></div></div>';
    h += '<div class="card"><div class="row"><div class="ttl" style="margin:0">稼働日数　' + esc(A.cycle.label) + '</div><div class="cnav"><button data-a="moveA" data-v="-1" aria-label="前の期間"' + (A.offset <= -1 ? " disabled" : "") + '>‹</button> <button data-a="moveA" data-v="1"' + (A.offset >= 0 ? " disabled" : "") + ' aria-label="次の期間">›</button></div></div>'
      + '<table class="tb"><tr><th>社員</th><th>1日</th><th>0.5日</th><th>特別加算</th><th>合計</th></tr>'
      + A.totals.map((t) => '<tr><td><button class="lnk" style="font-size:14px" data-a="viewPerson" data-v="' + esc(t.name) + '">' + esc(t.name) + "</button></td><td>" + t.full + "</td><td>" + t.half + "</td><td>" + (t.bonus ? "+" + t.bonus : "－") + "</td><td><b>" + t.pay + "日</b></td></tr>").join("")
      + '</table><div class="hint">名前を押すと、その人のページを開いて直接修正できます</div><button class="btn pri w" data-a="closing">締めファイル（PDF）を作る</button></div>';
    const names = Object.keys(A.days), cur = S.bonusName && A.days[S.bonusName] ? S.bonusName : "";
    h += '<div class="card"><div class="ttl">特別加算をつける</div><div class="sub" style="margin-bottom:8px">深夜ロケのねぎらいなどで、日数を上乗せするときに使います。本人と管理者にだけ見えます。</div>'
      + '<select aria-label="社員" data-ch="bonusName"><option value="">社員を選んでください</option>' + names.map((n) => "<option" + (n === cur ? " selected" : "") + ">" + esc(n) + "</option>").join("") + "</select>";
    if (cur) {
      const list = A.days[cur];
      h += '<div class="daylist mt6">' + (list.length ? list.map((d) => '<button data-a="bonus" data-v="' + d.id + '"><span>' + md(d.date) + "（" + wd(d.date) + "）　" + esc(d.program) + "</span>"
        + (d.bonus ? '<span class="pill ok">+' + d.bonus + "日</span>" : '<span class="sub">つける ›</span>') + "</button>").join("") : '<div class="sub" style="padding:10px 0">この期間の稼働はありません。</div>') + "</div>";
    }
    $("view").innerHTML = h + "</div>";
  }
  function closing() {
    const warn = A.pending.length ? ["承認待ちの申請が " + A.pending.length + " 件あります。先に確認してください。"] : [];
    let h = head("締めファイルを作る") + '<div class="sub" style="margin-bottom:10px">対象期間：' + esc(A.cycle.label) + "</div>";
    warn.forEach((x) => (h += '<div class="note dan">' + esc(x) + "</div>"));
    if (!warn.length) h += '<div class="note info">問題はありません。</div>';
    h += '<div class="sub" style="margin:10px 0">作られるもの：1ページ目に全体のまとめ、2ページ目から1人1ページの実績。あわせて、1人ずつのPDFも同じフォルダに保存されます。</div>';
    h += warn.length ? '<button class="btn w" data-a="goReqClose">申請を確認する</button>' : '<button class="btn pri w" id="az-cl_go" data-a="doClosing">集計結果を確認</button>';
    openSheet(h);
  }

  /* ---------- 申請 ---------- */
  function renderReq() {
    let h = '<div class="card"><div class="ttl">承認待ちの申請（' + A.pending.length + "件）</div>";
    if (!A.pending.length) h += '<div class="sub">いまは申請はありません。</div>';
    A.pending.forEach((q) => {
      h += '<div class="rec"><div class="row"><b>' + esc(q.name) + "さん　" + md(q.targetDate) + " の" + esc(q.kind) + '</b><span class="sub">' + esc(q.at) + "</span></div><pre>" + esc(q.diff) + "</pre>"
        + (q.reason ? '<div class="sub">理由：' + esc(q.reason) + "</div>" : "")
        + (A.canDecide ? '<div class="g2"><button class="btn pri w" data-a="decideOk" data-v="' + q.reqId + '">承認する</button><button class="btn w" data-a="decideNg" data-v="' + q.reqId + '">却下する</button></div>' : '<div class="hint">社長の承認待ちです</div>') + "</div>";
    });
    $("view").innerHTML = h + "</div>";
  }
  async function decide(id, ok) {
    const q = REQS.find((x) => x.reqId === id); let note = "";
    if (ok) { if (!(await confirm2("この申請を承認して、報告を変更しますか？"))) return; }
    else { note = await dlg("却下の理由（本人のページに表示されます・任意）", ["キャンセル", "OK"], "理由"); if (note === null) return; }
    q.status = ok ? "承認" : "却下"; q.note = note; S.f.decided = 1;
    if (ok) {
      const r = findRec(q.recId);
      if (r && q.kind === "削除") RECORDS[r.name] = RECORDS[r.name].filter((x) => x.id !== r.id);
      else if (r && q.after) { Object.assign(r, q.after); r.type = typeOf(r.job.split(/,\s*/)); r.hours = hoursOf(r.start, r.end); }
    }
    toast(ok ? "承認しました" : "却下しました"); render();
  }

  /* ---------- 社員・設定 ---------- */
  async function addStaff(){
    const name=(await dlg("社員名を入力（架空の名前）",["戻る","追加"],"例：青木"))?.trim();
    if(!name || !A?.canDecide)return;
    if(name.length>10 || name in Object.prototype || STAFF.some(x=>x.name===name))return alert2("重複しない名前を10文字以内で入力してください。");
    STAFF.unshift({name,role:"社員"}); S.f.staff=true; render();toast(name+"さんを追加しました");
  }
  function previewClosing(){
    S.f.closing=1;renderGuide();
    const rows=A.totals.map(t=>'<tr><td>'+esc(t.name)+'</td><td>'+t.full+'</td><td>'+t.half+'</td><td>'+t.bonus+'</td><td><b>'+t.pay+'</b></td></tr>').join("");
    const parts=A.totals.map(t=>'<details><summary>'+esc(t.name)+'　'+t.pay+'日</summary>'+ (A.days[t.name].map(r=>'<p>'+md(r.date)+'　'+esc(r.start)+' – '+esc(r.end)+'　'+esc(r.type)+'</p>').join("")||'記録なし')+'</details>').join("");
    openSheet(head("締めファイルの見本")+'<div class="paper"><small>見本</small><h3>月間稼働集計</h3><p>'+A.cycle.label+'</p><table class="tb"><tr><th>氏名</th><th>1日</th><th>半日</th><th>加算</th><th>計</th></tr>'+rows+'</table><h4>個人別の明細</h4>'+parts+'</div><p class="hint">デモ用の仮集計です。未承認の変更は含みません。</p>');
  }
  function renderStaff() {
    const boss = A.canDecide; let h = '<div class="card"><div class="ttl">社員</div>';
    if(boss) h+='<button class="btn w pri" data-a="addStaff">＋ 社員を追加</button>';
    A.staff.forEach((s) => {
      h += '<div class="rec"><div class="row"><b>' + esc(s.name) + "</b>";
      if (boss && s.role !== "社長") h += '<select style="width:auto;height:36px;font-size:14px" aria-label="' + esc(s.name) + 'さんの権限" data-ch="role" data-v="' + esc(s.name) + '">' + ["社員", "管理者"].map((r) => "<option" + (r === s.role ? " selected" : "") + ">" + r + "</option>").join("") + "</select>";
      else h += '<span class="pill ok">' + esc(s.role) + "</span>";
      h += '</div><div class="g2"><button class="btn w sm" data-a="demoOnly">LINEで本人に送る</button><button class="btn w sm" data-a="demoOnly">URLをコピー</button></div></div>';
    });
    h += '<div class="hint" style="margin-top:10px">・管理者：全員の稼働を見て直接直せます（承認は社長だけ）。事務の人や補佐の人に。<br>・URLは本人に送るためのボタンです。ここから開くと、その人として操作することになるため「開く」ボタンは置いていません。</div></div>';
    if (boss) {
      h += '<div class="card"><div class="ttl">設定</div>';
      A.config.forEach((c, i) => {
        h += '<label class="l">' + esc(c.item) + "</label>";
        if (c.locked && !S.unlock[i]) h += '<div class="locked"><span>🔒 ' + esc(c.value) + '</span><button class="btn sm" data-a="demoOnly">変更する</button></div>';
        else h += '<div class="row"><input type="text" aria-label="' + esc(c.item) + '" value="' + esc(c.value) + '"><button class="btn sm" data-a="demoOnly">保存</button></div>';
        h += '<div class="hint">' + esc(c.note) + "</div>";
      });
      h += "</div>";
    }
    $("view").innerHTML = h;
  }

  /* ---------- 操作（クリック・変更） ---------- */
  const ACT = {
    go: (v) => { if (v === "all") S.f.all = 1; S.tab = v; if (v === "me" && S.target) { S.target = null; S.offset = 0; S.sel = null; } render(); scrollTop(); },
    backToMe: () => { S.tab = "me"; S.target = null; S.offset = 0; S.sel = null; busy(() => { render(); scrollTop(); }); },
    moveCycle: (v) => { S.offset += +v; S.sel = null; busy(render); },
    moveA: (v) => { S.aoffset += +v; busy(render); },
    pick: (v) => { S.sel = v; render(); setTimeout(() => { const el = $("detail"), sc = Q(".azp-scroll"); if (el) sc.scrollTo({ top: el.offsetTop - 8, behavior: "smooth" }); }, 50); },
    pickToday: () => ACT.pick(TODAY),
    checkDep: () => openCheck("出発"), checkRet: () => openCheck("帰着"),
    photoDep: () => photo("dep"), photoRet: () => photo("ret"), photo: (v) => photo(v),
    reportNew: () => openReport("new"), reportReq: (v) => openReport("req", v), reportDirect: (v) => openReport("direct", v),
    reportFromSheet: () => { closeSheet(); openReport("new"); },
    copyLatest, sendReport, sendReq, sendCheck, closing,
    backToForm: () => { $("f_conf").classList.add("hidden"); $("f_body").classList.remove("hidden"); },
    delReq, sendDelReq, delDirect, bonus: openBonus,
    saveBonus: (v) => { const [id, n] = v.split("|"); findRec(id).bonus = +n; closeSheet(); toast(+n ? "特別加算 +" + n + "日 を付けました" : "特別加算を外しました"); render(); },
    pickImg, capture, cancelShot, closeSheet, addStaff, previewClosing,
    viewPerson: (v) => { if (v !== S.me) S.f.viewed = 1; S.tab = "me"; S.target = v === S.me ? null : v; S.offset = 0; S.sel = null; busy(() => { render(); scrollTop(); }); },
    decideOk: (v) => decide(v, true), decideNg: (v) => decide(v, false),
    goReqClose: () => { closeSheet(); ACT.go("req"); },
    doClosing: previewClosing,
    demoOnly: () => toast("デモのため、この操作は保存・送信されません"),
  };
  root.addEventListener("click", (e) => {
    const el = e.target.closest("[data-a]"); if (!el || !root.contains(el) || el.disabled) return;
    const f = ACT[el.dataset.a]; if (f) { e.preventDefault(); f(el.dataset.v); }
  });
  root.addEventListener("change", (e) => {
    const t = e.target;
    if (t.name === "az-job") return badge();
    if(t.id==="az-f_date" && $("autofill")) $("autofill").hidden=t.value!==TODAY;
    const ch = t.dataset.ch; if (!ch) return;
    if (ch === "prog") $("f_programNew").classList.toggle("hidden", t.value !== "__new");
    if (ch === "veh") $("f_vNew").classList.toggle("hidden", t.value !== "__new");

    if (ch === "bonusName") { S.bonusName = t.value; render(); }
    if (ch === "role") { STAFF.find((s) => s.name === t.dataset.v).role = t.value; toast(t.dataset.v + "さんを「" + t.value + "」にしました"); render(); }
  });

  /* ---------- 右側の「触ってみる順番」 ---------- */
  function renderGuide() {
    const ol = document.querySelector("[data-azsteps]"); if (!ol) return;
    const c = CHECKS["山田"] || {}, rep = (RECORDS["山田"] || []).some((r) => r.date === TODAY);
    const list = S.me === "山田" ? [
      ["出発チェック", "07:10　免許証と測定結果を撮影。", !!c["出発"]],
      ["帰着チェック", "19:45に進み、再び測定結果を記録。", !!c["帰着"]],
      ["稼働を報告", "時刻は自動入力。昨日の番組と車両もワンタッチで反映。", rep],
      ["修正を申請", "日付を選び、社長に修正を申請。", !!S.f.req],
    ] : [
      ["申請を承認する", "「申請」タブで、社員からの修正申請を承認・却下", !!S.f.decided],
      ["全体を見る", "今日の出発・帰着、連勤の注意、2週間の拘束時間", !!S.f.all],
      ["社員の報告を修正する", "「全体」で社員名を選び、報告を修正。", !!S.f.viewed],
      ["社員を追加する","「社員・設定」で、架空の名前を登録できます。", !!S.f.staff],
      ["締めファイルを見る", "「全体」で月間の集計と個人別明細を確認。", !!S.f.closing],
    ];
    const next = list.findIndex((x) => !x[2]), first = !list.some((x) => x[2]);
    ol.innerHTML = list.map((x, i) => '<li class="' + (x[2] ? "is-done" : i === next ? "is-next" : "") + '"><span class="azsteps__n">' + (x[2] ? "✓" : i + 1) + "</span><div><b>" + x[0] + (i === next ? "<em>" + (first ? "まずはここ" : "つぎはここ") + "</em>" : "") + "</b><small>" + x[1] + "</small></div></li>").join("");
  }

  /* ---------- スマホの枠を、置き場所の幅に合わせて縮める ---------- */
  const wrapEl = Q(".azstage__phone");
  function fit() { const s = Math.min(1, wrapEl.clientWidth / 399); wrapEl.style.setProperty("--s", s.toFixed(4)); }
  fit(); addEventListener("resize", fit);

  /* ---------- 外側の切りかえ（社員の画面 ⇄ 社長の画面） ---------- */
  const seg = document.querySelectorAll("[data-azrole]");
  seg.forEach((b) => b.addEventListener("click", () => {
    if(Q("#az-busy.on"))return;
    clearTimeout(toastT);$("toast").classList.remove("on");
    S.me = b.dataset.azrole; S.tab = S.me==="森"?"all":"me"; S.target = null; S.offset = 0; S.sel = null; S.aoffset = 0;
    seg.forEach((x) => x.setAttribute("aria-pressed", x === b)); closeSheet(); $("dlg").classList.add("hidden"); render(); scrollTop();
  }));

  render();

  /* ---------- まだ触っていない人へ：指がボタンを押してみせる。一度触ったら消える ---------- */
  const hint = document.createElement("div"); hint.className = "azhint"; hint.setAttribute("aria-hidden", "true");
  hint.innerHTML = '<p class="azhint__t"><b>さわれます</b><span></span></p><i class="azhint__r"></i><svg class="azhint__f" viewBox="0 0 24 24"><path d="M8 2a2 2 0 0 0-2 2v10.5l-.76-.76a2 2 0 0 0-2.83 2.82l3.6 3.6C7.5 21.14 9.2 22 12 22h2a8 8 0 0 0 8-8v-3a2 2 0 1 0-4 0v-1a2 2 0 0 0-4 0V9a2 2 0 0 0-4 0V4a2 2 0 0 0-2-2z"/></svg>';
  wrapEl.append(hint);
  const device = Q(".azp-device");
  function aim() {
    const b = Q("#az-view .bigbtn") || Q('[data-a="go"][data-v="req"]');
    const w = wrapEl.getBoundingClientRect(), r = b && b.getBoundingClientRect(), s = Q(".azp-scroll").getBoundingClientRect();
    hint.querySelector("span").textContent = b && b.classList.contains("bigbtn") ? "緑のボタンを押す" : "「申請」を押す";
    hint.classList.toggle("is-blind", !r || r.top < s.top || r.bottom > s.bottom);
    if (r) for (const [k, v] of [["x", r.left - w.left], ["y", r.top - w.top], ["w", r.width], ["h", r.height]]) hint.style.setProperty("--" + k, v.toFixed(1) + "px");
  }
  const touched = () => { hint.classList.add("is-off"); device.removeEventListener("pointerdown", touched); device.removeEventListener("click", touched); };
  device.addEventListener("pointerdown", touched); device.addEventListener("click", touched);
  Q(".azp-scroll").addEventListener("scroll", aim, { passive: true });
  aim(); addEventListener("resize", aim); seg.forEach((b) => b.addEventListener("click", () => setTimeout(aim, 60)));
  new IntersectionObserver(([e]) => { if (e.isIntersecting) aim(); hint.classList.toggle("is-on", e.isIntersecting); }, { threshold: .35 }).observe(wrapEl);
})();
