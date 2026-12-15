// @ts-check
// Picking several lines of a list (the 3D atlases' and the world maps' regions): Ctrl / ⌘-click adds a line to what is
// picked, or takes it off. A phone has no Ctrl key, so a press held on a line does the same; on a Mac, Ctrl-click is a
// menu's click, so it adds there too. The list's own click handler asks swallowClick() first: the click that ends a
// held press has added already, wherever it lands (the list may have been drawn again under the finger).
//
//   const hold = holdToAdd($('rail'), 'button[data-sec]', (el) => pick(el.dataset.sec, true));
//   $('rail').addEventListener('click', (e) => { if (hold.swallowClick()) return; ... pick(key, e.ctrlKey || e.metaKey) });
//
// The press is timed from when it began, not only by a timer: on a busy page (a 3D model drawing) the finger's lifting
// can be handled before the timer is.

export const HOLD_MS = 480;

/**
 * @param {HTMLElement} list
 * @param {string} selector the lines that can be added
 * @param {(el: HTMLElement) => void} onAdd
 */
export function holdToAdd(list, selector, onAdd) {
	/** @type {{ el: HTMLElement, x: number, y: number, at: number, timer: number } | null} */
	let hold = null;
	let held = false;
	const fire = () => {
		const h = hold;
		if (!h) return;
		clearTimeout(h.timer);
		hold = null;
		held = true;
		navigator.vibrate?.(12);
		onAdd(h.el);
	};
	const letGo = () => {
		if (hold) clearTimeout(hold.timer);
		hold = null;
	};
	list.addEventListener('pointerdown', (e) => {
		const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest(selector));
		held = false;
		letGo();
		if (el && e.button === 0) hold = { el, x: e.clientX, y: e.clientY, at: e.timeStamp, timer: setTimeout(fire, HOLD_MS) };
	});
	list.addEventListener('pointermove', (e) => {
		if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) letGo();   // (a finger scrolling the row)
	});
	list.addEventListener('pointerup', (e) => {
		if (hold && e.timeStamp - hold.at >= HOLD_MS) fire();
		else letGo();
	});
	list.addEventListener('pointercancel', letGo);
	list.addEventListener('pointerleave', letGo);
	// (a held press opens no menu; on a Mac a Ctrl-click is a menu's click: it adds)
	list.addEventListener('contextmenu', (e) => {
		const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest(selector));
		if (!el) return;
		e.preventDefault();
		if (e.ctrlKey && !held && e.button === 0) onAdd(el);
	});
	return {
		swallowClick() {
			if (!held) return false;
			held = false;
			return true;
		},
	};
}
