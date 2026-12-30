"use client";

import { useRef, useState } from "react";
import { PINCODE, type Place } from "@/lib/pincode";

/** Looks up a typed PIN code and hands over its district and state. Customers can always change them. */
export function usePincode(fill: (place: Place) => void) {
  const [hint, setHint] = useState("");
  const latest = useRef("");

  /** An empty value also stops a lookup that is still running. */
  const lookUp = async (value: string) => {
    const pin = value.trim();
    latest.current = pin;
    if (!PINCODE.test(pin)) return setHint("");
    setHint("Finding your district and state…");
    let place: Place | null = null;
    let text = "We couldn't look up this PIN code. Please fill in your district and state.";
    try {
      const res = await fetch(`/api/pincode/${pin}`, { signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        place = ((await res.json()) as { place: Place | null }).place;
        text = place ? "District and state filled in from your PIN code." : "We couldn't find this PIN code. Please check it.";
      }
    } catch {
      // No connection or no answer in time: the text above asks for the district and state instead.
    }
    if (latest.current !== pin) return;
    if (place) fill(place);
    setHint(text);
  };

  return { hint, lookUp };
}
