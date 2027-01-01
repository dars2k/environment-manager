#!/usr/bin/env node
// QA / red-team suite for the "My Packages" widget. Usage: node qa.test.js /path/to/widget.js
// Only public behavior is used: load(), actions, render(), lockScreen, timeline(). All data is invented.
// Kind: "core" = asked for or plainly expected; "debatable" = a product choice, reported apart.
"use strict";
const fs = require("fs"), vm = require("vm"), file = process.argv[2];
if (!file) { console.error("usage: node qa.test.js <widget.js>"); process.exit(2); }
const SRC = fs.readFileSync(file, "utf8");
const NOW = Date.parse("2027-01-01T12:00:00Z"), DAY = 86400000, MIN = 60000;
const ALI = "transaction@notice.aliexpress.com", SHIP = "shipment-tracking@amazon.com", ORD = "order-update@amazon.com";

// ---------- host stub ----------
const TYPES = ["VStack","HStack","ZStack","Grid","GridRow","Group","Spacer","Divider","Text","Icon","Image","Rectangle","RoundedRectangle","Circle","Ellipse","Capsule","Path","Gauge","Progress","Chart","Dots","Button","Toggle","Link","List","Header"];
const isNode = x => !!x && typeof x === "object" && x.__node === true;
const make = type => (...args) => { const n = { __node: true, type, props: {}, kids: [] };
  const add = a => { if (a === null || a === undefined || a === false || a === true) return; if (Array.isArray(a)) return a.forEach(add);
    if (isNode(a) || typeof a === "string" || typeof a === "number") { n.kids.push(a); return; }
    if (typeof a === "object") { Object.assign(n.props, a); return; } throw new TypeError("bad child in " + type); };
  args.forEach(add); return n; };
function boot(mail) {
  const calls = [], stats = { live: 0, peak: 0 };
  const g = { console, setTimeout, Intl, sleep: ms => new Promise(r => setTimeout(r, ms)), storage: { get: (k, f) => f, set() {}, remove() {} },
    fetch: () => { throw new Error("no network in this widget"); },
    connector: { call: async (name, input) => { calls.push({ name, input: JSON.parse(JSON.stringify(input)) }); stats.peak = Math.max(stats.peak, ++stats.live);
      try { await null; const r = await mail[name](input); return { text: "", data: r === undefined ? undefined : r && JSON.parse(JSON.stringify(r)) }; } finally { stats.live--; } } } };
  for (const t of TYPES) g[t] = make(t);
  vm.createContext(g); vm.runInContext(SRC, g, { filename: "widget.js" });
  const w = g.widget;
  const S = { w, calls, stats, state: JSON.parse(JSON.stringify(w.initialState)), now: NOW, settings: undefined, loadError: undefined };
  const SIZE = { small: [162, 162], medium: [342, 162], large: [342, 358], extraLarge: [342, 554], extraWide: [742, 358], circular: [58, 58], rectangular: [148, 58], inline: [234, 26] };
  S.ctx = (family = "medium") => ({ state: S.state, settings: S.settings, family, width: SIZE[family][0], height: SIZE[family][1], now: S.now, locale: "en-US", timeZone: "UTC", units: { hours: 24 }, process: "widget", isPreview: false, loadError: S.loadError });
  const keep = c => { S.state = JSON.parse(JSON.stringify(c.state)); };       // the host saves plain JSON
  S.load = async () => { const c = S.ctx(); c.state = JSON.parse(JSON.stringify(S.state)); try { await w.load(c); keep(c); S.loadError = undefined; return true; } catch (e) { S.loadError = String(e.message || e); return false; } };
  S.act = async (name, args, family) => { const c = S.ctx(family); c.state = JSON.parse(JSON.stringify(S.state)); await w.actions[name](c, args); keep(c); };
  S.render = f => { const c = S.ctx(f), before = JSON.stringify(c.state); const n = f === "extraWide" && w.extraWide ? w.extraWide(c) : w.render(c); if (JSON.stringify(c.state) !== before) throw new Error("render() changed the state"); check(n, f); return n; };
  S.lock = f => { const n = w.lockScreen[f](S.ctx(f)); check(n, f); return n; };
  return S;
}
// A tree that the host can draw: real nodes, no undefined/NaN words, sizes that are not negative.
function check(n, where) { if (!isNode(n)) throw new Error(where + ": not a node");
  walk(n, x => { for (const k of ["width", "height", "font"]) if (typeof x.props[k] === "number" && !(x.props[k] >= 0)) throw new Error(where + ": " + x.type + "." + k + " = " + x.props[k]);
    if (x.type === "Text") { const s = own(x); if (/undefined|NaN|\[object|null/.test(s)) throw new Error(where + ": text " + s); if (loneHalf(s)) throw new Error(where + ": half of an emoji in " + JSON.stringify(s)); if (!x.kids.length && !x.props.date) throw new Error(where + ": empty Text"); } }); }
const loneHalf = s => /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);
const walk = (n, f, up = []) => { if (!isNode(n)) return; f(n, up); n.kids.forEach(k => walk(k, f, up.concat(n))); };
const all = (n, test) => { const out = []; walk(n, (x, up) => { if (test(x, up)) out.push(x); }); return out; };
const own = x => x.kids.filter(k => !isNode(k)).join("");
const texts = n => all(n, x => x.type === "Text").map(own);
const words = n => texts(n).join(" | ");
const PIC = /\p{Extended_Pictographic}/u;
// Flat icons took the place of the emoji: the icon names, as the emoji that the cases below are written with.
const SIGN = { balloon: "🎈", coffee: "☕", car: "🚗", broom: "🧹", "cooking-pot": "🍳", headphones: "🎧", "device-mobile": "📱", laptop: "💻", plug: "🔌", wrench: "🔧", sneaker: "👟", "t-shirt": "👕", sparkle: "💄", pill: "💊", "puzzle-piece": "🧸", "game-controller": "🎮", "book-open": "📚", "paw-print": "🐾", plant: "🌱", "soccer-ball": "⚽", "pencil-simple": "✏️", watch: "⌚", house: "🏠", basket: "🛒", package: "📦" };
const emojis = n => all(n, x => x.type === "Icon").map(x => SIGN[own(x)]).filter(Boolean);
const buttons = (n, action) => all(n, x => x.type === "Button" && x.props.action === action);
const list = n => all(n, x => x.type === "List")[0];
const rows = n => { const l = list(n); return l ? l.kids.filter(k => isNode(k) && k.type !== "Header") : []; };
const dotsOf = n => { const d = all(n, x => x.type === "HStack" && /position/i.test(x.props.label || ""))[0]; return d ? d.kids : []; };

