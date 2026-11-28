export function CourtMark({ className }: { className?: string }) {
  return <img className={className} src="/cancha-mark.svg" alt="" width={48} height={48} />;
}

export function CourtArtwork({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 552 328" fill="none" aria-hidden="true" focusable="false">
      <g className="court-floor" transform="translate(32 62) skewX(-22)">
        <path d="M111 9h384v211H111z" fill="#1947d1" />
        <path d="M111 219h384v9H111z" fill="#4a74ff" />
        <path d="M111 9h384v211H111z M111 34h384 M111 195h384 M303 9v211 M198 34v161 M408 34v161 M198 114h210" stroke="#eef3ff" strokeWidth="2" strokeOpacity=".88" />
        <path d="M303 9v211" stroke="#dcff70" strokeWidth="2.5" strokeDasharray="3 5" />
      </g>
      <path d="M130 240c46-75 169-156 290-171" stroke="#dcff70" strokeWidth="1.5" strokeOpacity=".85" strokeDasharray="4 8" strokeLinecap="round" />
      <g className="court-ball">
        <circle cx="425" cy="67" r="28" fill="#dcff70" />
        <path d="M415 41c-1 17 10 33 30 40m-45-1c12 0 25 7 31 14" stroke="#56691d" strokeWidth="1.5" />
      </g>
      <path d="M53 261h22m-11-11v22M485 104h20m-10-10v20" stroke="#a3bdff" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function SportArtwork({ sport }: { sport: "padel" | "tennis" }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {sport === "padel" ? <>
        <path d="M8 15c-2-2-1-6 2-9s7-4 9-2 1 6-2 9-7 4-9 2Zm0 0-5 5m1-3 3 3" />
        <path d="M12 9h.01m3-2h.01m-1 5h.01m3-2h.01" strokeWidth="2.2" />
      </> : <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M6 6c4 3 5 7 2 13m10-13c-4 3-5 7-2 13" />
      </>}
    </svg>
  );
}
