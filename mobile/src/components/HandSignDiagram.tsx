import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { ISLSignItem } from '../types';
import { colors, borderRadius, spacing } from '../theme';

type FingerState = 'up' | 'bent' | 'down' | 'pinch';
type MotionType = 'none' | 'up' | 'down' | 'wave' | 'circle' | 'tap' | 'forward' | 'toward' | 'twist';

interface HandPoseSpec {
  fingers: [FingerState, FingerState, FingerState, FingerState, FingerState];
  spread: 'tight' | 'normal' | 'wide';
  motion: MotionType;
  motionLabel: string;
  anchor: string;
  twoHands?: boolean;
  shapeLabel: string;
}

const derivePoseFromSign = (sign: ISLSignItem): HandPoseSpec => {
  const n = sign.name.toLowerCase();
  const hint = `${sign.gestureHint} ${sign.description}`.toLowerCase();

  let anchor = 'In Front of Chest';
  if (hint.includes('chin') || hint.includes('mouth') || hint.includes('lip')) anchor = 'Near Chin / Mouth';
  else if (hint.includes('forehead') || hint.includes('temple') || hint.includes('head')) anchor = 'Forehead / Temple';
  else if (hint.includes('ear')) anchor = 'Near Ear';
  else if (hint.includes('cheek')) anchor = 'Near Cheek';
  else if (hint.includes('chest') || hint.includes('heart')) anchor = 'Chest Level';
  else if (hint.includes('wrist')) anchor = 'At Wrist';
  else if (hint.includes('palm') && hint.includes('both')) anchor = 'Both Hands Together';

  const twoHands =
    hint.includes('both palm') ||
    hint.includes('both hand') ||
    hint.includes('both fist') ||
    hint.includes('clap') ||
    hint.includes('palm onto') ||
    hint.includes('other palm') ||
    hint.includes('together');

  let motion: MotionType = 'none';
  let motionLabel = 'Hold Steady';
  if (hint.includes('circle') || hint.includes('rub')) {
    motion = 'circle';
    motionLabel = 'Circular Motion';
  } else if (hint.includes('wave') || hint.includes('shake') || hint.includes('wiggle')) {
    motion = 'wave';
    motionLabel = 'Wave Side-to-Side';
  } else if (hint.includes('tap') || hint.includes('touch') || hint.includes('pinch')) {
    motion = 'tap';
    motionLabel = 'Tap Gently';
  } else if (hint.includes('forward') || hint.includes('outward') || hint.includes('point away')) {
    motion = 'forward';
    motionLabel = 'Move Forward';
  } else if (hint.includes('toward') || hint.includes('to chest') || hint.includes('to mouth')) {
    motion = 'toward';
    motionLabel = 'Move Toward Body';
  } else if (hint.includes('raise') || hint.includes('upward') || hint.includes('up')) {
    motion = 'up';
    motionLabel = 'Move Upward';
  } else if (hint.includes('lower') || hint.includes('down')) {
    motion = 'down';
    motionLabel = 'Move Downward';
  } else if (hint.includes('twist') || hint.includes('rotate') || hint.includes('turn')) {
    motion = 'twist';
    motionLabel = 'Rotate Wrist';
  }

  // Exact number & high-clarity gesture postures
  if (n.includes('zero') || n === '0') {
    return {
      fingers: ['pinch', 'pinch', 'bent', 'bent', 'bent'],
      spread: 'tight',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: 'Round O Shape',
    };
  }
  if (n.includes('one') || n === '1' || n.includes('point')) {
    return {
      fingers: ['down', 'up', 'down', 'down', 'down'],
      spread: 'normal',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: '1 Index Finger Up',
    };
  }
  if (n.includes('two') || n === '2' || n.includes('peace')) {
    return {
      fingers: ['down', 'up', 'up', 'down', 'down'],
      spread: 'wide',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: '2 Fingers V-Shape',
    };
  }
  if (n.includes('three') || n === '3') {
    return {
      fingers: ['up', 'up', 'up', 'down', 'down'],
      spread: 'wide',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: '3 Fingers Open',
    };
  }
  if (n.includes('four') || n === '4') {
    return {
      fingers: ['down', 'up', 'up', 'up', 'up'],
      spread: 'wide',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: '4 Fingers Up',
    };
  }
  if (n.includes('five') || n === '5' || hint.includes('open palm') || hint.includes('flat hand')) {
    return {
      fingers: ['up', 'up', 'up', 'up', 'up'],
      spread: 'wide',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: 'Open Flat Palm (5 Fingers)',
    };
  }
  if (hint.includes('thumb') && hint.includes('up')) {
    return {
      fingers: ['up', 'down', 'down', 'down', 'down'],
      spread: 'normal',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: 'Thumbs-Up Fist',
    };
  }
  if (hint.includes('fist') || hint.includes('closed hand')) {
    return {
      fingers: ['bent', 'down', 'down', 'down', 'down'],
      spread: 'tight',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: 'Closed Fist',
    };
  }
  if (hint.includes('pinch') || hint.includes('eat') || hint.includes('food') || hint.includes('rice')) {
    return {
      fingers: ['pinch', 'pinch', 'pinch', 'down', 'down'],
      spread: 'tight',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: 'Fingertips Pinched',
    };
  }
  if (hint.includes('call') || hint.includes('phone') || hint.includes('drink') || hint.includes('water')) {
    return {
      fingers: ['up', 'down', 'down', 'down', 'up'],
      spread: 'wide',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: 'Thumb & Pinky Extended',
    };
  }
  if (hint.includes('index') || hint.includes('point')) {
    return {
      fingers: ['down', 'up', 'down', 'down', 'down'],
      spread: 'normal',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: 'Index Finger Point',
    };
  }
  if (hint.includes('two finger') || hint.includes('v ')) {
    return {
      fingers: ['down', 'up', 'up', 'down', 'down'],
      spread: 'normal',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: 'Two Fingers Extended',
    };
  }
  if (hint.includes('cup') || hint.includes('claw') || hint.includes('c-shape')) {
    return {
      fingers: ['bent', 'bent', 'bent', 'bent', 'bent'],
      spread: 'normal',
      motion,
      motionLabel,
      anchor,
      twoHands,
      shapeLabel: 'Curved Cupped Hand',
    };
  }

  return {
    fingers: ['up', 'up', 'up', 'up', 'up'],
    spread: 'normal',
    motion,
    motionLabel,
    anchor,
    twoHands,
    shapeLabel: 'Flat Open Hand',
  };
};

