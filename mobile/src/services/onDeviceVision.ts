import jpeg from 'jpeg-js';
import { MOBILE_ISL_SIGNS } from '../data/islSigns';
import { ISLSignItem, PredictionResponse } from '../types';

type FingerState = 'up' | 'bent' | 'down' | 'pinch';

interface PoseProfile {
  fingers: [FingerState, FingerState, FingerState, FingerState, FingerState];
  shape: string;
  twoHands: boolean;
  motion: string;
  orientation: 'up' | 'down' | 'side';
}

const deriveProfile = (sign: ISLSignItem): PoseProfile => {
  const name = sign.name.toLowerCase();
  const hint = `${sign.gestureHint} ${sign.description}`.toLowerCase();

  const twoHands = [
    'both palm',
    'both hand',
    'both fist',
    'clap',
    'palm onto',
    'other palm',
    'together',
    'namaste',
    'hands face',
    'roof',
  ].some((k) => hint.includes(k));

  let motion = 'steady';
  if (hint.includes('circle') || hint.includes('rub')) motion = 'circle';
  else if (hint.includes('wave') || hint.includes('shake') || hint.includes('wiggle')) motion = 'wave';
  else if (hint.includes('tap') || hint.includes('touch')) motion = 'tap';
  else if (hint.includes('raise') || hint.includes('upward') || hint.includes(' up')) motion = 'up';
  else if (hint.includes('lower') || hint.includes('downward') || hint.includes(' down')) motion = 'down';

  let orientation: 'up' | 'down' | 'side' = 'up';
  if (hint.includes('point down') || hint.includes('downward') || hint.includes('palm down')) orientation = 'down';
  else if (hint.includes('sideways') || hint.includes('point left') || hint.includes('point right')) orientation = 'side';

  let fingers: [FingerState, FingerState, FingerState, FingerState, FingerState] = ['up', 'up', 'up', 'up', 'up'];
  let shape = 'open_palm';

  if (name === '0' || name === 'zero' || name.includes('zero') || hint.includes('round o')) {
    fingers = ['pinch', 'pinch', 'down', 'down', 'down'];
    shape = 'o_pinch';
  } else if (name === '1' || name === 'one' || (name.includes('one') && sign.category === 'Basic')) {
    fingers = ['down', 'up', 'down', 'down', 'down'];
    shape = 'one_index';
  } else if (name === '2' || name === 'two' || (name.includes('two') && sign.category === 'Basic')) {
    fingers = ['down', 'up', 'up', 'down', 'down'];
    shape = 'two_v';
  } else if (name === '3' || name === 'three' || (name.includes('three') && sign.category === 'Basic')) {
    fingers = ['up', 'up', 'up', 'down', 'down'];
    shape = 'three';
  } else if (name === '4' || name === 'four' || (name.includes('four') && sign.category === 'Basic')) {
    fingers = ['down', 'up', 'up', 'up', 'up'];
    shape = 'four';
  } else if (name === '5' || name === 'five' || (name.includes('five') && sign.category === 'Basic')) {
    fingers = ['up', 'up', 'up', 'up', 'up'];
    shape = 'open_palm';
  } else if (hint.includes('thumb') && hint.includes('up')) {
    fingers = ['up', 'down', 'down', 'down', 'down'];
    shape = 'thumbs_up';
  } else if (hint.includes('thumb') && hint.includes('down')) {
    fingers = ['up', 'down', 'down', 'down', 'down'];
    orientation = 'down';
    shape = 'thumbs_down';
  } else if (hint.includes('pinky') || name.includes('phone') || name.includes('call') || name.includes('water') || name.includes('drink')) {
    fingers = ['up', 'down', 'down', 'down', 'up'];
    shape = 'shaka_phone';
  } else if (hint.includes('fist') || hint.includes('closed hand')) {
    fingers = ['down', 'down', 'down', 'down', 'down'];
    shape = 'fist';
  } else if (hint.includes('pinch') || hint.includes('eat') || name.includes('food') || name.includes('rice') || name.includes('salt')) {
    fingers = ['pinch', 'pinch', 'pinch', 'down', 'down'];
    shape = 'pinch';
  } else if (hint.includes('two finger') || hint.includes('peace') || hint.includes('walk') || hint.includes('look') || name.includes('see')) {
    fingers = ['down', 'up', 'up', 'down', 'down'];
    shape = 'two_v';
  } else if (hint.includes('index') || hint.includes('point')) {
    fingers = ['down', 'up', 'down', 'down', 'down'];
    shape = 'one_index';
  } else if (hint.includes('cup') || hint.includes('claw') || hint.includes('c-shape')) {
    fingers = ['up', 'bent', 'bent', 'bent', 'bent'];
    shape = 'cupped';
  }

  return { fingers, shape, twoHands, motion, orientation };
};

