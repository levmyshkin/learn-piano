// Both hands seen from above, palms down (as they lie on the keys), with finger numbers.
// Works as a static picture in lessons and as a clickable input in trainers.
import { pick, type Lang } from '@/i18n/config';

export type Hand = 'L' | 'R';
export type FingerState = 'target' | 'correct' | 'wrong';

interface Props {
  lang?: Lang;
  showNumbers?: boolean;
  /** Visual state per finger, keyed like "L1" or "R5". */
  states?: Partial<Record<string, FingerState>>;
  onFingerClick?: (hand: Hand, finger: number) => void;
}

const names = {
  en: { L: 'Left hand', R: 'Right hand', finger: (n: number) => `finger ${n}` },
  ru: { L: 'Левая рука', R: 'Правая рука', finger: (n: number) => `палец ${n}` },
};

// Right hand geometry, relative to the palm centre. Left hand is the mirror image.
// base: where the finger joins the palm; angle: degrees from vertical (negative = leans left).
const FINGERS = [
  { n: 1, base: [-44, 30], length: 62, width: 26, angle: -58 },
  { n: 2, base: [-30, -38], length: 72, width: 21, angle: -9 },
  { n: 3, base: [-8, -42], length: 82, width: 21, angle: -2 },
  { n: 4, base: [14, -40], length: 76, width: 21, angle: 5 },
  { n: 5, base: [34, -30], length: 60, width: 19, angle: 13 },
];

const FILL: Record<FingerState | 'none', string> = {
  none: '#e4e9f0',
  target: '#ffe08a',
  correct: '#8fd6a8',
  wrong: '#f3a297',
};

function HandShape({ hand, cx, lang, showNumbers, states, onFingerClick }: Required<Omit<Props, 'onFingerClick'>> & {
  hand: Hand;
  cx: number;
  onFingerClick?: Props['onFingerClick'];
}) {
  const mirror = hand === 'L' ? -1 : 1;
  const cy = 165;
  const t = pick(names, lang);

  return (
    <g>
      <rect x={cx - 52} y={cy - 48} width="104" height="110" rx="34" fill={FILL.none} stroke="#5b6470" strokeWidth="2" />
      {FINGERS.map((f) => {
        const bx = cx + mirror * f.base[0];
        const by = cy + f.base[1];
        const angle = mirror * f.angle;
        const rad = (angle * Math.PI) / 180;
        // Position of the number near the fingertip.
        const tipX = bx + Math.sin(rad) * (f.length - 16);
        const tipY = by - Math.cos(rad) * (f.length - 16);
        const state = states[`${hand}${f.n}`] ?? 'none';
        return (
          <g
            key={f.n}
            role={onFingerClick ? 'button' : undefined}
            aria-label={`${t[hand]}, ${t.finger(f.n)}`}
            style={onFingerClick ? { cursor: 'pointer' } : undefined}
            onClick={onFingerClick ? () => onFingerClick(hand, f.n) : undefined}
          >
            <rect
              x={-f.width / 2}
              y={-f.length}
              width={f.width}
              height={f.length + 22}
              rx={f.width / 2}
              transform={`translate(${bx} ${by}) rotate(${angle})`}
              fill={FILL[state]}
              stroke="#5b6470"
              strokeWidth="2"
            />
            {showNumbers && (
              <>
                <circle cx={tipX} cy={tipY} r="11" fill="#fff" stroke="#5b6470" strokeWidth="1.5" />
                <text x={tipX} y={tipY + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="#222">
                  {f.n}
                </text>
              </>
            )}
          </g>
        );
      })}
      <text x={cx} y={cy + 90} textAnchor="middle" fontSize="15" fill="currentColor">
        {t[hand]}
      </text>
    </g>
  );
}

export default function Hands({ lang = 'en', showNumbers = true, states = {}, onFingerClick }: Props) {
  return (
    <svg viewBox="0 0 440 265" style={{ display: 'block', width: '100%', maxWidth: 440, margin: '0 auto', color: 'var(--text)' }}>
      <HandShape hand="L" cx={110} lang={lang} showNumbers={showNumbers} states={states} onFingerClick={onFingerClick} />
      <HandShape hand="R" cx={330} lang={lang} showNumbers={showNumbers} states={states} onFingerClick={onFingerClick} />
    </svg>
  );
}
