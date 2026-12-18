import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Clock, Trash2, Volume2, Calendar, Award, Wifi, WifiOff, RefreshCw } from 'lucide-react-native';
import { HeaderBar } from '../../src/components/HeaderBar';
import { Card } from '../../src/components/Card';
import { colors, spacing, borderRadius } from '../../src/theme';
import { TranslationHistoryItem } from '../../src/types';
import { getTranslationHistory, deleteTranslationItem, clearAllTranslationHistory } from '../../src/services/storage';
import { syncHistoryWithCloud, deleteMobileHistoryInCloud } from '../../src/services/api';
import { speakSentence } from '../../src/services/tts';

export default function HistoryScreen() {
  const [history, setHistory] = useState<TranslationHistoryItem[]>([]);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'offline'>('syncing');
  const [syncModeLabel, setSyncModeLabel] = useState<string>('Checking wireless sync...');

  const loadAndSyncHistory = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const localData = await getTranslationHistory();
      setHistory(localData);
      const res = await syncHistoryWithCloud(localData);
      if (res.synced) {
        setHistory(res.records);
        setSyncStatus('synced');
        setSyncModeLabel(
          `${res.storageMode === 'usb_localhost' ? 'USB Localhost' : 'Wireless Synced'} · Rev ${res.appRevision}`
        );
      } else {
        setSyncStatus('offline');
        setSyncModeLabel('Offline Local Queue');
      }
    } finally {
      if (showSpinner) setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadAndSyncHistory(false);
      const timer = setInterval(() => {
        void loadAndSyncHistory(false);
      }, 5000);
      return () => clearInterval(timer);
    }, [loadAndSyncHistory])
  );

  const handleDelete = async (id: string) => {
    const updated = await deleteTranslationItem(id);
    setHistory(updated);
    void deleteMobileHistoryInCloud(id, false);
  };

  const handleClearAll = async () => {
    await clearAllTranslationHistory();
    setHistory([]);
    void deleteMobileHistoryInCloud(undefined, true);
  };

  const handleSpeak = (text: string) => {
    speakSentence(text);
  };

  const formatDateTime = (raw: string) => {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toLocaleString();
    }
    return raw;
  };

  return (
    <View style={styles.container}>
      <HeaderBar title="Translation History" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadAndSyncHistory(true)}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.syncBanner}>
          <View style={styles.syncLeft}>
            {syncStatus === 'offline' ? (
              <WifiOff size={14} color={colors.warning} />
            ) : (
              <Wifi size={14} color={colors.accent} />
            )}
            <Text style={styles.syncText}>{syncModeLabel}</Text>
          </View>
          <TouchableOpacity
            onPress={() => void loadAndSyncHistory(true)}
            style={styles.syncBtn}
          >
            <RefreshCw size={12} color={colors.primary} />
            <Text style={styles.syncBtnText}>Sync</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.topRow}>
          <Text style={styles.countText}>SAVED LOGS ({history.length})</Text>
          {history.length > 0 && (
            <TouchableOpacity onPress={handleClearAll} style={styles.clearAllBtn}>
              <Trash2 size={14} color={colors.danger} />
              <Text style={styles.clearAllText}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>

        {history.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Clock size={40} color={colors.textSecondary} />
            <Text style={styles.emptyTitle}>No History Recorded</Text>
            <Text style={styles.emptyDesc}>
              Your live sign language translations from Localhost, Vercel, or Mobile will automatically sync here.
            </Text>
          </Card>
        ) : (
          history.map((item) => (
            <Card key={item.id} style={styles.historyCard}>
              <View style={styles.itemTopRow}>
                <View style={styles.dateRow}>
                  <Calendar size={14} color={colors.secondary} />
                  <Text style={styles.dateText}>{formatDateTime(item.dateTime)}</Text>
                </View>
                <View style={styles.rightMetaRow}>
                  {item.source ? (
                    <View style={styles.sourceBadge}>
                      <Text style={styles.sourceText}>{item.source.toUpperCase()}</Text>
                    </View>
                  ) : null}
                  <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.deleteBtn}>
                    <Trash2 size={16} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.sentenceText}>{item.sentence}</Text>

              <View style={styles.metaRow}>
                <View style={styles.metaBadge}>
                  <Award size={12} color={colors.accent} />
                  <Text style={styles.metaText}>Confidence: {Math.round(item.confidence * 100)}%</Text>
                </View>

                <Text style={styles.durationText}>{item.durationSeconds}s duration</Text>

                <TouchableOpacity onPress={() => handleSpeak(item.sentence)} style={styles.speakBtn}>
                  <Volume2 size={16} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.md,
  },
  syncBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginBottom: spacing.sm,
  },
  syncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.sm,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
  },
  syncBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  rightMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sourceBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  sourceText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.accent,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
    letterSpacing: 1.1,
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 4,
  },
  clearAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.danger,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    marginTop: spacing.md,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.sm,
  },
  emptyDesc: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
    maxWidth: 260,
  },
  historyCard: {
    marginBottom: spacing.sm,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  deleteBtn: {
    padding: 4,
  },
  sentenceText: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    marginVertical: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceBorder,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: colors.accent,
    fontWeight: '600',
  },
  durationText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  speakBtn: {
    padding: 4,
  },
});
