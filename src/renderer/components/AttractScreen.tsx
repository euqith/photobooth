import React, { useEffect, useRef, useState } from 'react';
import photoezLogo from '../assets/logo/photoez.png';

interface AttractScreenProps {
  onStart: () => void;
  onAdminTap: () => void;
}

type Phase = 'idle' | 'cracking' | 'splitting';

// Timing of the "cracking" exit transition (ms). onStart fires exactly when it ends.
const CRACK_MS = 750;
const SPLIT_MS = 950;

// Shared jagged crack edge (percentages) running top -> bottom through the screen center.
const CRACK_POINTS: Array<[number, number]> = [
  [50, 0],
  [48.2, 9],
  [52.1, 19],
  [47.4, 31],
  [53, 42],
  [48.6, 53],
  [52.4, 64],
  [47.8, 76],
  [51.6, 88],
  [50, 100],
];

const toPolygon = (pts: Array<[number, number]>) =>
  `polygon(${pts.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;

const LEFT_CLIP = toPolygon([[0, 0], ...CRACK_POINTS, [0, 100]]);
const RIGHT_CLIP = toPolygon([...CRACK_POINTS, [100, 100], [100, 0]]);
const CRACK_PATH = CRACK_POINTS.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');

/** Minimalist Javanese batik (kawung / keraton inspired) overlay, very low opacity. */
const BatikOverlay: React.FC<{ uid: string }> = ({ uid }) => (
  <svg
    className="absolute inset-0 w-full h-full pointer-events-none"
    style={{ opacity: 0.09 }}
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <defs>
      <pattern id={`batik-${uid}`} width="140" height="140" patternUnits="userSpaceOnUse">
        <g fill="none" stroke="#F6D58E" strokeWidth="1.4" strokeLinecap="round">
          {/* Kawung: four overlapping petals around a center */}
          <ellipse cx="70" cy="38" rx="15" ry="32" />
          <ellipse cx="70" cy="102" rx="15" ry="32" />
          <ellipse cx="38" cy="70" rx="32" ry="15" />
          <ellipse cx="102" cy="70" rx="32" ry="15" />
          <circle cx="70" cy="70" r="5" fill="#F6D58E" fillOpacity="0.6" />
          {/* Flowing curved lines (parang-like) between motifs */}
          <path d="M0 0 C 20 18, 22 40, 0 56" />
          <path d="M140 0 C 120 18, 118 40, 140 56" />
          <path d="M0 140 C 20 122, 22 100, 0 84" />
          <path d="M140 140 C 120 122, 118 100, 140 84" />
          {/* Tiny stylized floral accents on tile corners */}
          <circle cx="0" cy="0" r="3" />
          <circle cx="140" cy="0" r="3" />
          <circle cx="0" cy="140" r="3" />
          <circle cx="140" cy="140" r="3" />
        </g>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={`url(#batik-${uid})`} />
  </svg>
);

const GOLD = '#F6D58E';

/** Symmetric keraton-style crown flourish (vase + scroll arms). Draws the right half and mirrors it. */
const CrownOrnament: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className, style }) => {
  const half = (
    <g fill="none" stroke={GOLD} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      {/* vase outline */}
      <path d="M200 18 L212 18 C221 18 222 27 216 33 C210 41 214 53 218 67 C222 81 216 93 200 97" />
      {/* long scroll arm with curled tip */}
      <path d="M200 102 C240 97 264 101 292 119 C308 129 324 143 342 139 C358 135 364 113 347 107" />
      {/* tiny spiral riding the arm */}
      <path d="M303 113 C292 111 288 123 296 128 C304 132 311 124 306 119 C303 116 299 119 301 122" />
      {/* inner curl */}
      <path d="M200 116 C222 110 240 120 240 134 C240 146 226 150 217 143 C211 137 215 128 223 129" />
      {/* leaf buds */}
      <path d="M262 99 C268 88 278 84 288 86 C284 96 274 101 262 99 Z" fill={GOLD} fillOpacity="0.6" />
      <circle cx="350" cy="106" r="3.5" fill={GOLD} stroke="none" />
    </g>
  );
  return (
    <svg
      viewBox="0 0 400 160"
      className={className}
      style={style}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {half}
      <g transform="translate(400 0) scale(-1 1)">{half}</g>
      {/* shared center parts */}
      <g fill="none" stroke={GOLD} strokeWidth="5" strokeLinecap="round">
        <circle cx="200" cy="66" r="10" />
        <path d="M200 78 L200 148" />
      </g>
    </svg>
  );
};

