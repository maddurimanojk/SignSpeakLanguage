import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LogIn, UserPlus, Sparkles, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/context/AuthContext';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { borderRadius, colors, spacing } from '../src/theme';

export default function AuthScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { login, register } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>(
    params.mode === 'register' ? 'register' : 'login'
  );

  useEffect(() => {
    if (params.mode === 'register' || params.mode === 'login') {
      setMode(params.mode);
    }
  }, [params.mode]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMsg(null);
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await register(fullName, email, password)
          : await login(email, password);

      if (!res.ok) {
        setErrorMsg(res.error || 'Authentication failed.');
        return;
      }

      router.replace('/(tabs)');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandBox}>
            <View style={styles.badge}>
              <Sparkles size={14} color={colors.secondary} />
              <Text style={styles.badgeText}>SignSpeak AI Account</Text>
            </View>
            <Text style={styles.heading}>
              {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
            </Text>
            <Text style={styles.subheading}>
              {mode === 'login'
                ? 'Sign in to access ISL learning guides, saved history, and camera translation.'
                : 'Register once to save your learning progress and history on this device.'}
            </Text>
          </View>

          <Card style={styles.formCard}>
            {/* Tab Switch: Login vs Register */}
            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
                onPress={() => switchMode('login')}
              >
                <LogIn size={16} color={mode === 'login' ? '#FFFFFF' : colors.textSecondary} />
                <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
                  Login
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabBtn, mode === 'register' && styles.tabBtnActive]}
                onPress={() => switchMode('register')}
              >
                <UserPlus
                  size={16}
                  color={mode === 'register' ? '#FFFFFF' : colors.textSecondary}
                />
                <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>
                  Register
                </Text>
              </TouchableOpacity>
            </View>

            {errorMsg && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {mode === 'register' && (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Enter your name (e.g. Manoj)"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                />
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="At least 4 characters"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                autoCapitalize="none"
              />
            </View>

            <Button
              title={
                submitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Login to SignSpeak AI'
                  : 'Create Account & Start'
              }
              onPress={handleSubmit}
              disabled={submitting}
              icon={
                mode === 'login' ? (
                  <LogIn size={18} color="#FFFFFF" />
                ) : (
                  <UserPlus size={18} color="#FFFFFF" />
                )
              }
              style={styles.submitBtn}
            />

            <TouchableOpacity
              style={styles.switchLink}
              onPress={() => switchMode(mode === 'login' ? 'register' : 'login')}
            >
              <Text style={styles.switchLinkText}>
                {mode === 'login'
                  ? "Don't have an account? Tap Register above"
                  : 'Already registered? Tap Login above'}
              </Text>
            </TouchableOpacity>
          </Card>

          <Button
            title="Continue as Guest (No Login)"
            variant="outline"
            onPress={() => router.replace('/(tabs)')}
            icon={<ArrowRight size={18} color={colors.textPrimary} />}
            style={styles.guestBtn}
          />

          <View style={styles.footerInfo}>
            <ShieldCheck size={14} color={colors.accent} />
            <Text style={styles.footerText}>
              You can Register, Login, or Logout anytime from the top header or Settings.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    justifyContent: 'center',
    flexGrow: 1,
  },
  brandBox: {
    marginBottom: spacing.lg,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(6, 182, 212, 0.15)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    marginBottom: spacing.sm,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
  },
  heading: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  subheading: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  formCard: {
    marginBottom: spacing.md,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    padding: 4,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: borderRadius.sm,
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '600',
  },
  fieldGroup: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.textPrimary,
  },
  submitBtn: {
    marginTop: spacing.xs,
  },
  switchLink: {
    marginTop: spacing.md,
    alignItems: 'center',
  },
  switchLinkText: {
    fontSize: 13,
    color: colors.secondary,
    fontWeight: '600',
  },
  guestBtn: {
    marginBottom: spacing.md,
  },
  footerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 12,
    color: colors.textMuted,
    flexShrink: 1,
    textAlign: 'center',
  },
});