interface Props {
  sign: ISLSignItem;
  compact?: boolean;
}

export const HandSignDiagram: React.FC<Props> = ({ sign, compact = false }) => {
  const pose = derivePoseFromSign(sign);
  const [thumb, index, middle, ring, pinky] = pose.fingers;
  const spreadMul = pose.spread === 'wide' ? 1.35 : pose.spread === 'tight' ? 0.72 : 1.0;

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
    <View style={[styles.container, compact && styles.containerCompact]}>
      {/* Visual Sign Identification Header */}
      <View style={styles.identityBanner}>
        <Text style={styles.identityPrefix}>SIGN IDENTIFIED</Text>
        <Text style={[styles.identityName, compact && styles.identityNameCompact]} numberOfLines={1}>
          {sign.name}
        </Text>
      </View>

      <View style={[styles.bodyRow, compact && styles.bodyRowCompact]}>
        <View style={styles.svgBox}>
          <Svg
            viewBox="0 0 160 130"
            width={compact ? 110 : 154}
            height={compact ? 88 : 122}
          >
            {pose.twoHands && (
              <G opacity={0.45}>
                <Rect
                  x={40}
                  y={96}
                  width={80}
                  height={14}
                  rx={7}
                  stroke="#94a3b8"
                  strokeWidth={2.5}
                  fill="rgba(148,163,184,0.12)"
                />
                <Line
                  x1={48}
                  y1={103}
                  x2={112}
                  y2={103}
                  stroke="#94a3b8"
                  strokeWidth={2}
                  strokeDasharray="3 3"
                />
              </G>
            )}

            <Polygon
              points="60,96 66,70 77,67 88,69 98,74 96,104 80,112 64,106"
              fill="rgba(34, 211, 238, 0.14)"
              stroke="#0ea5e9"
              strokeWidth={1.8}
              strokeLinejoin="round"
            />

            <G stroke="#334155" strokeWidth={1.8} strokeLinecap="round">
              <Line x1={wrist.x} y1={wrist.y} x2={60} y2={96} />
              <Line x1={wrist.x} y1={wrist.y} x2={66} y2={70} />
              <Line x1={wrist.x} y1={wrist.y} x2={77} y2={67} />
              <Line x1={wrist.x} y1={wrist.y} x2={88} y2={69} />
              <Line x1={wrist.x} y1={wrist.y} x2={98} y2={74} />
            </G>

            {fingersData.map((f, fIdx) => {
              const active = f.state !== 'down';
              const strokeColor =
                f.state === 'pinch' ? '#10b981' : active ? '#22d3ee' : '#475569';
              const pathD = f.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
              return (
                <G key={fIdx}>
                  <Path
                    d={pathD}
                    fill="none"
                    stroke={active ? 'rgba(34,211,238,0.28)' : 'rgba(71,85,105,0.25)'}
                    strokeWidth={active ? 9 : 7}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Path
                    d={pathD}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {f.pts.map((pt, jIdx) => (
                    <Circle
                      key={jIdx}
                      cx={pt[0]}
                      cy={pt[1]}
                      r={jIdx === 3 && active ? 3.2 : 2.1}
                      fill={jIdx === 3 && active ? '#ffffff' : strokeColor}
                      stroke={strokeColor}
                      strokeWidth={1}
                    />
                  ))}
                </G>
              );
            })}

            {hasPinch && (
              <Circle
                cx={63}
                cy={62}
                r={7}
                fill="none"
                stroke="#10b981"
                strokeWidth={1.8}
                strokeDasharray="3 2"
              />
            )}

            <Circle cx={wrist.x} cy={wrist.y} r={4} fill="#10b981" stroke="#ffffff" strokeWidth={1.5} />

            {pose.motion === 'up' && (
              <G stroke="#facc15" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
                <Line x1={130} y1={88} x2={130} y2={34} />
                <Polyline points="123,43 130,34 137,43" />
              </G>
            )}
            {pose.motion === 'down' && (
              <G stroke="#facc15" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
                <Line x1={130} y1={34} x2={130} y2={88} />
                <Polyline points="123,79 130,88 137,79" />
              </G>
            )}
            {pose.motion === 'circle' && (
              <G stroke="#facc15" strokeWidth={2.2} fill="none" strokeLinecap="round">
                <Path d="M 118 52 A 14 14 0 1 1 118 76" />
                <Polyline points="114,47 120,52 113,56" />
              </G>
            )}
            {pose.motion === 'wave' && (
              <G stroke="#facc15" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round">
                <Path d="M 114 48 Q 124 38 134 48 T 148 48" />
                <Polyline points="142,42 148,48 142,54" />
              </G>
            )}
            {pose.motion === 'forward' && (
              <G stroke="#facc15" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round">
                <Line x1={112} y1={54} x2={146} y2={38} />
                <Polyline points="136,36 146,38 141,47" />
              </G>
            )}
            {pose.motion === 'toward' && (
              <G stroke="#facc15" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round">
                <Line x1={146} y1={38} x2={112} y2={54} />
                <Polyline points="118,45 112,54 122,56" />
              </G>
            )}
            {pose.motion === 'tap' && (
              <G stroke="#facc15" strokeWidth={2} fill="none">
                <Circle cx={128} cy={52} r={6} />
                <Circle cx={128} cy={52} r={12} strokeDasharray="3 3" />
              </G>
            )}
            {pose.motion === 'twist' && (
              <G stroke="#facc15" strokeWidth={2.2} fill="none" strokeLinecap="round">
                <Path d="M 118 46 Q 130 34 142 46" />
                <Polyline points="136,47 142,46 141,40" />
                <Polyline points="124,47 118,46 119,40" />
              </G>
            )}

            <SvgText
              x={palmCenter.x}
              y={126}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize={8.5}
              fontWeight="bold"
            >
              {pose.anchor.toUpperCase()}
            </SvgText>
          </Svg>
        </View>

        <View style={styles.stepsCol}>
          <View style={styles.stepPill}>
            <Text style={styles.stepLabel}>1. SHAPE</Text>
            <Text style={[styles.stepVal, { color: colors.secondary }]} numberOfLines={1}>
              {pose.shapeLabel}
            </Text>
          </View>
          <View style={styles.stepPill}>
            <Text style={styles.stepLabel}>2. WHERE</Text>
            <Text style={[styles.stepVal, { color: colors.accent }]} numberOfLines={1}>
              {pose.anchor}
            </Text>
          </View>
          <View style={styles.stepPill}>
            <Text style={styles.stepLabel}>3. ACTION</Text>
            <Text style={[styles.stepVal, { color: '#FACC15' }]} numberOfLines={1}>
              {pose.motionLabel}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#020617',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    padding: spacing.md,
    gap: spacing.sm,
  },
  containerCompact: {
    padding: spacing.sm,
  },
  identityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(6, 182, 212, 0.12)',
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.35)',
  },
  identityPrefix: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.7,
  },
  identityName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
    flexShrink: 1,
    marginLeft: spacing.sm,
  },
  identityNameCompact: {
    fontSize: 12,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  bodyRowCompact: {
    gap: spacing.sm,
  },
  svgBox: {
    backgroundColor: '#0F172A',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepsCol: {
    flex: 1,
    gap: 6,
  },
  stepPill: {
    backgroundColor: '#0F172A',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  stepLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  stepVal: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 1,
  },
});
