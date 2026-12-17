import { parseInput } from "./parse.js";

const KEY = "bitelog:v1";
const $ = (id) => document.getElementById(id);

// ---------- state ----------
const state = load();
let viewDate = todayKey();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (s && s.days) return { settings: { goal: 1600, weightLb: 170, earn: true, ...s.settings }, custom: s.custom || {}, days: s.days };
  } catch {}
  return { settings: { goal: 1600, weightLb: 170, earn: true }, custom: {}, days: {} };
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

function todayKey(d = new Date()) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function shiftDay(key, delta) {
  const [y, m, d] = key.split("-").map(Number);
  return todayKey(new Date(y, m - 1, d + delta));
}
const entries = (key = viewDate) => (state.days[key] ||= []);

// ---------- totals + render ----------
function totals(key = viewDate) {
  let eaten = 0, burned = 0;
  for (const e of state.days[key] || []) {
    if (e.type === "exercise") burned += e.kcal || 0;
    else eaten += e.kcal || 0;
  }
  const goal = state.settings.goal;
  const budget = goal + (state.settings.earn ? burned : 0);
  return { eaten, burned, goal, budget, left: budget - eaten };
}

function render() {
  const t = totals();
  const isToday = viewDate === todayKey();
  $("day").textContent = isToday ? "Today" : viewDate === shiftDay(todayKey(), -1) ? "Yesterday" :
    new Date(viewDate + "T12:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  $("next").disabled = isToday;

  $("goal-num").textContent = t.goal.toLocaleString();
  $("eaten-num").textContent = t.eaten.toLocaleString();
  $("burned-num").textContent = t.burned.toLocaleString();
  $("burned-num").parentElement.style.display = state.settings.earn ? "" : "none";
  $("burned-num").parentElement.previousElementSibling.style.display = state.settings.earn ? "" : "none";

  const over = t.left < 0;
  $("left-num").textContent = Math.abs(t.left).toLocaleString();
  $("left-label").textContent = over ? "over limit" : isToday ? "left today" : "left";
  const frac = Math.min(1, t.eaten / Math.max(1, t.budget));
  $("ring-bar").style.strokeDashoffset = String(326.7 * (1 - frac));
  $("ring").className = over ? "over" : frac > 0.85 ? "warn" : "";

  const list = $("log");
  list.innerHTML = "";
  const items = [...entries()].sort((a, b) => b.t - a.t);
  for (const e of items) {
    const li = document.createElement("li");
    li.className = e.type === "exercise" ? "exercise" : e.kcal == null ? "unknown" : "food";
    li.innerHTML = `<span class="ico">${e.type === "exercise" ? "🔥" : "🍽️"}</span>
      <div class="what"><div class="name"></div><div class="detail"></div></div>
      <div style="text-align:right"><div class="kcal"></div><div class="time"></div></div>`;
    li.querySelector(".name").textContent = e.name;
    li.querySelector(".detail").textContent = e.detail || "";
    li.querySelector(".kcal").textContent = e.kcal == null ? "tap to set" : (e.type === "exercise" ? "−" : "") + e.kcal;
    li.querySelector(".time").textContent = new Date(e.t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    li.onclick = () => openEdit(e);
    list.appendChild(li);
  }
  $("empty").style.display = items.length ? "none" : "";
}

function toast(msg, ms = 3500) {
  $("toast").textContent = msg;
  clearTimeout(toast.h);
  toast.h = setTimeout(() => ($("toast").textContent = ""), ms);
}

// ---------- adding ----------
async function addText(text) {
  text = text.trim();
  if (!text) return;
  const opts = { weightKg: state.settings.weightLb * 0.4536, customFoods: state.custom };
  const parsed = parseInput(text, opts);
  if (!parsed.length) return;
  const key = viewDate;
  const added = [];
  for (const p of parsed) {
    const e = { id: crypto.randomUUID?.() || String(Math.random()), t: Date.now(), type: p.type, name: p.name, kcal: p.kcal, detail: p.detail, source: p.source, qty: p.qty, raw: p.raw };
    if (p.assumed) e.detail += " · tap to edit";
    entries(key).push(e);
    added.push([e, p]);
  }
  save(); render();

  // Look up anything the built-in list didn't know.
  for (const [e, p] of added) {
    if (e.kcal != null) continue;
    e.detail = "looking up…"; render();
    const r = await lookupOnline(p);
    if (r) { e.kcal = r.kcal; e.detail = r.detail; e.source = "online"; e.qty = r.qty; }
    else e.detail = "not found — tap to enter calories";
    save(); render();
  }
  const t = totals(key);
  const unknown = added.filter(([e]) => e.kcal == null).length;
  toast(unknown ? `Logged. ${unknown} item${unknown > 1 ? "s" : ""} need calories — tap to set.` :
    t.left >= 0 ? `Logged. ${t.left.toLocaleString()} cal left.` : `Logged. ${(-t.left).toLocaleString()} cal over.`);
  const firstUnknown = added.find(([e]) => e.kcal == null);
  if (firstUnknown) openEdit(firstUnknown[0]);
}

// Open Food Facts: free, no key. Used only for foods not in the built-in list.
async function lookupOnline(p) {
  if (!navigator.onLine || !p.query) return null;
  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(p.query)}&search_simple=1&action=process&json=1&page_size=10&fields=product_name,nutriments,serving_size,serving_quantity`;
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 7000);
    const res = await fetch(url, { signal: ctl.signal });
    const data = await res.json();
    const prods = (data.products || []).filter((x) => x.nutriments && (x.nutriments["energy-kcal_serving"] || x.nutriments["energy-kcal_100g"]));
    if (!prods.length) return null;
    const pr = prods[0];
    const n = pr.nutriments, mult = p.mult || 1;
    if (p.grams && n["energy-kcal_100g"]) {
      return { kcal: Math.round(n["energy-kcal_100g"] * p.grams / 100 * mult), detail: `${Math.round(p.grams)} g · ≈ ${pr.product_name || "online"}` };
    }
    const qty = (p.qty ?? 1) * mult;
    const per = n["energy-kcal_serving"] || (pr.serving_quantity ? n["energy-kcal_100g"] * pr.serving_quantity / 100 : n["energy-kcal_100g"]);
    const serving = n["energy-kcal_serving"] || pr.serving_quantity ? pr.serving_size || "serving" : "100 g";
    return { kcal: Math.round(per * qty), qty, detail: `${qty} × ${serving} · ≈ ${pr.product_name || "online"}` };
  } catch { return null; }
}

// ---------- edit dialog ----------
let editing = null;
function openEdit(e) {
  editing = e;
  $("edit-title").textContent = e.type === "exercise" ? "Edit exercise" : "Edit food";
  $("edit-name").value = e.name;
  $("edit-kcal").value = e.kcal ?? "";
  $("remember-row").style.display = e.type === "exercise" ? "none" : "";
  $("edit").showModal();
  if (e.kcal == null) setTimeout(() => $("edit-kcal").focus(), 50);
}
$("edit").addEventListener("close", () => {
  const v = $("edit").returnValue, e = editing;
  editing = null;
  if (!e) return;
  const list = entries();
  if (v === "delete") {
    list.splice(list.indexOf(e), 1);
  } else if (v === "save") {
    const k = $("edit-kcal").value;
    e.name = $("edit-name").value.trim() || e.name;
    if (k !== "") {
      const changed = Number(k) !== e.kcal;
      e.kcal = Math.max(0, Math.round(Number(k)));
      if (changed) e.detail = e.type === "exercise" ? (e.detail || "").replace(/ · tap to edit$/, "") : "you entered";
      if (e.type !== "exercise" && $("edit-remember").checked && changed) {
        state.custom[e.name.toLowerCase()] = Math.round(e.kcal / (e.qty || 1));
      }
    }
  } else return;
  save(); render();
});

// ---------- settings ----------
$("settings-btn").onclick = () => {
  $("set-goal").value = state.settings.goal;
  $("set-weight").value = state.settings.weightLb;
  $("set-earn").checked = state.settings.earn;
  const ul = $("custom-list");
  ul.innerHTML = "";
  const keys = Object.keys(state.custom);
  if (!keys.length) ul.innerHTML = `<li class="note">None yet. When you correct a food's calories, it's remembered here.</li>`;
  for (const k of keys) {
    const li = document.createElement("li");
    li.innerHTML = `<span></span><button type="button">Remove</button>`;
    li.firstChild.textContent = `${k} — ${state.custom[k]} cal`;
    li.lastChild.onclick = () => { delete state.custom[k]; save(); li.remove(); };
    ul.appendChild(li);
  }
  $("settings").showModal();
};
$("settings").addEventListener("close", () => {
  if ($("settings").returnValue !== "save") return;
  const g = Number($("set-goal").value), w = Number($("set-weight").value);
  if (g >= 800) state.settings.goal = Math.round(g);
  if (w >= 60) state.settings.weightLb = w;
  state.settings.earn = $("set-earn").checked;
  save(); render();
});

// ---------- navigation ----------
$("prev").onclick = () => { viewDate = shiftDay(viewDate, -1); render(); };
$("next").onclick = () => { if (viewDate !== todayKey()) { viewDate = shiftDay(viewDate, 1); render(); } };

// ---------- input + dictation ----------
$("entry").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const v = $("text").value;
  $("text").value = "";
  $("text").blur();
  addText(v);
});

// In-app voice input via the browser's speech recognition. If iOS blocks it,
// say exactly why (with the error code) instead of failing silently.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const MIC_HELP = {
  "not-allowed": "Microphone blocked. In Settings → Apps → Safari → Microphone, choose Ask or Allow, then try again.",
  "service-not-allowed": "iPhone blocked voice for this Home Screen app. Make sure Settings → General → Keyboard → Enable Dictation is on, or open the app in Safari.",
  "audio-capture": "No microphone found. Check that another app isn't using it.",
  "network": "Voice needs an internet connection. Check your signal and try again.",
  "no-speech": "Didn't hear anything. Tap the mic and start talking.",
};
let rec = null;
$("mic").onclick = () => {
  if (rec) { rec.stop(); return; }
  if (!SR) {
    $("text").focus();
    toast("This browser has no voice input. Use the 🎤 on your keyboard instead.", 8000);
    return;
  }
  const r = (rec = new SR());
  let started = false;
  rec.onaudiostart = () => { started = true; toast("Listening… say what you ate or did.", 8000); };
  setTimeout(() => {
    if (rec === r && !started) { try { r.abort(); } catch {} toast("The mic didn't start. iPhone may be blocking voice for web apps. Try again, or open the app in Safari.", 9000); }
  }, 4000);
  rec.lang = navigator.language || "en-US";
  rec.interimResults = true;
  rec.continuous = false;
  let finalText = "";
  rec.onresult = (ev) => {
    let interim = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript;
      else interim += ev.results[i][0].transcript;
    }
    $("text").value = (finalText + interim).trim();
  };
  rec.onerror = (ev) => {
    started = true; // an error explains itself; don't also show the timeout message
    if (ev.error !== "aborted") toast(MIC_HELP[ev.error] || `Voice error: ${ev.error}. Try again.`, 10000);
  };
  rec.onend = () => {
    $("mic").classList.remove("listening");
    rec = null;
    const v = $("text").value.trim();
    if (v) { $("text").value = ""; addText(v); }
  };
  $("mic").classList.add("listening");
  toast("Starting mic…", 4000);
  try { rec.start(); } catch (e) { rec = null; $("mic").classList.remove("listening"); toast(`The mic couldn't start (${e.name}). Try again.`, 8000); }
};

// ---------- launch from an iOS Shortcut: ?add=<text> ----------
const params = new URLSearchParams(location.search);
if (params.get("add")) {
  const t = params.get("add");
  history.replaceState(null, "", location.pathname);
  viewDate = todayKey();
  addText(t);
} else if (params.has("type")) {
  history.replaceState(null, "", location.pathname);
  setTimeout(() => $("text").focus(), 300);
}

// Roll over to the new day if the app is left open past midnight.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") render();
});
let lastToday = todayKey();
setInterval(() => {
  const now = todayKey();
  if (now !== lastToday) { if (viewDate === lastToday) viewDate = now; lastToday = now; render(); }
}, 60000);

render();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
