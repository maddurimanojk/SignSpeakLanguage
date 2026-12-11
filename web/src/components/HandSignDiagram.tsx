import React from 'react';
import { ISLSignItem } from '../types';

type FingerState = 'up' | 'bent' | 'down' | 'pinch';
type MotionType = 'none' | 'up' | 'down' | 'wave' | 'circle' | 'tap' | 'forward' | 'toward' | 'twist';
type AnchorZone = 'Neutral Space' | 'Chest' | 'Chin' | 'Forehead' | 'Ear' | 'Cheek' | 'Wrist' | 'Two Hands';

export interface HandPoseSpec {
  fingers: [FingerState, FingerState, FingerState, FingerState, FingerState]; // thumb, index, middle, ring, pinky
  spread?: 'tight' | 'normal' | 'wide';
  motion: MotionType;
  anchor: AnchorZone;
  twoHands?: boolean;
  shapeLabel: string;
  motionLabel: string;
}

const EXACT_SIGN_POSES: Record<string, HandPoseSpec> = {
  'Letter A': { fingers: ['up', 'down', 'down', 'down', 'down'], motion: 'none', anchor: 'Chest', shapeLabel: 'Closed Fist + Thumb Out', motionLabel: 'Hold Steady' },
  'Letter B': { fingers: ['down', 'up', 'up', 'up', 'up'], spread: 'tight', motion: 'none', anchor: 'Chest', shapeLabel: '4 Fingers Straight Up', motionLabel: 'Hold Steady' },
  'Letter C': { fingers: ['bent', 'bent', 'bent', 'bent', 'bent'], motion: 'none', anchor: 'Chest', shapeLabel: 'Curved C-Shape', motionLabel: 'Hold Steady' },
  'Letter D': { fingers: ['pinch', 'up', 'pinch', 'down', 'down'], motion: 'none', anchor: 'Chest', shapeLabel: 'Index Up + Thumb Loop', motionLabel: 'Hold Steady' },
  'Letter E': { fingers: ['down', 'bent', 'bent', 'bent', 'bent'], motion: 'none', anchor: 'Chest', shapeLabel: 'Curled Claw E-Shape', motionLabel: 'Hold Steady' },
  'Letter F': { fingers: ['pinch', 'pinch', 'up', 'up', 'up'], spread: 'wide', motion: 'none', anchor: 'Chest', shapeLabel: 'Thumb-Index Pinch + 3 Up', motionLabel: 'Hold Steady' },
  'Letter G': { fingers: ['up', 'up', 'down', 'down', 'down'], motion: 'none', anchor: 'Chest', shapeLabel: 'Thumb & Index Extended', motionLabel: 'Point Sideways' },
  'Letter H': { fingers: ['down', 'up', 'up', 'down', 'down'], spread: 'tight', motion: 'none', anchor: 'Chest', shapeLabel: 'Index & Middle Extended', motionLabel: 'Hold Horizontal' },
  'Letter I': { fingers: ['down', 'down', 'down', 'down', 'up'], motion: 'none', anchor: 'Chest', shapeLabel: 'Pinky Finger Up', motionLabel: 'Hold Steady' },
  'Letter J': { fingers: ['down', 'down', 'down', 'down', 'up'], motion: 'down', anchor: 'Chest', shapeLabel: 'Pinky Up + J Curve', motionLabel: 'Trace J Downward' },
  'Letter K': { fingers: ['up', 'up', 'up', 'down', 'down'], spread: 'wide', motion: 'none', anchor: 'Chest', shapeLabel: 'Index, Middle & Thumb', motionLabel: 'Hold Steady' },
  'Letter L': { fingers: ['up', 'up', 'down', 'down', 'down'], spread: 'wide', motion: 'none', anchor: 'Chest', shapeLabel: 'L-Shape (Thumb + Index)', motionLabel: 'Hold Steady' },
  'Letter M': { fingers: ['down', 'bent', 'bent', 'bent', 'down'], motion: 'none', anchor: 'Chest', shapeLabel: '3 Fingers Over Thumb', motionLabel: 'Hold Steady' },
  'Letter N': { fingers: ['down', 'bent', 'bent', 'down', 'down'], motion: 'none', anchor: 'Chest', shapeLabel: '2 Fingers Over Thumb', motionLabel: 'Hold Steady' },
  'Letter O': { fingers: ['pinch', 'pinch', 'pinch', 'pinch', 'pinch'], motion: 'none', anchor: 'Chest', shapeLabel: 'All Tips Form Circle O', motionLabel: 'Hold Steady' },
  'Letter P': { fingers: ['pinch', 'up', 'bent', 'down', 'down'], motion: 'none', anchor: 'Chest', shapeLabel: 'P-Shape Downward', motionLabel: 'Tilt Forward' },
  'Letter Q': { fingers: ['pinch', 'bent', 'down', 'down', 'down'], motion: 'none', anchor: 'Chest', shapeLabel: 'Thumb & Index Down', motionLabel: 'Hold Steady' },
  'Letter R': { fingers: ['down', 'up', 'up', 'down', 'down'], spread: 'tight', motion: 'none', anchor: 'Chest', shapeLabel: 'Crossed Index & Middle', motionLabel: 'Hold Steady' },
  'Letter S': { fingers: ['down', 'down', 'down', 'down', 'down'], motion: 'none', anchor: 'Chest', shapeLabel: 'Closed Fist S', motionLabel: 'Thumb Across Front' },
  'Letter T': { fingers: ['up', 'bent', 'down', 'down', 'down'], motion: 'none', anchor: 'Chest', shapeLabel: 'Thumb Under Index', motionLabel: 'Hold Steady' },
  'Letter U': { fingers: ['down', 'up', 'up', 'down', 'down'], spread: 'tight', motion: 'none', anchor: 'Chest', shapeLabel: '2 Fingers Together Up', motionLabel: 'Hold Steady' },
  'Letter V': { fingers: ['down', 'up', 'up', 'down', 'down'], spread: 'wide', motion: 'none', anchor: 'Chest', shapeLabel: 'V Spread (2 Fingers)', motionLabel: 'Hold Steady' },
  'Letter W': { fingers: ['down', 'up', 'up', 'up', 'down'], spread: 'wide', motion: 'none', anchor: 'Chest', shapeLabel: 'W Spread (3 Fingers)', motionLabel: 'Hold Steady' },
  'Letter X': { fingers: ['down', 'bent', 'down', 'down', 'down'], motion: 'none', anchor: 'Chest', shapeLabel: 'Hooked Index Finger', motionLabel: 'Hold Steady' },
  'Letter Y': { fingers: ['up', 'down', 'down', 'down', 'up'], spread: 'wide', motion: 'none', anchor: 'Chest', shapeLabel: 'Thumb & Pinky Out', motionLabel: 'Hold Steady' },
  'Letter Z': { fingers: ['down', 'up', 'down', 'down', 'down'], motion: 'wave', anchor: 'Chest', shapeLabel: 'Index Traces Z', motionLabel: 'Zig-Zag Motion' },

  'Number 0': { fingers: ['pinch', 'pinch', 'pinch', 'pinch', 'pinch'], motion: 'none', anchor: 'Neutral Space', shapeLabel: 'Closed O Loop', motionLabel: 'Hold Steady' },
  'Number 1': { fingers: ['down', 'up', 'down', 'down', 'down'], motion: 'none', anchor: 'Neutral Space', shapeLabel: '1 Index Up', motionLabel: 'Hold Steady' },
  'Number 2': { fingers: ['down', 'up', 'up', 'down', 'down'], spread: 'wide', motion: 'none', anchor: 'Neutral Space', shapeLabel: '2 Fingers V', motionLabel: 'Hold Steady' },
  'Number 3': { fingers: ['up', 'up', 'up', 'down', 'down'], spread: 'wide', motion: 'none', anchor: 'Neutral Space', shapeLabel: 'Thumb + 2 Fingers', motionLabel: 'Hold Steady' },
  'Number 4': { fingers: ['down', 'up', 'up', 'up', 'up'], spread: 'wide', motion: 'none', anchor: 'Neutral Space', shapeLabel: '4 Fingers Up', motionLabel: 'Hold Steady' },
  'Number 5': { fingers: ['up', 'up', 'up', 'up', 'up'], spread: 'wide', motion: 'none', anchor: 'Neutral Space', shapeLabel: 'All 5 Open', motionLabel: 'Hold Steady' },
  'Number 6': { fingers: ['pinch', 'up', 'up', 'up', 'pinch'], spread: 'wide', motion: 'none', anchor: 'Neutral Space', shapeLabel: 'Thumb-Pinky Touch', motionLabel: '3 Fingers Up' },
  'Number 7': { fingers: ['pinch', 'up', 'up', 'pinch', 'up'], spread: 'wide', motion: 'none', anchor: 'Neutral Space', shapeLabel: 'Thumb-Ring Touch', motionLabel: '3 Fingers Up' },
  'Number 8': { fingers: ['pinch', 'up', 'pinch', 'up', 'up'], spread: 'wide', motion: 'none', anchor: 'Neutral Space', shapeLabel: 'Thumb-Middle Touch', motionLabel: '3 Fingers Up' },
  'Number 9': { fingers: ['pinch', 'pinch', 'up', 'up', 'up'], spread: 'wide', motion: 'none', anchor: 'Neutral Space', shapeLabel: 'Thumb-Index Touch', motionLabel: '3 Fingers Up' },
  'Number 10': { fingers: ['up', 'down', 'down', 'down', 'down'], motion: 'twist', anchor: 'Neutral Space', shapeLabel: 'Thumb-Up Fist', motionLabel: 'Shake Gently' },

  'Hello / Namaste': { fingers: ['up', 'up', 'up', 'up', 'up'], spread: 'tight', motion: 'wave', anchor: 'Chest', twoHands: true, shapeLabel: 'Palms Together / Open', motionLabel: 'Press or Wave' },
  'Thank You': { fingers: ['up', 'up', 'up', 'up', 'up'], spread: 'tight', motion: 'forward', anchor: 'Chin', shapeLabel: 'Flat Open Palm', motionLabel: 'Chin → Forward' },
  'Please': { fingers: ['up', 'up', 'up', 'up', 'up'], spread: 'tight', motion: 'circle', anchor: 'Chest', shapeLabel: 'Flat Open Palm', motionLabel: 'Circle Over Chest' },
  'Sorry': { fingers: ['down', 'down', 'down', 'down', 'down'], motion: 'circle', anchor: 'Chest', shapeLabel: 'Closed Fist', motionLabel: 'Circle Over Chest' },
  'Help': { fingers: ['up', 'down', 'down', 'down', 'down'], motion: 'up', anchor: 'Two Hands', twoHands: true, shapeLabel: 'Thumb-Up Fist on Palm', motionLabel: 'Lift Upward' },
  'Water': { fingers: ['down', 'up', 'up', 'up', 'down'], spread: 'wide', motion: 'tap', anchor: 'Chin', shapeLabel: 'W-Shape (3 Fingers)', motionLabel: 'Tap Chin Twice' },
  'Food / Eat': { fingers: ['pinch', 'pinch', 'pinch', 'pinch', 'pinch'], motion: 'toward', anchor: 'Chin', shapeLabel: 'Pinched Fingertips', motionLabel: 'Bring to Mouth' },
  'Stop': { fingers: ['up', 'up', 'up', 'up', 'up'], spread: 'tight', motion: 'down', anchor: 'Two Hands', twoHands: true, shapeLabel: 'Flat Hand Edge', motionLabel: 'Strike Onto Palm' },
  'Yes': { fingers: ['down', 'down', 'down', 'down', 'down'], motion: 'down', anchor: 'Neutral Space', shapeLabel: 'Closed Fist', motionLabel: 'Nod Up & Down' },
  'No': { fingers: ['pinch', 'pinch', 'pinch', 'down', 'down'], motion: 'tap', anchor: 'Neutral Space', shapeLabel: 'Index+Middle to Thumb', motionLabel: 'Snap Together' },
  'Home': { fingers: ['up', 'up', 'up', 'up', 'up'], spread: 'tight', motion: 'tap', anchor: 'Two Hands', twoHands: true, shapeLabel: 'Flat Hands Roof', motionLabel: 'Touch Fingertips' },
  'School': { fingers: ['up', 'up', 'up', 'up', 'up'], spread: 'tight', motion: 'tap', anchor: 'Two Hands', twoHands: true, shapeLabel: 'Both Flat Palms', motionLabel: 'Clap Twice Softly' },
  'Hospital': { fingers: ['down', 'up', 'up', 'down', 'down'], spread: 'tight', motion: 'tap', anchor: 'Two Hands', shapeLabel: '2-Finger Cross', motionLabel: 'Trace Cross on Arm' },
  'Doctor': { fingers: ['down', 'up', 'up', 'down', 'down'], spread: 'tight', motion: 'tap', anchor: 'Wrist', twoHands: true, shapeLabel: '2 Fingers Extended', motionLabel: 'Tap Inner Wrist' },
  'I / Me': { fingers: ['down', 'up', 'down', 'down', 'down'], motion: 'toward', anchor: 'Chest', shapeLabel: 'Index Finger', motionLabel: 'Point to Chest' },
  'You': { fingers: ['down', 'up', 'down', 'down', 'down'], motion: 'forward', anchor: 'Neutral Space', shapeLabel: 'Index Finger', motionLabel: 'Point Forward' },
  'Listen': { fingers: ['bent', 'bent', 'bent', 'bent', 'bent'], motion: 'toward', anchor: 'Ear', shapeLabel: 'Cupped Hand', motionLabel: 'Cup Behind Ear' },
  'India': { fingers: ['down', 'up', 'down', 'down', 'down'], motion: 'tap', anchor: 'Forehead', shapeLabel: 'Index Tip', motionLabel: 'Touch Forehead' },
};

