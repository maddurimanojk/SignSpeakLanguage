import jpeg from 'jpeg-js';
import {
  analyzeCameraFrameOnDevice,
  matchIsl154OnDeviceFromLandmarks,
  resetBackgroundBaseline,
} from '../services/onDeviceVision';

const makeHand = (up: string[]): [number, number][] => {
  const pts: [number, number][] = Array.from({ length: 21 }, () => [0.5, 0.78]);
  pts[5] = [0.42, 0.56];
  pts[9] = [0.48, 0.54];
  pts[13] = [0.54, 0.55];
  pts[17] = [0.6, 0.58];

  if (up.includes('thumb')) {
    pts[1] = [0.44, 0.72];
    pts[2] = [0.37, 0.65];
    pts[3] = [0.32, 0.56];
    pts[4] = [0.28, 0.48];
  } else {
    pts[1] = [0.46, 0.72];
    pts[2] = [0.45, 0.66];
    pts[3] = [0.48, 0.62];
    pts[4] = [0.52, 0.6];
  }

  const finger = (k: string, mx: number, upY: number, pipY: number): [number, number][] =>
    up.includes(k)
      ? [
          [mx, pipY],
          [mx, (pipY + upY) / 2],
          [mx, upY],
        ]
      : [
          [mx, pipY],
          [mx, pipY + 0.04],
          [mx, pipY + 0.09],
        ];

  [pts[6], pts[7], pts[8]] = finger('index', 0.42, 0.25, 0.43);
  [pts[10], pts[11], pts[12]] = finger('middle', 0.48, 0.21, 0.41);
  [pts[14], pts[15], pts[16]] = finger('ring', 0.54, 0.24, 0.42);
  [pts[18], pts[19], pts[20]] = finger('pinky', 0.6, 0.3, 0.46);
  return pts;
};

const encodeRgbJpegBase64 = (
  w: number,
  h: number,
  paint: (x: number, y: number) => [number, number, number]
): string => {
  const buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = paint(x, y);
      const off = (y * w + x) * 4;
      buf[off] = r;
      buf[off + 1] = g;
      buf[off + 2] = b;
      buf[off + 3] = 255;
    }
  }
  return jpeg.encode({ data: buf, width: w, height: h }, 75).data.toString('base64');
};