const PROFILES = MOBILE_ISL_SIGNS.map((sign) => ({ sign, profile: deriveProfile(sign) }));

const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function matchIsl154OnDeviceFromLandmarks(
  pts: [number, number][],
  category?: string,
  prevPts?: [number, number][] | null,
  twoHandsDetected = false
): PredictionResponse {
  if (!pts || pts.length < 21) {
    return {
      sign: 'NO_HAND_DETECTED',
      confidence: 0,
      timestamp: new Date().toISOString(),
      is_valid: false,
      hand_detected: false,
      inference_mode: 'ON_DEVICE_VISION_154',
      candidates: [],
      landmarks: [],
    };
  }

  const wrist = pts[0];
  const indexMcp = pts[5];
  const middleMcp = pts[9];
  const pinkyMcp = pts[17];
  const palmSize = Math.max(dist(wrist, middleMcp), 1e-4);

  const fingerState = (pipIdx: number, tipIdx: number): FingerState => {
    const dp = dist(wrist, pts[pipIdx]);
    const dt = dist(wrist, pts[tipIdx]);
    if (dt > dp * 1.13 && dt > palmSize * 1.25) return 'up';
    if (dt >= dp * 0.94) return 'bent';
    return 'down';
  };

  let indexS = fingerState(6, 8);
  let middleS = fingerState(10, 12);
  const ringS = fingerState(14, 16);
  const pinkyS = fingerState(18, 20);

  const thumbTip = pts[4];
  const pinchI = dist(thumbTip, pts[8]) / palmSize;
  const pinchM = dist(thumbTip, pts[12]) / palmSize;
  const thumbReach = dist(thumbTip, pinkyMcp) / palmSize;
  const thumbOut = dist(thumbTip, indexMcp) / palmSize;

  let thumbS: FingerState = 'down';
  if (pinchI < 0.42 || pinchM < 0.45) {
    thumbS = 'pinch';
    if (pinchI < 0.42 && indexS !== 'down') indexS = 'pinch';
    if (pinchM < 0.45 && middleS === 'bent') middleS = 'pinch';
  } else if (thumbReach > 1.05 || thumbOut > 0.65) {
    thumbS = 'up';
  }

  const spreadRatio = dist(pts[8], pts[20]) / palmSize;
  const spread = spreadRatio > 0.9 ? 'wide' : spreadRatio < 0.45 ? 'tight' : 'normal';
  const dx = middleMcp[0] - wrist[0];
  const dy = middleMcp[1] - wrist[1];
  const orientation: 'up' | 'down' | 'side' =
    Math.abs(dx) > Math.abs(dy) * 1.3 ? 'side' : dy > 0.04 ? 'down' : 'up';

  let motion = 'steady';
  if (prevPts && prevPts.length >= 21) {
    const mdx = wrist[0] - prevPts[0][0];
    const mdy = wrist[1] - prevPts[0][1];
    if (Math.abs(mdx) > 0.055 && Math.abs(mdx) >= Math.abs(mdy)) motion = 'wave';
    else if (mdy < -0.045) motion = 'up';
    else if (mdy > 0.045) motion = 'down';
    else if (Math.hypot(mdx, mdy) > 0.03) motion = 'circle';
  }

  const obsF: FingerState[] = [thumbS, indexS, middleS, ringS, pinkyS];
  const upCount = [indexS, middleS, ringS, pinkyS].filter((f) => f === 'up').length;

  const cat = (category || '').trim().toLowerCase();
  const pool =
    !cat || cat === 'all' || cat === 'all 154'
      ? PROFILES
      : PROFILES.filter((p) => p.sign.category.toLowerCase() === cat);
  const activePool = pool.length > 0 ? pool : PROFILES;

  const weights = [1.1, 1.5, 1.2, 1.0, 1.3];
  const scored = activePool.map(({ sign, profile }) => {
    let fs = 0;
    for (let i = 0; i < 5; i++) {
      if (obsF[i] === profile.fingers[i]) fs += weights[i];
      else if (obsF[i] === 'bent' || profile.fingers[i] === 'bent') fs += weights[i] * 0.45;
    }
    let score = fs / 6.1;
    if (profile.twoHands === twoHandsDetected) score += 0.14;
    else if (profile.twoHands && !twoHandsDetected) score -= 0.08;
    if (profile.orientation === orientation) score += 0.08;
    if (motion !== 'steady' && profile.motion === motion) score += 0.14;

    if (profile.shape === 'thumbs_up' && thumbS === 'up' && upCount === 0 && orientation !== 'down') {
      score += ['Yes', 'Good'].includes(sign.name) ? 0.22 : 0.12;
    } else if (profile.shape === 'shaka_phone' && thumbS === 'up' && pinkyS === 'up' && indexS === 'down') {
      score += ['Water', 'Phone / Mobile', 'Call Me', 'Drink'].includes(sign.name) ? 0.22 : 0.1;
    } else if (profile.shape === 'pinch' && thumbS === 'pinch') {
      score += ['Food / Eat', 'Rice', 'Tea', 'Hungry'].includes(sign.name) ? 0.2 : 0.1;
    } else if (profile.shape === 'one_index' && upCount === 1 && indexS === 'up') {
      score += sign.name.toLowerCase().includes('one') || ['1', 'Wait', 'I / Me'].includes(sign.name) ? 0.2 : 0.08;
    } else if (profile.shape === 'two_v' && upCount === 2 && indexS === 'up' && middleS === 'up') {
      score += sign.name.toLowerCase().includes('two') || ['2', 'Walk', 'Look / Watch'].includes(sign.name) ? 0.2 : 0.08;
    } else if (profile.shape === 'three' && thumbS === 'up' && indexS === 'up' && middleS === 'up' && ringS === 'down') {
      score += sign.name.toLowerCase().includes('three') || sign.name === '3' ? 0.22 : 0.08;
    } else if (profile.shape === 'four' && thumbS === 'down' && upCount === 4) {
      score += sign.name.toLowerCase().includes('four') || sign.name === '4' ? 0.22 : 0.08;
    } else if (profile.shape === 'open_palm' && thumbS === 'up' && upCount === 4) {
      if (twoHandsDetected && profile.twoHands) {
        score += ['Hello / Namaste', 'Home', 'Hospital', 'Help'].includes(sign.name) ? 0.22 : 0.14;
      } else if (spread === 'wide' && ['Five', '5', 'Stop', 'Father', 'Mother'].includes(sign.name)) {
        score += 0.18;
      }
    } else if (profile.shape === 'fist' && upCount === 0 && thumbS !== 'up') {
      score += ['Sorry', 'Help', 'Zero', '0'].includes(sign.name) ? 0.18 : 0.08;
    }

    const finalScore = Math.min(0.96, Math.max(0.55, 0.56 + score * 0.3));
    return { sign, conf: Math.round(finalScore * 1000) / 1000 };
  });

  scored.sort((a, b) => b.conf - a.conf);
  const top = scored[0];
  const candidates = scored.slice(0, 6).map((s) => ({
    sign: s.sign.name,
    category: s.sign.category,
    confidence: s.conf,
  }));

  const activeFingers = obsF.filter((f) => f !== 'down').length;
  return {
    sign: top.sign.name,
    category: top.sign.category,
    confidence: top.conf,
    timestamp: new Date().toISOString(),
    is_valid: true,
    hand_detected: true,
    inference_mode: 'ON_DEVICE_VISION_154',
    pose_summary: `${twoHandsDetected ? 'Two Hands · ' : ''}${activeFingers} Active Fingers${motion !== 'steady' ? ` · ${motion}` : ''}`,
    candidates,
    landmarks: pts.map((p) => [Math.round(p[0] * 10000) / 10000, Math.round(p[1] * 10000) / 10000]),
  };
}

