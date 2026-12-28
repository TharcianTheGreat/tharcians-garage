import { paintFor } from '../lib/labels';

/** Stands in for a missing photo: a simple car in the model's own colour. Decorative. */
export function CarDrawing({ color }: { color: string }) {
  const paint = paintFor(color);
  // A light edge keeps dark cars visible on the dark page.
  const rim = `color-mix(in srgb, ${paint} 55%, white)`;
  return (
    <svg className="drawing" viewBox="0 0 240 100" aria-hidden="true">
      <ellipse cx="121" cy="90" rx="106" ry="4" fill="#000" opacity=".4" />
      <path
        d="M14 70V59q2-9 20-12l36-5q22-20 52-21l24 1q20 2 40 21l32 5q10 3 10 14v8q0 5-6 5H20q-6 0-6-5z"
        fill={paint} stroke={rim} strokeWidth="1.5" strokeLinejoin="round"
      />
      <path d="M83 42q16-13 37-14v14zM127 28l18 1q14 2 26 13h-44z" fill="#1a222c" stroke={rim} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M124 46v25M16 60h12M212 57h15" stroke="#0d1014" strokeWidth="2" strokeLinecap="round" opacity=".55" />
      {[58, 186].map((x) => (
        <g key={x}>
          <circle cx={x} cy="74" r="16" fill="#0d1014" />
          <circle cx={x} cy="74" r="9" fill="#cfd6dc" />
          <circle cx={x} cy="74" r="3" fill="#0d1014" />
        </g>
      ))}
    </svg>
  );
}
