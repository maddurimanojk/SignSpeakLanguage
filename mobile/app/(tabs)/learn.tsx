import React, { useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Search,
  Sparkles,
  Trophy,
  Volume2,
  X,
} from 'lucide-react-native';
import { HeaderBar } from '../../src/components/HeaderBar';
import { Card } from '../../src/components/Card';
import { HandSignDiagram } from '../../src/components/HandSignDiagram';
import { IMPORTANT_QUICK_SIGN_NAMES, MOBILE_LEARN_WORD_SIGNS } from '../../src/data/islSigns';
import { speakSentence } from '../../src/services/tts';
import { borderRadius, colors, spacing } from '../../src/theme';
import { ISLSignItem, SignCategory } from '../../src/types';

type FilterTab = 'Quick12' | 'All' | Exclude<SignCategory, 'Basic'>;
type LearnMethod = 'step' | 'flashcard' | 'quiz';

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'Quick12', label: '12 Important' },
  { key: 'All', label: `All ${MOBILE_LEARN_WORD_SIGNS.length} Words` },
  { key: 'People', label: 'People' },
  { key: 'Food', label: 'Food' },
  { key: 'Places', label: 'Places' },
  { key: 'Emergency', label: 'Emergency' },
  { key: 'Phrases', label: 'Phrases' },
];

