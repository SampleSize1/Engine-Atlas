// @ts-check
// Typed answers, for the atlases' "Name it" questions: what counts as the right name, and the hints.
// No page code here: atlas.js calls these with the names from an atlas's data (tests/unit/atlas-engine/).
//
// What counts: the anatomical name, or the everyday one where it is that thing's alone ("Latissimus dorsi" or "lats";
// not "quads", which is four muscles), in any case, with or without spaces, hyphens, commas and accents; and a near
// miss in the spelling ("gastrocnemeus"), unless what was typed is as close to the name of something else in the
// atlas ("pectoralis manor": major or minor?), or one word of it is more than a slip away from the name's word
// ("tibialis superior" is not Tibialis anterior misspelled: superior is another word).

const plain = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// "Biceps brachii, long head" -> "bicepsbrachiilonghead" (fold: the page's own accent and case folding, /js/language.js)
// A # is kept: it says which numbering a tooth number is in (#6 is Universal, 16 is FDI)
export function squash(s, fold = plain) { return fold(s).replace(/[^\p{L}\p{N}#]+/gu, ''); }
// ...and its words, as squash runs them together: "Biceps brachii, long head" -> biceps, brachii, long, head
export const wordsOf = (s, fold = plain) => fold(s).split(/[^\p{L}\p{N}#]+/u).filter(Boolean);

// The ways of writing an item's anatomical name, from its two names: [with its hint, anatomical].
// "Latissimus dorsi (lats)" + "Latissimus dorsi" -> the anatomical name, and the two together.
// Brackets that are part of the anatomical name itself say which one is meant ("Flexor digiti minimi brevis (hand)"):
// the name counts with or without them (full-width brackets too, as Chinese and Japanese write them: "舟状骨（手）"). sides: words that only say which side ("right", "left"): with them, the name
// also counts without its side ("femur" for the right femur; "left femur" stays wrong).
export function forms([withHint, tech], fold = plain, sides = []) {
	const out = new Set([squash(tech, fold), squash(withHint, fold)]);
	const which = tech.match(/^(.*\S)\s*[(（][^)）]*[)）]$/);
	if (which) out.add(squash(which[1], fold));
	const b = bare(tech, fold, sides);
	if (b) out.add(b);
	out.delete('');
	return [...out];
}
// the anatomical name without its side ('' when it has none, or no sides are given). A side word in Chinese or
// Japanese is written onto the name ("左大腿骨"), so one of those is also taken off the front of a word.
export function bare(tech, fold = plain, sides = []) { return (bareWords(tech, fold, sides) || []).join(''); }
// (...as its words: null when it has no side)
function bareWords(tech, fold, sides) {
	if (!sides.length) return null;
	sides = sides.map((s) => fold(s));   // (folded as the name is: a Korean syllable comes apart into its letters)
	const words = fold(tech).split(/[^\p{L}\p{N}]+/u).filter(Boolean), wide = sides.filter((s) => isWide(s[0]));
	const kept = words.filter((w) => !sides.includes(w)).map((w) => {
		const s = wide.find((s) => w.length > s.length && w.startsWith(s));
		return s ? w.slice(s.length) : w;
	});
	return kept.length && kept.join('') !== words.join('') ? kept : null;
}
// ...and its everyday names, the hint in brackets after the anatomical one: "lats"; "(UCL, Tommy John ligament)" is
// two, "UCL" and "Tommy John ligament" ([] if it has none). A leading "the" is left off ("the wrist pulse"). The
// bracket may follow without a space (Korean: "무릎뼈(슬개골)") or be full width, with full-width commas inside it
// (Chinese and Japanese: "ヘッドカバー（カムカバー、ロッカーカバー）").
export function everyday([withHint, tech], fold = plain) {
	const open = [' (', '(', '（'].find((o) => withHint.startsWith(tech + o));
	if (withHint === tech || !open || !/[)）]$/.test(withHint)) return [];
	const parts = withHint.slice(tech.length + open.length, -1).split(/[,;:·、，；：]|\s+or\s+/);
	return [...new Set(parts.map((p) => squash(p.trim().replace(/^(the|a|an)\s+/i, ''), fold)).filter(Boolean))];
}

// What counts as the name of one item, among all the atlas's items (each { names: its [with hint, anatomical] names,
// one pair per language it counts in (the language in use, and English), members: the pieces it is made of }):
// -> { answers: the ways of writing it that count, others: every way of writing anything else's name, vague: its
// everyday names that other things share, which are then no answer }.
// A part of the item itself is not something else: "biceps" names the whole biceps brachii, though each head is
// also "biceps"; asked for one head, "biceps" is vague. With sides, an item's mirror twin (the left femur, for the
// right) is something else by its full name only: "femur" and "thighbone" count for either.
// filler: words the name also counts without ("thyroid" for the thyroid gland), unless that leaves another's name
// too ("radial" for the radial artery, with "artery" and "vein" as filler: the radial vein too), and that may be added
// ("the deltoid muscle", in judge).
export function answersFor(item, all, { fold = plain, sides = [], filler = [] } = {}) {
	const counts = answerSet(item, all, { fold, sides, filler });
	// ...and the words of each way of writing it (shape: way -> its words), for weighing a near miss word by word
	const shape = new Map();
	for (const pair of (typeof item.names[0] === 'string' ? [item.names] : item.names)) {
		for (const s of spellings(pair, fold, sides, filler)) shape.set(squash(s, fold), wordsOf(s, fold));
		for (const drop of [sides, filler]) { const w = bareWords(pair[1], fold, drop); if (w && !shape.has(w.join(''))) shape.set(w.join(''), w); }
	}
	return { ...counts, shape };
}

// Every way of writing one name ([with hint, anatomical]) that counts as it, as it is written: the anatomical name,
// with its hint, without the brackets that say which one, without its side or filler words, and each everyday name.
// (A name typed with a slip in it is then shown spelled right, the way that was meant, to be typed again.)
export function spellings([withHint, tech], fold = plain, sides = [], filler = []) {
	const out = [tech, withHint];
	const which = tech.match(/^(.*\S)\s*[(（][^)）]*[)）]$/);
	if (which) out.push(which[1]);
	const words = tech.split(/\s+/);
	for (const drop of [sides, filler]) {
		if (!drop.length) continue;
		const d = drop.map((s) => squash(s, fold)), kept = words.filter((w) => !d.includes(squash(w, fold)));
		if (kept.length && kept.length < words.length) out.push(kept.join(' '));
	}
	const open = [' (', '(', '（'].find((o) => withHint.startsWith(tech + o));
	if (withHint !== tech && open && /[)）]$/.test(withHint)) {
		for (const p of withHint.slice(tech.length + open.length, -1).split(/[,;:·、，；：]|\s+or\s+/)) out.push(p.trim().replace(/^(the|a|an)\s+/i, ''));
	}
	return [...new Set(out.filter((s) => squash(s, fold)))];
}

function answerSet(item, all, { fold, sides, filler }) {
	const mine = new Set(item.members), others = new Set();
	const pairs = (o) => (typeof o.names[0] === 'string' ? [o.names] : o.names);
	const myBare = new Set(pairs(item).map(([, tech]) => bare(tech, fold, sides)).filter(Boolean));
	for (const o of all) {
		if (o === item || o.members.every((id) => mine.has(id))) continue;
		for (const pair of pairs(o)) {
			// (a twin: the same name with the other side, or with no side: the left femur, or "Femur", both sides at once)
			const twin = myBare.size && (myBare.has(bare(pair[1], fold, sides)) || myBare.has(squash(pair[1], fold)));
			for (const f of forms(pair, fold, twin ? [] : sides)) others.add(f);
			const short = bare(pair[1], fold, filler);
			if (short) others.add(short);
			if (!twin) for (const e of everyday(pair, fold)) others.add(e);
		}
	}
	const answers = [...new Set(pairs(item).flatMap((pair) => forms(pair, fold, sides)))], vague = [];
	const shorts = pairs(item).map(([, tech]) => bare(tech, fold, filler)).filter(Boolean);
	for (const e of new Set([...shorts, ...pairs(item).flatMap((pair) => everyday(pair, fold))])) {
		if (answers.includes(e)) continue;
		if (others.has(e)) vague.push(e); else answers.push(e);
	}
	for (const a of answers) others.delete(a);   // (the hand's lumbricals and the foot's are both "lumbricals": the picture shows which)
	return { answers, others, vague };
}

// How many letters may be wrong, missing, extra or swapped with the next: none in a short name, up to three in a long one
export function slack(len) { return len < 5 ? 0 : len < 9 ? 1 : len < 15 ? 2 : 3; }

// The number of single-letter slips between two texts (a letter wrong, missing or extra, or two neighbours swapped);
// anything over `max` comes back as max + 1
export function slips(a, b, max = Infinity) {
	if (Math.abs(a.length - b.length) > max) return max + 1;
	let before = null, prev = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const row = [i];
		let least = i;
		for (let j = 1; j <= b.length; j++) {
			let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
			if (before && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
			row.push(d);
			if (d < least) least = d;
		}
		if (least > max) return max + 1;
		before = prev; prev = row;
	}
	return Math.min(prev[b.length], max + 1);
}

// The slips between what was typed (a) and a name (b), one by one, in order: a letter the same, wrong (sub), too
// many (ins: typed at a[i], before the name's b[j]), missing (del: the name's b[j], before what was typed at a[i]),
// or two neighbours swapped (swap: a[i], a[i + 1] for b[j], b[j + 1]). One of the shortest ways from one to the other,
// a letter wrong before a letter missing or too many.
export function align(a, b) {
	const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
	const swapped = (i, j) => i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && a[i - 1] !== b[j - 1];
	for (let i = 1; i <= a.length; i++) {
		for (let j = 1; j <= b.length; j++) {
			d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
			if (swapped(i, j)) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
		}
	}
	const ops = [];
	let i = a.length, j = b.length;
	while (i > 0 || j > 0) {
		if (i && j && a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) { ops.push({ kind: 'same', i: --i, j: --j }); }
		else if (swapped(i, j) && d[i][j] === d[i - 2][j - 2] + 1) { i -= 2; j -= 2; ops.push({ kind: 'swap', i, j }); }
		else if (i && j && d[i][j] === d[i - 1][j - 1] + 1) { ops.push({ kind: 'sub', i: --i, j: --j }); }
		else if (i && d[i][j] === d[i - 1][j] + 1) { ops.push({ kind: 'ins', i: --i, j }); }
		else { ops.push({ kind: 'del', i, j: --j }); }
	}
	return ops.reverse();
}

// Does a near miss keep to the name word by word? Each word of the name (words: its words, which run together are the
// name, a) may have no more slips than a word of its length forgives, and always one: "anterior" for "inferior" is two
// slips in a word of eight letters, so another word and not a misspelling, though the whole name would forgive three.
// A way of writing whose words aren't known is let be.
export function wordsFit(typed, a, words) {
	if (!words || words.join('') !== a) return true;
	const ends = [];
	let at = 0;
	for (const w of words) ends.push(at += w.length);
	const count = words.map(() => 0);
	for (const op of align(typed, a)) {
		if (op.kind === 'same') continue;
		const j = op.kind === 'ins' ? Math.max(0, op.j - 1) : op.j;   // (a letter too many goes with the one before it)
		let k = 0;
		while (k < ends.length - 1 && j >= ends[k]) k++;
		count[k]++;
	}
	return count.every((n, k) => n <= Math.max(1, slack(words[k].length)));
}

// Is what was typed the name? answers, others, vague, shape: from answersFor; filler: words that may be left on
// ("deltoid muscle"). -> { ok, exact } (exact: false = a near miss in the spelling), or { ok: false } with empty when
// nothing was typed, vague when it is an everyday name several things share, other when it is the name of something else.
export function judge(typed, counts, opts) {
	const r = match(typed, counts, opts);
	return r.ok ? { ok: true, exact: r.exact } : r;
}
// ...the same, and for a near miss which way of writing it was meant (form: squashed) and what was weighed against it
// (said: what was typed, or its words without the filler)
export function match(typed, { answers, others, vague = [], shape }, { fold = plain, filler = [] } = {}) {
	const whole = squash(typed, fold);
	if (!whole) return { ok: false, empty: true };
	const tries = [[whole, typed]];
	const words = fold(typed).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
	const kept = words.filter((w) => !filler.includes(w));
	if (kept.length && kept.length < words.length) tries.push([kept.join(''), kept.join(' ')]);
	for (const [text] of tries) if (answers.includes(text)) return { ok: true, exact: true, form: text };
	if (tries.some(([text]) => vague.includes(text))) return { ok: false, vague: true };
	if (others.has(whole)) return { ok: false, other: true };
	for (const [text, said] of tries) {
		let best = Infinity, form = '';
		for (const a of answers) {
			const d = slips(text, a, slack(a.length));
			if (d <= slack(a.length) && d < best && wordsFit(text, a, shape && shape.get(a))) { best = d; form = a; }
		}
		if (best === Infinity) continue;
		let clash = false;
		for (const o of others) if (slips(text, o, best) <= best) { clash = true; break; }
		if (!clash) return { ok: true, exact: false, form, said };
	}
	return { ok: false };
}

// Where a name typed with slips in it went wrong, to show it: what was typed and the name, each character with its
// mark. typed: 'bad' (a letter wrong, too many, or swapped); gaps: where a letter of the name is missing (before the
// typed character at that place; the last place is after them all); name: 'fix' (a letter that was wrong, missing or
// swapped). null where the two can't be lined up letter by letter (a script whose folding changes the count).
export function spellingMarks(typed, name, fold = plain) {
	const places = (s) => {
		const at = [];
		[...s].forEach((ch, k) => { for (let u = squash(ch, fold).length; u > 0; u--) at.push(k); });
		return at;
	};
	const t = squash(typed, fold), n = squash(name, fold), ta = places(typed), na = places(name);
	if (ta.length !== t.length || na.length !== n.length) return null;
	const chars = [...typed], marks = { typed: chars.map(() => ''), gaps: [...chars, ''].map(() => false), name: [...name].map(() => '') };
	for (const op of align(t, n)) {
		if (op.kind === 'same') continue;
		if (op.kind === 'swap') {
			marks.typed[ta[op.i]] = marks.typed[ta[op.i + 1]] = 'bad';
			marks.name[na[op.j]] = marks.name[na[op.j + 1]] = 'fix';
		} else if (op.kind === 'sub') { marks.typed[ta[op.i]] = 'bad'; marks.name[na[op.j]] = 'fix'; }
		else if (op.kind === 'ins') marks.typed[ta[op.i]] = 'bad';
		else { marks.name[na[op.j]] = 'fix'; marks.gaps[op.i < t.length ? ta[op.i] : ta.length ? ta[ta.length - 1] + 1 : 0] = true; }
	}
	return marks;
}

// The hints, one step at a time: 1 = how long the name is, 2 = its first letter as well (of the name, not of each
// word), 3 = the name.
// -> one entry per character: { ch, blank: a letter to be typed, shown: whether the hint gives it away, wide: a
// full-width character (Chinese, Japanese, Korean), whose place is a square (1em) rather than a letter's width (1ch) }.
// Spaces, commas, hyphens and brackets are always shown: they aren't letters to recall.
export const HINTS = 3;
export const isWide = (ch) => /[\u1100-\u115F\u2E80-\u303E\u3041-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uA960-\uA97F\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/.test(ch);
// Does a name flow? Arabic script joins its letters, and Hebrew and the Indian scripts (with their vowel signs) have
// letters of many widths, so in these a letter can't have a place of its own: the hint is one run of text instead.
export const flows = (name) => /[\u0590-\u08FF\u0900-\u0DFF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(name);
// Is a name written right to left (Arabic script, Hebrew)? The answer line takes the name's direction, not the page's:
// an English name on a Hebrew page is typed left to right.
export const rightToLeft = (name) => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(name);
export function hintSlots(name, level) {
	let first = true;
	return [...name].map((ch) => {
		const letter = /[\p{L}\p{N}]/u.test(ch);
		const slot = { ch, blank: letter, shown: !letter || level >= HINTS || (level >= 2 && first), wide: isWide(ch) };
		if (letter) first = false;
		return slot;
	});
}

// A name as the answer line shows it, in English: every word with a capital, but for the small ones inside it
// ("Head of the Femur"). Letters after a hyphen or a bracket count as words ("Six-Pack", "(Hand)").
const SMALL = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
export function titleCase(name) {
	let first = true;
	return name.replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (word) => {
		const small = !first && SMALL.has(word);
		first = false;
		return small ? word : word[0].toUpperCase() + word.slice(1);
	});
}

// Word meanings (settings.words: an anatomy atlas's words.js, written by Anatomy Words' build)

// The words of a name, each with the meaning of the same word in the atlas's list for it (ws: [[word, meaning], ...]),
// matched in order: a word not in the list ("Left", "(hand)") has none, and neither has a plain one (meaning ''). A
// hyphened word is two ("Sterno-", "hyoid"). start, end: where the word is in the name, in characters (an answer
// line's places); first: it starts a word of the name (not the part after a hyphen).
export function nameWords(name, ws) {
	const norm = (w) => w.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]/g, '');
	const out = [];
	let j = 0;
	for (const m of name.matchAll(/\S+/g)) {
		let at = [...name.slice(0, m.index)].length;
		m[0].split(/(?<=-)/).forEach((part, k) => {
			let means = '';
			if (j < ws.length && norm(ws[j][0]) === norm(part)) means = ws[j++][1];
			const len = [...part].length;
			out.push({ word: part, start: at, end: at + len, means, first: k === 0 });
			at += len;
		});
	}
	return out;
}

