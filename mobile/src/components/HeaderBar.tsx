import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, LogIn, LogOut, Wifi, WifiOff } from 'lucide-react-native';
import { colors, spacing, borderRadius } from '../theme';
import { useAuth } from '../context/AuthContext';
import { checkBackendHealth, getActiveBackendState } from '../services/api';

interface Props {
  title: string;
  showBack?: boolean;
  isBackendConnected?: boolean;
}

export const HeaderBar: React.FC<Props> = ({ title, showBack = false, isBackendConnected }) => {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const [liveConnected, setLiveConnected] = useState<boolean>(
    isBackendConnected ?? getActiveBackendState().isConnected
  );
  const [checking, setChecking] = useState<boolean>(false);

  const syncOnlineState = async () => {
    setChecking(true);
    try {
      const res = await checkBackendHealth();
      setLiveConnected(res.isAvailable);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (typeof isBackendConnected === 'boolean') {
      setLiveConnected(isBackendConnected);
    } else {
      syncOnlineState();
    }
  }, [isBackendConnected]);

  const handleAuthAction = async () => {
    if (isAuthenticated) {
      await logout();
      router.replace('/auth');
    } else {
      router.push('/auth');
    }
  };

  const firstName = user?.fullName ? user.fullName.split(' ')[0] : '';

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
        <Text style={styles.titleText} numberOfLines={1}>{title}</Text>
      </View>

      <View style={styles.rightRow}>
        <TouchableOpacity
          style={[styles.authBtn, isAuthenticated ? styles.logoutBtn : styles.loginBtn]}
          onPress={handleAuthAction}
          accessibilityLabel={isAuthenticated ? 'Logout' : 'Login or Register'}
        >
          {isAuthenticated ? (
            <>
              <Text style={styles.logoutText} numberOfLines={1}>
                {firstName} · Logout
              </Text>
              <LogOut size={12} color="#FCA5A5" />
            </>
          ) : (
            <>
              <LogIn size={12} color={colors.secondary} />
              <Text style={styles.loginText}>Login</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.statusBadge, liveConnected ? styles.connectedBadge : styles.disconnectedBadge]}
          onPress={syncOnlineState}
          accessibilityLabel="Check Online Connection"
        >
          {liveConnected ? (
            <>
              <Wifi size={12} color={colors.accent} />
              <Text style={[styles.statusText, { color: colors.accent }]}>
                {checking ? 'Syncing' : 'Online'}
              </Text>
            </>
          ) : (
            <>
              <WifiOff size={12} color={colors.warning} />
              <Text style={[styles.statusText, { color: colors.warning }]}>
                {checking ? 'Connecting' : 'Connect Online'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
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
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backBtn: {
    padding: spacing.xs,
  },
  titleText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  authBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  loginBtn: {
    backgroundColor: 'rgba(6, 182, 212, 0.14)',
    borderColor: 'rgba(6, 182, 212, 0.4)',
  },
  logoutBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
    maxWidth: 120,
  },
  loginText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondary,
  },
  logoutText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FCA5A5',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
  },
  connectedBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  disconnectedBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
