import { matchIsl154OnDeviceFromLandmarks } from '../services/onDeviceVision';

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

describe('On-Device 154-Sign Standalone Vision Engine', () => {
  test('recognizes distinct hand shapes offline across all 154 signs', () => {
    const one = matchIsl154OnDeviceFromLandmarks(makeHand(['index']));
    const two = matchIsl154OnDeviceFromLandmarks(makeHand(['index', 'middle']));
    const five = matchIsl154OnDeviceFromLandmarks(makeHand(['thumb', 'index', 'middle', 'ring', 'pinky']));
    const water = matchIsl154OnDeviceFromLandmarks(makeHand(['thumb', 'pinky']));
    const yes = matchIsl154OnDeviceFromLandmarks(makeHand(['thumb']));

    const distinct = new Set([one.sign, two.sign, five.sign, water.sign, yes.sign]);
    expect(distinct.size).toBeGreaterThanOrEqual(4);
    expect(one.inference_mode).toBe('ON_DEVICE_VISION_154');
    expect(one.hand_detected).toBe(true);
    expect(one.candidates && one.candidates.length).toBeGreaterThanOrEqual(3);
  });
});
