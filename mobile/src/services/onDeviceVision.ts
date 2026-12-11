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
      score += ['Yes', 'Good'].includes(sign.name) ? 0.24 : 0.12;
    } else if (profile.shape === 'shaka_phone' && thumbS === 'up' && pinkyS === 'up' && indexS === 'down') {
      score += ['Water', 'Phone / Mobile', 'Call Me', 'Drink'].includes(sign.name) ? 0.24 : 0.1;
    } else if (profile.shape === 'pinch' && thumbS === 'pinch') {
      score += ['Food / Eat', 'Rice', 'Tea', 'Hungry'].includes(sign.name) ? 0.22 : 0.1;
    } else if (profile.shape === 'one_index' && upCount === 1 && indexS === 'up') {
      score += sign.name.toLowerCase().includes('one') || ['1', 'Wait', 'I / Me'].includes(sign.name) ? 0.22 : 0.08;
    } else if (profile.shape === 'two_v' && upCount === 2 && indexS === 'up' && middleS === 'up') {
      score += sign.name.toLowerCase().includes('two') || ['2', 'Walk', 'Look / Watch'].includes(sign.name) ? 0.22 : 0.08;
    } else if (profile.shape === 'three' && thumbS === 'up' && indexS === 'up' && middleS === 'up' && ringS === 'down') {
      score += sign.name.toLowerCase().includes('three') || sign.name === '3' ? 0.24 : 0.08;
    } else if (profile.shape === 'four' && thumbS === 'down' && upCount === 4) {
      score += sign.name.toLowerCase().includes('four') || sign.name === '4' ? 0.24 : 0.08;
    } else if (profile.shape === 'open_palm' && thumbS === 'up' && upCount === 4) {
      if (twoHandsDetected && profile.twoHands) {
        score += ['Hello / Namaste', 'Home', 'Hospital', 'Help'].includes(sign.name) ? 0.24 : 0.14;
      } else if (spread === 'wide' && ['Five', '5', 'Stop', 'Father', 'Mother'].includes(sign.name)) {
        score += 0.2;
      }
    } else if (profile.shape === 'fist' && upCount === 0 && thumbS !== 'up') {
      score += ['Sorry', 'Help', 'Zero', '0'].includes(sign.name) ? 0.2 : 0.08;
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
const GRID_PIXELS = FAST_GRID * FAST_GRID;
const REUSED_RAW_MASK = new Uint8Array(GRID_PIXELS);
const REUSED_MASK = new Uint8Array(GRID_PIXELS);

// Background calibration RGB (48x48x3) learned from empty room frames when camera opens
let hasBackgroundBaseline = false;
const BG_RGB = new Uint8Array(GRID_PIXELS * 3);

export function resetBackgroundBaseline(): void {
  hasBackgroundBaseline = false;
  BG_RGB.fill(0);
}

const noHandResult = (message: string): PredictionResponse => ({
  sign: 'NO_HAND_DETECTED',
  confidence: 0,
  timestamp: new Date().toISOString(),
  is_valid: false,
  hand_detected: false,
  inference_mode: 'ON_DEVICE_VISION_154',
  candidates: [],
  landmarks: [],
  message,
});

export function analyzeCameraFrameOnDevice(
  imageBase64: string,
  category?: string,
  prevLandmarks?: [number, number][] | null,
  options?: { calibrateBackgroundOnly?: boolean; skipBackgroundModel?: boolean }
): PredictionResponse {
  try {
    if (!imageBase64) {
      return noHandResult('Show your hand inside the green box.');
    }
    const clean = imageBase64.includes(',') ? imageBase64.split(',', 2)[1] : imageBase64;
    const rawBuf = Buffer.from(clean, 'base64');
    const decoded = jpeg.decode(rawBuf, { useTArray: true, formatAsRGBA: true });
    const { width, height, data } = decoded;
    if (!width || !height || !data) {
      return noHandResult('Show your hand inside the green box.');
    }

    const gridW = FAST_GRID;
    const gridH = FAST_GRID;

    // Step 1: Calibrate empty background on initial camera open if requested
    if (options?.calibrateBackgroundOnly && !options?.skipBackgroundModel) {
      for (let gy = 0; gy < gridH; gy++) {
        const sy = ((gy * height) / gridH) | 0;
        const rowOff = sy * width;
        const bgRow = gy * gridW;
        for (let gx = 0; gx < gridW; gx++) {
          const sx = ((gx * width) / gridW) | 0;
          const off = (rowOff + sx) << 2;
          const bi = (bgRow + gx) * 3;
          BG_RGB[bi] = data[off];
          BG_RGB[bi + 1] = data[off + 1];
          BG_RGB[bi + 2] = data[off + 2];
        }
      }
      hasBackgroundBaseline = true;
      return noHandResult('Camera calibrated — place your hand inside the green box.');
    }

    // Center Hand Signing ROI: keeps borders, walls & upper face out of hand detection
    const roiX0 = 6;
    const roiX1 = 42;
    const roiY0 = 6;
    const roiY1 = 44;
    const roiArea = (roiX1 - roiX0) * (roiY1 - roiY0);

    REUSED_RAW_MASK.fill(0);
    REUSED_MASK.fill(0);

    let bgDiffChangedPixels = 0;

    for (let gy = roiY0; gy < roiY1; gy++) {
      const sy = ((gy * height) / gridH) | 0;
      const rowOff = sy * width;
      const gRow = gy * gridW;
      for (let gx = roiX0; gx < roiX1; gx++) {
        const sx = ((gx * width) / gridW) | 0;
        const off = (rowOff + sx) << 2;
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];

        const y = (77 * r + 150 * g + 29 * b) >> 8;
        const cb = 128 + ((-43 * r - 85 * g + 128 * b) >> 8);
        const cr = 128 + ((128 * r - 107 * g - 21 * b) >> 8);
        const isSkinColor =
          y > 48 &&
          y < 245 &&
          r > b + 10 &&
          r > ((g * 240) >> 8) &&
          cb >= 77 &&
          cb <= 129 &&
          cr >= 134 &&
          cr <= 176;

        let isForeground = isSkinColor;
        if (hasBackgroundBaseline && !options?.skipBackgroundModel) {
          const bi = (gRow + gx) * 3;
          const diff =
            Math.abs(r - BG_RGB[bi]) + Math.abs(g - BG_RGB[bi + 1]) + Math.abs(b - BG_RGB[bi + 2]);
          if (diff > 45) bgDiffChangedPixels++;
          // Require foreground change from room background OR clear skin tone against contrasting edge
          isForeground = isSkinColor && diff > 40;
        }

        if (isForeground) {
          REUSED_RAW_MASK[gRow + gx] = 1;
        }
      }
    }

    // Check top & side outer frame ring (outside ROI): reject uniform warm wall/blanket covering screen
    let borderSkin = 0;
    let borderSamples = 0;
    for (let gy = 1; gy < 5; gy++) {
      const sy = ((gy * height) / gridH) | 0;
      for (let gx = 4; gx < gridW - 4; gx += 2) {
        const sx = ((gx * width) / gridW) | 0;
        const off = (sy * width + sx) << 2;
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        const y = (77 * r + 150 * g + 29 * b) >> 8;
        const cb = 128 + ((-43 * r - 85 * g + 128 * b) >> 8);
        const cr = 128 + ((128 * r - 107 * g - 21 * b) >> 8);
        borderSamples++;
        if (y > 48 && r > b + 10 && cb >= 77 && cb <= 129 && cr >= 134 && cr <= 176) {
          borderSkin++;
        }
      }
    }

    // Step 2: 3x3 morphological majority filter removes isolated specks & room grain
    let skinCount = 0;
    let leftHalfSkin = 0;
    let rightHalfSkin = 0;
    let minX = gridW;
    let maxX = 0;
    let minY = gridH;
    let maxY = 0;

    for (let gy = roiY0 + 1; gy < roiY1 - 1; gy++) {
      const gRow = gy * gridW;
      for (let gx = roiX0 + 1; gx < roiX1 - 1; gx++) {
        if (!REUSED_RAW_MASK[gRow + gx]) continue;
        let neighbors = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const nRow = (gy + dy) * gridW;
          for (let dx = -1; dx <= 1; dx++) {
            neighbors += REUSED_RAW_MASK[nRow + gx + dx];
          }
        }
        if (neighbors >= 5) {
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

    const coverage = skinCount / roiArea;
    const bw = Math.max(maxX - minX, 1);
    const bh = Math.max(maxY - minY, 1);
    const bboxArea = bw * bh;
    const solidity = bboxArea > 0 ? skinCount / bboxArea : 0;

    // Anti-wall / no-hand rejection guards:
    // 1. Need enough solid foreground hand pixels (>= 5.5% of signing box, min 65 grid pixels)
    // 2. Reject full-screen warm walls filling both top border AND >78% of box
    // 3. Reject tiny noise blobs or overly sparse scatter (solidity < 0.22)
    // 4. Reject flat uniform walls if baseline exists and nothing moved into scene
    const topWallCover = borderSamples > 0 && borderSkin / borderSamples > 0.72 && coverage > 0.65;
    if (
      skinCount < 65 ||
      coverage < 0.055 ||
      coverage > 0.82 ||
      topWallCover ||
      solidity < 0.22 ||
      bw < 5 ||
      bh < 6 ||
      (hasBackgroundBaseline && !options?.skipBackgroundModel && bgDiffChangedPixels < 50)
    ) {
      return noHandResult('No hand detected — place your hand inside the green box.');
    }

    const twoHandsDetected =
      bw > 22 && leftHalfSkin > skinCount * 0.28 && rightHalfSkin > skinCount * 0.28;

    // Step 3: True interior palm center & radial finger-peak detection
    // Find row with densest interior core (wrist/palm center)
    let bestRowY = Math.floor(minY + bh * 0.68);
    let bestRowWidth = 0;
    const palmScanStart = minY + Math.floor(bh * 0.45);
    const palmScanEnd = Math.min(maxY, minY + Math.floor(bh * 0.88));
    for (let gy = palmScanStart; gy <= palmScanEnd; gy++) {
      const gRow = gy * gridW;
      let rowHits = 0;
      for (let gx = minX; gx <= maxX; gx++) {
        rowHits += REUSED_MASK[gRow + gx];
      }
      if (rowHits > bestRowWidth) {
        bestRowWidth = rowHits;
        bestRowY = gy;
      }
    }

    let palmXSum = 0;
    let palmXCount = 0;
    for (let gx = minX; gx <= maxX; gx++) {
      if (REUSED_MASK[bestRowY * gridW + gx]) {
        palmXSum += gx;
        palmXCount++;
      }
    }
    const palmGx = palmXCount > 0 ? palmXSum / palmXCount : (minX + maxX) * 0.5;
    const palmGy = bestRowY;
    const approxPalmRadius = Math.max(bestRowWidth * 0.55, bh * 0.22, 3.0);

    // Sample radial rays from palm center across upper hemisphere (-165 deg to -15 deg)
    const numRays = 25;
    const rayReach = new Float32Array(numRays);
    for (let i = 0; i < numRays; i++) {
      const angle = ((-165 + (i * 150) / (numRays - 1)) * Math.PI) / 180;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      let maxD = 0;
      for (let r = 1; r <= Math.ceil(Math.max(bw, bh) * 1.1); r++) {
        const px = Math.round(palmGx + cosA * r);
        const py = Math.round(palmGy + sinA * r);
        if (px < roiX0 || px >= roiX1 || py < roiY0 || py >= roiY1) break;
        if (REUSED_MASK[py * gridW + px]) {
          maxD = r;
        }
      }
      rayReach[i] = maxD;
    }

    // Count distinct raised finger peaks sticking noticeably past palm radius
    const fingerThreshold = approxPalmRadius * 1.42;
    const peaks: number[] = [];
    let inPeak = false;
    let peakIdx = 0;
    let peakVal = 0;
    for (let i = 0; i < numRays; i++) {
      if (rayReach[i] >= fingerThreshold) {
        if (!inPeak) {
          inPeak = true;
          peakIdx = i;
          peakVal = rayReach[i];
        } else if (rayReach[i] > peakVal) {
          peakVal = rayReach[i];
          peakIdx = i;
        }
      } else if (inPeak) {
        peaks.push(peakIdx);
        inPeak = false;
      }
    }
    if (inPeak) peaks.push(peakIdx);

    // Map detected peaks into canonical 5-finger zone states [thumb, index, middle, ring, pinky]
    const active = [0, 0, 0, 0, 0];
    if (peaks.length >= 5) {
      active.fill(1);
    } else if (peaks.length === 4) {
      active[1] = 1;
      active[2] = 1;
      active[3] = 1;
      active[4] = 1;
    } else if (peaks.length === 3) {
      active[0] = 1;
      active[1] = 1;
      active[2] = 1;
    } else if (peaks.length === 2) {
      const span = Math.abs(peaks[1] - peaks[0]);
      if (span >= 12) {
        // Wide Thumb + Pinky spread (Water / Phone)
        active[0] = 1;
        active[4] = 1;
      } else {
        // Adjacent V-Sign (Number 2 / Walk)
        active[1] = 1;
        active[2] = 1;
      }
    } else if (peaks.length === 1) {
      if (peaks[0] <= 5) {
        // Far-left thumb extension (Yes / Thumbs-Up)
        active[0] = 1;
      } else {
        // Index point (Number 1 / Wait)
        active[1] = 1;
      }
    }
    // peaks.length === 0 => Closed Fist (0 fingers extended)

    const nx0 = minX / gridW;
    const nx1 = maxX / gridW;
    const ny0 = minY / gridH;
    const ny1 = maxY / gridH;
    const cx = palmGx / gridW;
    const wy = Math.min(0.92, ny1 - (ny1 - ny0) * 0.08);

    const mkFinger = (mx: number, isUp: number): [number, number][] => {
      const tipY = isUp ? ny0 + (ny1 - ny0) * 0.08 : ny0 + (ny1 - ny0) * 0.62;
      const pipY = ny0 + (ny1 - ny0) * 0.48;
      return [
        [mx, ny0 + (ny1 - ny0) * 0.56],
        [mx, pipY],
        [mx, (pipY + tipY) * 0.5],
        [mx, tipY],
      ];
    };

    const bwNorm = bw / gridW;
    const thumb: [number, number][] = active[0]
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
      ...mkFinger(nx0 + (nx1 - nx0) * 0.28, active[1]),
      ...mkFinger(nx0 + (nx1 - nx0) * 0.45, active[2]),
      ...mkFinger(nx0 + (nx1 - nx0) * 0.62, active[3]),
      ...mkFinger(nx0 + (nx1 - nx0) * 0.8, active[4]),
    ];

    return matchIsl154OnDeviceFromLandmarks(pts, category, prevLandmarks, twoHandsDetected);
  } catch {
    return noHandResult('Could not decode camera frame; keep lighting steady.');
  }
}
