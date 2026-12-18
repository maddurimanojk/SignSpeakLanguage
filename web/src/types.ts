export type SignCategory = 'Basic' | 'People' | 'Food' | 'Places' | 'Emergency' | 'Phrases';

export interface ISLSignItem {
  id: string;
  name: string;
  category: SignCategory;
  description: string;
  gestureHint: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  isModelSupported?: boolean;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface PredictionResponse {
  sign: string;
  confidence: number;
  is_valid: boolean;
  inference_mode: string;
  all_probabilities?: Record<string, number>;
  landmarks?: number[][];
  hand_detected?: boolean;
  message?: string;
}

export interface TranslationRecord {
  id: string;
  userId: string;
  dateTime: string;
  sentence: string;
  confidence: number;
  durationSeconds: number;
  signCount: number;
  status: 'Completed' | 'Processing' | 'Failed';
  source?: 'localhost' | 'vercel' | 'mobile' | string;
  updatedAt?: string;
}

export interface WirelessSyncState {
  status: 'synced' | 'syncing' | 'offline';
  lastSyncedAt: string | null;
  storageMode: string;
  appRevision: number;
  manifestMessage: string;
}

export interface BackendHealthResponse {
  status: string;
  service: string;
  version: string;
  model_loaded?: boolean;
  inference_mode: string;
  model_name: string;
  classes_count: number;
  supported_signs_count: number;
  supported_signs: string[];
  public_url?: string;
}

export type ConnectionMode = 'localhost' | 'online' | 'custom';
export type TextScale = 'normal' | 'large' | 'xlarge';

export interface UserSettings {
  speechRate: number;
  speechPitch: number;
  speechVolume: number;
  speechVoiceURI?: string;
  confidenceThreshold: number;
  backendUrl: string;
  connectionMode: ConnectionMode;
  autoSpeak: boolean;
  highContrast: boolean;
  textScale: TextScale;
  reduceMotion: boolean;
  screenReaderAnnouncements: boolean;
}