const FAST_GRID = 48;
const REUSED_MASK = new Uint8Array(FAST_GRID * FAST_GRID);

export function analyzeCameraFrameOnDevice(
  imageBase64: string,
  category?: string,
  prevLandmarks?: [number, number][] | null
): PredictionResponse {
  try {
    if (!imageBase64) {
      return matchIsl154OnDeviceFromLandmarks([], category, prevLandmarks);
    }
    const clean = imageBase64.includes(',') ? imageBase64.split(',', 2)[1] : imageBase64;
    const rawBuf = Buffer.from(clean, 'base64');
    const decoded = jpeg.decode(rawBuf, { useTArray: true, formatAsRGBA: true });
    const { width, height, data } = decoded;
    if (!width || !height || !data) {
      return matchIsl154OnDeviceFromLandmarks([], category, prevLandmarks);
    }

    const gridW = FAST_GRID;
    const gridH = FAST_GRID;
    REUSED_MASK.fill(0);
    let skinCount = 0;
    let leftHalfSkin = 0;
    let rightHalfSkin = 0;
    let minX = gridW;
    let maxX = 0;
    let minY = gridH;
    let maxY = 0;

    for (let gy = 3; gy < gridH - 3; gy++) {
      const sy = ((gy * height) / gridH) | 0;
      const rowOff = sy * width;
      const gRow = gy * gridW;
      for (let gx = 3; gx < gridW - 3; gx++) {
        const sx = ((gx * width) / gridW) | 0;
        const off = (rowOff + sx) << 2;
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];

        // Fast integer YCbCr skin chrominance check (zero float overhead)
        const y = (77 * r + 150 * g + 29 * b) >> 8;
        if (y > 42 && r > b && r > ((g * 243) >> 8)) {
          const cb = 128 + ((-43 * r - 85 * g + 128 * b) >> 8);
          const cr = 128 + ((128 * r - 107 * g - 21 * b) >> 8);
          if (cb >= 75 && cb <= 133 && cr >= 132 && cr <= 179) {
            REUSED_MASK[gRow + gx] = 1;
            skinCount++;
            if (gx < 24) leftHalfSkin++;
            else rightHalfSkin++;
            if (gx < minX) minX = gx;
            if (gx > maxX) maxX = gx;
            if (gy < minY) minY = gy;
            if (gy > maxY) maxY = gy;
          }
        }
      }
    }

    const coverage = skinCount / (gridW * gridH);
    if (coverage < 0.025 || maxX <= minX + 3 || maxY <= minY + 3) {
      return {
        sign: 'NO_HAND_DETECTED',
        confidence: 0,
        timestamp: new Date().toISOString(),
        is_valid: false,
        hand_detected: false,
        inference_mode: 'ON_DEVICE_VISION_154',
        candidates: [],
        landmarks: [],
        message: 'No hand detected — hold your hand clearly in front of the camera.',
      };
    }

    const bw = Math.max(maxX - minX, 1);
    const bh = Math.max(maxY - minY, 1);
    const twoHandsDetected =
      bw / gridW > 0.56 && leftHalfSkin > skinCount * 0.25 && rightHalfSkin > skinCount * 0.25;

    const topBandY = minY + Math.floor(bh * 0.42);
    const zoneActive = [0, 0, 0, 0, 0];
    for (let z = 0; z < 5; z++) {
      const zx0 = minX + Math.floor((z / 5) * bw);
      const zx1 = minX + Math.floor(((z + 1) / 5) * bw);
      let hits = 0;
      let total = 0;
      for (let gy = minY; gy <= topBandY; gy++) {
        const gRow = gy * gridW;
        for (let gx = zx0; gx <= zx1; gx++) {
          total++;
          if (REUSED_MASK[gRow + gx]) hits++;
        }
      }
      zoneActive[z] = total > 0 && hits / total > 0.22 ? 1 : 0;
    }

    const nx0 = minX / gridW;
    const nx1 = maxX / gridW;
    const ny0 = minY / gridH;
    const ny1 = maxY / gridH;
    const cx = (nx0 + nx1) * 0.5;
    const wy = ny1 - (ny1 - ny0) * 0.1;

    const mkFinger = (mx: number, active: number): [number, number][] => {
      const tipY = active ? ny0 + (ny1 - ny0) * 0.08 : ny0 + (ny1 - ny0) * 0.62;
      const pipY = ny0 + (ny1 - ny0) * 0.48;
      return [
        [mx, ny0 + (ny1 - ny0) * 0.56],
        [mx, pipY],
        [mx, (pipY + tipY) * 0.5],
        [mx, tipY],
      ];
    };

    const bwNorm = bw / gridW;
    const thumb: [number, number][] = zoneActive[0]
      ? [
          [cx - bwNorm * 0.35, wy - 0.05],
          [cx - bwNorm * 0.45, wy - 0.14],
          [cx - bwNorm * 0.5, wy - 0.2],
          [nx0, ny0 + (ny1 - ny0) * 0.35],
        ]
      : [
          [cx - bwNorm * 0.2, wy - 0.05],
          [cx - bwNorm * 0.15, wy - 0.1],
          [cx, wy - 0.14],
          [cx + 0.02, wy - 0.16],
        ];

    const pts: [number, number][] = [
      [cx, wy],
      ...thumb,
      ...mkFinger(nx0 + (nx1 - nx0) * 0.28, zoneActive[1]),
      ...mkFinger(nx0 + (nx1 - nx0) * 0.45, zoneActive[2]),
      ...mkFinger(nx0 + (nx1 - nx0) * 0.62, zoneActive[3]),
      ...mkFinger(nx0 + (nx1 - nx0) * 0.8, zoneActive[4]),
    ];

    return matchIsl154OnDeviceFromLandmarks(pts, category, prevLandmarks, twoHandsDetected);
  } catch {
    return {
      sign: 'NO_HAND_DETECTED',
      confidence: 0,
      timestamp: new Date().toISOString(),
      is_valid: false,
      hand_detected: false,
      inference_mode: 'ON_DEVICE_VISION_154',
      candidates: [],
      landmarks: [],
      message: 'Could not decode camera frame; try steady lighting.',
    };
  }
}