// Where the meanings go under the words of a name on one line (Name it's copy step). Each label wants to be centred
// under its word (at c; the word runs from lo to hi), is w wide, and keeps gap from the next, in a line width wide.
// A label is under its word when its middle is (give or take half a gap), or it is wider than the word and covers
// all of it. On one row, labels that would overlap are pushed apart just enough, keeping their order ('nudged').
// Where that leaves one not under its word, every other label goes on a second row ('staggered'), which gives each
// about twice the room, if that leaves fewer not under their words. 'tight': some are still not under their words.
// Returns how, the rows used, and each label's left edge and row.
export function placeLabels(labels, width, gap) {
	// one row, in order: overlapping labels are packed into a run, put where its labels want it on average, inside the line
	const pack = (list) => {
		const runs = [];
		for (const l of list) {
			let run = { items: [l], w: l.w, sum: l.c - l.w / 2 };
			for (;;) {
				run.x = run.w > width ? (width - run.w) / 2 : Math.min(Math.max(run.sum / run.items.length, 0), width - run.w);
				const prev = runs[runs.length - 1];
				if (!prev || prev.x + prev.w + gap <= run.x + 1e-6) break;
				runs.pop();
				run = { items: [...prev.items, ...run.items], w: prev.w + gap + run.w, sum: prev.sum + run.sum - (prev.w + gap) * run.items.length };
			}
			runs.push(run);
		}
		const x = new Map();
		for (const run of runs) { let off = 0; for (const l of run.items) { x.set(l, run.x + off); off += l.w + gap; } }
		return x;
	};
	const under = (l, x) => x >= -0.5 && x + l.w <= width + 0.5
		&& ((x + l.w / 2 >= l.lo - gap / 2 && x + l.w / 2 <= l.hi + gap / 2) || (x <= l.lo + 0.5 && x + l.w >= l.hi - 0.5));
	const astray = (x) => labels.filter((l) => !under(l, x.get(l))).length;
	const one = pack(labels), off1 = astray(one);
	if (off1) {
		const two = new Map([...pack(labels.filter((_, i) => i % 2 === 0)), ...pack(labels.filter((_, i) => i % 2 === 1))]), off2 = astray(two);
		if (off2 < off1) return { how: off2 ? 'tight' : 'staggered', rows: 2, at: labels.map((l, i) => ({ x: two.get(l), row: i % 2 })) };
	}
	const moved = labels.some((l) => Math.abs(one.get(l) - (l.c - l.w / 2)) > 0.5);
	return { how: off1 ? 'tight' : moved ? 'nudged' : 'centred', rows: 1, at: labels.map((l) => ({ x: one.get(l), row: 0 })) };
}
