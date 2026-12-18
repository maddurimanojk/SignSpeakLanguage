import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, Dimensions, TouchableOpacity, ScrollView, NativeModules } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Camera, AlertTriangle, RefreshCw, Sparkles } from 'lucide-react-native';
import { HeaderBar } from '../../src/components/HeaderBar';
import { PredictionBadge } from '../../src/components/PredictionBadge';
import { SentenceDisplay } from '../../src/components/SentenceDisplay';
import { colors, spacing, borderRadius } from '../../src/theme';
import { PredictionResponse, SignCategory } from '../../src/types';
import {
  predictIsl154Image,
  checkBackendHealth,
  resetBackgroundBaseline,
  pushMobileHistoryItemToCloud,
} from '../../src/services/api';
import { matchIsl154OnDeviceFromLandmarks } from '../../src/services/onDeviceVision';
import { TemporalDebouncer, SentenceBuilder } from '../../src/services/temporal';
import { speakSentence, stopSpeech } from '../../src/services/tts';
import { DEFAULT_ONLINE_URL, getAppSettings, saveAppSettings, saveTranslationItem } from '../../src/services/storage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CAMERA_HEIGHT = SCREEN_WIDTH * 1.05;

type ScopeFilter = 'All' | SignCategory;
const SCOPE_OPTIONS: { key: ScopeFilter; label: string }[] = [
  { key: 'All', label: 'All 200 Words' },
  { key: 'Emergency', label: 'Emergency' },
  { key: 'Food', label: 'Food' },
  { key: 'People', label: 'People' },
  { key: 'Places', label: 'Places' },
  { key: 'Phrases', label: 'Phrases' },
];

