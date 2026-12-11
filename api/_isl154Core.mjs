import fs from 'fs';
import path from 'path';
import jpeg from 'jpeg-js';

let cachedSigns = null;
function loadSigns154() {
  if (cachedSigns) return cachedSigns;
  const candidates = [
    path.join(process.cwd(), 'backend', 'app', 'data', 'isl_signs_154.json'),
    path.join(process.cwd(), 'web', 'public', 'isl_signs_154.json'),
    path.join(process.cwd(), 'public', 'isl_signs_154.json'),
    path.join(process.cwd(), '..', 'backend', 'app', 'data', 'isl_signs_154.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      cachedSigns = JSON.parse(fs.readFileSync(p, 'utf8'));
      return cachedSigns;
    }
  }
  cachedSigns = [];
  return cachedSigns;
}

function deriveProfile(sign) {
  const name = (sign.name || '').trim().toLowerCase();
  const hint = `${sign.gestureHint || ''} ${sign.description || ''}`.toLowerCase();

  const twoHands = [
    'both palm',
    'both hand',
    'both fist',
    'both index',
    'clap',
    'palm onto',
    'other palm',
    'opposite palm',
    'opposite open palm',
    'opposite flat palm',
    'opposite hand',
    'opposite two',
    'together',
    'namaste',
    'hands face',
    'roof',
  ].some((k) => hint.includes(k));

  let motion = 'steady';
  if (hint.includes('circle') || hint.includes('rub')) motion = 'circle';
  else if (hint.includes('wave') || hint.includes('shake') || hint.includes('wiggle')) motion = 'wave';
  else if (hint.includes('tap') || hint.includes('touch') || hint.includes('nod')) motion = 'tap';
  else if (hint.includes('raise') || hint.includes('upward') || hint.includes('rising')) motion = 'up';
  else if (hint.includes('lower') || hint.includes('downward') || hint.includes('drop')) motion = 'down';

  let orientation = 'up';
  if (hint.includes('point down') || hint.includes('palm down') || hint.includes('palms downward') || hint.includes('pat downward')) {
    orientation = 'down';
  } else if (hint.includes('sideways') || hint.includes('point left') || hint.includes('point right') || hint.includes('point forward')) {
    orientation = 'side';
  }

  let fingers = ['bent', 'bent', 'bent', 'down', 'down'];
  let shape = 'composite';
  let corePriority = 0;

  if (name === 'number 0' || name === '0' || name === 'zero' || hint.includes('closed o')) {
    fingers = ['pinch', 'pinch', 'down', 'down', 'down'];
    shape = 'o_pinch';
    corePriority = 10;
  } else if (name === 'number 1' || name === '1' || name === 'one') {
    fingers = ['down', 'up', 'down', 'down', 'down'];
    shape = 'one_index';
    corePriority = 10;
  } else if (name === 'number 2' || name === '2' || name === 'two') {
    fingers = ['down', 'up', 'up', 'down', 'down'];
    shape = 'two_v';
    corePriority = 10;
  } else if (name === 'number 3' || name === '3' || name === 'three') {
    fingers = ['up', 'up', 'up', 'down', 'down'];
    shape = 'three';
    corePriority = 10;
  } else if (name === 'water') {
    fingers = ['down', 'up', 'up', 'up', 'down'];
    shape = 'three_w';
    corePriority = 10;
  } else if (name === 'number 4' || name === '4' || name === 'four') {
    fingers = ['down', 'up', 'up', 'up', 'up'];
    shape = 'four';
    corePriority = 10;
  } else if (name === 'number 5' || name === '5' || name === 'five') {
    fingers = ['up', 'up', 'up', 'up', 'up'];
    shape = 'open_palm';
    corePriority = 10;
  } else if (name === 'number 6') {
    fingers = ['pinch', 'up', 'up', 'up', 'pinch'];
    shape = 'six_pinky_pinch';
    corePriority = 10;
  } else if (name === 'number 7') {
    fingers = ['pinch', 'up', 'up', 'pinch', 'up'];
    shape = 'seven_ring_pinch';
    corePriority = 10;
  } else if (name === 'number 8') {
    fingers = ['pinch', 'up', 'pinch', 'up', 'up'];
    shape = 'eight_middle_pinch';
    corePriority = 10;
  } else if (name === 'number 9' || name === 'okay') {
    fingers = ['pinch', 'pinch', 'up', 'up', 'up'];
    shape = 'nine_ok_pinch';
    corePriority = 10;
  } else if (name === 'number 10') {
    fingers = ['up', 'down', 'down', 'down', 'down'];
    shape = 'thumbs_up';
    corePriority = 10;
  } else if (name === 'help') {
    fingers = ['up', 'down', 'down', 'down', 'down'];
    shape = 'thumbs_up';
    corePriority = 9;
  } else if (name === 'hello / namaste') {
    fingers = ['up', 'up', 'up', 'up', 'up'];
    shape = 'open_palm';
    motion = 'wave';
    corePriority = 10;
  } else if (name === 'sorry' || name === 'yes' || name === 'milk') {
    fingers = ['down', 'down', 'down', 'down', 'down'];
    shape = 'fist';
    corePriority = name === 'sorry' || name === 'yes' ? 9 : 7;
  } else if (name === 'airport') {
    fingers = ['up', 'up', 'down', 'down', 'up'];
    shape = 'ily_airplane';
    corePriority = 9;
  } else if (name === 'call police' || name === 'phone / mobile' || name === 'call me' || name === 'why' || name === 'now' || name === 'today') {
    fingers = ['up', 'down', 'down', 'down', 'up'];
    shape = 'shaka_y';
    corePriority = name === 'call police' || name === 'now' ? 8 : 6;
  } else if (name === 'stop') {
    fingers = ['up', 'up', 'up', 'up', 'up'];
    shape = 'open_palm';
    corePriority = 8;
  } else if (name === 'good' || name === 'thank you') {
    fingers = ['up', 'up', 'up', 'up', 'up'];
    shape = 'open_palm';
    corePriority = 7;
  } else if (name === 'bad') {
    fingers = ['up', 'up', 'up', 'up', 'up'];
    orientation = 'down';
    shape = 'flat_down';
    corePriority = 8;
  } else if (name === 'no') {
    fingers = ['pinch', 'pinch', 'pinch', 'down', 'down'];
    shape = 'pinch';
    corePriority = 7;
  } else if (name === 'food / eat' || name === 'tea' || name === 'number 20' || name === 'write') {
    fingers = ['pinch', 'pinch', 'pinch', 'down', 'down'];
    shape = 'pinch';
    corePriority = name === 'food / eat' ? 9 : 7;
  } else if (hint.includes('thumb up') || (hint.includes('thumb') && hint.includes('up'))) {
    fingers = ['up', 'down', 'down', 'down', 'down'];
    shape = 'thumbs_up';
    corePriority = 6;
  } else if (hint.includes('thumb') && hint.includes('down')) {
    fingers = ['up', 'down', 'down', 'down', 'down'];
    orientation = 'down';
    shape = 'thumbs_down';
    corePriority = 6;
  } else if (hint.includes('y-hand') || hint.includes('y shape') || hint.includes('pinky')) {
    fingers = ['up', 'down', 'down', 'down', 'up'];
    shape = 'shaka_y';
    corePriority = 5;
  } else if (hint.includes('fist') || hint.includes('closed hand')) {
    fingers = ['down', 'down', 'down', 'down', 'down'];
    shape = 'fist';
    corePriority = 6;
  } else if (hint.includes('pinch')) {
    fingers = ['pinch', 'pinch', 'pinch', 'down', 'down'];
    shape = 'pinch';
    corePriority = 6;
  } else if (hint.includes('two finger') || hint.includes('v shape') || hint.includes('v-fingers') || hint.includes('v-shaped')) {
    fingers = ['down', 'up', 'up', 'down', 'down'];
    shape = 'two_v';
    corePriority = 5;
  } else if (hint.includes('index finger') || hint.includes('point index')) {
    fingers = ['down', 'up', 'down', 'down', 'down'];
    shape = 'one_index';
    corePriority = 5;
  } else if (hint.includes('open palm') || hint.includes('flat palm') || hint.includes('flat hand') || hint.includes('all five')) {
    fingers = ['up', 'up', 'up', 'up', 'up'];
    shape = orientation === 'down' ? 'flat_down' : 'open_palm';
    corePriority = 4;
  } else if (hint.includes('cup') || hint.includes('claw') || hint.includes('c-shape') || hint.includes('c-hand')) {
    fingers = ['up', 'bent', 'bent', 'bent', 'bent'];
    shape = 'cupped';
    corePriority = 5;
  }

  return { fingers, shape, twoHands, motion, orientation, corePriority };
}

function dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function jointStraightness(a, b, c) {
  const v1x = b[0] - a[0];
  const v1y = b[1] - a[1];
  const v2x = c[0] - b[0];
  const v2y = c[1] - b[1];
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 < 1e-5 || m2 < 1e-5) return 0;
  return (v1x * v2x + v1y * v2y) / (m1 * m2);
}

function readJpegExifOrientation(buf) {
  if (!buf || buf.length < 12 || buf[0] !== 0xff || buf[1] !== 0xd8) return 1;
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) break;
    const marker = buf[offset + 1];
    if (marker === 0xda || marker === 0xd9) break;
    const segLen = (buf[offset + 2] << 8) | buf[offset + 3];
    if (segLen < 2 || offset + 2 + segLen > buf.length) break;
    if (
      marker === 0xe1 &&
      segLen >= 16 &&
      buf[offset + 4] === 0x45 &&
      buf[offset + 5] === 0x78 &&
      buf[offset + 6] === 0x69 &&
      buf[offset + 7] === 0x66
    ) {
      const tiffStart = offset + 10;
      const littleEndian = buf[tiffStart] === 0x49 && buf[tiffStart + 1] === 0x49;
      const read16 = (pos) =>
        littleEndian ? buf[pos] | (buf[pos + 1] << 8) : (buf[pos] << 8) | buf[pos + 1];
      const read32 = (pos) =>
        littleEndian
          ? (buf[pos] | (buf[pos + 1] << 8) | (buf[pos + 2] << 16) | (buf[pos + 3] << 24)) >>> 0
          : (((buf[pos] << 24) | (buf[pos + 1] << 16) | (buf[pos + 2] << 8) | buf[pos + 3]) >>> 0);

      const ifdOffset = read32(tiffStart + 4);
      const ifdStart = tiffStart + ifdOffset;
      if (ifdStart + 2 <= offset + 2 + segLen) {
        const entries = read16(ifdStart);
        for (let i = 0; i < entries; i++) {
          const entryPos = ifdStart + 2 + i * 12;
          if (entryPos + 12 > offset + 2 + segLen) break;
          if (read16(entryPos) === 0x0112) {
            return read16(entryPos + 8) || 1;
          }
        }
      }
      break;
    }
    offset += 2 + segLen;
  }
  return 1;
}

