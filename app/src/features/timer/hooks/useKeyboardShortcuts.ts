import { useEffect } from "react";
import { useTimerStore } from "../timerStore";

/** Elements where keys are text input, so shortcuts must not fire. */
const TYPING = 'textarea, select, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])';
/** Controls that Space would otherwise activate (tick a checkbox, press a button…). */
const CONTROLS = 'button, a, input[type="checkbox"], input[type="radio"], [role="tab"]';

/**
 * Space = start/pause, R = reset, S = skip. Ignored while typing or when a dialog is open.
 *
 * Space and focused controls: a clicked checkbox/button keeps focus, and the browser would let a
 * later Space activate it, e.g. silently ticking a task as finished or toggling the active task.
 * So Space only operates a control the user moved to with the keyboard (Tab); a control focused
 * by mouse/touch gets the timer shortcut instead. (`:focus-visible` can't be used for this:
 * the browser flips it to "keyboard" on the very Space keydown we're handling.)
 */
export function useKeyboardShortcuts(enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    let pointerDown = false;
    let pointerFocused: Element | null = null;
    let swallowSpaceKeyUp = false;

    const onPointerDown = () => {
      pointerDown = true;
    };
    const onFocusIn = (e: FocusEvent) => {
      // Focus that follows a click/tap (including autofocus in a click handler) counts as pointer focus.
      pointerFocused = pointerDown ? (e.target as Element) : null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      pointerDown = false;
      if (e.key === "Tab") {
        pointerFocused = null; // keyboard navigation from here on
        return;
      }
      const target = e.target as HTMLElement;
      if (target.closest(TYPING) || target.closest("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const timer = useTimerStore.getState();

      if (e.code === "Space") {
        const control = target.closest(CONTROLS);
        if (control && control !== pointerFocused) return; // reached by keyboard: let Space press it
        e.preventDefault(); // stop the browser ticking/pressing the clicked control
        swallowSpaceKeyUp = true;
        if (!e.repeat) timer.toggle();
        return;
      }
      if (e.repeat) return;
      if (e.key.toLowerCase() === "r") timer.reset();
      else if (e.key.toLowerCase() === "s") timer.skip();
    };

    // Buttons and checkboxes activate on Space keyup; cancel that too when Space went to the timer.
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && swallowSpaceKeyUp) {
        e.preventDefault();
        swallowSpaceKeyUp = false;
      }
    };

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("focusin", onFocusIn, true);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [enabled]);
}
