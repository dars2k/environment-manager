// ICONS. `Icon(name, {style, fill})` draws Phosphor Icons by their names ("arrow-up-right"), in a square of 1.2 x the font. No SF Symbols, no logos. The drawing is smaller than its square: font 17 beside words and in buttons, 20 in a tile. Find a name: `check.mjs --icons coffee rain`.
// STYLES. No `style`: lines, for controls and beside words; bold at weight semibold or more, also an inherited one ("bold" and "regular" force it). "fill": solid, for the on state, tiny sizes and busy ground. "duotone": thin lines over a pale shape, for things (sun, cup, pet) from font 17 on: take it where icons tell rows or cells apart, and for an empty state. The prop `fill` gives that shape a second color: the thing's own or the accent. Keep it far from the lines' color in both modes, as in `Icon("sun", {font: 28, style: "duotone", color: "#3A2A00", fill: "#FFC53D"})`; under white lines take a middle or deep tone. A tinted or clear Home Screen drops that color: never show a state by it. 1 style for the things of a widget, plus "fill" for on. plus, minus, x, check, checks and dots-three keep lines: fill and duotone put them in a box. fill does so with waves, chart-line and list-checks too, and puts snowflake on a disc.
// AN IDEA that you may use, not a rule: if the widget is about 1 thing that an icon shows well (a cat, a plant, a coffee, a race, a target), 1 duotone icon of it in 2 colors, font 40 to 56, can name the subject in the FIRST picture. Pick its place by the direction: beside the title, beside the number, in a corner, in a ring, on a badge or a stamp. Look the thing up with `--icons`. Leave it out where you draw the thing, or where the number or the manner needs the room.
// Actions: plus minus x check checks plus-circle x-circle check-circle circle play pause stop shuffle arrow-clockwise (refresh) arrow-counter-clockwise (reset) arrow-bend-up-left (undo) arrows-clockwise pencil-simple trash copy export (share) magnifying-glass gear-six dots-three
// Arrows: arrow-up arrow-down arrow-left arrow-right arrow-up-right arrow-square-out caret-up caret-down caret-left caret-right trend-up trend-down
// State: warning warning-circle info question prohibit seal-check lock lock-open eye eye-slash bell bell-slash cloud-slash (offline) star heart flag push-pin thumbs-up smiley crown target trophy lightning lightbulb fire sparkle
// Time, sky, place: clock timer alarm hourglass calendar sun sun-horizon moon moon-stars cloud cloud-sun cloud-rain cloud-snow cloud-fog cloud-lightning drop wind snowflake umbrella thermometer globe map-pin house buildings tree leaf mountains waves
// Things: envelope chat phone user users book-open note file folder list-checks gift ticket key coffee fork-knife pill barbell bed bicycle car train airplane person-simple-run paw-print plant credit-card wallet coins chart-bar chart-line gauge camera music-note headphones game-controller dice-five cake wrench broom brain
// 4 names draw another thing than in Phosphor: memory a brain, notification a bell, share an arrow out of a box, book an open book. Names in older widgets (add, starFilled) still work. Weather in 2 or 3 colors: `skyGlyph` of parts.js, not mixed with the cloud icons. If no icon shows the thing: draw it, say it in a word, or leave it out: no icon of another meaning, no emoji in its place. A thin icon over 40 pt is no hero: take duotone or fill, or draw it.