function sampleOrientedPixel(data, width, height, gx, gy, gridW, gridH, exifOrientation) {
  const u = gx / gridW;
  const v = gy / gridH;
  let su = u;
  let sv = v;
  if (exifOrientation === 6) {
    su = v;
    sv = 1 - u;
  } else if (exifOrientation === 8) {
    su = 1 - v;
    sv = u;
  } else if (exifOrientation === 3) {
    su = 1 - u;
    sv = 1 - v;
  }
  const sx = Math.min(width - 1, Math.max(0, (su * width) | 0));
  const sy = Math.min(height - 1, Math.max(0, (sv * height) | 0));
  return (sy * width + sx) << 2;
}

export function matchFromLandmarks(pts, category, prevPts, twoHandsDetected = false) {
  const signs = loadSigns154();
  if (!pts || pts.length < 21 || signs.length === 0) {
    return {
      sign: 'NO_HAND_DETECTED',
      confidence: 0,
      is_valid: false,
      hand_detected: false,
      inference_mode: 'VERCEL_CLOUD_ISL_154',
      candidates: [],
      landmarks: [],
    };
  }

  const wrist = pts[0];
  const indexMcp = pts[5];
  const middleMcp = pts[9];
  const ringMcp = pts[13];
  const pinkyMcp = pts[17];
  const palmSize = Math.max(dist(wrist, middleMcp), 1e-4);

  const fingerState = (mcpIdx, pipIdx, tipIdx) => {
    const dm = Math.max(dist(wrist, pts[mcpIdx]), palmSize * 0.65);
    const dp = dist(wrist, pts[pipIdx]);
    const dt = dist(wrist, pts[tipIdx]);
    const cosBend = jointStraightness(pts[mcpIdx], pts[pipIdx], pts[tipIdx]);
    if (dt > dp * 1.07 && dt > dm * 1.24 && cosBend > 0.15) return 'up';
    if (dt >= dp * 0.88 && cosBend > -0.3) return 'bent';
    return 'down';
  };

  let indexS = fingerState(5, 6, 8);
  let middleS = fingerState(9, 10, 12);
  let ringS = fingerState(13, 14, 16);
  let pinkyS = fingerState(17, 18, 20);

  const thumbTip = pts[4];
  const pinchI = dist(thumbTip, pts[8]) / palmSize;
  const pinchM = dist(thumbTip, pts[12]) / palmSize;
  const pinchR = dist(thumbTip, pts[16]) / palmSize;
  const pinchP = dist(thumbTip, pts[20]) / palmSize;
  const thumbOutRing = dist(thumbTip, ringMcp) / palmSize;
  const thumbOutIndex = dist(thumbTip, indexMcp) / palmSize;
  const thumbReach = dist(thumbTip, pinkyMcp) / palmSize;
  const thumbStraight = jointStraightness(pts[1], pts[2], pts[4]);

  let thumbS = 'down';
  let activePinchTarget = null;
  if (pinchP < 0.44 && pinkyS !== 'down' && indexS === 'up' && middleS === 'up' && ringS === 'up') {
    thumbS = 'pinch';
    activePinchTarget = 'pinky';
    pinkyS = 'pinch';
  } else if (pinchR < 0.44 && ringS !== 'down' && indexS === 'up' && middleS === 'up' && pinkyS === 'up') {
    thumbS = 'pinch';
    activePinchTarget = 'ring';
    ringS = 'pinch';
  } else if (pinchM < 0.44 && middleS !== 'down' && indexS === 'up' && ringS === 'up' && pinkyS === 'up') {
    thumbS = 'pinch';
    activePinchTarget = 'middle';
    middleS = 'pinch';
  } else if (pinchI < 0.44 && indexS !== 'down' && middleS === 'up' && ringS === 'up' && pinkyS === 'up') {
    thumbS = 'pinch';
    activePinchTarget = 'index';
    indexS = 'pinch';
  } else if (pinchI < 0.36 && indexS !== 'up' && middleS !== 'up' && ringS !== 'up' && pinkyS !== 'up') {
    thumbS = 'pinch';
    activePinchTarget = 'index';
    indexS = 'pinch';
  } else if ((thumbOutRing > 0.85 || thumbReach > 1.05 || (thumbOutIndex > 0.68 && thumbOutRing > 0.72)) && thumbStraight > 0.1) {
    thumbS = 'up';
  }

  const dx = middleMcp[0] - wrist[0];
  const dy = middleMcp[1] - wrist[1];
  const orientation = Math.abs(dx) > Math.abs(dy) * 1.35 ? 'side' : dy > 0.04 ? 'down' : 'up';

  let motion = 'steady';
  if (prevPts && prevPts.length >= 21) {
    const mdx = wrist[0] - prevPts[0][0];
    const mdy = wrist[1] - prevPts[0][1];
    if (Math.abs(mdx) > 0.045 && Math.abs(mdx) >= Math.abs(mdy)) motion = 'wave';
    else if (mdy < -0.04) motion = 'up';
    else if (mdy > 0.04) motion = 'down';
    else if (Math.hypot(mdx, mdy) > 0.025) motion = 'circle';
  }

  const obsF = [thumbS, indexS, middleS, ringS, pinkyS];
  const upCount = [indexS, middleS, ringS, pinkyS].filter((f) => f === 'up').length;

  let detectedShape = 'composite';
  if (thumbS === 'up' && upCount === 0 && pinkyS !== 'up') {
    detectedShape = orientation === 'down' ? 'thumbs_down' : 'thumbs_up';
  } else if (upCount === 0 && thumbS === 'down' && activePinchTarget === null) {
    detectedShape = 'fist';
  } else if (activePinchTarget === 'pinky' && indexS === 'up' && middleS === 'up' && ringS === 'up') {
    detectedShape = 'six_pinky_pinch';
  } else if (activePinchTarget === 'ring' && indexS === 'up' && middleS === 'up' && pinkyS === 'up') {
    detectedShape = 'seven_ring_pinch';
  } else if (activePinchTarget === 'middle' && indexS === 'up' && ringS === 'up' && pinkyS === 'up') {
    detectedShape = 'eight_middle_pinch';
  } else if (activePinchTarget === 'index' && middleS === 'up' && ringS === 'up' && pinkyS === 'up') {
    detectedShape = 'nine_ok_pinch';
  } else if (thumbS === 'pinch' && middleS !== 'up' && ringS !== 'up' && pinkyS !== 'up' && pinchM >= 0.46) {
    detectedShape = 'o_pinch';
  } else if (thumbS === 'pinch') {
    detectedShape = 'pinch';
  } else if (indexS === 'up' && middleS !== 'up' && ringS !== 'up' && pinkyS !== 'up' && thumbS === 'down') {
    detectedShape = 'one_index';
  } else if (indexS === 'up' && middleS === 'up' && ringS !== 'up' && pinkyS !== 'up' && thumbS === 'down') {
    detectedShape = 'two_v';
  } else if (thumbS === 'up' && indexS === 'up' && middleS === 'up' && ringS !== 'up' && pinkyS !== 'up') {
    detectedShape = 'three';
  } else if (thumbS === 'down' && indexS === 'up' && middleS === 'up' && ringS === 'up' && pinkyS !== 'up') {
    detectedShape = 'three_w';
  } else if (thumbS === 'down' && upCount === 4) {
    detectedShape = 'four';
  } else if (thumbS === 'up' && upCount === 4) {
    detectedShape = orientation === 'down' ? 'flat_down' : 'open_palm';
  } else if (thumbS === 'up' && indexS !== 'up' && middleS !== 'up' && ringS !== 'up' && pinkyS === 'up') {
    detectedShape = 'shaka_y';
  } else if (thumbS === 'up' && indexS === 'up' && middleS !== 'up' && ringS !== 'up' && pinkyS === 'up') {
    detectedShape = 'ily_airplane';
  }

  const cat = (category || '').trim().toLowerCase();
  const pool = !cat || cat === 'all' || cat === 'all 154'
    ? signs
    : signs.filter((s) => (s.category || '').toLowerCase() === cat);
  const activePool = pool.length > 0 ? pool : signs;

  const weights = [1.15, 1.5, 1.25, 1.05, 1.35];
  const scored = activePool.map((item) => {
    const prof = deriveProfile(item);
    let fs = 0;
    for (let i = 0; i < 5; i++) {
      if (obsF[i] === prof.fingers[i]) fs += weights[i];
      else if (obsF[i] === 'bent' || prof.fingers[i] === 'bent') fs += weights[i] * 0.4;
    }
    let score = fs / 6.25;
    if (prof.twoHands === twoHandsDetected) score += 0.14;
    else if (prof.twoHands && !twoHandsDetected) score -= 0.12;
    if (prof.orientation === orientation) score += 0.08;
    if (motion !== 'steady' && prof.motion === motion) score += 0.14;

    if (prof.shape === detectedShape) {
      score += 0.35 + prof.corePriority * 0.025;
      if (detectedShape === 'open_palm') {
        if (twoHandsDetected && item.name === 'Hello / Namaste') score += 0.25;
        else if (motion === 'wave' && item.name === 'Hello / Namaste') score += 0.25;
        else if (!twoHandsDetected && motion !== 'wave' && item.name === 'Number 5') score += 0.22;
      } else if (detectedShape === 'fist') {
        if (motion === 'circle' && item.name === 'Sorry') score += 0.22;
        else if (item.name === 'Yes') score += 0.18;
      } else if (detectedShape === 'thumbs_up') {
        if (twoHandsDetected && item.name === 'Help') score += 0.28;
        else if (!twoHandsDetected && item.name === 'Number 10') score += 0.2;
      } else if (detectedShape === 'nine_ok_pinch') {
        if (cat === 'basic' && item.name === 'Number 9') score += 0.2;
        else if (item.name === 'Okay') score += 0.18;
      }
    } else if (prof.shape === 'composite') {
      score -= 0.12;
    }

    const finalScore = Math.min(0.98, Math.max(0.55, 0.52 + score * 0.2));
    return { item, score, conf: Math.round(finalScore * 1000) / 1000 };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  const candidates = scored.slice(0, 6).map((s) => ({
    sign: s.item.name,
    category: s.item.category,
    confidence: s.conf,
  }));

  return {
    sign: top.item.name,
    category: top.item.category,
    confidence: top.conf,
    is_valid: true,
    hand_detected: true,
    inference_mode: 'VERCEL_CLOUD_ISL_154',
    pose_summary: `${twoHandsDetected ? 'Two Hands ' : ''}${obsF.filter((f) => f !== 'down').length} Active Fingers`.trim(),
    candidates,
    all_probabilities: Object.fromEntries(candidates.map((c) => [c.sign, c.confidence])),
    landmarks: pts.map((p) => [Math.round(p[0] * 10000) / 10000, Math.round(p[1] * 10000) / 10000]),
  };
}

export function analyzeJpegBase64(imageB64, category, prevPts) {
  const clean = imageB64.includes(',') ? imageB64.split(',', 2)[1] : imageB64;
  const buf = Buffer.from(clean, 'base64');
  const exifOrient = readJpegExifOrientation(buf);
  const decoded = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true });
  const { width, height, data } = decoded;
  if (!width || !height || !data) {
    return matchFromLandmarks([], category, prevPts);
  }

  const gridW = 64;
  const gridH = 64;
  const roiX0 = 8;
  const roiX1 = 56;
  const roiY0 = 8;
  const roiY1 = 58;
  const roiArea = (roiX1 - roiX0) * (roiY1 - roiY0);

  const rawMask = new Uint8Array(gridW * gridH);
  const mask = new Uint8Array(gridW * gridH);
  const comp = new Int16Array(gridW * gridH);
  const queue = new Int16Array(gridW * gridH);

  for (let gy = roiY0; gy < roiY1; gy++) {
    const gRow = gy * gridW;
    for (let gx = roiX0; gx < roiX1; gx++) {
      const off = sampleOrientedPixel(data, width, height, gx, gy, gridW, gridH, exifOrient);
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];

      const y = (77 * r + 150 * g + 29 * b) >> 8;
      const cb = 128 + ((-43 * r - 85 * g + 128 * b) >> 8);
      const cr = 128 + ((128 * r - 107 * g - 21 * b) >> 8);
      if (y > 48 && y < 245 && r > b + 10 && r > ((g * 240) >> 8) && cb >= 77 && cb <= 129 && cr >= 134 && cr <= 176) {
        rawMask[gRow + gx] = 1;
      }
    }
  }

  let borderSkin = 0;
  let borderSamples = 0;
  for (let gy = 1; gy < 6; gy++) {
    for (let gx = 4; gx < gridW - 4; gx += 2) {
      const off = sampleOrientedPixel(data, width, height, gx, gy, gridW, gridH, exifOrient);
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];
      const y = (77 * r + 150 * g + 29 * b) >> 8;
      const cb = 128 + ((-43 * r - 85 * g + 128 * b) >> 8);
      const cr = 128 + ((128 * r - 107 * g - 21 * b) >> 8);
      borderSamples++;
      if (y > 48 && r > b + 10 && cb >= 77 && cb <= 129 && cr >= 134 && cr <= 176) borderSkin++;
    }
  }

  for (let gy = roiY0 + 1; gy < roiY1 - 1; gy++) {
    const gRow = gy * gridW;
    for (let gx = roiX0 + 1; gx < roiX1 - 1; gx++) {
      if (!rawMask[gRow + gx]) continue;
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const nRow = (gy + dy) * gridW;
        for (let dx = -1; dx <= 1; dx++) neighbors += rawMask[nRow + gx + dx];
      }
      if (neighbors >= 4) mask[gRow + gx] = 1;
    }
  }

  let bestCount = 0;
  let bestMinX = gridW;
  let bestMaxX = 0;
  let bestMinY = gridH;
  let bestMaxY = 0;
  let totalFg = 0;
  let leftHalfSkin = 0;
  let rightHalfSkin = 0;
  let compId = 0;
  let bestCompId = 0;

  for (let gy = roiY0 + 1; gy < roiY1 - 1; gy++) {
    for (let gx = roiX0 + 1; gx < roiX1 - 1; gx++) {
      const start = gy * gridW + gx;
      if (!mask[start] || comp[start] !== 0) continue;
      compId++;
      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      comp[start] = compId;
      let cnt = 0;
      let cMinX = gx;
      let cMaxX = gx;
      let cMinY = gy;
      let cMaxY = gy;
      while (head < tail) {
        const idx = queue[head++];
        const cy = (idx / gridW) | 0;
        const cx = idx % gridW;
        cnt++;
        totalFg++;
        if (cx < 32) leftHalfSkin++;
        else rightHalfSkin++;
        if (cx < cMinX) cMinX = cx;
        if (cx > cMaxX) cMaxX = cx;
        if (cy < cMinY) cMinY = cy;
        if (cy > cMaxY) cMaxY = cy;
        const nbrs = [idx - 1, idx + 1, idx - gridW, idx + gridW];
        for (let n = 0; n < 4; n++) {
          const ni = nbrs[n];
          if (ni >= 0 && ni < gridW * gridH && mask[ni] && comp[ni] === 0) {
            comp[ni] = compId;
            queue[tail++] = ni;
          }
        }
      }
      if (cnt > bestCount) {
        bestCount = cnt;
        bestCompId = compId;
        bestMinX = cMinX;
        bestMaxX = cMaxX;
        bestMinY = cMinY;
        bestMaxY = cMaxY;
      }
    }
  }

  const coverage = bestCount / roiArea;
  const bw = Math.max(bestMaxX - bestMinX, 1);
  const bh = Math.max(bestMaxY - bestMinY, 1);
  const solidity = bw * bh > 0 ? bestCount / (bw * bh) : 0;
  const topWallCover = borderSamples > 0 && borderSkin / borderSamples > 0.72 && coverage > 0.65;

  if (bestCount < 90 || coverage < 0.045 || coverage > 0.78 || topWallCover || solidity < 0.22 || bw < 6 || bh < 8) {
    return {
      sign: 'NO_HAND_DETECTED',
      confidence: 0,
      is_valid: false,
      hand_detected: false,
      inference_mode: 'VERCEL_CLOUD_ISL_154',
      candidates: [],
      landmarks: [],
      message: 'Show your hand to identify a sign.',
    };
  }

  const twoHandsDetected = bw > 28 && leftHalfSkin > totalFg * 0.28 && rightHalfSkin > totalFg * 0.28;

  let bestRowY = Math.floor(bestMinY + bh * 0.65);
  let bestRowWidth = 0;
  for (let gy = bestMinY + Math.floor(bh * 0.42); gy <= Math.min(bestMaxY, bestMinY + Math.floor(bh * 0.85)); gy++) {
    const gRow = gy * gridW;
    let hits = 0;
    for (let gx = bestMinX; gx <= bestMaxX; gx++) {
      if (comp[gRow + gx] === bestCompId) hits++;
    }
    if (hits > bestRowWidth) {
      bestRowWidth = hits;
      bestRowY = gy;
    }
  }

  let pxSum = 0;
  let pxCnt = 0;
  for (let gx = bestMinX; gx <= bestMaxX; gx++) {
    if (comp[bestRowY * gridW + gx] === bestCompId) {
      pxSum += gx;
      pxCnt++;
    }
  }
  const palmGx = pxCnt > 0 ? pxSum / pxCnt : (bestMinX + bestMaxX) * 0.5;
  const palmGy = bestRowY;
  const palmRad = Math.max(bestRowWidth * 0.54, bh * 0.22, 3.5);

  const numRays = 33;
  const rayReach = new Float32Array(numRays);
  for (let i = 0; i < numRays; i++) {
    const angle = ((-170 + (i * 160) / (numRays - 1)) * Math.PI) / 180;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    let maxD = 0;
    let airGap = 0;
    for (let r = 1; r <= Math.ceil(Math.max(bw, bh) * 1.15); r++) {
      const px = Math.round(palmGx + cosA * r);
      const py = Math.round(palmGy + sinA * r);
      if (px < roiX0 || px >= roiX1 || py < roiY0 || py >= roiY1) break;
      if (comp[py * gridW + px] === bestCompId) {
        maxD = r;
        airGap = 0;
      } else {
        airGap++;
        if (airGap > 2 && maxD > palmRad * 0.4) break;
      }
    }
    rayReach[i] = maxD;
  }

  const thresh = palmRad * 1.38;
  const peaks = [];
  let inPeak = false;
  let peakIdx = 0;
  let peakVal = 0;
  for (let i = 0; i < numRays; i++) {
    if (rayReach[i] >= thresh) {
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

  const active = [0, 0, 0, 0, 0];
  if (peaks.length >= 5) active.fill(1);
  else if (peaks.length === 4) active[1] = active[2] = active[3] = active[4] = 1;
  else if (peaks.length === 3) {
    if (peaks[2] - peaks[0] >= 14) active[0] = active[1] = active[2] = 1;
    else active[1] = active[2] = active[3] = 1;
  } else if (peaks.length === 2) {
    if (Math.abs(peaks[1] - peaks[0]) >= 16) active[0] = active[4] = 1;
    else active[1] = active[2] = 1;
  } else if (peaks.length === 1) {
    if (peaks[0] <= 7 || peaks[0] >= 25) active[0] = 1;
    else active[1] = 1;
  }

  const nx0 = bestMinX / gridW;
  const nx1 = bestMaxX / gridW;
  const ny0 = bestMinY / gridH;
  const ny1 = bestMaxY / gridH;
  const cx = palmGx / gridW;
  const wy = Math.min(0.92, ny1 - (ny1 - ny0) * 0.08);

  const mkFinger = (mx, isUp) => {
    const tipY = isUp ? ny0 + (ny1 - ny0) * 0.08 : ny0 + (ny1 - ny0) * 0.65;
    const pipY = ny0 + (ny1 - ny0) * 0.46;
    return [
      [mx, ny0 + (ny1 - ny0) * 0.56],
      [mx, pipY],
      [mx, (pipY + tipY) * 0.5],
      [mx, tipY],
    ];
  };

  const bwNorm = bw / gridW;
  const thumb = active[0]
    ? [[cx - bwNorm * 0.35, wy - 0.05], [cx - bwNorm * 0.45, wy - 0.14], [cx - bwNorm * 0.5, wy - 0.2], [nx0, ny0 + (ny1 - ny0) * 0.35]]
    : [[cx - bwNorm * 0.18, wy - 0.05], [cx - bwNorm * 0.12, wy - 0.1], [cx, wy - 0.14], [cx + 0.02, wy - 0.16]];

  const pts = [
    [cx, wy],
    ...thumb,
    ...mkFinger(nx0 + (nx1 - nx0) * 0.28, active[1]),
    ...mkFinger(nx0 + (nx1 - nx0) * 0.45, active[2]),
    ...mkFinger(nx0 + (nx1 - nx0) * 0.62, active[3]),
    ...mkFinger(nx0 + (nx1 - nx0) * 0.8, active[4]),
  ];

  return matchFromLandmarks(pts, category, prevPts, twoHandsDetected);
}
