import { IMPORTANT_QUICK_SIGN_NAMES, MOBILE_ISL_SIGNS, MOBILE_LEARN_WORD_SIGNS } from '../data/islSigns';

describe('ISL Mobile Sign Dictionary Integrity', () => {
  it('contains expanded practical real-life signs without A-Z alphabet letters', () => {
    expect(MOBILE_ISL_SIGNS.length).toBe(214);
    expect(MOBILE_LEARN_WORD_SIGNS.length).toBe(200);

    const alphabetItems = MOBILE_ISL_SIGNS.filter((item) =>
      /^Letter\s+[A-Z]$/i.test(item.name)
    );
    expect(alphabetItems).toHaveLength(0);

    const learnNumbers = MOBILE_LEARN_WORD_SIGNS.filter(
      (item) => item.category === 'Basic' || /^Number\s+\d+$/i.test(item.name)
    );
    expect(learnNumbers).toHaveLength(0);
  });

  it('every sign has a non-empty name, category, description, and gestureHint', () => {
    const validCategories = ['Basic', 'People', 'Food', 'Places', 'Emergency', 'Phrases'];
    const ids = new Set<string>();

    MOBILE_ISL_SIGNS.forEach((sign) => {
      expect(sign.id).toBeTruthy();
      expect(ids.has(sign.id)).toBe(false);
      ids.add(sign.id);

      expect(sign.name.trim().length).toBeGreaterThan(0);
      expect(validCategories).toContain(sign.category);
      expect(sign.gestureHint.trim().length).toBeGreaterThan(0);
      expect(sign.description.trim().length).toBeGreaterThan(0);
      expect(['Easy', 'Medium', 'Hard']).toContain(sign.difficulty);
    });
  });

  it('has curated quick-learn starter signs matching the dataset', () => {
    expect(IMPORTANT_QUICK_SIGN_NAMES.length).toBe(12);
    const names = new Set(MOBILE_ISL_SIGNS.map((s) => s.name));
    IMPORTANT_QUICK_SIGN_NAMES.forEach((qName) => {
      expect(names.has(qName)).toBe(true);
    });
  });
});