// 1. FUNCTIONS. Copy into widget.js only those that you use, as they are, with those that they call. x, y, w, h, d, r are points from the top left. A part with x and y goes into pin(...).
// PARTS. Copy the ones that you need, as they are. x, y, w, h, d are points from the top left of the widget. A part with x and y goes into pin(...).
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const pin = (...kids) => ZStack({ align: "topLeading", ...FULL, frameAlign: "topLeading" }, kids);
const box = (x, y, w, h, ...kids) => ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading", offset: { x, y } }, kids);   // a part with its own 0...1 room for Paths
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;                                       // the same chance at each render
const draw = (d, w, h, paint) => Path({ d, width: w, height: h, ...paint });
const line = (color, lineWidth = 2) => ({ stroke: color, lineWidth, lineCap: "round" });
// system(): the parts of TYPE AND GRID in 1 palette, each color a {light, dark} pair or 1 value. With no argument: the white card. root: the props of the root. t: a text in the ink, second: in gray. hero: a value under its label. pair: a title over its gray line. chip: a value on a flat sign. tile: an icon on a plate. box: a group on the well color. main and quiet take o.icon and o.font. round: a button with only an icon. Its code is in the example.
// DATES AND COUNTS. Do not work out a date, a count of days, a streak or the moon anew: copy these, as they are. The first 5 (DAY, dayAt, FORMATS and formatOf, dayOf, partsOf) go with each of the others.
// A day is a whole number here: the count of calendar days since Jan 1 1970. Days add and subtract as numbers, with no hours, no zone and no change of the clocks between them. dayAt, dayOf, nextOccurrence and nextWeekday give such a day.
// now is ctx.now and zone is ctx.timeZone, each time. when: ms, seconds (as many APIs send them), a Date, a day, or a text of an API ("2026-11-30", "2026-11-30T18:00": the day as it stands there. With "Z" or "+01:00" at its end: that moment, in the zone).
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;                                           // month: 1 to 12. dayAt(2026, 11, 31) is Dec 1
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };   // each format is made 1 time: to make one is slow
const dayOf = (when, zone) => {   // NaN when there is no date: null, "", a text that is no date. Guard it, and show a dash
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;   // a day already
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};   // 1e9 to 4e9 are the seconds of 2001 to 2096. As ms they would be 5 weeks of 1970
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };   // weekday: 0 is Sunday
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));   // the weekday and the date from 1 number: "Sat, Nov 14"
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);                                        // calendar days: 0 is today, 1 is tomorrow, below 0 is past
const sayIn = n => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? "in " + n + " days" : -n + " days ago");
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);                                       // "1 day", "2 days", "0 days"
const nextOccurrence = (month, n, now, zone) => { const today = dayOf(now, zone), year = partsOf(today).year; for (let y = year; y <= year + 8; y++) { const day = dayAt(y, +month, +n); if (day >= today && partsOf(day).n === +n) return day; } return undefined; };   // a birthday, a holiday: today counts. Feb 29 waits for a leap year. Feb 30: undefined
const nextWeekday = (weekday, now, zone) => { const today = dayOf(now, zone); return today + (weekday - partsOf(today).weekday + 7) % 7; };   // today counts
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);                                      // a forecast: daysFrom(dayOf(now, zone), 5)
// For `timeline`: 1 picture ahead at the start of each of the next n days, by the iPhone's own clock and zone. No code runs by itself at midnight. With `refreshMinutes: 720` the list is made anew long before it ends, and each entry costs memory and time, so 3 are enough: timeline(ctx) { return midnights(ctx.now); }
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);         // the 7 days of the week that holds the day. firstWeekday: 0 Sunday, 1 Monday
const weekNumber = day => { const thursday = day - (partsOf(day).weekday + 6) % 7 + 3; return 1 + Math.floor((thursday - dayAt(partsOf(thursday).year, 1, 1)) / 7); };   // ISO 8601
const dayOfYear = day => day - dayAt(partsOf(day).year, 1, 1) + 1;
const daysInMonth = (year, month) => partsOf(dayAt(year, month + 1, 0)).n;
const monthGrid = (year, month, firstWeekday = 0) => { const first = weekOf(dayAt(year, month, 1), firstWeekday)[0], weeks = Math.ceil((dayAt(year, month + 1, 1) - first) / 7); return Array.from({ length: weeks }, (_, w) => daysFrom(first + w * 7, 7).map(day => ({ day, n: partsOf(day).n, inMonth: partsOf(day).month === (month + 11) % 12 + 1 }))); };   // rows of 7 cells. Leave a cell empty, or faint, when inMonth is false
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));   // the head of the grid, in the same order
// markOf(day): true (or 1, or a time) when the day is done, false when it has failed, undefined when it has no mark. Today with no mark is still open and does not end the streak. Today failed gives 0. The count stops at the first day that is not done, and after 10 years.
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const bestStreak = (markOf, first, today) => { let best = 0, run = 0; for (let day = first; day <= today; day++) { run = markOf(day) ? run + 1 : 0; best = Math.max(best, run); } return best; };
const share = (part, whole) => (!(whole > 0) || !(part > 0) ? 0 : part >= whole ? 100 : Math.min(Math.max(Math.round(part / whole * 100), 1), 99));   // the % for the words, rounded. 100 only when all is done, 0 only when nothing is. The bar takes part / whole

