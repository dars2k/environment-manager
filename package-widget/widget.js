// The tracked packages, one at a time: shop, contents, and an emoji for each category inside.
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const INK = "#FFFFFF", GRAY = "#B4BCC8", MUTED = "#8F98A6", OFF = "#FFFFFF4D", KEY = "#2A303A", GROUND = "#101317";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const EVERY = 30, STALE = EVERY * 2 * 60000, KEEP = 14 * 86400000, MOST = 12;
const QUERY = 'newer_than:45d {from:transaction@notice.aliexpress.com from:shipment-tracking@amazon.com from:order-update@amazon.com} {subject:package subject:shipped subject:delivered subject:delivery subject:arriving} -subject:"delivery updates" -subject:"order shipped" -subject:coupon';
// The first rule that fits an item gives its emoji.
const KINDS = [
  ["🎈", /balloon|ribbon|party|birthday|confetti|garland/], ["☕", /coffee|espresso|tamper|barista|\btea\b|\bmug/],
  ["🚗", /automotive|\bcar\b|vehicle|bumper|fender|wiper|honda|toyota|motor oil|pressure washer/], ["🧹", /vacuum|cleaning|cleaner|\bmop|broom|brush/],
  ["🍳", /kitchen|icing|spatula|scraper|\bpan\b|knife|pizza|baking|\bcook|cutlery|spoon/], ["🎧", /headphone|earbud|earphone|speaker|audio/],
  ["📱", /phone|\bcase for|screen protector|tablet|ipad/], ["💻", /computer|laptop|keyboard|mouse|\bssd|\busb|monitor/],
  ["🔌", /electronic|charger|cable|adapter|battery|sensor|arduino|\bled\b|\blamp|light/], ["🔧", /tool|screw|drill|wrench|hardware|industrial|plier/],
  ["👟", /shoe|sneaker|boot|sandal/], ["👕", /shirt|cloth|apparel|jacket|dress|pants|sock|hoodie|fashion/],
  ["💄", /beauty|makeup|skin|hair|cosmetic|perfume/], ["💊", /health|vitamin|supplement|medical/], ["🧸", /toy|baby|\blego|puzzle|kids|plush/],
  ["🎮", /game|gaming|console|controller/], ["📚", /book|novel/], ["🐾", /\bpet|\bdog|\bcat\b/], ["🌱", /garden|plant|seed|lawn/],
  ["⚽", /sport|fitness|outdoor|camping|bicycle|\bbike|\bgym/], ["✏️", /office|stationery|\bpen\b|notebook|paper|sticker/],
  ["⌚", /watch|jewelry|necklace|\bring\b/], ["🏠", /home|furniture|decor|storage|bedding|curtain/], ["🛒", /grocery|food|snack/]];
const emojiOf = items => { const found = []; for (const x of items) { const kind = KINDS.find(([, test]) => test.test(x.toLowerCase())); if (kind && !found.includes(kind[0])) found.push(kind[0]); } return found.length ? found.slice(0, 3) : ["📦"]; };
// How near a package is, from the subject of its mails: the highest stage stands first in the list.
const STAGES = ["Shipped", "Left the country", "At customs", "In your country", "With local carrier", "Out for delivery", "Ready for pickup"];
const stageOf = s => (/ready for pickup/i.test(s) ? 6 : /out for delivery|arriving/i.test(s) ? 5 : /local carrier/i.test(s) ? 4 : /cleared customs|in your country/i.test(s) ? 3 : /clearance/i.test(s) ? 2 : /left the departure/i.test(s) ? 1 : 0);
const stageWord = p => (p.done ? "Delivered" : p.issue ? "Delivery issue" : STAGES[p.stage] || STAGES[0]);
const str = v => (typeof v === "string" ? v : "");

// "Long product name for ... color": the mail cuts the name at the dots. Keep the whole words before them.
const tidy = raw => { const cut = raw.indexOf("..."); if (cut < 0) return raw.trim();
  const head = raw.slice(0, cut), whole = head.endsWith(" ") ? head : head.replace(/\s+\S*$/, "");
  return whole.trim().replace(/[\s,]+(for|with|of|and|in|to)$/i, "").replace(/[\s,]+$/, "") || head.trim(); };
const itemsIn = body => [...body.matchAll(/^\|\s*\|\s*([^|\n]+?) x(\d+) \|/gm)].map(m => (+m[2] > 1 ? m[2] + "× " : "") + tidy(m[1]));

