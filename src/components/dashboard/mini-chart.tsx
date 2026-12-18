export function MiniChart() {
  return (
    <svg viewBox="0 0 360 112" role="img" aria-label="Visningar de senaste sju dagarna" className="h-28 w-full overflow-visible">
      <defs>
        <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d9ff5b" stopOpacity="0.36" />
          <stop offset="100%" stopColor="#d9ff5b" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[16, 48, 80].map((y) => (
        <line key={y} x1="0" y1={y} x2="360" y2={y} stroke="#e6e7e1" strokeWidth="1" />
      ))}
      <path d="M0 94 C30 85 43 90 65 74 S105 67 128 72 S166 53 193 57 S230 36 255 45 S300 19 360 15 L360 112 L0 112 Z" fill="url(#chartFill)" />
      <path d="M0 94 C30 85 43 90 65 74 S105 67 128 72 S166 53 193 57 S230 36 255 45 S300 19 360 15" fill="none" stroke="#647927" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="360" cy="15" r="4" fill="#d9ff5b" stroke="#171916" strokeWidth="2" />
    </svg>
  );
}