// ---------- mail builder ----------
let serial = 0;
const ago = d => new Date(NOW - d * DAY).toISOString();
const line = s => "| | " + s + " | | . |\n\n| |\n| . |\n";
const body = items => "| |\n| Hope you enjoy your new purchase |\n\n| |\n| . |\n" + items.map(line).join("") + "| Ship to |\n| . |";
const ev = (sender, subject, days, items) => ({ id: "t" + ++serial, sender, subject, date: ago(days), body: items ? (typeof items === "string" ? items : body(items)) : "" });
const SUBJ = { out: c => `Package ${c} is out for delivery`, local: c => `Package ${c}: with local carrier`, country: c => `Package ${c}: in your country/region`, clearance: c => `Package ${c}: import clearance started`, cleared: c => `Package ${c} has cleared customs`, left: c => `Package ${c}: left the departure region`, update: c => `Package ${c} has an update`, pickup: c => `Package ${c} is ready for pickup`, issue: c => `Delivery issue for package ${c}`, done: c => `Package ${c} has been delivered` };
const ali = (code, stage, days, items) => ev(ALI, SUBJ[stage](code), days, items);
const amz = (what, days) => ev(/^Shipped/.test(what) ? SHIP : ORD, what, days);
const code = n => "QA" + String(700000000 + n);
const pub = e => ({ id: e.id, messageCount: 1, messages: [{ id: e.id, date: e.date, sender: e.sender, subject: e.subject }] });
// A Gmail that acts like the real connector: newest first, pageSize, nextPageToken.
const gmail = (mails, o = {}) => ({
  search_threads: i => { if (i.query.includes("-from:amazon.com")) return {}; const s = [...mails].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), from = +(i.pageToken || 0), size = i.pageSize || 20; if (!s.length) return {};
    const r = { threads: s.slice(from, from + size).map(pub) }; if (from + size < s.length) r.nextPageToken = String(from + size); return r; },
  get_thread: i => { if (o.failGet) throw new Error("get_thread failed"); const e = mails.find(m => m.id === i.threadId); return { id: e.id, messages: [{ ...pub(e).messages[0], plaintextBody: e.body }] }; } });
const start = async (mails, o = {}) => { const S = boot(gmail(mails, o)); S.settings = o.settings; await S.load(); return S; };
// What the person meets on each page, by pressing "next" n times in the medium widget.
const pagesOf = async (S, n, by = 1) => { const out = []; for (let i = 0; i < n; i++) { out.push(words(S.render("large"))); if (buttons(S.render("large"), "turn").length) await S.act("turn", { by }, "medium"); } return out; };
const count = S => { const t = own(S.lock("inline")), m = t.match(/\d+/); return m ? +m[0] : 0; };