export default function TranslateScreen() {
  const params = useLocalSearchParams<{ sign?: string; category?: string }>();
  const [isFocused, setIsFocused] = useState<boolean>(true);
  const [permission, requestPermission] = useCameraPermissions();

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  const [isTranslating, setIsTranslating] = useState<boolean>(true);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(true);
  const [cameraFacing, setCameraFacing] = useState<'front' | 'back'>('front');
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [selectedScope, setSelectedScope] = useState<ScopeFilter>('All');

  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [words, setWords] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Show your hand in front of the camera to identify a sign.'
  );

  const cameraRef = useRef<CameraView | null>(null);
  const debouncerRef = useRef<TemporalDebouncer>(new TemporalDebouncer(220, 0.55));
  const sentenceBuilderRef = useRef<SentenceBuilder>(new SentenceBuilder());
  const backendUrlRef = useRef<string>(DEFAULT_ONLINE_URL);
  const prevLandmarksRef = useRef<[number, number][] | null>(null);
  const lastCommittedSignRef = useRef<string>('');
  const cameraFacingRef = useRef<'front' | 'back'>('front');
  const inFlightRef = useRef<boolean>(false);
  const loopActiveRef = useRef<boolean>(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedScopeRef = useRef<ScopeFilter>('All');
  const translationStartTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    if (params.category && SCOPE_OPTIONS.some((o) => o.key === params.category)) {
      setSelectedScope(params.category as ScopeFilter);
      selectedScopeRef.current = params.category as ScopeFilter;
    }
  }, [params.category]);

  useEffect(() => {
    selectedScopeRef.current = selectedScope;
  }, [selectedScope]);

  useEffect(() => {
    const nativeDetector = NativeModules.HandLandmarkerModule;
    if (nativeDetector && typeof nativeDetector.warmup === 'function') {
      void nativeDetector.warmup().catch(() => {});
    }
    async function initSettings() {
      const settings = await getAppSettings();
      backendUrlRef.current = settings.backendUrl;
      const initialFacing = settings.cameraType || 'front';
      cameraFacingRef.current = initialFacing;
      setCameraFacing(initialFacing);
      debouncerRef.current.setConfidenceThreshold(Math.min(0.6, settings.confidenceThreshold));
      const health = await checkBackendHealth(settings.backendUrl);
      if (health.activeUrl) {
        backendUrlRef.current = health.activeUrl;
      }
      setIsBackendConnected(health.isAvailable);
    }
    initSettings();

    return () => {
      stopTimer();
      stopSpeech();
    };
  }, []);

  const stopTimer = () => {
    loopActiveRef.current = false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleCameraReady = async () => {
    resetBackgroundBaseline();
    setPrediction(null);
    try {
      const sizes = await cameraRef.current?.getAvailablePictureSizesAsync();
      if (sizes && sizes.length > 0) {
        const parsed = sizes
          .map((s) => {
            const [wStr, hStr] = s.split('x');
            const w = parseInt(wStr, 10) || 0;
            const h = parseInt(hStr, 10) || 0;
            return { s, w, h, pixels: w * h };
          })
          .filter((item) => item.w >= 200 && item.h >= 200)
          .sort((a, b) => a.pixels - b.pixels);
        if (parsed.length > 0) {
          setPictureSize(parsed[0].s);
        }
      }
    } catch {
      // Device does not expose picture size list; proceed with default
    }
    setTimeout(() => {
      setCameraReady(true);
    }, 60);
  };

  const captureAndPredictFrame = async () => {
    if (!cameraRef.current || inFlightRef.current || !permission?.granted) return;
    inFlightRef.current = true;
    setIsCapturing(true);
    try {
      const nativeDetector = NativeModules.HandLandmarkerModule;
      let res: PredictionResponse | null = null;

      if (nativeDetector && typeof nativeDetector.detectFromUri === 'function') {
        const photo = await cameraRef.current.takePictureAsync({
          base64: false,
          quality: 0.28,
          shutterSound: false,
          skipProcessing: true,
        });
        if (!photo?.uri) return;
        const mpRes = await nativeDetector.detectFromUri(photo.uri, true);
        if (mpRes && mpRes.handCount > 0 && Array.isArray(mpRes.hands) && mpRes.hands[0]?.length >= 21) {
          const pts = mpRes.hands[0].map((p: number[]) => [p[0], p[1]] as [number, number]);
          res = matchIsl154OnDeviceFromLandmarks(
            pts,
            selectedScopeRef.current,
            prevLandmarksRef.current,
            mpRes.handCount >= 2
          );
        }
      } else {
        const photo = await cameraRef.current.takePictureAsync({
          base64: true,
          quality: 0.15,
          shutterSound: false,
          skipProcessing: true,
        });
        if (!photo?.base64) return;
        res = await predictIsl154Image(
          backendUrlRef.current,
          photo.base64,
          selectedScopeRef.current,
          prevLandmarksRef.current,
          { cameraFacing: cameraFacingRef.current }
        );
      }

      if (res && res.hand_detected && res.is_valid) {
        prevLandmarksRef.current = res.landmarks || null;
        setPrediction(res);
        setStatusMessage(`Detected sign: ${res.sign}`);

        const debounceResult = debouncerRef.current.processPrediction(res);
        if (debounceResult.shouldAdd && debounceResult.sign !== lastCommittedSignRef.current) {
          lastCommittedSignRef.current = debounceResult.sign;
          const updatedWords = sentenceBuilderRef.current.addWord(debounceResult.sign);
          setWords(updatedWords);
          speakSentence(debounceResult.sign);
        }
      } else {
        setPrediction(null);
        prevLandmarksRef.current = null;
        setStatusMessage('Show your hand in front of the camera to identify a sign.');
      }
    } catch {
      // Skip transient camera frame error cleanly
    } finally {
      inFlightRef.current = false;
      setIsCapturing(false);
    }
  };

  useEffect(() => {
    if (isTranslating && isFocused && cameraReady && permission?.granted) {
      loopActiveRef.current = true;
      const step = async () => {
        if (!loopActiveRef.current) return;
        await captureAndPredictFrame();
        if (loopActiveRef.current) {
          timerRef.current = setTimeout(step, 20);
        }
      };
      timerRef.current = setTimeout(step, 20);
    } else {
      stopTimer();
    }
    return () => stopTimer();
  }, [isTranslating, isFocused, cameraReady, permission?.granted]);

  const handleToggleTranslate = () => {
    setIsTranslating(!isTranslating);
  };

  const handleFlipCamera = async () => {
    const nextFacing: 'front' | 'back' = cameraFacing === 'front' ? 'back' : 'front';
    cameraFacingRef.current = nextFacing;
    setCameraReady(false);
    setPictureSize(undefined);
    setCameraFacing(nextFacing);
    await saveAppSettings({ cameraType: nextFacing });
  };

  const handleAddCandidateSign = (signName: string) => {
    const updated = sentenceBuilderRef.current.addWord(signName);
    setWords(updated);
    speakSentence(signName);
  };

  const handleSpeak = async () => {
    const sentence = sentenceBuilderRef.current.getSentence();
    if (!sentence) return;

    const settings = await getAppSettings();
    setIsSpeaking(true);

    await speakSentence(sentence, {
      rate: settings.speechSpeed,
      pitch: settings.speechPitch,
      volume: settings.speechVolume,
      onDone: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });

    const durationSeconds = Math.max(1, Math.round((Date.now() - translationStartTimeRef.current) / 1000));
    const saved = await saveTranslationItem({
      dateTime: new Date().toISOString(),
      sentence,
      confidence: prediction?.confidence || 0.88,
      durationSeconds,
      signCount: words.length,
      source: 'mobile',
    });
    void pushMobileHistoryItemToCloud(saved);
  };

  const handleClear = () => {
    const updated = sentenceBuilderRef.current.clear();
    setWords(updated);
    lastCommittedSignRef.current = '';
    debouncerRef.current.reset();
    translationStartTimeRef.current = Date.now();
  };

  const handleBackspace = () => {
    const updated = sentenceBuilderRef.current.backspace();
    setWords(updated);
  };

  if (!permission) {
    return (
      <View style={styles.container}>
        <HeaderBar title="Live Translation" showBack />
        <View style={styles.centerBox}>
          <Text style={styles.loadingText}>Initializing camera permissions...</Text>
        </View>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <HeaderBar title="Live Translation" showBack />
        <View style={styles.permissionBox}>
          <AlertTriangle size={48} color={colors.warning} />
          <Text style={styles.permissionTitle}>Camera Permission Required</Text>
          <Text style={styles.permissionDesc}>
            SignSpeak AI requires access to your front and back camera to detect hand gestures across 154 ISL signs.
          </Text>
          <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
            <Text style={styles.permissionBtnText}>Grant Camera Access</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <HeaderBar title="Live Translation" showBack isBackendConnected={isBackendConnected} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Optional Practice Target Banner if launched from Learn -> Camera Check */}
        {params.sign ? (
          <View style={styles.targetBanner}>
            <Sparkles size={15} color={colors.secondary} />
            <Text style={styles.targetText}>
              Practicing Sign: <Text style={{ fontWeight: '800', color: '#FFFFFF' }}>{params.sign}</Text>
            </Text>
          </View>
        ) : null}

        {/* Category / 154-Sign Recognition Scope Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scopeRow}
        >
          {SCOPE_OPTIONS.map((opt) => {
            const active = selectedScope === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[styles.scopeChip, active && styles.scopeChipActive]}
                onPress={() => setSelectedScope(opt.key)}
              >
                <Text style={[styles.scopeChipText, active && styles.scopeChipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Live Camera View viewport (Direct Full-Frame Identification) */}
        <View style={styles.cameraWrapper}>
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing={cameraFacing}
            pictureSize={pictureSize}
            onCameraReady={handleCameraReady}
            animateShutter={false}
          >
            <View style={styles.cameraHeaderOverlay}>
              <View style={styles.liveIndicator}>
                <View style={[styles.redDot, isTranslating && styles.pulsingDot]} />
                <Text style={styles.liveText}>
                  {cameraFacing === 'front' ? 'Front Camera' : 'Back Camera'}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.flipCameraBtn}
                onPress={handleFlipCamera}
                accessibilityLabel="Switch Front or Back Camera"
              >
                <RefreshCw size={14} color="#FFFFFF" />
                <Text style={styles.flipCameraText}>
                  {cameraFacing === 'front' ? 'Switch to Back' : 'Switch to Front'}
                </Text>
              </TouchableOpacity>
            </View>
          </CameraView>
        </View>

        <View style={styles.captureStatusRow}>
          <Text style={styles.captureStatusText} numberOfLines={2}>
            {statusMessage}
          </Text>
          <TouchableOpacity
            style={styles.snapBtn}
            onPress={() => captureAndPredictFrame()}
            disabled={isCapturing}
          >
            <Camera size={14} color="#FFFFFF" />
            <Text style={styles.snapBtnText}>{isCapturing ? 'Identifying...' : 'Identify'}</Text>
          </TouchableOpacity>
        </View>

        {/* Recognized Sign Prediction Badge */}
        <PredictionBadge prediction={prediction} />

        {/* Top Matching Signs for This Hand Pose (All 154 Support) */}
        {prediction?.candidates && prediction.candidates.length > 0 && (
          <View style={styles.candidatesBox}>
            <Text style={styles.candidatesLabel}>MATCHING SIGNS FOR THIS HAND POSTURE (TAP TO ADD & SPEAK)</Text>
            <View style={styles.candidatesWrap}>
              {prediction.candidates.map((cand) => (
                <TouchableOpacity
                  key={`${cand.category}_${cand.sign}`}
                  style={styles.candidateChip}
                  onPress={() => handleAddCandidateSign(cand.sign)}
                >
                  <Text style={styles.candidateName}>{cand.sign}</Text>
                  <Text style={styles.candidateConf}>{Math.round(cand.confidence * 100)}%</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Real-Time Sentence Builder & TTS Controls */}
        <SentenceDisplay
          sentence={sentenceBuilderRef.current.getSentence()}
          words={words}
          isTranslating={isTranslating}
          isSpeaking={isSpeaking}
          onToggleTranslate={handleToggleTranslate}
          onSpeak={handleSpeak}
          onClear={handleClear}
          onBackspace={handleBackspace}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xl },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: colors.textSecondary, fontSize: 16 },
  permissionBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  permissionTitle: { fontSize: 20, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.md, marginBottom: spacing.xs },
  permissionDesc: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: spacing.lg },
  permissionBtn: { backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: borderRadius.md },
  permissionBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  targetBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(6, 182, 212, 0.14)',
    borderColor: 'rgba(6, 182, 212, 0.35)',
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.xs,
  },
  targetText: { fontSize: 13, color: colors.secondary, fontWeight: '600' },
  scopeRow: { gap: 6, paddingBottom: spacing.sm },
  scopeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  scopeChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  scopeChipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  scopeChipTextActive: { color: '#FFFFFF' },
  cameraWrapper: {
    width: '100%',
    height: CAMERA_HEIGHT,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    borderColor: colors.surfaceBorder,
    borderWidth: 1.5,
    backgroundColor: '#000000',
  },
  cameraHeaderOverlay: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  redDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger },
  pulsingDot: { backgroundColor: colors.accent },
  liveText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  flipCameraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(59, 130, 246, 0.88)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  flipCameraText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  captureStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  captureStatusText: { flex: 1, fontSize: 12, color: colors.textSecondary },
  snapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.secondary,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: borderRadius.sm,
  },
  snapBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  guideBox: {
    position: 'absolute',
    top: '15%',
    bottom: '10%',
    left: '14%',
    right: '14%',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(148, 163, 184, 0.55)',
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 8,
  },
  guideBoxActive: {
    borderColor: colors.accent,
    borderStyle: 'solid',
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
  },
  guideLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: 'rgba(248, 250, 252, 0.75)',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
    letterSpacing: 0.7,
  },
  guideLabelActive: {
    color: colors.accent,
  },
  candidatesBox: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  candidatesLabel: { fontSize: 10, fontWeight: '800', color: colors.textSecondary, marginBottom: 6, letterSpacing: 0.6 },
  candidatesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  candidateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.sm,
  },
  candidateName: { fontSize: 12, fontWeight: '700', color: colors.textPrimary },
  candidateConf: { fontSize: 11, fontWeight: '700', color: colors.accent },
});
