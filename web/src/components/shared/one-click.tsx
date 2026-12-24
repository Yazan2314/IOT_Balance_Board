"use client";
import { useEffect } from "react";

/** Some people press a button two or three times, and the next page often has another button in the same place.
 *  So a click does nothing when it is the second click of a double click,
 *  or when it is on a new button in the place of the last press, less than one second after that press. */
export function OneClick() {
  useEffect(() => {
    let last: Element | null = null, name: string | null = "", x = 0, y = 0, time = 0; // the last press that did something
    const check = (e: MouseEvent) => {
      const now = (e.target as Element).closest("a, button");
      if (!now || !e.detail) return; // detail: 0 = the keyboard, 1 = a click, 2 = the second click of a double click
      const near = Math.hypot(e.clientX - x, e.clientY - y) < 40, soon = e.timeStamp - time < 1000;
      const changed = now.textContent !== name && (now === last || !last?.isConnected); // isConnected = still on the page
      if (e.detail > 1 || (near && soon && changed)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      last = now; name = now.textContent; x = e.clientX; y = e.clientY; time = e.timeStamp;
    };
    window.addEventListener("click", check, true); // true = before the button itself gets the click
    return () => window.removeEventListener("click", check, true);
  }, []);
  return null;
}
