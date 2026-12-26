"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "./icons";

/** `what` names the thing for screen readers, because a page has several of these buttons. */
export function CopyButton({ text, what }: { text: string; what: string }) {
  const [label, setLabel] = useState("Copy");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Copied");
    } catch {
      setLabel("Select and copy it");
    }
    setTimeout(() => setLabel("Copy"), 2000);
  }
  return (
    <button type="button" className="copy-button" onClick={copy}>
      {label === "Copied" ? <CheckIcon /> : <CopyIcon />}
      <span aria-live="polite">{label}</span>
      <span className="hidden"> {what}</span>
    </button>
  );
}
