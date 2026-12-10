import { useState } from "react";

export function InteractiveBall() {
  const [bounce, setBounce] = useState(0);

  return (
    <button
      className="he-interactive-ball"
      type="button"
      aria-label="Pelota animada. Tocá para hacerla rebotar."
      title="¡Hacé rebotar la pelota!"
      onClick={() => setBounce((current) => current + 1)}
    >
      <svg key={bounce} viewBox="0 0 72 72" aria-hidden="true">
        <circle cx="36" cy="36" r="31" fill="#dcff70" />
        <path d="M17 11c15 10 23 25 25 50M55 12C40 22 32 37 30 61" fill="none" stroke="#688b12" strokeWidth="3" strokeLinecap="round" />
        <circle cx="36" cy="36" r="31" fill="none" stroke="#f3ffbb" strokeWidth="2" />
      </svg>
      <span className="he-ball-shadow" />
    </button>
  );
}
