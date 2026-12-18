import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Wifi, WifiOff } from 'lucide-react-native';
import { colors, spacing, borderRadius } from '../theme';
import { checkBackendHealth, getActiveBackendState } from '../services/api';

interface Props {
  title: string;
  showBack?: boolean;
  isBackendConnected?: boolean;
}

export const HeaderBar: React.FC<Props> = ({ title, showBack = false, isBackendConnected }) => {
  const router = useRouter();
  const initialState = getActiveBackendState();
  const [liveConnected, setLiveConnected] = useState<boolean>(
    isBackendConnected ?? initialState.isConnected
  );
  const [hasInternet, setHasInternet] = useState<boolean>(initialState.hasInternet);
  const [checking, setChecking] = useState<boolean>(false);

  const syncOnlineState = async () => {
    setChecking(true);
    try {
      const res = await checkBackendHealth();
      setLiveConnected(res.isAvailable);
      setHasInternet(res.hasInternet);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (typeof isBackendConnected === 'boolean') {
      setLiveConnected(isBackendConnected);
    }
    syncOnlineState();

    const intervalId = setInterval(() => {
      syncOnlineState();
    }, 10000);

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncOnlineState();
      }
    });

    return () => {
      clearInterval(intervalId);
      sub.remove();
    };
  }, [isBackendConnected]);

  const badgeStyle = !hasInternet
    ? styles.offlineNoNetBadge
    : liveConnected
    ? styles.connectedBadge
    : styles.disconnectedBadge;

  const badgeColor = !hasInternet
    ? '#FCA5A5'
    : liveConnected
    ? colors.accent
    : colors.warning;

  const badgeLabel = checking
    ? 'Checking...'
    : !hasInternet
    ? 'Net OFF · Offline'
    : liveConnected
    ? 'Wireless · Synced'
    : 'Net ON · Reconnect';

  return (
    <View style={styles.container}>
      <View style={styles.leftRow}>
        {showBack && (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel="Go Back"
          >
            <ArrowLeft size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        )}
        <Text style={styles.titleText} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.statusBadge, badgeStyle]}
        onPress={syncOnlineState}
        accessibilityLabel="Check Internet and Online Connection"
      >
        {hasInternet && liveConnected ? (
          <Wifi size={12} color={badgeColor} />
        ) : (
          <WifiOff size={12} color={badgeColor} />
        )}
        <Text style={[styles.statusText, { color: badgeColor }]}>{badgeLabel}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceBorder,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 1,
  },
  backBtn: {
    padding: spacing.xs,
  },
  titleText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: borderRadius.sm,
  },
  connectedBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
  },
  disconnectedBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
  },
  offlineNoNetBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