describe('On-Device 154-Sign Standalone Vision Engine', () => {
  beforeEach(() => {
    resetBackgroundBaseline();
  });

  test('recognizes distinct hand shapes offline using word translation signs only (no numbers)', () => {
    const one = matchIsl154OnDeviceFromLandmarks(makeHand(['index']));
    const two = matchIsl154OnDeviceFromLandmarks(makeHand(['index', 'middle']));
    const five = matchIsl154OnDeviceFromLandmarks(
      makeHand(['thumb', 'index', 'middle', 'ring', 'pinky'])
    );
    const shaka = matchIsl154OnDeviceFromLandmarks(makeHand(['thumb', 'pinky']));
    const thumbsUp = matchIsl154OnDeviceFromLandmarks(makeHand(['thumb']));

    const distinct = new Set([one.sign, two.sign, five.sign, shaka.sign, thumbsUp.sign]);
    expect(one.sign).toBe('You');
    expect(two.sign).toBe('Doctor');
    expect(five.sign).toBe('Stop');
    expect(thumbsUp.sign).toBe('Help');
    expect(distinct.size).toBe(5);
    expect(one.inference_mode).toBe('ON_DEVICE_VISION_154');
    expect(one.hand_detected).toBe(true);
    expect(one.candidates && one.candidates.length).toBeGreaterThanOrEqual(3);

    const wSign = matchIsl154OnDeviceFromLandmarks(makeHand(['index', 'middle', 'ring']));
    const fourSign = matchIsl154OnDeviceFromLandmarks(makeHand(['index', 'middle', 'ring', 'pinky']));
    const fistSign = matchIsl154OnDeviceFromLandmarks(makeHand([]));
    expect(wSign.sign).toBe('Water');
    expect(fourSign.sign).toBe('Wait');
    expect(['Yes', 'Sorry']).toContain(fistSign.sign);
  });

  test('returns NO_HAND_DETECTED when no hand is kept in front of camera (dark room or warm wall)', () => {
    const emptyRoomB64 = encodeRgbJpegBase64(96, 96, () => [30, 35, 45]);
    const resDark = analyzeCameraFrameOnDevice(emptyRoomB64);
    expect(resDark.hand_detected).toBe(false);
    expect(resDark.sign).toBe('NO_HAND_DETECTED');

    // Simulate uniform warm beige wall matching skin tone everywhere -> MUST NOT fire!
    const warmWallB64 = encodeRgbJpegBase64(96, 96, () => [215, 165, 130]);
    const resWall = analyzeCameraFrameOnDevice(warmWallB64);
    expect(resWall.hand_detected).toBe(false);
    expect(resWall.sign).toBe('NO_HAND_DETECTED');

    // Calibrate warm wall as background, then same warm wall still returns NO HAND
    analyzeCameraFrameOnDevice(warmWallB64, undefined, null, { calibrateBackgroundOnly: true });
    const resWallAfterBg = analyzeCameraFrameOnDevice(warmWallB64);
    expect(resWallAfterBg.hand_detected).toBe(false);
  });

  test('detects hand ONLY when raised in center box and distinguishes 1-finger vs 2-finger vs open hand', () => {
    // Neutral cool wall background
    const bgB64 = encodeRgbJpegBase64(96, 96, () => [35, 50, 75]);
    analyzeCameraFrameOnDevice(bgB64, undefined, null, { calibrateBackgroundOnly: true });

    const skin: [number, number, number] = [215, 160, 128];

    // 1. Hand with 1 tall index finger sticking up from center palm
    const oneHandB64 = encodeRgbJpegBase64(96, 96, (x, y) => {
      const inPalm = x >= 34 && x <= 62 && y >= 50 && y <= 82;
      const inIndex = x >= 44 && x <= 51 && y >= 18 && y <= 52;
      return inPalm || inIndex ? skin : [35, 50, 75];
    });
    const res1 = analyzeCameraFrameOnDevice(oneHandB64);
    expect(res1.hand_detected).toBe(true);
    expect(res1.is_valid).toBe(true);

    // 2. Hand with 2 separated fingers (V-shape)
    const twoHandB64 = encodeRgbJpegBase64(96, 96, (x, y) => {
      const inPalm = x >= 34 && x <= 62 && y >= 52 && y <= 82;
      const inF1 = x >= 36 && x <= 43 && y >= 18 && y <= 54;
      const inF2 = x >= 53 && x <= 60 && y >= 18 && y <= 54;
      return inPalm || inF1 || inF2 ? skin : [35, 50, 75];
    });
    const res2 = analyzeCameraFrameOnDevice(twoHandB64);
    expect(res2.hand_detected).toBe(true);
    expect(res2.sign).not.toBe(res1.sign);
  });

  test('ignores front-camera bare face oval with eye gaps when no hand is raised', () => {
    const skin: [number, number, number] = [215, 160, 128];
    const darkEye: [number, number, number] = [30, 28, 32];
    const faceOnlyB64 = encodeRgbJpegBase64(96, 96, (x, y) => {
      const inFace = x >= 26 && x <= 70 && y >= 6 && y <= 56;
      const inLeftEye = x >= 34 && x <= 44 && y >= 18 && y <= 26;
      const inRightEye = x >= 52 && x <= 62 && y >= 18 && y <= 26;
      if (inFace && !inLeftEye && !inRightEye) return skin;
      return darkEye;
    });
    const resFace = analyzeCameraFrameOnDevice(faceOnlyB64, undefined, null, { cameraFacing: 'front' });
    expect(resFace.hand_detected).toBe(false);
    expect(resFace.sign).toBe('NO_HAND_DETECTED');
  });
});