// ---------- runner ----------
const tests = [], test = (area, name, fn, kind = "core", sev = "medium") => tests.push({ area, name, fn, kind, sev });
const debatable = (area, name, fn, sev = "low") => test(area, name, fn, "debatable", sev);
const eq = (got, want, what = "value") => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`); };
const has = (s, part) => { if (!s.includes(part)) throw new Error(`expected to see ${JSON.stringify(part)} in ${JSON.stringify(s)}`); };
const hasNot = (s, part) => { if (s.includes(part)) throw new Error(`expected NOT to see ${JSON.stringify(part)} in ${JSON.stringify(s)}`); };
const ok = (v, what) => { if (!v) throw new Error(what); };
const FAMILIES = ["small", "medium", "large", "extraLarge", "extraWide"], LOCKS = ["circular", "rectangular", "inline"];
const everywhere = S => { for (const f of FAMILIES) S.render(f); for (const f of LOCKS) S.lock(f); S.w.timeline && S.w.timeline(S.ctx()); };
const item = async x => emojis((await start([ali(code(1), "out", 1, [x + " x1"])])).render("large"));
const amzItem = async x => emojis((await start([amz("Shipped 1 item: " + x, 1)])).render("large"));

// PARSING
for (const [stage, want] of [["out", "Out for delivery"], ["local", "With local carrier"], ["country", "In your country"], ["clearance", "At customs"], ["cleared", "In your country"], ["left", "Left the country"], ["pickup", "Ready for pickup"], ["issue", "Delivery issue"], ["done", "Delivered"]])
  test("parsing", `AliExpress "${SUBJ[stage]("X")}" shows "${want}"`, async () => { const S = await start([ali(code(1), stage, 0.8, ["Desk Mat x1"])]); const s = words(S.render("large")); has(s, "AliExpress"); has(s, want); has(s, "Desk Mat"); }, "core", "high");
test("parsing", "AliExpress 'has an update' alone is still a tracked package", async () => has(words((await start([ali(code(1), "update", 1, ["Desk Mat x1"])])).render("large")), "Desk Mat"));
test("parsing", "Amazon shipped shows shop and contents", async () => { const s = words((await start([amz("Shipped 4 items: Automotive", 1)])).render("large")); has(s, "Amazon"); has(s, "4 items: Automotive"); has(s, "Shipped"); }, "core", "high");
test("parsing", "Amazon delivered", async () => has(words((await start([amz("Delivered 1 item: Vacuum Accessories", 0.8)])).render("large")), "Delivered"), "core", "high");
test("parsing", "sender with a display name still counts", async () => eq(count(await start([ev(`Amazon.com <${SHIP}>`, "Shipped 2 items: Books", 1), ev(`AliExpress <${ALI}>`, SUBJ.out(code(1)), 1, ["Mat x1"])])), 2));
test("parsing", "foreign mails are ignored", async () => eq(count(await start([ev("news@example.com", "Package " + code(1) + " is out for delivery", 1), ev(ALI, "Your coupon is here", 1)])), 0));

debatable("parsing", "a subject 'could not be delivered' is not Delivered (subject not seen in real mail)", async () => eq(count(await start([ev(ALI, "Package " + code(1) + " could not be delivered", 1)])), 1));
debatable("parsing", "Amazon 'Arriving January 3: 2 items: Books' joins its shipment (subject not seen in real mail)", async () => eq(count(await start([amz("Shipped 2 items: Books", 2), amz("Arriving January 3: 2 items: Books", 1)])), 1));

// GROUPING
test("grouping", "many mails of 1 AliExpress package = 1 package at its newest stage", async () => { const S = await start(["left", "clearance", "cleared", "local", "out"].map((s, i) => ali(code(1), s, 9 - i, ["Desk Mat x1"]))); eq(count(S), 1); has(words(S.render("large")), "Out for delivery"); }, "core", "high");
test("grouping", "grouping does not hang on the order of the threads", async () => { const m = ["left", "done", "local"].map((s, i) => ali(code(1), s, [9, 0.8, 4][i], ["Mat x1"])); for (const o of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) { const S = boot({ ...gmail(m), search_threads: () => ({ threads: o.map(i => pub(m[i])) }) }); await S.load(); has(words(S.render("large")), "Delivered"); } });
test("grouping", "Amazon shipped then delivered = 1 delivered package", async () => { const S = await start([amz("Shipped 1 item: Books", 3), amz("Delivered 1 item: Books", 1)]); eq(count(S), 0); eq(buttons(S.render("large"), "turn").length, 0, "arrows"); }, "core", "high");
test("grouping", "a new Amazon shipment like an older DELIVERED one (same count + category) is not shown as delivered", async () => { const S = await start([amz("Shipped 1 item: Books", 12), amz("Delivered 1 item: Books", 10), amz("Shipped 1 item: Books", 1)]); eq(count(S), 1, "packages on the way"); }, "core", "high");
test("grouping", "2 Amazon shipments with the same count + category, both on the way, are 2 packages", async () => eq(count(await start([amz("Shipped 4 items: Automotive", 2), amz("Shipped 4 items: Automotive", 1)])), 2), "core", "medium");
test("grouping", "of 2 equal Amazon shipments, 1 delivered: the other still shows as on the way", async () => eq(count(await start([amz("Shipped 4 items: Automotive", 3), amz("Shipped 4 items: Automotive", 2), amz("Delivered 4 items: Automotive", 1)])), 1), "core", "high");
debatable("grouping", "Amazon ships 4 items, delivers 3 and 1: nothing remains on the way", async () => eq(count(await start([amz("Shipped 4 items: Automotive", 3), amz("Delivered 3 items: Automotive", 2), amz("Delivered 1 item: Automotive", 1)])), 0), "medium");
test("grouping", "a delivery issue goes away once a newer mail says out for delivery", async () => { const s = words((await start([ali(code(1), "issue", 3, ["Mat x1"]), ali(code(1), "out", 1, ["Mat x1"])])).render("large")); hasNot(s, "issue"); has(s, "Out for delivery"); });
debatable("grouping", "a newer 'has an update' does not wipe an open delivery issue", async () => has(words((await start([ali(code(1), "issue", 2, ["Mat x1"]), ali(code(1), "update", 1, ["Mat x1"])])).render("large")), "Delivery issue"));

// ORDER
const STAGED = () => [["update", "Alpha"], ["left", "Bravo"], ["clearance", "Charlie"], ["country", "Delta"], ["local", "Echo"], ["out", "Foxtrot"], ["done", "Golf"]].map(([s, n], i) => ali(code(i), s, 0.2 + i / 10, [n + " x1"]));
test("order", "nearest first: out, local, country, customs, left, shipped, delivered", async () => { const S = await start(STAGED()); await S.load(); const p = await pagesOf(S, 7); eq(p.map(s => (s.match(/Alpha|Bravo|Charlie|Delta|Echo|Foxtrot|Golf/) || [])[0]), ["Foxtrot", "Echo", "Delta", "Charlie", "Bravo", "Alpha", "Golf"]); }, "core", "high");
test("order", "Amazon and AliExpress sort in 1 list", async () => has(words((await start([amz("Shipped 2 items: Books", 0.1), ali(code(1), "out", 2, ["Foxtrot x1"])])).render("small")), "Foxtrot"));
test("order", "delivered is last although it is the newest", async () => has(words((await start([ali(code(1), "done", 0.1, ["Golf x1"]), ali(code(2), "left", 9, ["Bravo x1"])])).render("large")), "Bravo"), "core", "high");
debatable("order", "a later step back (out for delivery, then again with local carrier) shows the newer stage", async () => has(words((await start([ali(code(1), "out", 2, ["Mat x1"]), ali(code(1), "local", 1, ["Mat x1"])])).render("large")), "With local carrier"), "low");

// CONTENTS
test("contents", "name cut at the dots: whole words, no variant, no dots", async () => { const s = words((await start([ali(code(1), "out", 1, ["Folding Camping Lantern ... Black x1"])])).render("large")); has(s, "Folding Camping Lantern"); hasNot(s, "..."); hasNot(s, "Black"); }, "core", "high");
test("contents", "a word cut in the middle is dropped", async () => { const s = words((await start([ali(code(1), "out", 1, ["Walnut Picture Frame Woo... 20cm x1"])])).render("large")); has(s, "Walnut Picture Frame"); hasNot(s, "Woo"); });
test("contents", "quantity above 1 shows", async () => has(words((await start([ali(code(1), "out", 1, ["Desk Mat ... red x3"])])).render("large")), "3× Desk Mat"));
test("contents", "CRLF line ends", async () => has(words((await start([ali(code(1), "out", 1, body(["Desk Mat x1"]).replace(/\n/g, "\r\n"))])).render("large")), "Desk Mat"));
test("contents", "several items: first named, the rest named or counted", async () => { const S = await start([ali(code(1), "out", 1, ["Red Kettle x1", "Blue Teapot x1", "Green Basket x1", "Yellow Ladder x1", "White Mirror x1"])]); for (const f of FAMILIES) { const s = words(S.render(f)); has(s, "Red Kettle"); const named = ["Red Kettle", "Blue Teapot", "Green Basket", "Yellow Ladder", "White Mirror"].filter(x => s.includes(x)).length, plus = +(s.match(/\+(\d+)/) || [0, 0])[1]; eq(named + plus, 5, f + " items named + counted"); } });
test("contents", "2 colors of 1 product in a package: both count", async () => { const s = words((await start([ali(code(1), "out", 1, ["Cotton Towel ... Blue x1", "Cotton Towel ... White x1"])])).render("large")); ok(/2×|\+1|Cotton Towel, Cotton Towel/.test(s), "2 towels look like 1: " + s); }, "core", "low");
for (const x of ["Patio, Lawn & Garden", "Tools & Home Improvement"]) test("contents", `small widget: "4 items: ${x}" reads as words`, async () => { const s = words((await start([amz("Shipped 4 items: " + x, 1)])).render("small")); ok(!/(^|\| )items?:/.test(s), "the count is gone, a bare 'items:' is left: " + s); }, "core", "medium");
test("contents", "items stand in an older mail, the newest mail has none: still listed", async () => has(words((await start([ali(code(1), "left", 5, ["Desk Mat x1"]), ali(code(1), "issue", 1, [])])).render("large")), "Desk Mat"), "core", "medium");
test("contents", "an emoji at the 80-letter cut is not split", async () => { const S = await start([ali(code(1), "out", 1, ["a".repeat(79) + "🎁🎁 x1"])]); everywhere(S); }, "core", "low");
debatable("contents", "a model name with a digit survives in small (iPhone 15 case)", async () => has(words((await start([ali(code(1), "out", 1, ["iPhone 15 Magnetic Leather Wallet Case x1"])])).render("small")), "15"), "low");
debatable("contents", "2 packages of 1 shop with contents not listed can be told apart", async () => { const S = await start([ali(code(1), "out", 1), ali(code(2), "out", 2)]), p = await pagesOf(S, 2); ok(p[0] !== p[1], "both pages read: " + p[0]); }, "medium");

// EMOJI
for (const [x, e] of [["Automotive", "🚗"], ["Vacuum Accessories", "🧹"], ["Books", "📚"], ["Pet Supplies", "🐾"], ["Toys & Games", "🧸"], ["Clothing", "👕"], ["Grocery", "🛒"], ["Sports & Outdoors", "⚽"], ["Health & Household", "💊"], ["Office Products", "✏️"], ["Electronics", "🔌"]]) test("emoji", `Amazon category "${x}" is ${e}`, async () => eq(await amzItem(x), [e]));
test("emoji", "unknown category falls back to a box", async () => eq(await amzItem("Zzyzx"), ["📦"]));
test("emoji", "3 categories in 1 package give 3 emoji in medium", async () => eq(emojis((await start([ali(code(1), "out", 1, ["Coffee Tamper x1", "Balloon Garland x1", "Dog Leash x1"])])).render("large")).sort(), ["☕", "🎈", "🐾"].sort()), "core", "high");
test("emoji", "2 items of 1 category give 1 emoji", async () => eq(emojis((await start([ali(code(1), "out", 1, ["Dog Leash x1", "Cat Collar x1"])])).render("large")), ["🐾"]));
test("emoji", "small shows an emoji for each of 3 categories, or says there are more", async () => { const n = emojis((await start([ali(code(1), "out", 1, ["Coffee Tamper x1", "Balloon Garland x1", "Dog Leash x1"])])).render("small")).length; eq(n, 3, "emoji"); }, "debatable", "low");
const WRONG = [["Office Chair", ["💄"]], ["Lightweight Rain Jacket", ["🔌"]], ["Light Blue Summer Dress", ["🔌"]], ["Skinny Jeans", ["💄"]], ["Spiral Notebook", ["📚"]], ["Bar Stool", ["🔧"]], ["Hair Brush", ["🧹"]], ["Electric Toothbrush", ["🧹"]], ["Microphone Stand", ["📱"]]];
for (const [x, bad] of WRONG) test("emoji", `"${x}" does not get ${bad[0]}`, async () => { const e = await item(x); ok(!bad.includes(e[0]), `got ${e.join("")}`); }, "core", "medium");

debatable("emoji", "\"Party Dress\" is clothing, not a party", async () => eq(await item("Party Dress"), ["👕"]));

// PAGING
const many = n => Array.from({ length: n }, (_, i) => ali(code(i), "local", 1 + i / 100, ["Thing" + String(i).padStart(2, "0") + " x1"]));
const thing = s => (s.match(/Thing\d\d/) || [])[0];
test("paging", "1 package: no arrows, no dots, still a working button", async () => { const S = await start(many(1)); for (const f of FAMILIES) { const n = S.render(f); eq(buttons(n, "turn").length, 0, f + " arrows"); eq(dotsOf(n).length, 0, f + " dots"); } ok(buttons(S.render("small"), "refresh").length, "small has no refresh"); });
test("paging", "2+ packages: a next arrow in small, both arrows from large on; medium is a list", async () => { const S = await start(many(3)); eq(FAMILIES.map(f => buttons(S.render(f), "turn").map(b => b.props.args.by).sort()), [[1], [], [-1, 1], [-1, 1], [-1, 1]]); }, "core", "high");
test("paging", "next goes through all and wraps to the first", async () => { const S = await start(many(5)); eq((await pagesOf(S, 6)).map(thing), ["Thing04", "Thing03", "Thing02", "Thing01", "Thing00", "Thing04"]); }, "core", "high");
test("paging", "previous from the first goes to the last, and back through all", async () => { const S = await start(many(5)); eq((await pagesOf(S, 6, -1)).map(thing), ["Thing04", "Thing00", "Thing01", "Thing02", "Thing03", "Thing04"]); }, "core", "high");
test("paging", "exactly 1 dot is lit, at the right place, at most 7, for 2 to 12 packages", async () => { for (const n of [2, 7, 8, 12]) { const S = await start(many(n)); let last = -1; for (let i = 0; i < n; i++) { const d = dotsOf(S.render("large")), fills = d.map(x => JSON.stringify(x.props.fill)), lit = fills.findIndex(f => fills.filter(x => x === f).length === 1 && n > 2 || n === 2 && f === '"#FFFFFF"'); eq(d.length, Math.min(7, n), "dots"); ok(lit >= last, `n=${n} page ${i}: the lit dot went back`); if (i === 0) eq(lit, 0, "first lit"); if (i === n - 1) eq(lit, d.length - 1, "last lit"); last = lit; await S.act("turn", { by: 1 }); } } });
test("paging", "turn on an empty list does not throw", async () => { const S = await start([]); await S.act("turn", { by: 1 }); await S.act("turn", undefined); everywhere(S); });
test("paging", "large families: each other package is in the List, the large one is not twice", async () => { const S = await start(many(9)); await S.load(); for (const f of ["large", "extraLarge", "extraWide"]) { const r = rows(S.render(f)).map(x => thing(words(x))); eq(r.length, 8, f); eq(new Set(r).size, 8, f); ok(!r.includes("Thing08"), f + ": hero is in the list too"); } }, "core", "high");
test("paging", "15 packages on the way: all 15 can be reached", async () => { const S = await start(many(15)); for (let i = 0; i < 4; i++) await S.load(); const p = await pagesOf(S, 20); eq(new Set(p.map(thing)).size, 15, "packages reached"); }, "core", "medium");

// FOCUS
test("focus", "focused package vanishes: first one shows, next goes to the second", async () => { const m = many(4), S = await start(m); await S.act("turn", { by: 1 }); await S.act("turn", { by: 1 }); eq(thing(words(S.render("large"))), "Thing01"); m.push(ali(code(1), "done", 26 / 24, ["Thing01 x1"])); await S.load(); eq(thing(words(S.render("large"))), "Thing03"); await S.act("turn", { by: 1 }); eq(thing(words(S.render("large"))), "Thing02"); everywhere(S); }, "core", "high");
test("focus", "the chosen package stays through a reload", async () => { const S = await start(many(4)); await S.act("turn", { by: 1 }); S.now += 5 * MIN; await S.load(); eq(thing(words(S.render("large"))), "Thing02"); });
test("focus", "days after the last tap the nearest package leads again", async () => { const m = [ali(code(1), "local", 2, ["Alpha x1"]), ali(code(2), "left", 2, ["Bravo x1"])], S = await start(m); await S.act("turn", { by: 1 }); S.now += 3 * DAY; m.push({ ...ali(code(1), "out", -2.9, ["Alpha x1"]) }); await S.load(); has(words(S.render("small")), "Alpha"); }, "debatable", "medium");
test("focus", "the package looked at is delivered: one that is out for delivery leads, not the delivered one", async () => { const m = [ali(code(1), "local", 2, ["Alpha x1"]), ali(code(2), "left", 2, ["Bravo x1"])], S = await start(m); await S.act("turn", { by: 1 }); await S.act("turn", { by: -1 }); S.now += 2 * DAY; m.push(ali(code(1), "done", -1.9, ["Alpha x1"]), ali(code(2), "out", -1.9, ["Bravo x1"])); await S.load(); has(words(S.render("small")), "Bravo"); }, "core", "medium");

// SETTING
const mix = () => [ali(code(1), "local", 1, ["Alpha x1"]), ali(code(2), "done", 0.3, ["Golf x1"]), amz("Delivered 1 item: Books", 0.5)];
test("setting", "on (also with ctx.settings missing): delivered are in the list, dimmed", async () => { for (const settings of [undefined, { showCompleted: true }]) { const S = await start(mix(), { settings }); eq(dotsOf(S.render("large")).length, 3); has(words(S.render("large")), "Golf"); await S.act("turn", { by: 1 }); ok(all(S.render("large"), x => x.props.opacity < 1).length, "nothing is dimmed"); } }, "core", "high");
test("setting", "off: no delivered package in any family, no arrows for 1", async () => { const S = await start(mix(), { settings: { showCompleted: false } }); for (const f of FAMILIES) { const s = words(S.render(f)); hasNot(s, "Golf"); hasNot(s, "Books"); eq(buttons(S.render(f), "turn").length, 0, f); } }, "core", "high");
test("setting", "turned off while a delivered package is the large one", async () => { const S = await start(mix()); await S.act("turn", { by: 1 }); S.settings = { showCompleted: false }; has(words(S.render("large")), "Alpha"); await S.act("turn", { by: 1 }); everywhere(S); });
test("setting", "off with only delivered: the empty state", async () => { const S = await start([ali(code(1), "done", 1, ["Golf x1"])], { settings: { showCompleted: false } }); everywhere(S); hasNot(words(S.render("large")), "Golf"); });
test("setting", "delivered do not count as coming on the lock screen", async () => { const S = await start(mix()); eq(count(S), 1); eq(texts(S.lock("circular")), ["1"]); hasNot(words(S.lock("rectangular")), "Golf"); });

// EXPIRY
test("expiry", "delivered 22 hours ago shows, 26 hours ago does not", async () => { has(words((await start([ali(code(1), "done", 22 / 24, ["Golf x1"])])).render("large")), "Golf"); hasNot(words((await start([ali(code(1), "done", 26 / 24, ["Golf x1"])])).render("large")), "Golf"); }, "core", "high");
test("expiry", "a late mail does not renew the day of a delivered package", async () => hasNot(words((await start([ali(code(1), "done", 3, ["Golf x1"]), ali(code(1), "update", 0.5, ["Golf x1"])])).render("large")), "Golf"), "core", "low");
test("expiry", "a package on the way does not expire after 14 days", async () => has(words((await start([ali(code(1), "left", 30, ["Bravo x1"])])).render("large")), "Bravo"), "core", "high");

// FAILURE
const broken = f => { const S = boot({ search_threads: f, get_thread: () => ({}) }); return S; };
test("failure", "first load: search throws: says so, can retry", async () => { const S = broken(() => { throw new Error("offline"); }); eq(await S.load(), false); everywhere(S); for (const f of FAMILIES) { const n = S.render(f); ok(/not loaded|no mail/i.test(words(n)), words(n)); ok(buttons(n, "refresh").length, f + " has no retry"); } }, "core", "high");
test("failure", "search throws later: the old packages stay", async () => { const S = await start(many(3)), before = JSON.stringify(S.state), T = broken(() => { throw new Error("offline"); }); T.state = JSON.parse(before); eq(await T.load(), false); eq(JSON.stringify(T.state), before, "state"); has(words(T.render("large")), "Thing02"); everywhere(T); }, "core", "high");
for (const [name, v] of [["undefined", undefined], ["null", null], ["text", "busy"], ["threads: null", { threads: null }], ["threads: {}", { threads: {} }]]) test("failure", `search gives ${name}: a load error, no false "all here"`, async () => { const S = broken(() => v); eq(await S.load(), false); everywhere(S); hasNot(words(S.render("large")), "All here"); });
test("failure", "search gives {}: 0 packages, no error", async () => { const S = await start([]); eq(S.loadError, undefined); everywhere(S); has(words(S.render("large")), "All here"); }, "core", "high");
test("failure", "1 odd thread does not lose the good ones", async () => { const good = ali(code(1), "out", 1, ["Foxtrot x1"]); for (const odd of [{ id: "z" }, { id: "z", messages: [] }, { id: "z", messages: [{}] }, { id: "z", messages: [{ sender: ALI, subject: null, date: "?" }] }]) { const S = boot({ ...gmail([good]), search_threads: () => ({ threads: [odd, pub(good)] }) }); ok(await S.load(), "load failed on " + JSON.stringify(odd) + ": " + S.loadError); has(words(S.render("large")), "Foxtrot"); } });
debatable("failure", "a null thread or message does not lose the good ones", async () => { const good = ali(code(1), "out", 1, ["Foxtrot x1"]); for (const odd of [null, { id: "z", messages: [null] }]) { const S = boot({ ...gmail([good]), search_threads: () => ({ threads: [odd, pub(good)] }) }); ok(await S.load(), "load failed on " + JSON.stringify(odd) + ": " + S.loadError); } });
test("failure", "get_thread throws: the package still shows, and is read at the next load", async () => { const o = { failGet: true }, S = await start(many(2), o); eq(count(S), 2); everywhere(S); o.failGet = false; await S.load(); has(words(S.render("large")), "Thing01"); }, "core", "high");
test("failure", "get_thread gives odd shapes", async () => { const good = ali(code(1), "out", 1); for (const r of [undefined, null, "x", {}, { messages: null }, { messages: [null] }, { messages: [{ plaintextBody: 5 }] }]) { const S = boot({ ...gmail([good]), get_thread: () => r }); ok(await S.load(), "load failed: " + S.loadError); everywhere(S); eq(count(S), 1); } });
test("failure", "before the first load each family and the lock screen draw", async () => { const S = boot(gmail([])); everywhere(S); });
debatable("failure", "before any good load the round lock screen widget does not claim 0 packages", async () => { const S = broken(() => { throw new Error("offline"); }); await S.load(); ok(!texts(S.lock("circular")).includes("0"), "shows 0 although nothing was read"); }, "low");
test("failure", "old data: its age shows after 60 min, and the timeline draws it", async () => { const S = await start(many(1)); const tl = S.w.timeline(S.ctx()); ok(tl.length && tl.every(e => e.at > S.now), "no later entry"); S.now = tl[0].at; ok(all(S.render("large"), x => x.type === "Text" && x.props.date).length, "no age"); });
test("failure", "old data shows its age in small too", async () => { const S = await start(many(1)); S.now += 6 * 60 * MIN; ok(all(S.render("small"), x => x.type === "Text" && x.props.date).length, "small shows 6 h old data with no sign"); }, "debatable", "low");

// CACHE AND LIMITS
test("cache", "contents are kept: a second load reads no mail again, also when a new mail comes", async () => { const m = many(3), S = await start(m), n = S.calls.filter(c => c.name === "get_thread").length; eq(n, 3); m.push(ali(code(0), "out", 0.1, [])); await S.load(); eq(S.calls.filter(c => c.name === "get_thread").length, 3); has(words(S.render("large")), "Thing00"); });
test("cache", "get_thread is called as agreed", async () => { const S = await start(many(1)), c = S.calls.find(x => x.name === "get_thread"); eq(Object.keys(c.input), ["threadId", "messageFormat"]); eq(c.input.messageFormat, "PLAIN_TEXT"); });
test("cache", "9 new packages: all contents are there after 2 loads", async () => { const S = await start(many(9)); await S.load(); eq(new Set((await pagesOf(S, 9)).map(thing)).size, 9); });
test("cache", "9 new packages: after the FIRST load none says 'Not listed'", async () => { const S = await start(many(9)); const p = await pagesOf(S, 9); const bad = p.filter(s => s.includes("Not listed")).length; eq(bad, 0, "pages that say 'Not listed' though the mail has the items"); }, "core", "medium");
test("cache", "7 packages with no item lines do not keep the 8th from ever being read", async () => { const m = Array.from({ length: 7 }, (_, i) => ali(code(i), "out", 1, [])).concat(ali(code(50), "left", 1, ["Zulu x1"])), S = await start(m); for (let i = 0; i < 5; i++) await S.load(); has(words(S.render("extraLarge")) + words(S.render("extraWide")), "Zulu"); }, "core", "medium");
test("cache", "more than 50 threads: an older quiet package is still found", async () => { const m = []; for (let p = 0; p < 9; p++) for (let i = 0; i < 6; i++) m.push(ali(code(p), ["left", "clearance", "cleared", "country", "local", "out"][i], 6 - i + p / 100, ["Thing0" + p + " x1"])); m.push(ali(code(77), "left", 20, ["Zulu x1"])); const S = await start(m); await S.load(); eq(count(S), 10, "packages on the way"); }, "core", "medium");
test("cache", "state stays under 64 KB", async () => { const S = await start(Array.from({ length: 30 }, (_, i) => ali(code(i), "local", 1, Array.from({ length: 20 }, (_, j) => "ש".repeat(200) + i + "_" + j + " x1")))); for (let i = 0; i < 5; i++) await S.load(); ok(Buffer.byteLength(JSON.stringify(S.state)) < 65536, "state " + Buffer.byteLength(JSON.stringify(S.state))); });

// TEXT
test("text", "Hebrew contents show whole and draw everywhere", async () => { const S = await start([ali(code(1), "out", 1, ["מנורת שולחן מתקפלת ... שחור x2"]), amz("Shipped 2 items: כלי מטבח", 1)]); everywhere(S); has(words(S.render("large")), "2× מנורת שולחן מתקפלת"); });
debatable("text", "Hebrew item gets its category emoji (kitchen)", async () => eq(emojis((await start([amz("Shipped 2 items: כלי מטבח", 1)])).render("large")), ["🍳"]));
test("text", "very long text and a 200-letter word draw everywhere, each line has a limit", async () => { const S = await start([ali(code(1), "out", 1, ["Extraordinarily Long Product Name ".repeat(12).trim() + " x1", "W".repeat(200) + " x1"]), amz("Shipped 12 items: " + "Clothing and ".repeat(30), 1), ali(code(2), "local", 1, ["W".repeat(200) + " x1"])]); for (let i = 0; i < 3; i++) { everywhere(S); for (const f of FAMILIES) ok(all(S.render(f), x => x.type === "Text" && !x.props.lineLimit).length === 0, f + " has a Text with no lineLimit"); await S.act("turn", { by: 1 }); } });

// RENDER
for (const n of [0, 1, 2, 3, 4, 5, 6, 9, 12, 40]) test("render", `${n} packages: all families and lock screen draw, also dated, delivered and empty`, async () => { const S = await start(many(n).map((m, i) => i % 4 === 3 ? ali(code(i), "done", 1, ["Gone x1"]) : m)); for (let i = 0; i < Math.min(n, 12) + 1; i++) { everywhere(S); await S.act("turn", { by: 1 }); } S.now += 3 * 3600000; everywhere(S); }, "core", "high");
test("render", "small and medium: content fits the room (no row or hero taller than it)", async () => { const S = await start(many(9)); for (const f of FAMILIES) { const H = S.ctx(f).height - 32; walk(S.render(f), x => ok(!(x.props.height > H), `${f}: ${x.type} is ${x.props.height} tall in ${H}`)); } });
test("render", "controls are 32x32 or more and have a VoiceOver label", async () => { const S = await start(many(4)); for (const f of FAMILIES) for (const b of all(S.render(f), x => x.type === "Button")) { const i = b.kids[0]; ok(i.props.label || b.props.label, f + ": no label"); ok(i.props.width >= 32 && i.props.height >= 32, f + ": small button"); } });
test("reach", "with a late package and its tick button the arrows still reach every package, and a tick moves nothing else", async () => { const S = await start([amz("Shipped 4 items: Automotive", 20), ...many(4)]), n = S.state.packs.length, seen = new Set(); for (let i = 0; i < n; i++) { seen.add(S.state.focus); await S.act("turn", { by: 1 }, "medium"); } eq(seen.size, n, "packages reached"); const late = S.state.packs.find(p => p.shop === "Amazon"), before = S.state.packs.filter(p => p !== late).map(p => p.key + p.done).join(); S.state.focus = late.key; S.state.focusAt = S.now; has(words(S.render("large")), "Did it arrive?"); await S.act("arrived", { key: late.key, value: true }, "medium"); has(words(S.render("large")), "Delivered"); eq(S.state.packs.filter(p => p.key !== late.key).map(p => p.key + p.done).join(), before); });
test("list", "medium is a list: each package has a row with its shop, contents, day and link, in the order of arrival", async () => { for (const n of [2, 3, 9]) { const S = await start(many(n)); for (let i = 0; i < 3; i++) await S.load(); const T = S.render("medium"), L = all(T, x => x.type === "List"); eq(L.length, 1, "lists"); const s = words(T); for (const p of S.state.packs) for (const i of p.items) has(s, i); eq(all(T, x => x.type === "Link").length, S.state.packs.length, "links"); const at = S.state.packs.map(p => s.indexOf(p.items[0])); eq(at, [...at].sort((a, b) => a - b), "order"); } }, "core", "high");
test("list", "medium: a late package asks and has its tick, a problem is named", async () => { const S = await start([amz("Shipped 4 items: Automotive", 20), ali(code(1), "issue", 1, ["Mat x1"]), ali(code(2), "out", 1, ["Lamp x1"])]), s = words(S.render("medium")); has(s, "Did it arrive?"); has(s, "Delivery issue"); has(s, "Out for delivery"); eq(buttons(S.render("medium"), "arrived").length, 1, "ticks"); }, "core", "high");
test("links", "every package opens its order or its shop, never the mail app and never the artifact", async () => { const S = await start([...many(3), amz("Shipped 2 items: Books", 1)]); for (const f of ["small", "medium", "large", "extraLarge", "extraWide"]) { const L = all(S.render(f), x => x.type === "Link"); ok(L.length >= (f === "small" ? 1 : 2), f + ": no link"); for (const l of L) { const u = l.kids.find(k => typeof k === "string") || ""; ok(/^https:\/\/(www\.aliexpress\.com|www\.amazon\.com)\//.test(u), f + ": " + u); } } });
debatable("render", "a delivery issue is seen in small too", async () => { const S = await start([ali(code(1), "issue", 1, ["Mat x1"])]); ok(/issue/i.test(words(S.render("small"))) || all(S.render("small"), x => x.type === "Icon" && /issue|warning/i.test(x.props.label || "")).length, "small reads: " + words(S.render("small"))); }, "medium");

(async () => { const fails = []; let area = "", pass = 0, total = { core: [0, 0], debatable: [0, 0] };
  for (const t of tests) { if (t.area !== area) console.log("\n# " + (area = t.area)); let err = null;
    try { await t.fn(); } catch (e) { err = e; }
    total[t.kind][err ? 1 : 0]++; if (!err) { pass++; console.log("  ok    " + t.name); } else { fails.push({ ...t, err }); console.log(`  FAIL  [${t.kind}, ${t.sev}] ${t.name}\n        ${err.message}`); } }
  console.log(`\n${tests.length} tests: ${pass} passed, ${fails.length} failed (core ${total.core[1]} of ${total.core[0] + total.core[1]}, debatable ${total.debatable[1]} of ${total.debatable[0] + total.debatable[1]})`);
  process.exit(total.core[1] ? 1 : 0); })();
