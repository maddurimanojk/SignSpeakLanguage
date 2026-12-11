import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, borderRadius } from '../theme';
import { PredictionResponse } from '../types';

interface Props {
  prediction: PredictionResponse | null;
}

export const PredictionBadge: React.FC<Props> = ({ prediction }) => {
  const hasHand = Boolean(
    prediction &&
      prediction.hand_detected &&
      prediction.sign &&
      prediction.sign !== 'READY' &&
      prediction.sign !== 'NO_HAND_DETECTED'
  );
  const displaySign = hasHand ? prediction!.sign : 'Waiting for Hand';
  const confidence = hasHand && prediction ? Math.round(prediction.confidence * 100) : 0;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.headerLabel}>DETECTED SIGN</Text>
      </View>

      <Text style={styles.signText}>{displaySign}</Text>

      {hasHand && confidence > 0 && (
        <View style={styles.meterContainer}>
          <View style={styles.meterBarBackground}>
            <View style={[styles.meterBarFill, { width: `${confidence}%` }]} />
          </View>
          <Text style={styles.confidenceText}>Confidence: {confidence}%</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginVertical: spacing.sm,
    alignItems: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: spacing.xs,
  },
  headerLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
    letterSpacing: 1.2,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  demoBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderColor: colors.warning,
    borderWidth: 1,
  },
  realBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderColor: colors.accent,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  signText: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.textPrimary,
    marginVertical: spacing.xs,
    letterSpacing: 1,
    textAlign: 'center',
  },
  meterContainer: {
    width: '100%',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  meterBarBackground: {
    width: '100%',
    height: 8,
    backgroundColor: '#0F172A',
    borderRadius: 4,
    overflow: 'hidden',
  },
  meterBarFill: {
    height: '100%',
    backgroundColor: colors.accent,
    borderRadius: 4,
  },
  confidenceText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    fontWeight: '600',
  },
});