// 2. THE EXAMPLE for your build. Take its build and its finish (type, gaps, parts, calm), not its colors. For the very same subject keep its motif too.
// EXAMPLE, level 2. Build: a list from a connector of the person, with a tap that changes it. The request: "my unread mail, newest first, tap to archive. as a widget"
// An envelope, the count on its seal. Rows: a disc, 2 lines, a quiet key (only because the request asks for it). Learn: load() and its failure; Gmail's {} is "nothing there"; a call that changes something and its second tap; the states in 1 skeleton; texts of any length; no word of a mail in the code.
// THE TOOL NAMES, THE INPUTS AND THE SHAPE OF THE RESULT ARE MADE UP. Take yours from the real call in the chat.
// widget.json: "connector": {"name": "Gmail", "tools": ["search_threads", "archive_thread"]}, "hosts": ["mail.google.com"] (only where the Links go)
// replies.json, never published: {"search_threads": {"threads": [{"id": "t1", "from": "Ana Ruiz <ana@example.com>", "subject": "..."}, ...]}}
// widget.json: "updates": [{"kind": "poll", "origin": "inferred", "minutes": 15}]
// look: {"level":2,"idea":"How many mails wait, and from whom","hero":"The count on an envelope's seal, a disc and a key for each mail","verdict":"4 unread / Inbox zero","archetype":"color-coded list","palette":"emerald, white ink, mint discs, gold seal","type":"default, title 17, rows 13 over 13, 15 over 15 in extraLarge"}
// from parts.js, as it is
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const { well, gray, t, second, hero, main, quiet, root } = system({ ground: { light: "#075D42", dark: "#0A4733" }, well: { light: "#0B7A57", dark: "#0D5C42" }, ink: "#FFFFFF", gray: "#FFFFFFB3" });
const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(x => [...x][0]).join("").toUpperCase();
const GOLD = "#FFC94D", MINT = "#8FE6C0", ON = "#06382A", base = { ...root, fullBleed: true, padding: 0, align: "top" };
const disc = (m, size, d = 36) => t(initials(m.from), size, "semibold", { color: ON, privacy: true, width: d, height: d, background: MINT, clip: "circle" });
const flap = (d, kid, height = 20 + d, k = 0) => ZStack({ align: "bottom", height }, Path({ d: [["M", 0, 0], ["L", 1, 0], ["L", 1, k], ["L", 0.5, 0.85], ["L", 0, k], ["Z"]], fill: well }), ZStack({ width: d, height: d, background: GOLD, clip: "circle" }, kid));
const str = v => (typeof v === "string" ? v : "");
const EVERY = 15, LATE = (EVERY - 1) * 60000;   // after LATE ms the rows are older than the last load that was due
// Another shape throws, so that ctx.loadError shows: an empty list would say "Inbox zero" to a person with 40 mails. With no mail Gmail answers {}.
const rowsOf = r => { const all = JSON.stringify(r.data) === "{}" ? [] : r.data && r.data.threads;
  if (!Array.isArray(all)) throw new Error("search_threads gave another shape");
  return all.filter(m => m && m.id).map(m => ({ id: String(m.id), from: str(m.from).replace(/\s*<.*$/, ""), subject: str(m.subject) })); };

