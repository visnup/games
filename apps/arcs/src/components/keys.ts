/** Whether a key pressed at `e` is for a field, a menu, or a dialog. */
export const taken = (e: KeyboardEvent) => (e.target instanceof Element && !!e.target.closest("input, textarea, select")) || !!document.querySelector("dialog[open], :popover-open");