const eventOf = (m, thread) => { const from = str(m.sender), subject = str(m.subject), at = Date.parse(m.date) || 0, mail = str(thread.id);
  if (from.includes("aliexpress")) { const code = (subject.match(/\bpackage ([A-Z0-9]*\d[A-Z0-9]{6,})/i) || [])[1]; return code ? { key: code, shop: "AliExpress", done: /delivered/i.test(subject), issue: /issue/i.test(subject), stage: stageOf(subject), at, since: at, mail, items: null } : null; }
  if (from.includes("amazon")) { const p = subject.match(/^(shipped|out for delivery|arriving[^:\d]*|delivered)[:\s]+(.+)$/i); return p ? { key: "amazon " + p[2].toLowerCase(), shop: "Amazon", done: /^delivered/i.test(p[1]), issue: false, stage: stageOf(subject), at, since: at, mail, items: [p[2].trim()] } : null; }
  return null; };

const shown = ctx => (settingsOf(ctx).showCompleted ? ctx.state.packs : ctx.state.packs.filter(p => !p.done));
const focusOf = (ctx, list) => Math.max(0, list.findIndex(p => p.key === ctx.state.focus));
// A shop's long name without sizes, materials and filler: "5mm Steel Desk Lamp" is "Desk Lamp".
const FILLER = /^(stainless|steel|silicone|plastic|retro|new|hot|sale|original|universal|portable|professional|high|quality|inch|pcs)$/i;
const brief = name => { const words = name.split(/\s+/), kept = words.filter(w => !/\d/.test(w.replace(/^\d+×$/, "")) && !FILLER.test(w)); return (kept.length > 1 ? kept : words).join(" "); };
const clip = (text, room) => { if (text.length <= room) return text; const words = text.split(" "); while (words.length > 1 && words.join(" ").length > room) words.pop(); return words.join(" ").replace(/[\s,]+$/, ""); };
// As many names as the room holds, whole words only, then "+2".
const contents = (p, room) => { const all = p.items || []; if (!all.length) return "Not listed"; if (all.length === 1) return all[0].length <= room ? all[0] : clip(brief(all[0]), room);
  const names = all.map(brief); let text = clip(names[0], room - 4), n = 1; while (n < names.length && (text + ", " + names[n]).length <= room - 4) text += ", " + names[n++];
  return n < names.length ? text + " +" + (names.length - n) : text; };
const open = p => "https://mail.google.com/mail/#all/" + encodeURIComponent(p.mail);
const t = (s, font, weight, o = {}) => Text(s, { font, weight, color: INK, lineLimit: 1, ...o });
const dim = p => (p.done ? 0.62 : 1);
const counted = n => n + (n === 1 ? " package" : " packages");

const arrow = (way, by, d = 36) => Button({ action: "turn", args: { by } }, Icon(way, { label: by > 0 ? "Next package" : "Previous package", font: 17, weight: "semibold", color: INK, width: d, height: d, background: KEY, clip: "circle" }));
const reload = (o = {}) => Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: GRAY, width: 36, height: 36, ...o }));
const key = (list, d = 36) => (list.length > 1 ? arrow("caret-right", 1, d) : reload({ background: KEY, clip: "circle", width: d, height: d }));
// 7 dots at most: with more packages they move along.
const dots = (list, at) => { const n = Math.min(7, list.length), first = Math.max(0, Math.min(at - 3, list.length - n));
  return HStack({ spacing: 5, label: "Position in the list" }, Array.from({ length: n }, (_, i) => Circle({ fill: first + i === at ? INK : OFF, width: 6, height: 6 }))); };
const tick = Icon("check", { font: 17, weight: "bold", color: GRAY, label: "Delivered" });
const foot = (ctx, p, list, at, small) => HStack({ spacing: 10, height: small ? 20 : 36, ...LEFT }, list.length > 1 ? dots(list, at) : null, small ? (p.done ? tick : null)
  : ctx.now - ctx.state.at > STALE ? Text({ date: ctx.state.at, style: "relative" }, { font: 15, color: MUTED, lineLimit: 1, fixedSize: true }) : t(stageWord(p), 15, "regular", { color: GRAY, privacy: true }));