widget = {
  layout: 2,
  initialState: { mails: [], more: false, at: 0, armed: null }, refreshMinutes: EVERY,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    // 1 more than the widget shows, so that the count can say "8+" and never a number that is too low.
    const all = rowsOf(await connector.call("search_threads", { query: "is:unread in:inbox", max_results: 9 }));
    ctx.state.mails = all.slice(0, 8); ctx.state.more = all.length > 8;
    ctx.state.at = ctx.now;   // when the last load worked
  },
  // The armed key goes back by itself after 20 s. And "Inbox zero" that a tap has loaded after a failure becomes "No mail now" when it is old.
  timeline(ctx) { const a = ctx.state.armed, old = ctx.state.at + LATE + 1000;
    return [a && a.until > ctx.now ? { at: a.until, state: { armed: null } } : null, ctx.loadError && ctx.state.at && old > ctx.now ? { at: old, state: {} } : null].filter(Boolean).sort((x, y) => x.at - y.at); },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
    // The iPhone decides if the tool needs a second tap. Then the first call sends nothing and throws an Error with confirm: true. Written so, the action works in the 2 cases.
    async archive(ctx, a) {
      if (!ctx.state.mails.some(m => m.id === a.id)) return;
      try { await connector.call("archive_thread", { thread_id: a.id }); } catch (e) { if (!e.confirm) throw e; ctx.state.armed = { id: a.id, until: ctx.now + 20000 }; return; }
      if (ctx.state.more) await widget.load(ctx).catch(() => {});   // the next mail moves up. The change went through: a failed load must not undo it
      ctx.state.mails = ctx.state.mails.filter(m => m.id !== a.id); ctx.state.armed = null;
    },
  },
  render(ctx) {
    const H = ctx.height, f = ctx.family, s = ctx.state, list = s.mails, tall = f === "large" || f === "extraLarge";
    // ctx.loadError stays until the host's next load() works, also after an action has loaded anew. So the time of the last good load decides with it.
    const failed = !!ctx.loadError && ctx.now - s.at > LATE;
    const small = f === "small", LEFT = { maxWidth: "infinity", frameAlign: "leading" };
    const again = HStack({ padding: { top: 16, trailing: 20 }, ...FULL, frameAlign: "topTrailing" }, Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: gray, width: 36, height: 32, frameAlign: "trailing" })));
    // 3 of the 5 states have no row: failed, not loaded yet, nothing there. Over old rows a failed load leaves the rows.
    if (!list.length) { const [big, note, icon] = failed ? ["No mail now", "Not loaded", "cloud-slash"] : !s.at ? ["Opening", "One moment", "envelope"] : ["Inbox zero", "Nothing waits", "check"];
      return ZStack(base, flap(tall ? 96 : 48, Icon(icon, { font: tall ? 44 : 28, style: "bold", color: ON }), H * 0.55, tall ? 0.3 : 0.6), HStack({ padding: 20, ...FULL, frameAlign: "bottomLeading" }, hero(note, big, small ? 17 : 28)), again); }
    const open = m => "https://mail.google.com/mail/u/0/#inbox/" + encodeURIComponent(m.id);
    const count = s.more ? "8+" : list.length, size = f === "extraLarge" ? 15 : 13;
    const key = m => { const on = !!s.armed && s.armed.id === m.id && s.armed.until > ctx.now; return (on ? main : quiet)(on ? "Tap again" : "Archive", "archive", { id: m.id }, { width: tall ? 88 : 80, height: 32, padding: 0, font: size, margin: { leading: small ? -4 : 0 } }); };
    const n = small ? 1 : f === "medium" ? 2 : f === "large" ? 4 : Math.max(6, list.length), top = tall ? 48 : 16, bottom = tall ? 14 : 16, rh = Math.floor((H - 32 - top - bottom) / n);
    const words = m => VStack({ align: "leading", spacing: size > 13 ? 6 : 4, ...LEFT }, t(m.from, size, "semibold", { privacy: true, ...LEFT }), second(m.subject, size, { privacy: true, lineLimit: rh >= (size > 13 ? 75 : 66) ? 2 : 1, textAlign: "leading", ...LEFT }));
    const head = Header({ height: 32, padding: { trailing: small || tall ? 0 : 40 } }, t(tall ? "Unread" : count + (small ? " new" : " unread"), tall ? 17 : 15, "semibold", { contentTransition: "numericText", accentable: true, ...LEFT }));
    const row = m => small ? VStack({ align: "leading", spacing: 0, height: rh, ...LEFT }, Link(open(m), HStack({ height: 32, maxWidth: "infinity", frameAlign: "topLeading" }, t(m.from, 13, "semibold", { privacy: true }))), second(m.subject, 13, { privacy: true, lineLimit: 2, margin: { top: -12 }, textAlign: "leading", ...LEFT }), Spacer({ minLength: 0 }), HStack(LEFT, key(m), Spacer(), disc(m, 13, 32)))
      : HStack({ spacing: 10, height: rh, ...LEFT }, Link(open(m), HStack({ spacing: 12, height: rh - 2, ...LEFT }, disc(m, size), words(m))), key(m));
    return ZStack(base, tall ? flap(52, t(count, 28, "bold", { color: ON, contentTransition: "numericText" })) : null, List({ id: "mails", spacing: 0, padding: { top, bottom, leading: 20, trailing: small ? 20 : 16 } }, head, list.map(row)), small ? null : again);
  },
};
