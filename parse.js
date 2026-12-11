import { FOODS, EXERCISES } from "./data.js";

const NUM_WORDS = {
  a: 1, an: 1, one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30,
  forty: 40, fifty: 50, sixty: 60, hundred: 100, couple: 2, "a couple": 2, "a couple of": 2,
  few: 3, "a few": 3, dozen: 12, "a dozen": 12, half: 0.5, "a half": 0.5, "half a": 0.5,
  "half an": 0.5, quarter: 0.25, "a quarter": 0.25,
};

// grams per unit for mass/volume units
const MASS = { g: 1, gram: 1, grams: 1, kg: 1000, oz: 28.35, ounce: 28.35, ounces: 28.35, lb: 453.6, lbs: 453.6, pound: 453.6, pounds: 453.6, ml: 1 };
const VOL = { cup: "cup", cups: "cup", tbsp: "tbsp", tablespoon: "tbsp", tablespoons: "tbsp", tsp: "tsp", teaspoon: "tsp", teaspoons: "tsp" };
const VOL_G = { cup: 240, tbsp: 15, tsp: 5 };
const COUNT_UNITS = ["slices", "slice", "pieces", "piece", "servings", "serving", "bowls", "bowl", "plates", "plate",
  "glasses", "glass", "cans", "can", "bottles", "bottle", "scoops", "scoop", "handfuls", "handful", "bars", "bar",
  "sticks", "stick", "strips", "strip", "links", "link", "pcs", "pc", "orders", "order", "helpings", "helping", "portions", "portion", "packs", "pack", "bags", "bag", "rolls", "roll"];
const SIZE = { small: 0.75, medium: 1, large: 1.3, big: 1.3, huge: 1.6, "extra large": 1.6, jumbo: 1.6, double: 2, triple: 3, mini: 0.5 };

const FILLER = /\b(i|i've|ive|just|had|have|ate|eaten|eat|drank|drink|drunk|consumed|for|breakfast|lunch|dinner|snack|brunch|dessert|today|this|morning|afternoon|evening|tonight|some|of|my|the|did|went|go|for a|about|around|approximately|roughly|like|also|then|got|grabbed|plus|did a|session|workout|minutes? of|worth)\b/g;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (alias) => new RegExp(`(^|[^a-z0-9&])${esc(alias)}($|[^a-z0-9&])`);

// Pre-build alias lists sorted longest-first so "peanut butter" beats "butter".
function buildIndex(rows) {
  const out = [];
  rows.forEach((row, i) => row[0].forEach((alias) => out.push({ alias, re: wordRe(alias), i })));
  return out.sort((a, b) => b.alias.length - a.alias.length);
}
const FOOD_IDX = buildIndex(FOODS);
const EX_IDX = buildIndex(EXERCISES);
// Multi-word aliases that contain a splitter word, protected from being split apart.
const PROTECTED = [...FOODS.flatMap((f) => f[0]), ...EXERCISES.flatMap((e) => e[0])]
  .filter((a) => / (and|with|n) /.test(a))
  .sort((a, b) => b.length - a.length);

function parseNumber(tok) {
  if (tok == null) return null;
  tok = tok.trim();
  if (/^\d+\/\d+$/.test(tok)) { const [a, b] = tok.split("/").map(Number); return b ? a / b : null; }
  if (/^\d+ \d+\/\d+$/.test(tok)) { const [w, f] = tok.split(" "); return Number(w) + parseNumber(f); }
  if (/^\d[\d,]*(\.\d+)?$/.test(tok)) return Number(tok.replace(/,/g, ""));
  if (tok in NUM_WORDS) return NUM_WORDS[tok];
  return null;
}

const NUM_PAT = "(\\d+ \\d+\\/\\d+|\\d+\\/\\d+|\\d[\\d,]*(?:\\.\\d+)?|a couple of|a couple|a few|a dozen|half an|half a|a half|a quarter|couple|few|dozen|half|quarter|an|a|one|single|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|hundred)";

export function splitInput(text) {
  let t = " " + text.toLowerCase().replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/[’']/g, "'").replace(/[.!?]+(\s|$)/g, ", ") + " ";
  for (const p of PROTECTED) t = t.split(p).join(p.replace(/ /g, "_"));
  return t
    .split(/,|;|\n|\+|\band then\b|\bthen\b|\bplus\b|\bwith\b|\band\b|\balso\b|&(?![a-z])/)
    .map((s) => s.replace(/_/g, " ").replace(/\s+/g, " ").trim())
    .filter((s) => s && !/^(and|with|then|also)$/.test(s));
}

function findAlias(idx, s) {
  for (const e of idx) if (e.re.test(s)) return e;
  return null;
}

// --- exercise ---------------------------------------------------------------
function minutesIn(s) {
  let m = 0, found = false;
  const h = s.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/);
  if (h) { m += parseFloat(h[1]) * 60; found = true; }
  const mm = s.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|min|m)\b/);
  if (mm) { m += parseFloat(mm[1]); found = true; }
  if (!found) {
    if (/\bhalf an? hour\b/.test(s)) { m = 30; found = true; }
    else if (/\b(an|one) hour and a half\b/.test(s)) { m = 90; found = true; }
    else if (/\b(an|one) hour\b/.test(s)) { m = 60; found = true; }
    else if (/\b(two|2) hours?\b/.test(s)) { m = 120; found = true; }
  }
  return found ? m : null;
}

