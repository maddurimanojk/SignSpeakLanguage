import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Camera,
  CameraOff,
  Volume2,
  Trash2,
  Save,
  Wifi,
  WifiOff,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  Upload,
  Globe,
  Laptop,
  Eye,
  Type,
  Keyboard,
  Hand,
  Smartphone,
  Activity,
  Copy,
  Check,
  Monitor,
  Maximize2,
  Mic,
  MicOff,
  MessageSquare,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchBackendHealth,
  predictImage,
  fetchLatestPhoneCameraFrame,
  fetchDatasetSamplePrediction,
  isInternetOnline,
  LOCALHOST_BACKEND_URL,
  ONLINE_BACKEND_URL,
} from '../services/api';
import { BackendHealthResponse, PredictionResponse } from '../types';
import {
  analyzeWebCanvasImageData,
  detectWebStaticImage,
  detectWebVideoFrame,
  initWebHandLandmarker,
  resetWebBackgroundBaseline,
} from '../services/webVision';

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

type CameraState = 'idle' | 'requesting' | 'active' | 'denied' | 'no-camera' | 'error';
type CameraSource = 'webcam' | 'screen' | 'phone' | 'dataset';

export const Translate: React.FC = () => {
  const { settings, updateSettings, addTranslationRecord } = useAuth();

  const [cameraSource, setCameraSource] = useState<CameraSource>('webcam');
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  const [phoneFrameImg, setPhoneFrameImg] = useState<string>('');
  const [phoneConnected, setPhoneConnected] = useState<boolean>(false);
  const [copiedPhoneUrl, setCopiedPhoneUrl] = useState<boolean>(false);
  const [datasetSampleName, setDatasetSampleName] = useState<string>('');

  const [isOnline, setIsOnline] = useState<boolean>(isInternetOnline());
  const [backendAvailable, setBackendAvailable] = useState<boolean>(false);
  const [backendInfo, setBackendInfo] = useState<BackendHealthResponse | null>(null);
  const [backendLatency, setBackendLatency] = useState<number | null>(null);

  const [currentPrediction, setCurrentPrediction] = useState<string>('—');
  const [currentConfidence, setCurrentConfidence] = useState<number>(0);
  const [handDetected, setHandDetected] = useState<boolean>(false);
  const [topProbs, setTopProbs] = useState<[string, number][]>([]);
  const [sentenceWords, setSentenceWords] = useState<string[]>([]);
  const [savedSuccessMessage, setSavedSuccessMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>('');
  const [fullscreenSentenceModal, setFullscreenSentenceModal] = useState<boolean>(false);
  const [isListeningReply, setIsListeningReply] = useState<boolean>(false);
  const [listenerReplies, setListenerReplies] = useState<string[]>([]);
  const [replyDraft, setReplyDraft] = useState<string>('');
  const speechRecognitionRef = useRef<any>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loopActiveRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);
  const lastPhoneFrameIdRef = useRef<number>(0);
  const datasetIndexRef = useRef<number>(0);
  const backendAvailableRef = useRef<boolean>(false);
  const selectedCategoryRef = useRef<string>('All');
  const prevLandmarksRef = useRef<[number, number][] | null>(null);
  const needsBgCalRef = useRef<boolean>(true);
  const settingsRef = useRef(settings);
  const stableSignRef = useRef<{ sign: string; count: number; lastSpokenAt: number }>({
    sign: '',
    count: 0,
    lastSpokenAt: 0,
  });
  const hadHandOverlayRef = useRef<boolean>(false);

  useEffect(() => {
    backendAvailableRef.current = backendAvailable;
  }, [backendAvailable]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    selectedCategoryRef.current = selectedCategory;
  }, [selectedCategory]);

  useEffect(() => {
    return () => {
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const toggleListenerMic = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (isListeningReply) {
      try {
        speechRecognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListeningReply(false);
      return;
    }

    if (!SpeechRec) {
      setAnnouncement('Voice captions require Chrome or Edge; use the typed reply box below.');
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => {
      const spoken = event?.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setListenerReplies((prev) => [spoken, ...prev].slice(0, 6));
      }
    };
    recognition.onerror = () => setIsListeningReply(false);
    recognition.onend = () => setIsListeningReply(false);
    speechRecognitionRef.current = recognition;
    setIsListeningReply(true);
    recognition.start();
  };

  const activePublicUrl = (backendInfo?.public_url || ONLINE_BACKEND_URL).replace(/\/+$/, '');
  const phoneCameraUrl = `${activePublicUrl}/camera`;
  const qrImageSrc = `${settings.backendUrl.replace(/\/+$/, '')}/camera/qr.svg?url=${encodeURIComponent(phoneCameraUrl)}`;

  const announce = useCallback((msg: string) => {
    if (settingsRef.current.screenReaderAnnouncements) {
      setAnnouncement(msg);
    }
  }, []);

  const speakText = useCallback((text: string) => {
    if ('speechSynthesis' in window && text) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = settingsRef.current.speechRate;
      utterance.pitch = settingsRef.current.speechPitch;
      utterance.volume = settingsRef.current.speechVolume;
      if (settingsRef.current.speechVoiceURI) {
        const match = window.speechSynthesis.getVoices().find((v) => v.voiceURI === settingsRef.current.speechVoiceURI);
        if (match) utterance.voice = match;
      }
      window.speechSynthesis.speak(utterance);
    }
  }, []);

  const checkBackend = useCallback(async (urlOverride?: string) => {
    const res = await fetchBackendHealth(urlOverride || settingsRef.current.backendUrl);
    setBackendAvailable(res.isAvailable);
    backendAvailableRef.current = res.isAvailable;
    if (res.info) setBackendInfo(res.info);
    if (res.latencyMs !== undefined) setBackendLatency(res.latencyMs);
    if (res.activeUrl && res.activeUrl !== settingsRef.current.backendUrl) {
      updateSettings({ backendUrl: res.activeUrl });
    }
  }, [updateSettings]);

  const drawHandOverlay = useCallback((landmarks: number[][]) => {
    const canvas = overlayCanvasRef.current;
    const video = videoRef.current;
    if (!canvas) return;

    const width = video?.videoWidth || canvas.clientWidth || 640;
    const height = video?.videoHeight || canvas.clientHeight || 360;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    if (!landmarks || landmarks.length < 21) return;

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
      const p1 = landmarks[startIdx];
      const p2 = landmarks[endIdx];
      if (!p1 || !p2) continue;
      ctx.beginPath();
      ctx.moveTo(p1[0] * width, p1[1] * height);
      ctx.lineTo(p2[0] * width, p2[1] * height);
      ctx.stroke();
    }

    for (let i = 0; i < landmarks.length; i++) {
      const [x, y] = landmarks[i];
      ctx.beginPath();
      ctx.arc(x * width, y * height, i === 0 ? 6 : 4, 0, 2 * Math.PI);
      ctx.fillStyle = i === 0 ? '#10b981' : '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }, []);

  const handlePredictionResponse = useCallback(
    (res: PredictionResponse | null, immediate = false) => {
      if (!res) return;

      const detected = Boolean(res.hand_detected && res.is_valid);
      setHandDetected((prev) => (prev === detected ? prev : detected));

      if (res.landmarks && res.landmarks.length > 0) {
        hadHandOverlayRef.current = true;
        requestAnimationFrame(() => drawHandOverlay(res.landmarks || []));
      } else if (hadHandOverlayRef.current) {
        hadHandOverlayRef.current = false;
        requestAnimationFrame(() => drawHandOverlay([]));
      }

      if (res.all_probabilities) {
        const sorted = Object.entries(res.all_probabilities)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4);
        setTopProbs(sorted);
      } else {
        setTopProbs((prev) => (prev.length === 0 ? prev : []));
      }

      if (detected && res.confidence >= settingsRef.current.confidenceThreshold) {
        setCurrentPrediction(res.sign);
        setCurrentConfidence(res.confidence);

        const prevStable = stableSignRef.current;
        const nextCount = prevStable.sign === res.sign ? prevStable.count + 1 : 1;
        stableSignRef.current = { ...prevStable, sign: res.sign, count: nextCount };

        // Commit on 2 consecutive matching camera frames (or immediately for single-image/sample streams)
        if (immediate || nextCount >= 2) {
          setSentenceWords((prev) => {
            if (prev.length === 0 || prev[prev.length - 1] !== res.sign) {
              const updated = [...prev, res.sign];
              const now = Date.now();
              if (settingsRef.current.autoSpeak && now - stableSignRef.current.lastSpokenAt > 750) {
                stableSignRef.current.lastSpokenAt = now;
                speakText(res.sign);
              }
              announce(`Detected sign ${res.sign} with ${Math.round(res.confidence * 100)} percent confidence`);
              return updated;
            }
            return prev;
          });
        }
      } else if (!detected) {
        stableSignRef.current = { ...stableSignRef.current, sign: '', count: 0 };
        setCurrentPrediction('NO HAND');
        setCurrentConfidence(0);
      } else {
        stableSignRef.current = { ...stableSignRef.current, sign: '', count: 0 };
        setCurrentPrediction(res.sign);
        setCurrentConfidence(res.confidence);
      }
    },
    [announce, drawHandOverlay, speakText]
  );

  const stopAllStreams = useCallback(() => {
    loopActiveRef.current = false;
    stableSignRef.current = { sign: '', count: 0, lastSpokenAt: 0 };
    hadHandOverlayRef.current = false;
    if (intervalRef.current) {
      clearTimeout(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    drawHandOverlay([]);
    setIsTranslating(false);
    setPhoneConnected(false);
    setPhoneFrameImg('');
    setHandDetected(false);
    setDatasetSampleName('');
  }, [drawHandOverlay]);

  const startWebcamLoop = useCallback(() => {
    if (intervalRef.current) clearTimeout(intervalRef.current);
    loopActiveRef.current = true;
    resetWebBackgroundBaseline();
    needsBgCalRef.current = true;
    prevLandmarksRef.current = null;
    void initWebHandLandmarker();

    const tick = async () => {
      if (!loopActiveRef.current) return;

      if (streamRef.current && videoRef.current && !inFlightRef.current) {
        const video = videoRef.current;
        if (video.readyState >= 2 && video.videoWidth > 0) {
          inFlightRef.current = true;
          try {
            const mpRes = await detectWebVideoFrame(
              video,
              selectedCategoryRef.current,
              prevLandmarksRef.current
            );

            if (mpRes !== null) {
              needsBgCalRef.current = false;
              if (mpRes.hand_detected && mpRes.landmarks && mpRes.landmarks.length >= 21) {
                prevLandmarksRef.current = mpRes.landmarks as [number, number][];
              } else {
                prevLandmarksRef.current = null;
              }
              handlePredictionResponse(mpRes);
            } else {
              // Fallback canvas pixel vision only if MediaPipe WASM/WebGL is unavailable
              let canvas = captureCanvasRef.current;
              if (!canvas) {
                canvas = document.createElement('canvas');
                captureCanvasRef.current = canvas;
              }

              canvas.width = 160;
              canvas.height = 120;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);

                if (needsBgCalRef.current) {
                  analyzeWebCanvasImageData(imgData, selectedCategoryRef.current, null, true);
                  needsBgCalRef.current = false;
                  setHandDetected(false);
                  setCurrentPrediction('READY');
                  setCurrentConfidence(0);
                } else {
                  const res = analyzeWebCanvasImageData(
                    imgData,
                    selectedCategoryRef.current,
                    prevLandmarksRef.current,
                    false
                  );
                  if (res.hand_detected && res.landmarks && res.landmarks.length >= 21) {
                    prevLandmarksRef.current = res.landmarks as [number, number][];
                  } else {
                    prevLandmarksRef.current = null;
                  }
                  handlePredictionResponse(res);
                }
              }
            }
          } catch (e) {
            console.error('Inference frame error:', e);
          } finally {
            inFlightRef.current = false;
          }
        }
      }

      if (loopActiveRef.current) {
        intervalRef.current = setTimeout(tick, 55);
      }
    };

    intervalRef.current = setTimeout(tick, 40);
  }, [handlePredictionResponse]);

  const startPhoneBridgeLoop = useCallback(() => {
    stopAllStreams();
    setCameraSource('phone');
    setIsTranslating(true);
    setCameraState('active');
    setCameraError(null);
    loopActiveRef.current = true;

    const tick = async () => {
      if (!loopActiveRef.current) return;
      if (!inFlightRef.current) {
        inFlightRef.current = true;
        try {
          const res = await fetchLatestPhoneCameraFrame(settingsRef.current.backendUrl);
          if (res && res.active && res.image) {
            setPhoneConnected(true);
            setPhoneFrameImg(res.image);
            if (res.frame_id !== lastPhoneFrameIdRef.current && res.prediction) {
              lastPhoneFrameIdRef.current = res.frame_id;
              handlePredictionResponse(res.prediction);
            }
          } else {
            setPhoneConnected(false);
          }
        } finally {
          inFlightRef.current = false;
        }
      }
      if (loopActiveRef.current) {
        intervalRef.current = setTimeout(tick, 180);
      }
    };

    intervalRef.current = setTimeout(tick, 60);
  }, [handlePredictionResponse, stopAllStreams]);

  const startRealDatasetStream = useCallback(() => {
    stopAllStreams();
    setCameraSource('dataset');
    setIsTranslating(true);
    setCameraState('active');
    setCameraError(null);
    loopActiveRef.current = true;
    announce('Live Real-Data Hand Stream started.');

    const tick = async () => {
      if (!loopActiveRef.current) return;
      if (!inFlightRef.current) {
        inFlightRef.current = true;
        try {
          const idx = datasetIndexRef.current;
          datasetIndexRef.current += 1;
          const res = await fetchDatasetSamplePrediction(idx, settingsRef.current.backendUrl);
          if (res) {
            setDatasetSampleName(res.sample_file || `Sample #${idx + 1}`);
            handlePredictionResponse(res, true);
          }
        } finally {
          inFlightRef.current = false;
        }
      }
      if (loopActiveRef.current) {
        intervalRef.current = setTimeout(tick, 1300);
      }
    };

    intervalRef.current = setTimeout(tick, 50);
  }, [announce, handlePredictionResponse, stopAllStreams]);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = all.filter((d) => d.kind === 'videoinput');
      setCameras(videoDevices);
      if (videoDevices.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(videoDevices[0].deviceId);
      }
    } catch {
      // Ignore
    }
  }, [selectedDeviceId]);

  const startWebcam = useCallback(
    async (deviceOverride?: string, facingOverride?: 'user' | 'environment') => {
      stopAllStreams();
      setCameraSource('webcam');
      const facingToUse = facingOverride ?? cameraFacing;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('error');
        setCameraError(
          'Browser camera API is unavailable here. Use Phone Camera (Wireless) or Live Hand Stream below.'
        );
        return;
      }

      setCameraState('requesting');
      setCameraError(null);

      try {
        const deviceToUse = deviceOverride ?? selectedDeviceId;
        let stream: MediaStream | null = null;
        const attempts: MediaStreamConstraints[] = deviceToUse
          ? [
              { video: { deviceId: { exact: deviceToUse }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
              { video: { deviceId: { exact: deviceToUse } }, audio: false },
              { video: true, audio: false },
            ]
          : [
              { video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: facingToUse }, audio: false },
              { video: { facingMode: facingToUse }, audio: false },
              { video: true, audio: false },
            ];

        let lastErr: any = null;
        for (const constraints of attempts) {
          try {
            stream = await navigator.mediaDevices.getUserMedia(constraints);
            if (stream) break;
          } catch (attemptErr) {
            lastErr = attemptErr;
          }
        }

        if (!stream) {
          throw lastErr || new Error('Unable to acquire PC camera stream.');
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setIsTranslating(true);
        setCameraState('active');
        setCameraError(null);
        announce('Camera access active. Real-time sign recognition started.');
        refreshDevices();
        checkBackend();
        startWebcamLoop();
      } catch (err: any) {
        console.error('Camera access error:', err);
        setIsTranslating(false);
        const name = err?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraState('denied');
          setCameraError(
            'Camera permission was denied. Allow camera access in your browser, or connect via Phone Camera / Live Hand Stream.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraState('no-camera');
          setCameraError(
            'Your PC camera ("Integrated_Webcam_HD") is currently blocked in Windows Device Manager by a wrong driver ("MCU-Link VCom Port COM14"). Fix it in Device Manager → Ports → Uninstall "MCU-Link VCom Port (COM14)" → Scan for hardware changes, and it will connect here automatically.'
          );
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setCameraState('error');
          setCameraError('Your camera is busy in another app. Close the other app or use Phone Camera.');
        } else {
          setCameraState('error');
          setCameraError(err?.message || 'Unable to access PC webcam.');
        }
      }
    },
    [announce, cameraFacing, checkBackend, refreshDevices, selectedDeviceId, startWebcamLoop, stopAllStreams]
  );

  const startScreenCapture = useCallback(async () => {
    stopAllStreams();
    setCameraSource('screen');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setCameraState('error');
      setCameraError('Screen/Window capture is not supported in this browser.');
      return;
    }

    setCameraState('requesting');
    setCameraError(null);

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15 } },
        audio: false,
      });

      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopAllStreams();
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setIsTranslating(true);
      setCameraState('active');
      announce('PC Screen / Camera window capture active.');
      checkBackend();
      startWebcamLoop();
    } catch (err: any) {
      setIsTranslating(false);
      setCameraState('idle');
      if (err?.name !== 'AbortError' && err?.name !== 'NotAllowedError') {
        setCameraError(err?.message || 'Unable to capture screen or camera window.');
      }
    }
  }, [announce, checkBackend, startWebcamLoop, stopAllStreams]);

  // Mount lifecycle
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      checkBackend();
      announce('Network connection restored. Reconnecting to SignSpeak AI.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setBackendAvailable(false);
      backendAvailableRef.current = false;
      stopAllStreams();
      announce('Network disconnected. Application switched to Offline mode.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);

    checkBackend();
    refreshDevices();

    // Check if phone camera is already actively streaming, or if PC webcam permission is granted
    fetchLatestPhoneCameraFrame(settingsRef.current.backendUrl).then((res) => {
      if (res && res.active) {
        startPhoneBridgeLoop();
      } else if (navigator.permissions?.query) {
        navigator.permissions
          .query({ name: 'camera' as PermissionName })
          .then((status) => {
            if (status.state === 'granted') {
              startWebcam();
            }
          })
          .catch(() => {});
      }
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
      stopAllStreams();
    };
  }, []);

  useEffect(() => {
    checkBackend(settings.backendUrl);
  }, [settings.backendUrl, checkBackend]);

  const handleSaveToHistory = useCallback(async () => {
    if (sentenceWords.length === 0) return;
    const sentenceStr = sentenceWords.join(' ');
    try {
      await addTranslationRecord({
        dateTime: new Date().toISOString(),
        sentence: sentenceStr,
        confidence: currentConfidence || 0.88,
        durationSeconds: 12,
        signCount: sentenceWords.length,
        status: 'Completed',
      });
      setSavedSuccessMessage('Sentence saved to your translation history!');
      announce('Sentence saved to history');
    } catch {
      setSavedSuccessMessage('Could not save sentence.');
    }
    setTimeout(() => setSavedSuccessMessage(null), 3500);
  }, [addTranslationRecord, announce, currentConfidence, sentenceWords]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        if (isTranslating) stopAllStreams();
        else startWebcam();
      } else if (key === 'v') {
        e.preventDefault();
        if (sentenceWords.length > 0) speakText(sentenceWords.join(' '));
      } else if (key === 'c') {
        e.preventDefault();
        setSentenceWords([]);
      } else if (key === 'h') {
        e.preventDefault();
        handleSaveToHistory();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveToHistory, isTranslating, sentenceWords, speakText, startWebcam, stopAllStreams]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = async () => {
        const localRes = await detectWebStaticImage(img, selectedCategoryRef.current);
        if (localRes.hand_detected) {
          handlePredictionResponse(localRes, true);
          return;
        }
        const remoteRes = await predictImage(dataUrl, settings.backendUrl);
        handlePredictionResponse(remoteRes || localRes, true);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const switchConnectionMode = (mode: 'localhost' | 'online') => {
    const nextUrl = mode === 'online' ? activePublicUrl : LOCALHOST_BACKEND_URL;
    updateSettings({ connectionMode: mode, backendUrl: nextUrl });
  };

  const copyPhoneLink = () => {
    navigator.clipboard?.writeText(phoneCameraUrl);
    setCopiedPhoneUrl(true);
    setTimeout(() => setCopiedPhoneUrl(false), 2000);
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      {/* Top Header & Connection Mode Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">
            Live Sign Language Translation
          </h1>
          <p className="text-sm text-slate-400">
            Real-time Indian Sign Language (ISL) camera recognition & speech accessibility portal
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${
              isOnline
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" aria-hidden="true" /> : <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />}
            {isOnline ? 'Internet Online' : 'Offline'}
          </div>

          <div
            role="group"
            aria-label="Backend Connection Mode"
            className="inline-flex rounded-full bg-slate-900 border border-slate-800 p-0.5"
          >
            <button
              type="button"
              onClick={() => switchConnectionMode('localhost')}
              aria-pressed={settings.connectionMode === 'localhost'}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                settings.connectionMode === 'localhost'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" aria-hidden="true" />
              Localhost
            </button>
            <button
              type="button"
              onClick={() => switchConnectionMode('online')}
              aria-pressed={settings.connectionMode === 'online'}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                settings.connectionMode === 'online'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              Online Mode
            </button>
          </div>

          <div
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border ${
              isOnline && backendAvailable
                ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                : !isOnline
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            {!isOnline
              ? 'Offline (No Network)'
              : backendAvailable
              ? `${backendInfo?.inference_mode || 'REAL_MODEL'} (${backendInfo?.model_name || 'Keras'})${backendLatency !== null ? ` • ${backendLatency}ms` : ''}`
              : 'Backend Disconnected'}
          </div>
        </div>
      </div>

      {/* Offline Mode Network Warning */}
      {!isOnline && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-300 text-sm font-bold"
        >
          <WifiOff className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>
            App is currently Offline — no network connection is available. Connect to Wi-Fi or the internet to automatically reconnect SignSpeak AI.
          </span>
        </div>
      )}

      {/* Accessibility Quick Bar & Source Switcher */}
      <div
        role="region"
        aria-label="Quick Accessibility & Camera Source Options"
        className="glass-panel px-5 py-3 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateSettings({ autoSpeak: !settings.autoSpeak })}
            aria-pressed={settings.autoSpeak}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              settings.autoSpeak
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            Auto-Speak: {settings.autoSpeak ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ highContrast: !settings.highContrast })}
            aria-pressed={settings.highContrast}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              settings.highContrast
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            High Contrast
          </button>

          <button
            type="button"
            onClick={() =>
              updateSettings({
                textScale: settings.textScale === 'normal' ? 'large' : settings.textScale === 'large' ? 'xlarge' : 'normal',
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border bg-slate-900 border-slate-800 text-slate-300 hover:text-white"
          >
            <Type className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            Text Size: {settings.textScale.toUpperCase()}
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-400">
          <Keyboard className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
          <span>Shortcuts: Alt+S (Camera) • Alt+V (Speak) • Alt+C (Clear) • Alt+H (Save)</span>
        </div>
      </div>

      {/* Main Viewport Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns: Video / Phone / Live Hand Feed */}
        <div className="lg:col-span-2 space-y-4">
          {/* 154-Sign Recognition Category Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'All', label: 'All 154 Signs' },
              { id: 'Basic', label: 'Numbers & Basics' },
              { id: 'Emergency', label: 'Emergency' },
              { id: 'Food', label: 'Food' },
              { id: 'People', label: 'People' },
              { id: 'Places', label: 'Places' },
              { id: 'Phrases', label: 'Phrases' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Camera Source Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => startWebcam()}
              className={`py-2.5 px-3 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${
                cameraSource === 'webcam'
                  ? 'bg-cyan-500/15 border-cyan-400 text-cyan-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <Camera className="w-4 h-4" />
              PC Live Camera ({cameras.length})
            </button>

            <button
              type="button"
              onClick={startScreenCapture}
              className={`py-2.5 px-3 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${
                cameraSource === 'screen'
                  ? 'bg-cyan-500/15 border-cyan-400 text-cyan-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <Monitor className="w-4 h-4" />
              PC Screen / Cam
            </button>

            <button
              type="button"
              onClick={startPhoneBridgeLoop}
              className={`py-2.5 px-3 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${
                cameraSource === 'phone'
                  ? 'bg-cyan-500/15 border-cyan-400 text-cyan-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              Phone Camera
            </button>

            <button
              type="button"
              onClick={startRealDatasetStream}
              className={`py-2.5 px-3 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${
                cameraSource === 'dataset'
                  ? 'bg-cyan-500/15 border-cyan-400 text-cyan-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <Activity className="w-4 h-4" />
              Hand Stream (A–K)
            </button>
          </div>

          <div className="relative aspect-video bg-slate-900 rounded-3xl border border-slate-800 overflow-hidden shadow-2xl flex items-center justify-center">
            {/* PC Webcam / Screen Video */}
            <video
              ref={videoRef}
              playsInline
              muted
              aria-label="Live sign language camera feed"
              className={`w-full h-full object-cover ${isTranslating && (cameraSource === 'webcam' || cameraSource === 'screen') ? 'block' : 'hidden'}`}
            />

            {/* Wireless Phone Camera Video Frame */}
            {isTranslating && cameraSource === 'phone' && phoneConnected && phoneFrameImg && (
              <img
                src={phoneFrameImg}
                alt="Live wireless phone camera feed"
                className="w-full h-full object-contain bg-slate-950"
              />
            )}

            {/* Waiting for Phone Camera Pairing UI */}
            {isTranslating && cameraSource === 'phone' && !phoneConnected && (
              <div className="p-6 text-center space-y-4 max-w-lg">
                <div className="flex flex-col sm:flex-row items-center gap-5 bg-slate-950/90 p-5 rounded-2xl border border-slate-800">
                  <img
                    src={qrImageSrc}
                    alt="QR Code to open Phone Camera"
                    className="w-32 h-32 rounded-xl bg-white p-1.5 shrink-0"
                  />
                  <div className="text-left space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-cyan-400 uppercase">
                      <Smartphone className="w-4 h-4" />
                      Scan QR or Open on Phone
                    </span>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Open this live HTTPS link on your phone to use your phone's camera wirelessly:
                    </p>
                    <div className="flex items-center gap-2">
                      <a
                        href={phoneCameraUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-mono text-emerald-400 underline break-all"
                      >
                        {phoneCameraUrl}
                      </a>
                      <button
                        type="button"
                        onClick={copyPhoneLink}
                        className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:text-white shrink-0"
                        title="Copy Phone Camera Link"
                      >
                        {copiedPhoneUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Hand Landmark Skeleton Canvas Overlay */}
            <canvas
              ref={overlayCanvasRef}
              aria-hidden="true"
              className={`absolute inset-0 w-full h-full ${cameraSource === 'webcam' || cameraSource === 'screen' ? 'object-cover' : 'object-contain'} pointer-events-none ${isTranslating ? 'block' : 'hidden'}`}
            />

            {/* Idle / No Physical Webcam Screen */}
            {!isTranslating && (
              <div className="text-center p-6 sm:p-8 space-y-4 max-w-lg">
                <div className="w-14 h-14 rounded-full bg-slate-800 text-cyan-400 flex items-center justify-center mx-auto border border-slate-700">
                  {cameraState === 'denied' || cameraState === 'no-camera' || cameraState === 'error' ? (
                    <AlertTriangle className="w-7 h-7 text-amber-400" aria-hidden="true" />
                  ) : (
                    <Camera className="w-7 h-7" aria-hidden="true" />
                  )}
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-lg font-extrabold text-white">
                    {cameraState === 'requesting'
                      ? 'Requesting Camera Permission...'
                      : cameraState === 'denied'
                      ? 'Camera Permission Blocked'
                      : cameraState === 'no-camera'
                      ? 'PC Camera Driver Conflict Detected'
                      : cameraState === 'error'
                      ? 'Camera Access Issue'
                      : 'Choose Camera or Live Hand Feed'}
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {cameraError ||
                      'Use your PC Live Camera, connect your Phone Camera wirelessly, or start the Live Hand Stream (A–K).'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => startWebcam()}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-xs shadow-lg hover:opacity-95 inline-flex items-center gap-2"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    Connect PC Live Camera
                  </button>

                  <button
                    type="button"
                    onClick={startPhoneBridgeLoop}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 hover:text-white font-bold text-xs inline-flex items-center gap-2"
                  >
                    <Smartphone className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                    Use Phone Camera
                  </button>

                  <button
                    type="button"
                    onClick={startRealDatasetStream}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg inline-flex items-center gap-2"
                  >
                    <Activity className="w-4 h-4" aria-hidden="true" />
                    Start Live Hand Stream (A–K)
                  </button>

                  <button
                    type="button"
                    onClick={startScreenCapture}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 hover:text-white font-bold text-xs inline-flex items-center gap-2"
                  >
                    <Monitor className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                    Capture PC Screen / Cam
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 hover:text-white font-bold text-xs inline-flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                    Test Hand Image
                  </button>
                </div>
              </div>
            )}

            {/* Active Stream Overlays */}
            {isTranslating && (
              <>
                <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2 z-10">
                  <div className="px-3 py-1.5 rounded-full bg-slate-950/85 backdrop-blur-md border border-slate-800 text-cyan-400 text-xs font-bold flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" aria-hidden="true" />
                    {cameraSource === 'phone'
                      ? phoneConnected
                        ? 'Phone Camera Live'
                        : 'Waiting for Phone...'
                      : cameraSource === 'screen'
                      ? 'PC Screen / Cam Live'
                      : cameraSource === 'dataset'
                      ? `Live Hand Stream (${datasetSampleName || 'A–K'})`
                      : 'PC Live Camera'}
                  </div>

                  <div
                    className={`px-3 py-1.5 rounded-full bg-slate-950/85 backdrop-blur-md border text-xs font-bold flex items-center gap-1.5 ${
                      handDetected ? 'border-emerald-500/40 text-emerald-400' : 'border-slate-700 text-slate-400'
                    }`}
                  >
                    <Hand className="w-3.5 h-3.5" aria-hidden="true" />
                    {handDetected ? 'Hand Detected (21 Joints)' : 'Place Hand Inside Box'}
                  </div>

                  {cameraSource === 'webcam' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const next = cameraFacing === 'user' ? 'environment' : 'user';
                          setCameraFacing(next);
                          startWebcam(undefined, next);
                        }}
                        className="px-3 py-1.5 rounded-full bg-blue-600/90 hover:bg-blue-500 border border-blue-400/40 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        {cameraFacing === 'user' ? 'Switch Back Cam' : 'Switch Front Cam'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          resetWebBackgroundBaseline();
                          needsBgCalRef.current = true;
                          setHandDetected(false);
                          setCurrentPrediction('READY');
                        }}
                        className="px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold"
                      >
                        Reset Bg
                      </button>
                    </>
                  )}
                </div>

                {/* Visual Place-Hand Box Guide */}
                {cameraSource === 'webcam' && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-[14%] bottom-[16%] left-[18%] right-[18%] rounded-3xl border-2 flex items-end justify-center pb-2 transition-colors ${
                      handDetected
                        ? 'border-emerald-400 bg-emerald-500/5'
                        : 'border-dashed border-slate-400/55'
                    }`}
                  >
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-wider uppercase bg-slate-950/80 ${
                        handDetected ? 'text-emerald-400' : 'text-slate-300'
                      }`}
                    >
                      {handDetected ? 'HAND DETECTED' : 'PLACE HAND INSIDE BOX'}
                    </span>
                  </div>
                )}

                <div className="absolute bottom-4 left-4 right-4 bg-slate-950/85 backdrop-blur-md p-4 rounded-2xl border border-slate-800 flex items-center justify-between z-10">
                  <div aria-live="polite">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Detected Gesture ({backendInfo?.inference_mode || 'REAL_MODEL'})
                    </span>
                    <span className="text-2xl font-black text-white">{currentPrediction}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      AI Confidence
                    </span>
                    <span className="text-lg font-extrabold text-cyan-400">
                      {Math.round(currentConfidence * 100)}%
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
            aria-label="Upload hand sign image for AI inference"
          />

          {/* Action & Device Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!isTranslating ? (
              <button
                type="button"
                onClick={startRealDatasetStream}
                disabled={!isOnline}
                className="flex-1 min-w-[200px] py-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-extrabold text-sm shadow-xl shadow-cyan-500/20 hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Activity className="w-5 h-5" aria-hidden="true" />
                {isOnline ? 'Start Live Connected Translation' : 'Offline — Network Required'}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopAllStreams}
                className="flex-1 min-w-[200px] py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm shadow-xl shadow-rose-600/20 transition-all flex items-center justify-center gap-2"
              >
                <CameraOff className="w-5 h-5" aria-hidden="true" />
                Stop Live Translation
              </button>
            )}

            {cameras.length > 0 && (
              <select
                aria-label="Select Webcam Device"
                value={selectedDeviceId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedDeviceId(id);
                  if (isTranslating && cameraSource === 'webcam') startWebcam(id);
                }}
                className="px-3.5 py-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 text-xs font-bold focus:outline-none focus:border-cyan-500 max-w-[200px]"
              >
                {cameras.map((cam, idx) => (
                  <option key={cam.deviceId || idx} value={cam.deviceId}>
                    {cam.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 hover:text-white hover:border-slate-700 transition-all text-xs font-bold inline-flex items-center gap-2"
            >
              <Upload className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              Upload Image
            </button>

            <button
              type="button"
              onClick={() => checkBackend()}
              className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-all"
              title="Refresh AI Backend Connection"
              aria-label="Refresh AI Backend Connection"
            >
              <RefreshCw className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Supported Classes & Live Probabilities */}
          <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-300">
                Active Model Vocabulary ({backendInfo?.supported_signs_count || 11} signs):
                <span className="text-cyan-400 ml-2 font-mono">
                  {(backendInfo?.supported_signs || ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K']).join(', ')}
                </span>
              </span>
              <span className="text-slate-400">Online URL: {activePublicUrl}</span>
            </div>

            {topProbs.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {topProbs.map(([sign, prob]) => (
                  <div key={sign} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className="text-white">{sign}</span>
                      <span className="text-cyan-400">{Math.round(prob * 100)}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${Math.round(prob * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 1 Column: Active Sentence & Speech Controls */}
        <div className="space-y-6">
          <div className="glass-panel p-6 rounded-3xl border border-slate-800 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h2 className="text-lg font-extrabold text-white">Active Sentence</h2>
              <button
                type="button"
                onClick={() => setSentenceWords([])}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 transition-all"
                title="Clear Sentence (Alt+C)"
                aria-label="Clear active sentence"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div
              aria-live="polite"
              aria-label="Recognized sign sentence"
              className="min-h-[140px] p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-wrap items-start gap-2"
            >
              {sentenceWords.length === 0 ? (
                <span className="text-slate-400 text-xs italic">
                  Recognized signs from your camera, phone, or live hand stream will appear here...
                </span>
              ) : (
                sentenceWords.map((word, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-extrabold text-sm"
                  >
                    {word}
                  </span>
                ))
              )}
            </div>

            <div>
              <label
                htmlFor="translate-confidence"
                className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2"
              >
                Confidence Threshold: {Math.round(settings.confidenceThreshold * 100)}%
              </label>
              <input
                id="translate-confidence"
                type="range"
                min="0.40"
                max="0.95"
                step="0.05"
                value={settings.confidenceThreshold}
                onChange={(e) => updateSettings({ confidenceThreshold: parseFloat(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => speakText(sentenceWords.join(' '))}
                disabled={sentenceWords.length === 0}
                className="w-full py-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 font-extrabold text-sm hover:border-cyan-500/50 hover:text-white transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Volume2 className="w-5 h-5 text-cyan-400" aria-hidden="true" />
                Speak Sentence (Alt+V)
              </button>

              <button
                type="button"
                onClick={() => setFullscreenSentenceModal(true)}
                disabled={sentenceWords.length === 0}
                className="w-full py-3.5 rounded-2xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-extrabold text-sm hover:bg-cyan-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
                Show Big Text Card to Listener
              </button>

              <button
                type="button"
                onClick={handleSaveToHistory}
                disabled={sentenceWords.length === 0}
                className="w-full py-3.5 rounded-2xl bg-slate-800 border border-slate-700 text-white font-extrabold text-sm hover:bg-slate-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Save className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                Save to History (Alt+H)
              </button>

              {savedSuccessMessage && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold text-center"
                >
                  {savedSuccessMessage}
                </div>
              )}
            </div>
          </div>

          {/* Two-Way Listener Reply Box */}
          <div className="glass-panel p-5 rounded-3xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <h3 className="text-sm font-extrabold text-white">Listener Reply (Voice → Text)</h3>
              </div>
              <button
                type="button"
                onClick={toggleListenerMic}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 ${
                  isListeningReply
                    ? 'bg-rose-600 text-white'
                    : 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30'
                }`}
              >
                {isListeningReply ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {isListeningReply ? 'Stop Mic' : 'Listen'}
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleaned = replyDraft.trim();
                if (!cleaned) return;
                setListenerReplies((prev) => [cleaned, ...prev].slice(0, 6));
                setReplyDraft('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                placeholder="Or let listener type reply here..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                Show
              </button>
            </form>

            {listenerReplies.length > 0 ? (
              <div className="space-y-2 max-h-36 overflow-y-auto">
                {listenerReplies.map((reply, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl border text-sm font-bold ${
                      idx === 0
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 text-xs'
                    }`}
                  >
                    {reply}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                Let the other person speak or type back so both sides stay in conversation.
              </p>
            )}
          </div>

          {!backendAvailable && (
            <div className="p-6 rounded-3xl bg-slate-900/90 border border-amber-500/30 space-y-3">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                <span>Backend Connection Notice</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Could not reach AI backend at <code className="text-cyan-400 font-mono">{settings.backendUrl}</code>.
              </p>
              <button
                type="button"
                onClick={() => switchConnectionMode('online')}
                className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-extrabold text-xs hover:opacity-90"
              >
                Reconnect Online Backend
              </button>
            </div>
          )}
        </div>
      </div>

      {fullscreenSentenceModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen Translated Sign Message"
          className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center"
        >
          <button
            type="button"
            onClick={() => setFullscreenSentenceModal(false)}
            aria-label="Close fullscreen message"
            className="absolute top-6 right-6 p-3 rounded-2xl bg-slate-800 text-white hover:bg-slate-700"
          >
            <X className="w-6 h-6" />
          </button>
          <span className="text-xs font-bold uppercase tracking-widest text-cyan-400 mb-4">
            SignSpeak Translated Message
          </span>
          <p className="text-4xl sm:text-6xl lg:text-7xl font-black text-white max-w-5xl leading-tight break-words">
            {sentenceWords.join(' ')}
          </p>
          <button
            type="button"
            onClick={() => speakText(sentenceWords.join(' '))}
            className="mt-8 px-8 py-4 rounded-2xl bg-cyan-500 text-slate-950 font-black text-lg inline-flex items-center gap-3"
          >
            <Volume2 className="w-6 h-6" />
            Speak Aloud
          </button>
        </div>
      )}
    </div>
  );
};
