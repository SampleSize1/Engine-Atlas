// @ts-check
/* How well each piece is remembered, so that Learn asks first what is being forgotten, and Due for review (the first
 * line of the regions) can gather what is due across the whole atlas.
 *
 * Every answer is rated as Anki rates a card (again, hard, good: atlas.js says which answer is which) and given to FSRS
 * (fsrs.js: ts-fsrs, FSRS-6 with its default weights, which were fitted on millions of Anki reviews). FSRS keeps, for
 * each card, how stable its memory is (the days until the chance of recalling it falls to 90%) and how hard it is, and
 * from those and the time since it was last answered, the chance of recalling it now. A card is one piece and one kind of
 * question: finding it on the model (`f:<key>`) and naming it, in one language (`n:<lang>:<key>`), are remembered apart,
 * as recognising a thing and recalling its name are different memories. Pure: no page code; the saved data is passed in
 * (tests/unit/atlas-engine/memory.test.mjs).
 *
 * Saved (progress.js, in the atlas's own drawer, beside `stats`):
 *   memory  { [card]: [due, stability, difficulty, scheduled days, learning steps, reps, lapses, state, last answer] }:
 *           FSRS's card, packed (its times in whole minutes since 1970)
 *   log     { [card]: '<minute><rating> <minute><rating> ...' }: every answer, oldest first, the last LOG_MAX of them (the
 *           minute in base 36, the rating 1 to 3), kept so that FSRS's weights can be fitted to one learner some day
 */
import { fsrs, generatorParameters, createEmptyCard, forgetting_curve } from './fsrs.js';

/** The chance of recall a piece is let fall to before it is due: FSRS's own default, and Anki's. */
export const RETAIN = 0.9;
/** The ratings: forgotten, recalled with difficulty, recalled. (Anki's fourth, easy, isn't given.) */
export const AGAIN = 1, HARD = 2, GOOD = 3;
export const LOG_MAX = 40;

// (no fuzz: nothing here is scheduled to a day, so there is nothing to spread; the short-term steps on, as FSRS-6 is
// fitted with them: answers on the same day, as Learn's repeats are, move the memory a little)
const F = fsrs(generatorParameters({ request_retention: RETAIN, enable_fuzz: false, enable_short_term: true }));
const MIN = 60000, DAY = 86400000;

/** A piece's card: finding it, or naming it in a language. */
export const cardId = (key, naming, code) => naming ? `n:${code}:${key}` : `f:${key}`;

const round = (x) => Math.round(x * 1e4) / 1e4;
/** @param {import('./fsrs.js').Card} c */
function pack(c) {
	return [Math.round(+c.due / MIN), round(c.stability), round(c.difficulty), c.scheduled_days, c.learning_steps, c.reps, c.lapses, c.state, Math.round(+c.last_review / MIN)];
}
/** @param {number[]} a @returns {import('./fsrs.js').Card} */
function unpack(a) {
	return { due: new Date(a[0] * MIN), stability: a[1], difficulty: a[2], elapsed_days: 0, scheduled_days: a[3], learning_steps: a[4], reps: a[5], lapses: a[6], state: a[7], last_review: new Date(a[8] * MIN) };
}

/**
 * One answer: the card moved on by it, and the answer added to the log. Changes `memory` and `log` (the saved objects).
 * @param {Record<string, number[]>} memory @param {Record<string, string>} log @param {string} id
 * @param {number} rating AGAIN, HARD or GOOD @param {number} now ms
 */
export function rate(memory, log, id, rating, now) {
	const a = memory[id];
	// (a clock put back: never an answer before the last one)
	const at = new Date(a ? Math.max(now, a[8] * MIN) : now);
	const card = a ? unpack(a) : createEmptyCard(at);
	memory[id] = pack(F.next(card, at, /** @type {any} */ (rating)).card);
	const kept = log[id] ? log[id].split(' ') : [];
	kept.push(Math.floor(now / MIN).toString(36) + rating);
	log[id] = kept.slice(-LOG_MAX).join(' ');
}

/**
 * The chance of recalling a card now (0 to 1), or null for one never answered. Counted from the minute it was last
 * answered (FSRS's own reckoning is in whole days, which would hold a card answered this morning at 100% all day).
 * @param {number[] | undefined} a the saved card @param {number} now ms
 */
export function recall(a, now) {
	if (!a) return null;
	return forgetting_curve(F.parameters.w, Math.max(0, now - a[8] * MIN) / DAY, a[1]);
}
export const isDue = (/** @type {number[] | undefined} */ a, /** @type {number} */ now) => { const p = recall(a, now); return p !== null && p < RETAIN; };

/**
 * Learn's order: first what is due (most likely forgotten first), then what has never been answered, as it came (the
 * caller has shuffled it, the pieces missed most before there were dates first), then the rest, the least sure first.
 * @template T @param {T[]} items @param {(item: T) => number | null} recallOf
 */
export function learnOrder(items, recallOf) {
	const band = (/** @type {number | null} */ p) => p === null ? 1 : p < RETAIN ? 0 : 2;
	return items.map((it, i) => ({ it, i, p: recallOf(it) }))
		.sort((a, b) => band(a.p) - band(b.p) || (a.p ?? 0) - (b.p ?? 0) || a.i - b.i)
		.map((x) => x.it);
}