/** Flowing floral vine (acanthus leaves, curls, dotted tendrils) — used on screen corners. */
const FloralVine: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className, style }) => (
  <svg
    viewBox="0 0 300 420"
    className={className}
    style={style}
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <g fill="none" stroke={GOLD} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      {/* main S-curved stem (double line) */}
      <path d="M70 412 C128 332 160 282 128 212 C100 150 136 92 214 58" />
      <path d="M84 412 C140 336 172 284 142 216 C116 158 148 106 220 76" strokeWidth="2.5" />
      {/* top flame leaf */}
      <path d="M214 58 C232 38 244 20 262 8 C260 30 252 52 234 70 C226 66 220 62 214 58 Z" fill={GOLD} fillOpacity="0.55" />
      {/* swirling leaves along the stem */}
      <path d="M128 212 C172 204 204 178 214 132 C166 140 134 172 128 212 Z" fill={GOLD} fillOpacity="0.45" />
      <path d="M150 300 C196 300 232 280 246 242 C198 248 160 266 150 300 Z" fill={GOLD} fillOpacity="0.45" />
      <path d="M118 340 C84 330 62 306 62 272 C96 280 116 306 118 340 Z" fill={GOLD} fillOpacity="0.45" />
      {/* spiral curls */}
      <path d="M214 132 C236 128 250 142 246 158 C242 172 224 172 220 160 C217 150 228 146 232 154" />
      <path d="M246 242 C268 240 282 256 276 272 C270 286 252 284 250 272 C249 262 260 260 262 268" />
      <path d="M62 272 C44 266 32 278 36 292 C40 304 56 304 58 294 C59 286 50 284 48 290" />
      {/* bell flower bud */}
      <path d="M176 118 C168 104 176 90 190 94 C198 98 196 112 188 120 C184 124 180 122 176 118 Z" fill={GOLD} fillOpacity="0.7" />
    </g>
    {/* dotted tendrils */}
    <g fill="none" stroke={GOLD} strokeWidth="5" strokeLinecap="round" strokeDasharray="0.5 11">
      <path d="M214 132 C186 98 150 112 156 144" />
      <path d="M118 340 C96 372 130 388 150 372" />
      <path d="M246 242 C270 214 250 186 226 196" />
    </g>
  </svg>
);

