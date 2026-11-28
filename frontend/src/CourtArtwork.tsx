export function CourtArtwork({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 560 330" aria-hidden="true" focusable="false">
      <path d="M108 330 225 55h335v275Z" fill="#245bff" />
      <g fill="none" stroke="#fff" strokeWidth="2" opacity=".82">
        <path d="M108 330h452M165 195h395M222 55v275M390 55 275 330M510 55 395 330" />
        <path d="M165 195 222 55M395 330 510 55" opacity=".45" />
      </g>
      <path d="M35 330Q180 123 423 104" fill="none" stroke="#dcff70" strokeDasharray="5 9" strokeWidth="2" />
      <circle cx="445" cy="105" r="34" fill="#dcff70" />
      <path d="M426 77q-12 30 8 56m27-55q-12 27 8 52" fill="none" stroke="#17336b" strokeWidth="2" opacity=".5" />
    </svg>
  );
}
