import { t } from "../lib/i18n";

// The seven transfers in trace-sample.csv (demo case C01).
export function SampleFlow({ lang }) {
  return (
    <figure className="mt-5 hidden sm:block">
      <figcaption className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
        <span>{t(lang, "upload.preview")} · C01</span>
        <span>13:14 → 14:01</span>
      </figcaption>
      <svg className="w-full" viewBox="0 0 404 142" aria-label="900 000 ₸ → 846 900 ₸" role="img">
        <defs>
          <pattern id="points" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="6" cy="6" r=".75" fill="currentColor" opacity=".17" />
          </pattern>
        </defs>
        <rect width="404" height="142" fill="url(#points)" />
        <g stroke="#e5484d" strokeWidth="1.8" fill="none">
          <path d="M30 70H374" />
          {[24,116].map(y => <path key={y} d={`M125 70 C165 70 169 ${y} 210 ${y} H274 C314 ${y} 319 70 374 70`} />)}
        </g>
        {[24,70,116].map((y, idx) => (
          <g key={y}>
            <rect x="196" y={y-13} width="84" height="26" rx="7" fill="var(--bg-surface)" stroke="#D97706" />
            <text x="238" y={y+4} fontSize="12" fontWeight="600" textAnchor="middle" fill="currentColor">
              {["268 000", "295 000", "310 000"][idx]} ₸
            </text>
          </g>
        ))}
        {[18,125,374].map((x, idx) => (
          <g key={x}>
            <circle cx={x} cy="70" r="13" fill="var(--bg-canvas)" stroke={["#94a3b8","#D97706","#e5484d"][idx]} strokeWidth="1.6" />
            <circle cx={x} cy="70" r="5" fill={["#94a3b8","#D97706","#e5484d"][idx]} />
          </g>
        ))}
        <path d="M76 66l6 4-6 4 M324 66l6 4-6 4" fill="none" stroke="#e5484d" strokeWidth="2" />
        <g fontSize="13" fontWeight="600" fill="currentColor">
          <text x="4" y="48">900 000 ₸</text>
          <text x="398" y="48" textAnchor="end">846 900 ₸</text>
        </g>
      </svg>
    </figure>
  );
}
