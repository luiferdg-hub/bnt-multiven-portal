"use client";

import { useState } from "react";

export function CopyAddress({ value, label, copied }: { value: string; label: string; copied: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="mt-3 h-11 rounded-full border border-line px-4 text-sm font-semibold"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setDone(true);
      }}
    >
      {done ? copied : label}
    </button>
  );
}
