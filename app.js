"use strict";
const KEY = "puriteo-test-v1";
const main = document.getElementById("main");
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DAY = 864e5;

/* 저장: 지금은 브라우저에만 둡니다. 서버를 붙일 때는 load와 save만 바꾸면 됩니다. */
let db = load();
function load() {
  const blank = { posts: [], apps: [], next: 1 };
  try { return Object.assign(blank, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { return blank; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch { return false; }
}

const today = new Date(); today.setHours(0, 0, 0, 0);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shift = n => { const d = new Date(today); d.setDate(d.getDate() + n); return iso(d); };
const samples = SAMPLE.map(p => ({ ...p, posted: shift(-p.posted), due: shift(p.due) }));
const all = () => [...db.posts, ...samples];
const find = id => all().find(p => p.id === Number(id));
const daysLeft = p => Math.round((new Date(p.due + "T00:00:00") - today) / DAY);
const fmt = s => { const [y, m, d] = s.split("-"); return `${y}년 ${+m}월 ${+d}일`; };

function seatsOf(p) {
  return p.seats.map((s, i) => {
    const a = db.apps.filter(x => x.pid === p.id && x.seat === i);
    const ok = a.find(x => x.state === "yes");
    return { ...s, i, who: s.who || (ok ? ok.aff : ""), wait: a.some(x => x.state === "wait") };
  });
}
function status(p) {
  if (p.solved) return "solved";
  if (!seatsOf(p).some(s => !s.who)) return "working";
  return daysLeft(p) < 0 ? "closed" : "open";
}
const STATUS = { open: "참여자 찾는 중", working: "풀이 중", solved: "해결됨", closed: "모집 마감" };

/* 조각 */
const circle = `<svg class="mark" viewBox="0 0 60 60" aria-hidden="true"><path d="M37 7C20 2 6 13 6 30c0 15 12 25 26 24 15-1 24-13 22-27C52 14 41 5 25 8"/></svg>`;
const number = p => `<span class="q-no">${p.id}.${p.solved ? circle : ""}</span>`;
const pts = p => p.reward ? ` <span class="pts">[${esc(p.reward)}]</span>` : "";
function dueText(p) {
  const s = status(p);
  if (s !== "open") return STATUS[s];
  const n = daysLeft(p);
  return n === 0 ? "오늘 마감" : `마감까지 ${n}일`;
}
function seatList(p, preview) {
  const st = status(p);
  return `<ul class="seats">${seatsOf(p).map(s => {
    let cell;
    if (s.who) cell = `<span class="blank pen">${esc(s.who)}</span>`;
    else if (s.wait) cell = `<span class="blank wait">검토 중</span>`;
    else if (preview || st !== "open") cell = `<span class="blank"><span class="hint" style="margin:0">빈자리</span></span>`;
    else cell = `<a class="blank" href="#/apply/${p.id}/${s.i}" aria-label="${esc(s.role)} 자리에 지원하기">지원하기</a>`;
    return `<li><span>${esc(s.role)}</span>${cell}</li>`;
  }).join("")}</ul>`;
}
function question(p, extra = "") {
  return `<article class="q">${number(p)}<div>
    <h3 class="q-t"><a href="#/p/${p.id}">${esc(p.title)}</a>${pts(p)}</h3>
    <p class="q-meta">${esc(p.org)}, ${esc(p.field)}<br>${dueText(p)}</p>
    ${seatList(p)}${extra}</div></article>`;
}
const opts = (list, v) => list.map(o => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("");

/* 화면 */
const filter = { q: "", field: "", org: "", st: "" };
function listBlock(tag) {
  return `<div class="listhead"><${tag}${tag === "h1" ? ' tabindex="-1"' : ""}>등록된 문제</${tag}></div>
  <div class="filters">
    <div><label for="fq">검색</label><input id="fq" type="search" placeholder="예: 로봇, 센서, 영상" value="${esc(filter.q)}"></div>
    <div><label for="ff">분야</label><select id="ff"><option value="">전체</option>${opts(FIELDS, filter.field)}</select></div>
    <div><label for="fo">등록 기관</label><select id="fo"><option value="">전체</option>${opts(ORG_TYPES, filter.org)}</select></div>
    <div><label for="fs">상태</label><select id="fs"><option value="">전체</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${filter.st === k ? " selected" : ""}>${v}</option>`).join("")}</select></div>
  </div><div id="results" aria-live="polite"></div>`;
}
function drawResults() {
  const words = filter.q.toLowerCase().split(/\s+/).filter(Boolean);
  const r = all().filter(p => {
    const hay = [p.title, p.org, p.field, p.situation, p.goal, p.tried, ...p.seats.map(s => s.role)].join(" ").toLowerCase();
    return words.every(w => hay.includes(w)) && (!filter.field || p.field === filter.field) && (!filter.org || p.orgType === filter.org) && (!filter.st || status(p) === filter.st);
  });
  $("#results").innerHTML = r.length
    ? `<p class="count">${r.length}개 문제</p><div class="sheet">${r.map(p => question(p)).join("")}</div>`
    : `<div class="empty"><p>조건에 맞는 문제가 없습니다. 검색어를 줄이거나 조건을 풀어 보세요.</p><button type="button" class="btn plain" data-act="clear">조건 모두 지우기</button></div>`;
}
function home() {
  const f = all().find(p => status(p) === "open") || all()[0];
  main.innerHTML = `<div class="hero"><div>
      <h1 tabindex="-1">현장에서 못 푼 문제, 함께 풀 사람을 찾습니다</h1>
      <p class="lead">기업과 기관은 혼자 풀기 어려운 문제를 올리고, 대학과 산학연의 연구자와 기술자는 자기가 채울 수 있는 빈칸에 지원합니다.</p>
      <div class="actions"><a class="btn" href="#/new">문제 등록</a><a class="btn plain" href="#/list">문제 보기</a></div>
    </div><div>${question(f)}</div></div>
    <div class="ways">
      <section><h2>문제가 있는 기업·기관</h2><ol><li>막힌 상황과 지금까지 해 본 것을 적습니다.</li><li>필요한 사람을 빈칸으로 만듭니다.</li><li>지원자를 검토해 팀을 꾸립니다.</li></ol></section>
      <section><h2>풀 수 있는 대학·산학연</h2><ol><li>분야나 기술로 문제를 찾습니다.</li><li>맡을 수 있는 빈칸을 골라 접근 방법을 적습니다.</li><li>참여가 확정되면 자료를 받아 풀이를 시작합니다.</li></ol></section>
    </div>${listBlock("h2")}`;
  drawResults();
}
function list() { main.innerHTML = listBlock("h1"); drawResults(); }

function missing() {
  main.innerHTML = `<div class="page"><h1 tabindex="-1">찾는 문제가 없습니다</h1><p class="sub">삭제되었거나 다른 브라우저에서 등록한 문제일 수 있습니다.</p><a class="btn" href="#/list">문제 보기</a></div>`;
}
function detail(id) {
  const p = find(id); if (!p) return missing();
  const mine = db.posts.includes(p), apps = db.apps.filter(a => a.pid === p.id);
  const sec = (h, t) => t ? `<section><h2>${h}</h2><p>${esc(t)}</p></section>` : "";
  main.innerHTML = `<div class="page"><a href="#/list">문제 목록</a>
    <article class="q detail-q">${number(p)}<div><h1 tabindex="-1">${esc(p.title)}${pts(p)}</h1><p class="q-meta">${esc(p.org)}</p></div></article>
    <div class="split" style="border-top-width:1px"><div class="body">
      ${p.answer ? `<section class="answer"><h2>풀이 결과</h2><p>${esc(p.answer)}</p></section>` : ""}
      ${sec("문제 상황", p.situation)}${sec("지금까지 해 본 것", p.tried)}${sec("해결로 인정하는 기준", p.goal)}${sec("제공하는 자료와 장비", p.gives)}
      ${mine ? manage(p, apps) : ""}
    </div><aside class="side">
      <div class="box"><h2>함께 풀 사람</h2>${seatList(p)}</div>
      <dl class="facts"><dt>상태</dt><dd>${STATUS[status(p)]}</dd><dt>모집 마감</dt><dd>${fmt(p.due)}</dd><dt>지원 규모</dt><dd>${esc(p.reward || "협의")}</dd><dt>분야</dt><dd>${esc(p.field)}</dd><dt>기관 유형</dt><dd>${esc(p.orgType)}</dd><dt>공개 범위</dt><dd>${esc(SECRECY[p.secrecy])}</dd></dl>
    </aside></div></div>`;
}
function manage(p, apps) {
  const rows = apps.map(a => `<li><strong>${esc(a.name)}</strong> (${esc(a.aff)}, ${esc(a.type)})<br>${esc(p.seats[a.seat].role)} 자리<p>${esc(a.plan)}</p>${a.state === "wait"
    ? `<div class="actions"><button type="button" class="btn small" data-act="yes" data-id="${a.id}">참여 확정</button><button type="button" class="btn plain small" data-act="no" data-id="${a.id}">거절</button></div>`
    : stateText(a)}</li>`).join("");
  return `<section><h2>지원자 관리</h2>${rows ? `<ul class="apps">${rows}</ul>` : `<p>아직 지원자가 없습니다. 테스트하려면 빈칸의 지원하기를 눌러 직접 지원해 보세요.</p>`}</section>
    ${p.solved ? "" : `<section><h2>문제가 풀렸나요?</h2><div class="actions"><button type="button" class="btn plain" data-act="solve" data-id="${p.id}">해결됨으로 표시</button></div></section>`}`;
}
const stateText = a => ({ wait: `<span class="state">검토 중</span>`, yes: `<span class="state yes">참여 확정</span>`, no: `<span class="state no">거절됨</span>` }[a.state]);

const field = (id, label, control, hint = "") => `<div class="f"><label for="${id}">${label}</label>${hint ? `<p class="hint" id="${id}-h">${hint}</p>` : ""}${control}</div>`;
const text = (id, o = {}) => `<input id="${id}" name="${id}" type="${o.type || "text"}" maxlength="${o.max || 60}" ${o.req ? "data-req" : ""} ${o.value ? `value="${esc(o.value)}"` : ""} ${o.min ? `min="${o.min}"` : ""}>`;
const area = (id, req) => `<textarea id="${id}" name="${id}" maxlength="2000" ${req ? "data-req" : ""}></textarea>`;

function apply(id, i) {
  const p = find(id); if (!p || !p.seats[i]) return missing();
  const s = seatsOf(p)[i];
  if (status(p) !== "open" || s.who || s.wait) { location.replace(`#/p/${p.id}`); return; }
  main.innerHTML = `<div class="page"><h1 tabindex="-1">${esc(s.role)} 자리에 지원하기</h1><p class="sub">어떻게 풀어 볼 생각인지 알려 주세요. 완성된 답이 아니어도 됩니다.</p>
  <div class="split"><form id="applyForm" novalidate data-pid="${p.id}" data-seat="${i}">
    <div class="two">${field("name", "이름", text("name", { req: 1 }))}${field("aff", "소속", text("aff", { req: 1, max: 24 }))}</div>
    ${field("type", "소속 유형", `<select id="type" name="type">${opts(["대학", "연구기관", "기업", "개인 전문가"])}</select>`)}
    ${field("plan", "접근 방법", area("plan", 1), "비슷한 문제를 다뤄 본 경험이 있다면 함께 적어 주세요.")}
    <button class="btn">지원하기</button></form>
  <aside class="side"><h2>지원하는 문제</h2><div class="q">${number(p)}<div><p class="q-t">${esc(p.title)}${pts(p)}</p><p class="q-meta">${esc(p.org)}</p></div></div></aside></div></div>`;
}

const roleRow = (v = "") => `<div class="rolerow"><input class="role" maxlength="20" aria-label="필요한 역할" placeholder="예: 영상 인식 연구" value="${esc(v)}"><button type="button" class="linkish" data-act="delrole">삭제</button></div>`;
function create() {
  main.innerHTML = `<div class="page"><h1 tabindex="-1">문제 등록</h1><p class="sub">테스트 페이지이므로 실제 기밀이나 개인정보는 적지 마세요.</p>
  <div class="split"><form id="newForm" novalidate>
    <div class="two">${field("org", "기관 이름", text("org", { req: 1, max: 30 }))}${field("orgType", "기관 유형", `<select id="orgType" name="orgType">${opts(ORG_TYPES)}</select>`)}</div>
    ${field("title", "문제 한 줄", text("title", { req: 1, max: 120 }), "무엇이 안 되고, 무엇을 찾는지 적어 주세요.")}
    ${field("fieldSel", "분야", `<select id="fieldSel" name="field">${opts(FIELDS)}</select>`)}
    ${field("situation", "문제 상황", area("situation", 1), "언제, 어디서, 얼마나 자주 생기는지 적으면 지원자가 판단하기 쉽습니다.")}
    ${field("tried", "지금까지 해 본 것 (선택)", area("tried"))}
    ${field("goal", "해결로 인정하는 기준", area("goal", 1), "가능하면 숫자로 적어 주세요. 예: 오검출 5% 이하")}
    ${field("gives", "제공하는 자료와 장비 (선택)", text("gives", { max: 200 }))}
    <div class="f"><span class="lab">함께 풀 사람</span><p class="hint">역할마다 빈칸이 하나씩 생깁니다. 5개까지 만들 수 있습니다.</p><div id="roles">${roleRow()}${roleRow()}</div><button type="button" class="linkish" data-act="addrole">역할 추가</button></div>
    <div class="two">${field("reward", "지원 규모 (선택)", text("reward", { max: 20 }), "예: 3,000만원, 협의")}${field("due", "모집 마감일", text("due", { type: "date", req: 1, value: shift(30), min: shift(0) }), "오늘 이후 날짜")}</div>
    ${field("secrecy", "공개 범위", `<select id="secrecy" name="secrecy">${Object.entries(SECRECY).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>`)}
    <button class="btn">문제 등록</button></form>
  <aside class="side"><h2>이렇게 보입니다</h2><div class="box" id="preview"></div></aside></div></div>`;
  preview();
}
function readNew() {
  const d = Object.fromEntries(new FormData($("#newForm")));
  for (const k in d) d[k] = d[k].trim();
  const roles = [...document.querySelectorAll(".role")].map(x => x.value.trim()).filter(Boolean);
  return { ...d, id: Math.max(0, ...all().map(p => p.id)) + 1, posted: shift(0), seats: roles.map(role => ({ role, who: "" })) };
}
function preview() {
  const p = readNew(); if (!p.due) p.due = shift(0);
  if (!p.seats.length) p.seats = [{ role: "필요한 역할", who: "" }];
  $("#preview").innerHTML = `<div class="q">${number(p)}<div><p class="q-t">${esc(p.title || "문제 한 줄이 여기에 표시됩니다.")}${pts(p)}</p><p class="q-meta">${esc(p.org || "기관 이름")}, ${esc(p.field)}<br>${dueText(p)}</p>${seatList(p, true)}</div></div>`;
}

function my() {
  const apps = db.apps.map(a => ({ a, p: find(a.pid) })).filter(x => x.p);
  main.innerHTML = `<div class="page my"><h1 tabindex="-1">내 활동</h1>
    <h2>등록한 문제</h2>${db.posts.length ? db.posts.map(p => {
      const n = db.apps.filter(a => a.pid === p.id && a.state === "wait").length;
      return question(p, `<p><a href="#/p/${p.id}">${n ? `검토할 지원자 ${n}명` : "지원자 관리"}</a></p>`);
    }).join("") : `<p>등록한 문제가 없습니다.</p><a class="btn" href="#/new">문제 등록</a>`}
    <h2>지원한 문제</h2>${apps.length ? `<ul class="apps">${apps.map(({ a, p }) => `<li><a href="#/p/${p.id}">${p.id}. ${esc(p.title)}</a><p>${esc(p.seats[a.seat].role)} 자리, ${stateText(a)}</p>${a.state === "wait" ? `<button type="button" class="linkish" data-act="cancel" data-id="${a.id}">지원 취소</button>` : ""}</li>`).join("")}</ul>` : `<p>지원한 문제가 없습니다.</p><a class="btn plain" href="#/list">문제 보기</a>`}</div>`;
}

/* 이동 */
let first = true;
function route(keep) {
  const [, page = "", a, b] = location.hash.split("/");
  ({ "": home, list, new: create, my, p: () => detail(a), apply: () => apply(a, Number(b)) }[page] || missing)();
  document.querySelectorAll(".top nav a").forEach(l => l.getAttribute("href") === `#/${page}` ? l.setAttribute("aria-current", "page") : l.removeAttribute("aria-current"));
  const h = $("h1", main);
  document.title = (page && h ? h.textContent + " - " : "") + "풀이터";
  if (!first && keep !== true) { scrollTo(0, 0); h?.focus({ preventScroll: true }); }
  first = false;
}
addEventListener("hashchange", () => { if (location.hash !== "#main") route(); });
$(".skip").addEventListener("click", e => { e.preventDefault(); main.focus(); });

let timer;
function toast(t) {
  if (!save()) t += " 브라우저 저장이 막혀 있어 새로고침하면 사라집니다.";
  $("#toast").textContent = t; clearTimeout(timer); timer = setTimeout(() => $("#toast").textContent = "", 5000);
}

/* 입력 확인 */
function check(form) {
  form.querySelectorAll(".err").forEach(e => e.remove());
  let bad;
  const flag = (el, msg) => {
    el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", el.id + "-e");
    el.insertAdjacentHTML("afterend", `<p class="err" id="${el.id}-e">${msg}</p>`); bad ||= el;
  };
  form.querySelectorAll("[data-req]").forEach(el => {
    el.removeAttribute("aria-invalid");
    if (!el.value.trim()) flag(el, el.type === "date" ? "날짜를 골라 주세요." : "이 칸을 채워 주세요.");
    else if (el.type === "date" && el.value < shift(0)) flag(el, "오늘 이후 날짜를 골라 주세요.");
  });
  const roles = form.querySelectorAll(".role");
  if (roles.length && ![...roles].some(r => r.value.trim())) {
    $("#roles").insertAdjacentHTML("afterend", `<p class="err">역할을 하나 이상 적어 주세요.</p>`); bad ||= roles[0];
  }
  bad?.focus(); return !bad;
}

addEventListener("submit", e => {
  e.preventDefault(); const f = e.target;
  if (!check(f)) return;
  if (f.id === "newForm") {
    const p = readNew(); db.posts.unshift(p); location.hash = `#/p/${p.id}`; toast("문제를 등록했습니다.");
  } else {
    const d = Object.fromEntries(new FormData(f)); for (const k in d) d[k] = d[k].trim();
    db.apps.unshift({ ...d, id: db.next++, pid: +f.dataset.pid, seat: +f.dataset.seat, state: "wait" });
    location.hash = "#/my"; toast("지원했습니다. 등록 기관의 검토를 기다리는 상태입니다.");
  }
});
addEventListener("input", e => {
  if (e.target.getAttribute("aria-invalid")) { e.target.removeAttribute("aria-invalid"); e.target.removeAttribute("aria-describedby"); }
  if (e.target.closest("form")) { const n = e.target.closest("#roles") || e.target; if (n.nextElementSibling?.classList.contains("err")) n.nextElementSibling.remove(); }
  const k = { fq: "q", ff: "field", fo: "org", fs: "st" }[e.target.id];
  if (k) { filter[k] = e.target.value; drawResults(); }
  else if (e.target.closest("#newForm")) preview();
});
addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const id = Number(b.dataset.id), a = db.apps.find(x => x.id === id);
  switch (b.dataset.act) {
    case "clear": Object.keys(filter).forEach(k => filter[k] = ""); route(true); break;
    case "addrole": if (document.querySelectorAll(".role").length < 5) { $("#roles").insertAdjacentHTML("beforeend", roleRow()); $("#roles").lastElementChild.firstElementChild.focus(); } roleLimit(); break;
    case "delrole": if (document.querySelectorAll(".role").length > 1) b.parentNode.remove(); else $(".role").value = ""; roleLimit(); preview(); break;
    case "yes": a.state = "yes"; db.apps.forEach(x => { if (x !== a && x.pid === a.pid && x.seat === a.seat && x.state === "wait") x.state = "no"; }); toast("참여를 확정했습니다."); route(true); break;
    case "no": a.state = "no"; toast("지원을 거절했습니다."); route(true); break;
    case "cancel": db.apps = db.apps.filter(x => x !== a); toast("지원을 취소했습니다."); route(true); break;
    case "solve": db.posts.find(p => p.id === id).solved = true; toast("해결됨으로 표시했습니다."); route(); break;
    case "reset": if (confirm("이 브라우저에 저장된 등록 문제와 지원 내역을 모두 지울까요?")) { db = { posts: [], apps: [], next: 1 }; toast("테스트 데이터를 지웠습니다."); if (location.hash.length > 2) location.hash = "#/"; else route(); } break;
  }
});
function roleLimit() { $('[data-act="addrole"]').hidden = document.querySelectorAll(".role").length >= 5; }
route();