function distanceKm(s) {
  const d = s.match(/(\d+(?:\.\d+)?)\s*(miles?|mi|km|kilometers?|kilometres?|k)\b/);
  if (!d) {
    const w = s.match(new RegExp(`\\b${NUM_PAT}\\s+(miles?|kilometers?|km)\\b`));
    if (!w) return null;
    const n = parseNumber(w[1]);
    return n == null ? null : /^mi/.test(w[2]) ? n * 1.609 : n;
  }
  const n = parseFloat(d[1]);
  return /^mi/.test(d[2]) ? n * 1.609 : n;
}

function repsIn(s, alias) {
  const sets = s.match(/(\d+)\s*(?:sets?\s*(?:of)?|x)\s*(\d+)/);
  if (sets) return Number(sets[1]) * Number(sets[2]);
  const before = s.match(new RegExp(`${NUM_PAT}\\s+(?:reps?\\s+(?:of\\s+)?)?${esc(alias)}`));
  if (before) return parseNumber(before[1]);
  const after = s.match(new RegExp(`${esc(alias)}\\D*?(\\d+)\\s*(?:reps?|times)?`));
  if (after) return Number(after[1]);
  const any = s.match(/(\d+)/);
  return any ? Number(any[1]) : null;
}

export function parseExercise(s, weightKg) {
  const hit = findAlias(EX_IDX, s);
  if (!hit) return null;
  const [names, met, kind, factor] = EXERCISES[hit.i];
  const name = names[0];
  const scale = weightKg / 70;
  let kcal, detail, assumed = false;

  if (kind === "steps") {
    const n = s.match(/(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*steps?/);
    const steps = n ? parseFloat(n[1].replace(/,/g, "")) * (n[2] ? 1000 : 1) : null;
    if (!steps) return null;
    kcal = steps * 0.04 * scale;
    detail = `${Math.round(steps).toLocaleString()} steps`;
    return { type: "exercise", name: "walking (steps)", kcal: Math.round(kcal), detail };
  }

  if (kind === "reps") {
    const mins = minutesIn(s);
    const reps = mins == null ? repsIn(s, hit.alias) : null;
    if (reps) { kcal = reps * factor * scale; detail = `${reps} reps`; }
    else if (mins) { kcal = (met * 3.5 * weightKg / 200) * mins; detail = `${mins} min`; }
    else { kcal = 20 * factor * scale; detail = "20 reps (assumed)"; assumed = true; }
    return { type: "exercise", name, kcal: Math.round(kcal), detail, assumed };
  }

  const mins = minutesIn(s);
  const km = factor ? distanceKm(s) : null;
  if (km) {
    kcal = factor * weightKg * km;
    const mi = km / 1.609;
    detail = `${+mi.toFixed(1)} mi` + (mins ? `, ${mins} min` : "");
  } else if (mins) {
    // ACSM: kcal/min = MET × 3.5 × kg / 200
    kcal = (met * 3.5 * weightKg / 200) * mins;
    detail = `${mins} min`;
  } else {
    kcal = (met * 3.5 * weightKg / 200) * 30;
    detail = "30 min (assumed)";
    assumed = true;
  }
  return { type: "exercise", name, kcal: Math.round(kcal), detail, assumed };
}

// --- food -------------------------------------------------------------------
function quantityAndUnit(s) {
  // returns { qty, grams, volUnit, countUnit, rest }
  let qty = null, grams = null, volUnit = null, mult = 1, rest = s;

  for (const [w, f] of Object.entries(SIZE).sort((a, b) => b[0].length - a[0].length)) {
    const re = new RegExp(`\\b${w}\\b`);
    if (re.test(rest)) { mult *= f; rest = rest.replace(re, " "); break; }
  }

  const massRe = new RegExp(`\\b${NUM_PAT}\\s*(${Object.keys(MASS).join("|")})\\b\\.?(?:\\s+of)?`);
  const mm = rest.match(massRe);
  if (mm && parseNumber(mm[1]) != null) {
    grams = parseNumber(mm[1]) * MASS[mm[2]];
    rest = rest.replace(mm[0], " ");
    return { qty: null, grams, volUnit: null, mult, rest };
  }

  const volRe = new RegExp(`\\b${NUM_PAT}\\s*(${Object.keys(VOL).join("|")})\\b(?:\\s+of)?`);
  const vm = rest.match(volRe);
  if (vm && parseNumber(vm[1]) != null) {
    qty = parseNumber(vm[1]);
    volUnit = VOL[vm[2]];
    rest = rest.replace(vm[0], " ");
    return { qty, grams: null, volUnit, mult, rest };
  }

  const cntRe = new RegExp(`\\b${NUM_PAT}(?:\\s+(${COUNT_UNITS.join("|")}))?\\b(?:\\s+of)?`);
  const cm = rest.match(cntRe);
  if (cm && parseNumber(cm[1]) != null) {
    qty = parseNumber(cm[1]);
    rest = rest.replace(cm[0], " ");
    if (cm[2] && cm[2].startsWith("handful")) return { qty: null, grams: qty * 28, volUnit: null, mult, rest };
  }
  return { qty, grams, volUnit, mult, rest };
}

export function parseFood(s, customFoods = {}) {
  const explicit = s.match(/(\d+(?:\.\d+)?)\s*(?:k?cals?|calories|kcal)\b/);
  const { qty, grams, volUnit, mult, rest } = quantityAndUnit(explicit ? s.replace(explicit[0], " ") : s);
  const cleaned = rest.replace(FILLER, " ").replace(/[^a-z0-9&' -]/g, " ").replace(/\s+/g, " ").trim();

  if (explicit) {
    return { type: "food", name: cleaned || "food", kcal: Math.round(parseFloat(explicit[1])), detail: "you entered", source: "manual" };
  }

  // user-taught foods take priority (exact name, then contained)
  const customKeys = Object.keys(customFoods).sort((a, b) => b.length - a.length);
  const ck = customKeys.find((k) => k === cleaned) || customKeys.find((k) => wordRe(k).test(cleaned));
  if (ck) {
    const n = (qty ?? 1) * mult;
    return { type: "food", name: ck, qty: n, kcal: Math.round(customFoods[ck] * n), detail: `${fmtQty(n)} × your entry`, source: "custom" };
  }

  const hit = findAlias(FOOD_IDX, cleaned) || findAlias(FOOD_IDX, s);
  if (!hit) return { type: "food", name: cleaned || s, query: cleaned || s, qty, grams, mult, kcal: null, source: "unknown" };

  const [names, kcal, serving, g] = FOODS[hit.i];
  let n, detail;
  if (grams != null) {
    n = (grams / g) * mult;
    detail = `${Math.round(grams)} g`;
  } else if (volUnit) {
    if (serving.includes(volUnit) && !/^\d/.test(serving)) n = qty * mult;
    else n = (qty * VOL_G[volUnit]) / g * mult;
    detail = `${fmtQty(qty)} ${volUnit}${qty > 1 && volUnit === "cup" ? "s" : ""}`;
  } else {
    n = (qty ?? 1) * mult;
    detail = `${fmtQty(n)} × ${serving}`;
  }
  return { type: "food", name: hit.alias, qty: n, kcal: Math.round(kcal * n), detail, source: "db" };
}

function fmtQty(n) {
  if (Math.abs(n - Math.round(n)) < 0.01) return String(Math.round(n));
  if (Math.abs(n - 0.5) < 0.01) return "½";
  if (Math.abs(n - 0.25) < 0.01) return "¼";
  return n.toFixed(1).replace(/\.0$/, "");
}

const EXERCISE_HINT = /\b(\d+\s*(min|mins|minutes|hours?|hrs?|miles?|mi|km|k|reps?|sets?|steps)|ran|walked|jogged|biked|swam|hiked|lifted|played|did|workout|exercise|class)\b/;

export function parseSegment(s, { weightKg, customFoods }) {
  const ex = findAlias(EX_IDX, s);
  const food = findAlias(FOOD_IDX, s);
  // If it reads like exercise (an exercise word, and either no food word or an activity/duration hint), treat as exercise.
  if (ex && (!food || EXERCISE_HINT.test(s) || ex.alias.length >= food.alias.length)) {
    const r = parseExercise(s, weightKg);
    if (r) return r;
  }
  return parseFood(s, customFoods);
}

export function parseInput(text, opts) {
  return splitInput(text).map((s) => ({ raw: s, ...parseSegment(s, opts) }));
}