function derivePoseFromSign(sign: ISLSignItem): HandPoseSpec {
  if (EXACT_SIGN_POSES[sign.name]) {
    return EXACT_SIGN_POSES[sign.name];
  }

  const h = `${sign.name} ${sign.gestureHint}`.toLowerCase();

  let fingers: [FingerState, FingerState, FingerState, FingerState, FingerState] = ['up', 'up', 'up', 'up', 'up'];
  let spread: 'tight' | 'normal' | 'wide' = 'normal';
  let shapeLabel = 'Open Palm';

  if (h.includes('fist')) {
    fingers = h.includes('thumb') ? ['up', 'down', 'down', 'down', 'down'] : ['down', 'down', 'down', 'down', 'down'];
    shapeLabel = h.includes('thumb') ? 'Thumb-Up Fist' : 'Closed Fist';
  } else if (h.includes('pinch')) {
    fingers = ['pinch', 'pinch', 'pinch', 'down', 'down'];
    shapeLabel = 'Pinched Fingers';
  } else if (h.includes('two finger') || h.includes('v-shape') || h.includes('v-fingers') || h.includes('index and middle')) {
    fingers = ['down', 'up', 'up', 'down', 'down'];
    spread = h.includes('v-') ? 'wide' : 'tight';
    shapeLabel = 'Two Fingers Extended';
  } else if (h.includes('index finger') || h.includes('point')) {
    fingers = ['down', 'up', 'down', 'down', 'down'];
    shapeLabel = 'Index Extended';
  } else if (h.includes('f-hand') || h.includes('f-shape')) {
    fingers = ['pinch', 'pinch', 'up', 'up', 'up'];
    spread = 'wide';
    shapeLabel = 'F-Shape Pinch';
  } else if (h.includes('c-hand') || h.includes('c-shape') || h.includes('cupped') || h.includes('curved')) {
    fingers = ['bent', 'bent', 'bent', 'bent', 'bent'];
    shapeLabel = 'Curved / Cupped Hand';
  } else if (h.includes('y-hand')) {
    fingers = ['up', 'down', 'down', 'down', 'up'];
    spread = 'wide';
    shapeLabel = 'Y-Shape (Thumb + Pinky)';
  } else if (h.includes('flat') || h.includes('palm')) {
    fingers = ['up', 'up', 'up', 'up', 'up'];
    spread = 'tight';
    shapeLabel = 'Flat Open Palm';
  }

  let motion: MotionType = 'none';
  let motionLabel = 'Hold Steady';
  if (h.includes('circle') || h.includes('roll')) {
    motion = 'circle';
    motionLabel = 'Circular Motion';
  } else if (h.includes('upward') || h.includes('lift') || h.includes('rise') || h.includes('rising')) {
    motion = 'up';
    motionLabel = 'Move Upward';
  } else if (h.includes('downward') || h.includes('drop') || h.includes('lower')) {
    motion = 'down';
    motionLabel = 'Move Downward';
  } else if (h.includes('tap') || h.includes('clap') || h.includes('touch') || h.includes('press')) {
    motion = 'tap';
    motionLabel = 'Tap / Touch';
  } else if (h.includes('wave') || h.includes('shake') || h.includes('wiggle') || h.includes('alternate')) {
    motion = 'wave';
    motionLabel = 'Wave / Alternate';
  } else if (h.includes('twist') || h.includes('flip')) {
    motion = 'twist';
    motionLabel = 'Twist / Turn';
  } else if (h.includes('forward') || h.includes('outward')) {
    motion = 'forward';
    motionLabel = 'Move Forward';
  } else if (h.includes('inward') || h.includes('toward') || h.includes('beckon')) {
    motion = 'toward';
    motionLabel = 'Move Inward';
  }

  let anchor: AnchorZone = 'Neutral Space';
  if (h.includes('forehead') || h.includes('temple')) anchor = 'Forehead';
  else if (h.includes('chin') || h.includes('mouth') || h.includes('lips')) anchor = 'Chin';
  else if (h.includes('ear')) anchor = 'Ear';
  else if (h.includes('cheek')) anchor = 'Cheek';
  else if (h.includes('wrist')) anchor = 'Wrist';
  else if (h.includes('chest') || h.includes('heart') || h.includes('shoulder') || h.includes('torso')) anchor = 'Chest';
  else if (h.includes('both') || h.includes('opposite')) anchor = 'Two Hands';

  const twoHands = h.includes('both') || h.includes('opposite') || h.includes('together');

  return { fingers, spread, motion, anchor, twoHands, shapeLabel, motionLabel };
}