// The way of a package, 7 steps: in the tall sizes only.
const track = p => HStack({ spacing: 4, label: "Progress", ...LEFT }, STAGES.map((_, i) => Capsule({ fill: p.done || i <= p.stage ? INK : OFF, height: 8, maxWidth: "infinity" })));
const hero = (ctx, list, height, small, wide, corner = true) => { const at = focusOf(ctx, list), p = list[at], marks = emojiOf(p.items || []).slice(0, small || (wide && height < 170) ? 2 : 3), big = height >= 170;
  const name = t(p.shop, small ? 15 : big ? 34 : 28, "bold", { ...LEFT, accentable: true, opacity: dim(p), privacy: true, minScale: 0.7 });
  const inside = t(contents(p, small ? 27 : big ? 62 : marks.length > 1 ? 32 : 48), small ? 13 : 15, "regular", { color: GRAY, lineLimit: big ? 3 : 2, textAlign: "leading", privacy: true, ...LEFT });
  const size = small ? 28 : big ? 48 : marks.length > 1 ? 34 : 48, emoji = t(marks.join(""), size, "regular", { privacy: true, opacity: dim(p) });
  if (small) return VStack({ align: "leading", spacing: 4, height, ...LEFT }, HStack({ height: 32, ...LEFT }, Link(open(p), HStack({ height: 32, minWidth: 64, frameAlign: "leading" }, emoji)), Spacer(), key(list, 32)), name, inside, Spacer({ minLength: 0 }), foot(ctx, p, list, at, true));
  const controls = list.length > 1 ? HStack({ spacing: 8 }, arrow("caret-left", -1), arrow("caret-right", 1)) : wide ? null : key(list);
  const plate = t(marks.join(" "), 48, "regular", { privacy: true, opacity: dim(p), height: 96, minWidth: 96, padding: { horizontal: marks.length > 1 ? 16 : 0 }, background: KEY, cornerRadius: "concentric" });
  if (big) return VStack({ align: "leading", spacing: 12, height, ...LEFT }, HStack({ align: "top", ...LEFT }, height > 240 ? plate : emoji, Spacer(), corner ? reload({ frameAlign: "topTrailing" }) : null), Link(open(p), VStack({ align: "leading", spacing: 6, ...LEFT }, name, inside)), Spacer({ minLength: 0 }), height > 240 ? track(p) : null, HStack(LEFT, foot(ctx, p, list, at), controls));
  return VStack({ align: "leading", spacing: 0, height, ...LEFT }, HStack({ align: "top", spacing: 8, ...LEFT }, Link(open(p), HStack({ align: "top", spacing: 12, ...LEFT }, VStack({ align: "leading", spacing: 6, ...LEFT }, name, inside), emoji)), wide ? reload({ frameAlign: "topTrailing" }) : null), Spacer({ minLength: 0 }), HStack(LEFT, foot(ctx, p, list, at), controls)); };

const row = (p, height, size, lines) => Link(open(p), HStack({ spacing: 12, height, ...LEFT }, ZStack({ width: 36, height: 36, background: KEY, cornerRadius: 12 }, t(emojiOf(p.items || [])[0], size, "regular", { scale: 20 / size, privacy: true, opacity: dim(p) })),
  VStack({ align: "leading", spacing: size > 13 ? 6 : 4, ...LEFT }, t(p.shop, size, "semibold", { privacy: true, opacity: dim(p), ...LEFT }), t(contents(p, lines > 1 ? 46 : size > 13 ? 27 : 30), size, "regular", { color: GRAY, lineLimit: lines, textAlign: "leading", privacy: true, ...LEFT })), p.done ? tick : null));
const others = (list, at, height, size, lines, head) => { const rest = list.filter((_, i) => i !== at); return List({ id: "packages", spacing: 0 }, head, rest.map(p => row(p, height, size, lines))); };

const lockLine = ctx => { const n = ctx.state.packs.filter(p => !p.done).length; return ctx.state.at ? (n ? counted(n) + " coming" : "No packages coming") : "Packages"; };