export default function LearnScreen() {
  const router = useRouter();
  const [selectedTab, setSelectedTab] = useState<FilterTab>('All');
  const [learnMethod, setLearnMethod] = useState<LearnMethod>('step');
  const [flashRevealed, setFlashRevealed] = useState<boolean>(false);
  const [learnedIds, setLearnedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [quizDeck, setQuizDeck] = useState<{ target: ISLSignItem; options: string[] }[]>([]);
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState<number>(0);

  const filteredSigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list: ISLSignItem[];

    if (q.length > 0) {
      list = MOBILE_LEARN_WORD_SIGNS.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.gestureHint.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q)
      );
    } else if (selectedTab === 'Quick12') {
      const quickSet = new Set(IMPORTANT_QUICK_SIGN_NAMES);
      const quick = MOBILE_LEARN_WORD_SIGNS.filter((s) => quickSet.has(s.name));
      list = quick.length > 0 ? quick : MOBILE_LEARN_WORD_SIGNS.slice(0, 12);
    } else if (selectedTab === 'All') {
      list = MOBILE_LEARN_WORD_SIGNS;
    } else {
      list = MOBILE_LEARN_WORD_SIGNS.filter((s) => s.category === selectedTab);
    }

    return list;
  }, [selectedTab, searchQuery]);

  const safeIndex =
    filteredSigns.length > 0 ? Math.min(activeIndex, filteredSigns.length - 1) : 0;
  const activeSign = filteredSigns[safeIndex] || MOBILE_LEARN_WORD_SIGNS[0];

  const handleSelectTab = (tab: FilterTab) => {
    setSelectedTab(tab);
    setActiveIndex(0);
    setFlashRevealed(false);
  };

  const handleSpeak = (item: ISLSignItem, slow = false) => {
    speakSentence(item.name, slow ? { rate: 0.72 } : undefined);
  };

  const toggleLearned = (id: string) => {
    setLearnedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const startWordQuiz = () => {
    const pool = filteredSigns.length >= 4 ? filteredSigns : MOBILE_LEARN_WORD_SIGNS;
    const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(5, pool.length));
    const deck = picked.map((target) => {
      const distractors = MOBILE_LEARN_WORD_SIGNS.filter((s) => s.id !== target.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((s) => s.name);
      return { target, options: [target.name, ...distractors].sort(() => Math.random() - 0.5) };
    });
    setQuizDeck(deck);
    setQuizIndex(0);
    setQuizPicked(null);
    setQuizScore(0);
    setLearnMethod('quiz');
  };

  const renderHeaderSection = () => (
    <View style={styles.headerBlock}>
      {/* Info Banner confirming real-life word signs only (no numbers or alphabets) */}
      <View style={styles.infoBanner}>
        <Sparkles size={16} color={colors.secondary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.infoTitle}>
            Word Sign Learning · {MOBILE_LEARN_WORD_SIGNS.length} Real-Life Words
          </Text>
          <Text style={styles.infoSub}>
            Word &amp; daily phrase signs only (zero numbers or A–Z letters). Learned {learnedIds.length}/{MOBILE_LEARN_WORD_SIGNS.length}. Choose a learning method below.
          </Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Search size={16} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={(txt) => {
            setSearchQuery(txt);
            setActiveIndex(0);
            setFlashRevealed(false);
          }}
          placeholder="Search any word (Water, Help, Hospital, Happy, Mother...)"
          placeholderTextColor={colors.textMuted}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <X size={16} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Category Filter Row */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FILTER_TABS.map((tab) => {
          const isActive = !searchQuery.trim() && selectedTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.filterChip, isActive && styles.filterChipActive]}
              onPress={() => handleSelectTab(tab.key)}
            >
              <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Learning Method Selector */}
      <View style={styles.methodRow}>
        <TouchableOpacity
          style={[styles.methodChip, learnMethod === 'step' && styles.methodChipActive]}
          onPress={() => setLearnMethod('step')}
        >
          <BookOpen size={14} color={learnMethod === 'step' ? '#FFFFFF' : colors.secondary} />
          <Text style={[styles.methodText, learnMethod === 'step' && styles.filterTextActive]}>
            Step Lesson
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.methodChip, learnMethod === 'flashcard' && styles.methodChipActive]}
          onPress={() => {
            setFlashRevealed(false);
            setLearnMethod('flashcard');
          }}
        >
          <Layers size={14} color={learnMethod === 'flashcard' ? '#FFFFFF' : colors.secondary} />
          <Text style={[styles.methodText, learnMethod === 'flashcard' && styles.filterTextActive]}>
            Flashcard Flip
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.methodChip, learnMethod === 'quiz' && styles.methodChipActive]}
          onPress={startWordQuiz}
        >
          <Trophy size={14} color={learnMethod === 'quiz' ? '#FFFFFF' : colors.warning} />
          <Text style={[styles.methodText, learnMethod === 'quiz' && styles.filterTextActive]}>
            Word Quiz
          </Text>
        </TouchableOpacity>
      </View>

      {/* Interactive Quiz Card OR Step/Flashcard Sign Card */}
      {learnMethod === 'quiz' && quizDeck.length > 0 ? (
        <Card style={styles.featuredCard}>
          <View style={styles.featuredTopRow}>
            <View style={styles.catBadge}>
              <Text style={styles.catText}>
                Word Quiz {Math.min(quizIndex + 1, quizDeck.length)}/{quizDeck.length}
              </Text>
            </View>
            <Text style={styles.counterText}>Score: {quizScore}/{quizDeck.length}</Text>
          </View>
          {quizIndex >= quizDeck.length ? (
            <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md }}>
              <Trophy size={32} color={colors.warning} />
              <Text style={styles.infoTitle}>
                Quiz Complete! Score {quizScore} / {quizDeck.length}
              </Text>
              <TouchableOpacity style={styles.speakBtn} onPress={startWordQuiz}>
                <Text style={styles.speakBtnText}>Play New 5-Word Quiz</Text>
              </TouchableOpacity>
            </View>
          ) : (
            (() => {
              const qItem = quizDeck[quizIndex];
              return (
                <View style={{ gap: spacing.sm }}>
                  <HandSignDiagram sign={qItem.target} />
                  <Text style={styles.featuredDesc}>Which word matches this hand diagram?</Text>
                  {qItem.options.map((opt) => {
                    const isPicked = quizPicked === opt;
                    const isAnswer = opt === qItem.target.name;
                    const bg =
                      quizPicked !== null
                        ? isAnswer
                          ? 'rgba(16,185,129,0.22)'
                          : isPicked
                          ? 'rgba(239,68,68,0.2)'
                          : colors.background
                        : colors.background;
                    return (
                      <TouchableOpacity
                        key={opt}
                        disabled={quizPicked !== null}
                        onPress={() => {
                          setQuizPicked(opt);
                          if (isAnswer) {
                            setQuizScore((s) => s + 1);
                            toggleLearned(qItem.target.id);
                            handleSpeak(qItem.target, true);
                          }
                        }}
                        style={[styles.hintBox, { backgroundColor: bg }]}
                      >
                        <Text style={[styles.hintText, { fontWeight: '800' }]}>{opt}</Text>
                      </TouchableOpacity>
                    );
                  })}
                  {quizPicked !== null && (
                    <TouchableOpacity
                      style={styles.practiceBtn}
                      onPress={() => {
                        setQuizIndex((i) => i + 1);
                        setQuizPicked(null);
                      }}
                    >
                      <Text style={styles.speakBtnText}>
                        {quizIndex + 1 >= quizDeck.length ? 'Finish Quiz' : 'Next Word'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })()
          )}
        </Card>
      ) : (
        activeSign && (
          <Card style={styles.featuredCard}>
            <View style={styles.featuredTopRow}>
              <View style={styles.catBadge}>
                <Text style={styles.catText}>{activeSign.category}</Text>
              </View>
              <Text style={styles.counterText}>
                Word {safeIndex + 1} of {Math.max(filteredSigns.length, 1)}
              </Text>
              <View
                style={[
                  styles.diffBadge,
                  {
                    borderColor:
                      activeSign.difficulty === 'Easy' ? colors.accent : colors.warning,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.diffText,
                    {
                      color:
                        activeSign.difficulty === 'Easy' ? colors.accent : colors.warning,
                    },
                  ]}
                >
                  {activeSign.difficulty}
                </Text>
              </View>
            </View>

            {learnMethod === 'flashcard' && !flashRevealed ? (
              <TouchableOpacity
                style={[styles.hintBox, { alignItems: 'center', paddingVertical: 28 }]}
                onPress={() => {
                  setFlashRevealed(true);
                  handleSpeak(activeSign, true);
                }}
              >
                <Layers size={28} color={colors.secondary} />
                <Text style={[styles.signName, { marginTop: 8 }]}>{activeSign.name}</Text>
                <Text style={[styles.featuredDesc, { textAlign: 'center', marginTop: 4 }]}>
                  Practice this sign from memory, then tap here to reveal the hand picture and steps.
                </Text>
              </TouchableOpacity>
            ) : (
              <>
                <HandSignDiagram sign={activeSign} />
                <Text style={styles.featuredDesc}>{activeSign.description}</Text>
                <View style={styles.hintBox}>
                  <Text style={styles.hintTitle}>HOW TO DO THIS SIGN</Text>
                  <Text style={styles.hintText}>{activeSign.gestureHint}</Text>
                </View>
              </>
            )}

            <View style={styles.featuredActions}>
              <TouchableOpacity
                style={styles.speakBtn}
                onPress={() => handleSpeak(activeSign, true)}
              >
                <Volume2 size={18} color="#FFFFFF" />
                <Text style={styles.speakBtnText}>Hear Slow</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.practiceBtn}
                onPress={() => {
                  toggleLearned(activeSign.id);
                  if (safeIndex < filteredSigns.length - 1) {
                    setActiveIndex((i) => i + 1);
                    setFlashRevealed(false);
                  } else {
                    router.push({
                      pathname: '/(tabs)/translate',
                      params: { sign: activeSign.name, category: activeSign.category },
                    });
                  }
                }}
              >
                <CheckCircle2 size={18} color="#FFFFFF" />
                <Text style={styles.speakBtnText}>Got It &amp; Next</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.navRow}>
              <TouchableOpacity
                style={[styles.navBtn, safeIndex <= 0 && styles.navBtnDisabled]}
                disabled={safeIndex <= 0}
                onPress={() => {
                  setFlashRevealed(false);
                  setActiveIndex((i) => Math.max(0, i - 1));
                }}
              >
                <ChevronLeft size={18} color={colors.textPrimary} />
                <Text style={styles.navBtnText}>Previous</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navBtn}
                onPress={() =>
                  router.push({
                    pathname: '/(tabs)/translate',
                    params: { sign: activeSign.name, category: activeSign.category },
                  })
                }
              >
                <Camera size={16} color={colors.secondary} />
                <Text style={styles.navBtnText}>Camera Check</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.navBtn,
                  safeIndex >= filteredSigns.length - 1 && styles.navBtnDisabled,
                ]}
                disabled={safeIndex >= filteredSigns.length - 1}
                onPress={() => {
                  setFlashRevealed(false);
                  setActiveIndex((i) => Math.min(filteredSigns.length - 1, i + 1));
                }}
              >
                <Text style={styles.navBtnText}>Next</Text>
                <ChevronRight size={18} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </Card>
        )
      )}

      <Text style={styles.listHeading}>
        ALL MATCHING WORD SIGNS ({filteredSigns.length}) · TAP TO LEARN
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <HeaderBar title="Learn ISL Signs" />

      <FlatList
        data={filteredSigns}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeaderSection}
        contentContainerStyle={styles.listContent}
        initialNumToRender={10}
        maxToRenderPerBatch={12}
        windowSize={7}
        ListEmptyComponent={
          <Card style={styles.emptyCard}>
            <BookOpen size={28} color={colors.textMuted} />
            <Text style={styles.emptyText}>No matching sign found. Try another search.</Text>
          </Card>
        }
        renderItem={({ item, index }) => {
          const isSelected = activeSign?.id === item.id;
          return (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setActiveIndex(index)}
            >
              <Card style={isSelected ? { ...styles.signCard, ...styles.signCardSelected } : styles.signCard}>
                <View style={styles.signHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.signName}>{item.name}</Text>
                    <View style={styles.inlineMeta}>
                      <View style={styles.catBadge}>
                        <Text style={styles.catText}>{item.category}</Text>
                      </View>
                      <Text style={styles.diffLabel}>{item.difficulty}</Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.miniSpeakBtn}
                    onPress={() => handleSpeak(item)}
                    accessibilityLabel={`Hear ${item.name}`}
                  >
                    <Volume2 size={16} color={colors.secondary} />
                    <Text style={styles.miniSpeakText}>Hear</Text>
                  </TouchableOpacity>
                </View>

                <HandSignDiagram sign={item} compact />

                <View style={styles.compactHintBox}>
                  <Text style={styles.compactHintText}>👉 {item.gestureHint}</Text>
                </View>
              </Card>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  headerBlock: {
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: 'rgba(6, 182, 212, 0.1)',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.3)',
    padding: spacing.md,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  infoSub: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 14,
  },
  filterRow: {
    gap: spacing.xs,
    paddingVertical: 4,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  methodRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  methodChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  methodChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  methodText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  featuredCard: {
    gap: spacing.sm,
    borderColor: 'rgba(6, 182, 212, 0.4)',
  },
  featuredTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counterText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  featuredDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  hintBox: {
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  hintTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.accent,
    marginBottom: 4,
    letterSpacing: 0.6,
  },
  hintText: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 19,
  },
  featuredActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  speakBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    paddingVertical: 11,
    borderRadius: borderRadius.md,
  },
  practiceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 11,
    borderRadius: borderRadius.md,
  },
  speakBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    borderRadius: borderRadius.md,
    paddingVertical: 10,
  },
  navBtnDisabled: {
    opacity: 0.4,
  },
  navBtnText: {
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
  listHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.7,
    marginTop: spacing.xs,
  },
  signCard: {
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  signCardSelected: {
    borderColor: colors.secondary,
    borderWidth: 1.5,
  },
  signHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  inlineMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 4,
  },
  signName: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  catBadge: {
    backgroundColor: 'rgba(6, 182, 212, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  catText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
    textTransform: 'uppercase',
  },
  diffBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  diffText: {
    fontSize: 10,
    fontWeight: '700',
  },
  diffLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
  },
  miniSpeakBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(6, 182, 212, 0.14)',
    borderColor: 'rgba(6, 182, 212, 0.35)',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.sm,
  },
  miniSpeakText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
  },
  compactHintBox: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  compactHintText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  emptyCard: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13,
  },
});