interface Props {
  sign: ISLSignItem;
  compact?: boolean;
}

export const HandSignDiagram: React.FC<Props> = ({ sign, compact = false }) => {
  const pose = derivePoseFromSign(sign);
  const [thumb, index, middle, ring, pinky] = pose.fingers;
  const spreadMul = pose.spread === 'wide' ? 1.35 : pose.spread === 'tight' ? 0.72 : 1.0;

  // Base wrist & MCP palm anchor coordinates in 160x130 SVG space
  const wrist = { x: 80, y: 112 };
  const palmCenter = { x: 80, y: 84 };

  const computeFingerPoints = (
    mcpX: number,
    mcpY: number,
    baseDx: number,
    length: number,
    state: FingerState
  ): [number, number][] => {
    const dx = baseDx * spreadMul;
    if (state === 'up') {
      return [
        [mcpX, mcpY],
        [mcpX + dx * 0.45, mcpY - length * 0.36],
        [mcpX + dx * 0.78, mcpY - length * 0.7],
        [mcpX + dx, mcpY - length],
      ];
    }
    if (state === 'bent') {
      return [
        [mcpX, mcpY],
        [mcpX + dx * 0.4, mcpY - length * 0.38],
        [mcpX + dx * 0.9, mcpY - length * 0.48],
        [mcpX + dx * 1.15, mcpY - length * 0.25],
      ];
    }
    if (state === 'pinch') {
      return [
        [mcpX, mcpY],
        [mcpX + dx * 0.2, mcpY - length * 0.34],
        [70, 56],
        [63, 62],
      ];
    }
    // curled down into palm
    return [
      [mcpX, mcpY],
      [mcpX + dx * 0.15, mcpY - 8],
      [mcpX + dx * 0.1, mcpY + 4],
      [mcpX, mcpY + 11],
    ];
  };

  const thumbPoints: [number, number][] =
    thumb === 'up'
      ? [[60, 96], [46, 86], [35, 74], [28, 62]]
      : thumb === 'bent'
      ? [[60, 96], [48, 86], [44, 72], [52, 62]]
      : thumb === 'pinch'
      ? [[60, 96], [52, 82], [55, 70], [63, 62]]
      : [[60, 96], [56, 88], [67, 83], [77, 84]];

  const fingersData: { state: FingerState; pts: [number, number][] }[] = [
    { state: thumb, pts: thumbPoints },
    { state: index, pts: computeFingerPoints(66, 70, -7, 46, index) },
    { state: middle, pts: computeFingerPoints(77, 67, -1, 51, middle) },
    { state: ring, pts: computeFingerPoints(88, 69, 6, 46, ring) },
    { state: pinky, pts: computeFingerPoints(98, 74, 13, 38, pinky) },
  ];

  const hasPinch = pose.fingers.includes('pinch');

  return (
    <div
      className={`rounded-2xl bg-slate-950 border border-slate-800 ${
        compact ? 'p-3' : 'p-4'
      } flex flex-col sm:flex-row items-center gap-4`}
    >
      {/* Clear Hand Posture SVG Diagram */}
      <div className="relative shrink-0 rounded-xl bg-slate-900/90 border border-slate-800 p-1.5">
        <svg
          viewBox="0 0 160 130"
          className={compact ? 'w-32 h-24' : 'w-44 h-32'}
          role="img"
          aria-label={`Hand posture diagram for ${sign.name}: ${pose.shapeLabel}, ${pose.motionLabel}`}
        >
          {/* Supporting Second Hand Ghost Outline (for Two-Hand Signs) */}
          {pose.twoHands && (
            <g opacity="0.45" stroke="#94a3b8" strokeWidth="2.5" fill="rgba(148,163,184,0.12)">
              <rect x="40" y="96" width="80" height="14" rx="7" />
              <line x1="48" y1="103" x2="112" y2="103" strokeDasharray="3 3" />
            </g>
          )}

          {/* Soft Palm Polygon */}
          <polygon
            points="60,96 66,70 77,67 88,69 98,74 96,104 80,112 64,106"
            fill="rgba(34, 211, 238, 0.14)"
            stroke="#0ea5e9"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Wrist-to-Knuckle Structural Bones */}
          <g stroke="#334155" strokeWidth="1.8" strokeLinecap="round">
            <line x1={wrist.x} y1={wrist.y} x2={60} y2={96} />
            <line x1={wrist.x} y1={wrist.y} x2={66} y2={70} />
            <line x1={wrist.x} y1={wrist.y} x2={77} y2={67} />
            <line x1={wrist.x} y1={wrist.y} x2={88} y2={69} />
            <line x1={wrist.x} y1={wrist.y} x2={98} y2={74} />
          </g>

          {/* Fingers (Thick silhouette + Joint dots) */}
          {fingersData.map((f, fIdx) => {
            const active = f.state !== 'down';
            const strokeColor =
              f.state === 'pinch' ? '#10b981' : active ? '#22d3ee' : '#475569';
            const pathD = f.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
            return (
              <g key={fIdx}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={active ? 'rgba(34,211,238,0.28)' : 'rgba(71,85,105,0.25)'}
                  strokeWidth={active ? 9 : 7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {f.pts.map((pt, jIdx) => (
                  <circle
                    key={jIdx}
                    cx={pt[0]}
                    cy={pt[1]}
                    r={jIdx === 3 && active ? 3.2 : 2.1}
                    fill={jIdx === 3 && active ? '#ffffff' : strokeColor}
                    stroke={strokeColor}
                    strokeWidth="1"
                  />
                ))}
              </g>
            );
          })}

          {/* Pinch Target Ring */}
          {hasPinch && (
            <circle cx={63} cy={62} r={7} fill="none" stroke="#10b981" strokeWidth="1.8" strokeDasharray="3 2" />
          )}

          {/* Wrist Anchor Node */}
          <circle cx={wrist.x} cy={wrist.y} r="4" fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />

          {/* Directional Motion Arrows */}
          {pose.motion === 'up' && (
            <g stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <line x1="130" y1="88" x2="130" y2="34" />
              <polyline points="123,43 130,34 137,43" />
            </g>
          )}
          {pose.motion === 'down' && (
            <g stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <line x1="130" y1="34" x2="130" y2="88" />
              <polyline points="123,79 130,88 137,79" />
            </g>
          )}
          {pose.motion === 'circle' && (
            <g stroke="#facc15" strokeWidth="2.2" fill="none" strokeLinecap="round">
              <path d="M 118 52 A 14 14 0 1 1 118 76" />
              <polyline points="114,47 120,52 113,56" />
            </g>
          )}
          {pose.motion === 'wave' && (
            <g stroke="#facc15" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 114 48 Q 124 38 134 48 T 148 48" />
              <polyline points="142,42 148,48 142,54" />
            </g>
          )}
          {pose.motion === 'forward' && (
            <g stroke="#facc15" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <line x1="112" y1="54" x2="146" y2="38" />
              <polyline points="136,36 146,38 141,47" />
            </g>
          )}
          {pose.motion === 'toward' && (
            <g stroke="#facc15" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <line x1="146" y1="38" x2="112" y2="54" />
              <polyline points="118,45 112,54 122,56" />
            </g>
          )}
          {pose.motion === 'tap' && (
            <g stroke="#facc15" strokeWidth="2" fill="none">
              <circle cx="128" cy="52" r="6" />
              <circle cx="128" cy="52" r="12" strokeDasharray="3 3" />
            </g>
          )}
          {pose.motion === 'twist' && (
            <g stroke="#facc15" strokeWidth="2.2" fill="none" strokeLinecap="round">
              <path d="M 118 46 Q 130 34 142 46" />
              <polyline points="136,47 142,46 141,40" />
              <polyline points="124,47 118,46 119,40" />
            </g>
          )}

          {/* Subtle Anchor Tag inside SVG */}
          <text x={palmCenter.x} y={126} textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="700">
            {pose.anchor.toUpperCase()}
          </text>
        </svg>
      </div>

      {/* Clear Step-by-Step Guide Badges */}
      <div className="flex-1 w-full space-y-2 text-left">
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-[11px]">
          <span className="text-cyan-400 font-extrabold uppercase tracking-wider">Sign Identified</span>
          <span className="text-white font-black text-right">{sign.name}</span>
        </div>
        <div className="grid grid-cols-1 gap-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 font-bold">1. Hand Shape</span>
            <span className="text-cyan-300 font-extrabold text-right">{pose.shapeLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 font-bold">2. Position</span>
            <span className="text-emerald-300 font-extrabold text-right">{pose.anchor}</span>
          </div>
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-400 font-bold">3. Action</span>
            <span className="text-amber-300 font-extrabold text-right">{pose.motionLabel}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
