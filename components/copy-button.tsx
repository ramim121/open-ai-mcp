"use client";

import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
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
  return <button type="button" className="copy-button" onClick={copy} aria-live="polite">{label}</button>;
}