widget = {
  layout: 2,
  settings: { showCompleted: { title: "Show completed", type: "toggle", default: true } },
  initialState: { packs: [], at: 0, focus: null },
  refreshMinutes: EVERY,
  leftOut: { small: ["refresh"], medium: ["refresh"] },
  async load(ctx) {
    const d = (await connector.call("search_threads", { query: QUERY, pageSize: 50, view: "THREAD_VIEW_MINIMAL" })).data;
    const threads = JSON.stringify(d) === "{}" ? [] : d && d.threads;
    if (!Array.isArray(threads)) throw new Error("search_threads gave another shape");
    const newest = {};
    for (const th of threads) for (const m of (Array.isArray(th.messages) ? th.messages : [])) { const e = eventOf(m, th); if (!e) continue;
      const old = newest[e.key]; if (!old) newest[e.key] = e; else { const top = e.at > old.at ? e : old; newest[e.key] = { ...top, done: old.done || e.done, stage: Math.max(old.stage, e.stage), since: Math.min(old.since, e.since) }; } }
    const known = Object.fromEntries(ctx.state.packs.map(p => [p.key, p.items]));
    const packs = Object.values(newest).filter(p => !p.done || ctx.now - p.at < KEEP).sort((a, b) => a.done - b.done || (a.done ? b.at - a.at : b.stage - a.stage || a.since - b.since)).slice(0, MOST);
    for (const p of packs) p.items = p.items || known[p.key] || null;
    // AliExpress names the items only in the mail itself. A mail that fails is read again at the next load.
    await Promise.all(packs.filter(p => !p.items).slice(0, 7).map(async p => { try {
      const r = (await connector.call("get_thread", { threadId: p.mail, messageFormat: "PLAIN_TEXT" })).data;
      const all = (r && Array.isArray(r.messages) ? r.messages : []).flatMap(m => itemsIn(str(m.plaintextBody)));
      if (all.length) p.items = [...new Set(all)].slice(0, 8).map(x => x.slice(0, 80)); } catch {} }));
    ctx.state.packs = packs; ctx.state.at = ctx.now;
  },
  timeline(ctx) { const old = ctx.state.at + STALE + 1000; return ctx.state.at && old > ctx.now ? [{ at: old, state: {} }] : []; },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
    turn(ctx, { by = 1 } = {}) { const list = shown(ctx); if (list.length) ctx.state.focus = list[(focusOf(ctx, list) + by + list.length) % list.length].key; },
  },
  render(ctx) {
    const f = ctx.family, small = f === "small", list = shown(ctx), H = ctx.height - 40;
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: INK, color: INK, lineGap: 2, padding: 4, align: "leading", spacing: 0, ...FULL };
    if (!list.length) { const failed = !!ctx.loadError && !ctx.state.at;
      const [big, line] = failed ? ["No mail now", "Not loaded"] : !ctx.state.at ? ["Packages", "One moment"] : ["All here", "None coming"];
      return VStack(root, HStack({ align: "top", ...LEFT }, t("📦", small ? 28 : 48, "regular"), Spacer(), key(list)), Spacer(), t(big, small ? 17 : 28, "bold", { accentable: true }), t(line, small ? 13 : 15, "regular", { color: GRAY })); }
    if (small || f === "medium") return VStack(root, hero(ctx, list, H, small));
    const at = focusOf(ctx, list), n = list.length - 1;
    if (f === "extraWide") return HStack({ ...root, spacing: 32 }, hero(ctx, list, H, false, true, !n), n ? ZStack({ align: "topTrailing", height: H, ...LEFT },
      others(list, at, n > 4 ? 71 : Math.min(95, Math.floor((H - 32) / n)), 15, 2, Header({ height: 32, padding: { trailing: 40 } }, t("Other packages", 17, "semibold", LEFT))), reload({ height: 32, frameAlign: "trailing" })) : null);
    const fit = f === "large" ? 3 : 4, paged = n > fit, high = f === "large" ? (paged ? 48 : 60) : paged ? 60 : 76, rows = Math.min(n, fit) * high + (paged ? 28 : 0);
    return VStack({ ...root, spacing: n ? 12 : 0 }, hero(ctx, list, H - rows - (n ? 12 : 0), false, true), n ? others(list, at, high, f === "large" ? 13 : 15, paged ? 1 : 2) : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("package", { font: 20, style: "fill", label: "Packages coming" }), Text(String(ctx.state.packs.filter(p => !p.done).length), { font: 17, weight: "semibold", lineLimit: 1, minScale: 0.6 })),
    rectangular: ctx => { const p = ctx.state.packs.find(x => !x.done); return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(lockLine(ctx), { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.7 }),
      p ? Text(p.shop, { font: 15, lineLimit: 1, privacy: true }) : null, p ? Text(contents(p, 20), { font: 15, lineLimit: 1, color: "secondary", privacy: true }) : null); },
    inline: ctx => Text(lockLine(ctx)),
  },
};
