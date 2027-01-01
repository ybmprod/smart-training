"use client";

import { useEffect } from "react";

const REPEAT_WINDOW_MS = 450;
const SUBMIT_GUARD_MS = 500;

const INTERACTIVE_SELECTOR = [
  "a[href]",
  "button",
  "summary",
  "[role='button']",
  "input[type='checkbox']",
  "input[type='radio']",
  "select",
  "label.oj-radio-card",
  "label.oj-checkbox-row",
].join(", ");

function vibrate(pattern: number | number[]) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Vibration is a progressive enhancement; unsupported browsers ignore it silently.
  }
}

function isInteractiveDisabled(element: Element): boolean {
  if (element.getAttribute("aria-disabled") === "true") return true;
  if (element instanceof HTMLButtonElement) return element.disabled || element.dataset.busy === "true";
  if (element instanceof HTMLInputElement) return element.disabled;
  return false;
}

/**
 * Adds light haptic feedback on touch taps, a distinct double pulse for
 * accidental repeated taps on the same control, and a short guard that
 * stops rapid double taps from submitting the same form twice.
 */
export function Haptics() {
  useEffect(() => {
    let lastTarget: Element | null = null;
    let lastTapAt = 0;
    let lastSubmit: HTMLButtonElement | null = null;
    let lastSubmitAt = 0;

    const interactiveFrom = (target: EventTarget | null): Element | null => {
      if (!(target instanceof Element)) return null;
      return target.closest(INTERACTIVE_SELECTOR);
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      const element = interactiveFrom(event.target);
      if (!element || isInteractiveDisabled(element)) return;
      if (element.closest("[data-haptic='off']")) return;

      const now = Date.now();
      if (element === lastTarget && now - lastTapAt < REPEAT_WINDOW_MS) {
        vibrate([18, 35, 18]);
        lastTarget = null;
        lastTapAt = 0;
        return;
      }

      lastTarget = element;
      lastTapAt = now;
      vibrate(element.classList.contains("oj-btn-danger") ? 14 : 8);
    };

    const handleClickCapture = (event: MouseEvent) => {
      const element = interactiveFrom(event.target);
      if (!(element instanceof HTMLButtonElement)) return;
      if (element.type !== "submit" || element.disabled) return;

      const now = Date.now();
      if (element === lastSubmit && now - lastSubmitAt < SUBMIT_GUARD_MS) {
        event.preventDefault();
        event.stopPropagation();
        vibrate([18, 35, 18]);
        return;
      }

      lastSubmit = element;
      lastSubmitAt = now;
    };

    document.addEventListener("pointerdown", handlePointerDown, { passive: true });
    document.addEventListener("click", handleClickCapture, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("click", handleClickCapture, true);
    };
  }, []);

  return null;
}