/** The visual layer. Rendered twice (left & right halves) so the screen can split apart. */
const StartVisual: React.FC<{ uid: string }> = ({ uid }) => (
  <div className="absolute inset-0 overflow-hidden">
    {/* Javanese gradient: deep brown -> warm orange -> soft gold */}
    <div
      className="absolute inset-0"
      style={{
        background:
          'radial-gradient(ellipse at 50% 38%, rgba(246,213,142,0.55) 0%, rgba(224,142,52,0.35) 32%, rgba(0,0,0,0) 62%),' +
          'linear-gradient(160deg, #2a1408 0%, #4a2511 28%, #8a4a17 58%, #c9782a 82%, #e9b660 100%)',
      }}
    />
    <BatikOverlay uid={uid} />

    {/* Vignette */}
    <div
      className="absolute inset-0 pointer-events-none"
      style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(20,8,2,0.55) 100%)' }}
    />

    {/* Floral vines in opposite corners (mirrored) */}
    <FloralVine
      className="absolute pointer-events-none"
      style={{ left: '1.5vw', bottom: '1vh', height: '46vh', opacity: 0.3 }}
    />
    <FloralVine
      className="absolute pointer-events-none"
      style={{ right: '1.5vw', top: '1vh', height: '46vh', opacity: 0.3, transform: 'rotate(180deg)' }}
    />

    {/* Crown flourishes above & below the centerpiece */}
    <CrownOrnament
      className="absolute pointer-events-none"
      style={{ top: '3.5vh', left: '50%', width: 'min(44vw, 520px)', transform: 'translateX(-50%)', opacity: 0.55 }}
    />
    <CrownOrnament
      className="absolute pointer-events-none"
      style={{
        bottom: '3.5vh',
        left: '50%',
        width: 'min(44vw, 520px)',
        transform: 'translateX(-50%) scaleY(-1)',
        opacity: 0.55,
      }}
    />

    {/* Centerpiece logo + CTA */}
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-9 px-6">
      <div
        className="relative flex items-center justify-center"
        style={{ width: 'min(66vw, 720px)', padding: 'clamp(1.5rem, 4vw, 3.25rem) clamp(2rem, 5vw, 4.5rem)' }}
      >
        {/* Soft feathered warm glow behind transparent logo (no boxy background) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 68% 64% at 50% 50%, rgba(255,247,228,0.92) 0%, rgba(251,231,185,0.58) 42%, rgba(233,182,96,0.18) 68%, transparent 82%)',
            filter: 'blur(14px)',
          }}
        />
        <img
          src={photoezLogo}
          alt="PhotoEZ"
          draggable={false}
          className="relative w-full h-auto object-contain select-none"
          style={{
            filter:
              'drop-shadow(0 0 18px rgba(255,245,218,0.7)) drop-shadow(0 10px 24px rgba(32,12,3,0.35))',
          }}
        />
      </div>

      <div className="start-cta-pulse flex flex-col items-center gap-3">
        <div className="flex items-center gap-3 opacity-80" aria-hidden="true">
          <span className="h-[1px] w-12 sm:w-20 bg-gradient-to-r from-transparent to-[#F6D58E]" />
          <span className="w-1.5 h-1.5 rotate-45 bg-[#F6D58E]" />
          <span className="h-[1px] w-12 sm:w-20 bg-gradient-to-l from-transparent to-[#F6D58E]" />
        </div>
        <p
          className="text-center"
          style={{
            fontFamily: "'Cormorant Garamond', 'Newsreader', Georgia, serif",
            fontWeight: 600,
            letterSpacing: '0.07em',
            fontSize: 'clamp(1.75rem, 3.5vw, 2.9rem)',
            color: '#fff6e0',
            textShadow: '0 2px 16px rgba(24,8,2,0.6), 0 0 26px rgba(246,190,90,0.65)',
          }}
        >
          Sentuh Layar untuk Mulai
        </p>
      </div>
    </div>
  </div>
);

export const AttractScreen: React.FC<AttractScreenProps> = ({ onStart, onAdminTap }) => {
  const [phase, setPhase] = useState<Phase>('idle');
  const onStartRef = useRef(onStart);
  const timersRef = useRef<number[]>([]);
  const isBusyRef = useRef(false);

  useEffect(() => {
    onStartRef.current = onStart;
  }, [onStart]);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const handleStart = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Ignore taps inside the hidden top-left admin hotspot (first 96px x 96px)
    if (e.clientX < 96 && e.clientY < 96) return;
    if (isBusyRef.current) return;
    isBusyRef.current = true;

    // 1) Crack appears down the center
    setPhase('cracking');
    // 2) Two halves slide apart
    timersRef.current.push(window.setTimeout(() => setPhase('splitting'), CRACK_MS));
    // 3) Run existing onStart exactly AFTER the cracking animation completes
    timersRef.current.push(
      window.setTimeout(() => {
        onStartRef.current();
        // Safety reset after 4 seconds in case session was cancelled or failed
        timersRef.current.push(
          window.setTimeout(() => {
            setPhase('idle');
            isBusyRef.current = false;
          }, 4000)
        );
      }, CRACK_MS + SPLIT_MS)
    );
  };

  const isCracking = phase !== 'idle';
  const isSplitting = phase === 'splitting';

  return (
    <div
      className="relative w-full h-full overflow-hidden cursor-pointer select-none"
      style={{ background: '#140802' }}
      onClick={handleStart}
    >
      {/* Hidden Operator Hotspot (Tap 5x in top-left to open Admin) */}
      <div
        className="absolute top-0 left-0 w-24 h-24 z-50 opacity-0 cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          onAdminTap();
        }}
      />

      {/* Reveal layer behind the split: warm light bursting through the crack */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 50%, #fff3d6 0%, #f6c76a 22%, #b8651c 52%, #1a0a03 100%)',
          opacity: isCracking ? 1 : 0,
          transition: 'opacity 300ms ease-out',
        }}
      />

      {/* Idle: single unclipped layer (no center hairline seam). Cracking/splitting: two halves split apart */}
      {!isCracking ? (
        <div className="absolute inset-0">
          <StartVisual uid="main" />
        </div>
      ) : (
        <>
          {/* LEFT half */}
          <div
            className="absolute inset-0 will-change-transform"
            style={{
              clipPath: LEFT_CLIP,
              WebkitClipPath: LEFT_CLIP,
              transform: isSplitting ? 'translateX(-104%) rotate(-3deg)' : 'translateX(0)',
              transformOrigin: 'bottom left',
              transition: isSplitting ? `transform ${SPLIT_MS}ms cubic-bezier(0.7, 0, 0.2, 1)` : 'none',
              animation: phase === 'cracking' ? `crackShakeL ${CRACK_MS}ms linear` : undefined,
            }}
          >
            <StartVisual uid="l" />
          </div>

          {/* RIGHT half */}
          <div
            className="absolute inset-0 will-change-transform"
            style={{
              clipPath: RIGHT_CLIP,
              WebkitClipPath: RIGHT_CLIP,
              transform: isSplitting ? 'translateX(104%) rotate(3deg)' : 'translateX(0)',
              transformOrigin: 'bottom right',
              transition: isSplitting ? `transform ${SPLIT_MS}ms cubic-bezier(0.7, 0, 0.2, 1)` : 'none',
              animation: phase === 'cracking' ? `crackShakeR ${CRACK_MS}ms linear` : undefined,
            }}
          >
            <StartVisual uid="r" />
          </div>
        </>
      )}

      {/* Crack line (SVG stroke draws from top to bottom, glows gold) */}
      {isCracking && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none z-40"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{
            opacity: isSplitting ? 0 : 1,
            transition: 'opacity 250ms ease-out',
            filter: 'drop-shadow(0 0 6px rgba(255,214,120,0.95)) drop-shadow(0 0 16px rgba(255,170,60,0.8))',
          }}
        >
          <path
            d={CRACK_PATH}
            fill="none"
            stroke="#fff6dc"
            strokeWidth="0.55"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            pathLength={1}
            className="crack-line-draw"
            style={{ animationDuration: `${CRACK_MS}ms`, strokeWidth: 4 }}
          />
          {/* Small branching fissures */}
          <path d="M 52.1 19 L 58 22 L 61 28" fill="none" stroke="#fff6dc" strokeWidth={2} vectorEffect="non-scaling-stroke" pathLength={1} className="crack-line-draw" style={{ animationDuration: `${CRACK_MS}ms` }} />
          <path d="M 47.4 31 L 41 35 L 38 42" fill="none" stroke="#fff6dc" strokeWidth={2} vectorEffect="non-scaling-stroke" pathLength={1} className="crack-line-draw" style={{ animationDuration: `${CRACK_MS}ms` }} />
          <path d="M 52.4 64 L 59 67 L 62 73" fill="none" stroke="#fff6dc" strokeWidth={2} vectorEffect="non-scaling-stroke" pathLength={1} className="crack-line-draw" style={{ animationDuration: `${CRACK_MS}ms` }} />
          <path d="M 47.8 76 L 42 80 L 39 87" fill="none" stroke="#fff6dc" strokeWidth={2} vectorEffect="non-scaling-stroke" pathLength={1} className="crack-line-draw" style={{ animationDuration: `${CRACK_MS}ms` }} />
        </svg>
      )}
    </div>
  );
};
