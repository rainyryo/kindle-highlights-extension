/**
 * Sample highlight definitions and one-time cleanup for v2.2.0.
 * UMD: works in the browser (script tag) and in Node tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HighlightZenSamples = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Known demo samples that v2.1.1 incorrectly persisted into storage. */
  const KNOWN_SAMPLE_HIGHLIGHTS = [
    {
      id: 1,
      text: '人生で最も大切なことは、自分が何を望んでいるかを知ることではなく、自分が何者であるかを知ることである。',
      book: '自己発見の旅',
      author: '山田太郎'
    },
    {
      id: 2,
      text: "The only way to do great work is to love what you do. If you haven't found it yet, keep looking. Don't settle.",
      book: 'Steve Jobs',
      author: 'Walter Isaacson'
    },
    {
      id: 3,
      text: '読書とは、他人の頭で考えることである。しかし、自分の頭で考えることを学ぶためには、まず他人の頭で考えることを学ばねばならない。',
      book: '読書について',
      author: 'ショーペンハウアー'
    }
  ];

  const MIGRATION_FLAG = 'sampleDataMigratedV220';

  function normalize(str) {
    return String(str || '').replace(/\s+/g, '').trim();
  }

  function isKnownSampleHighlight(highlight) {
    if (!highlight) return false;
    return KNOWN_SAMPLE_HIGHLIGHTS.some((sample) => {
      const idMatch = Number(highlight.id) === Number(sample.id);
      const textMatch = normalize(highlight.text) === normalize(sample.text);
      const bookMatch = normalize(highlight.book) === normalize(sample.book);
      // Match by id+book or by exact text+book to avoid deleting real user data
      // that happens to share an id after a regenerate.
      return (idMatch && bookMatch) || (textMatch && bookMatch);
    });
  }

  function removeKnownSampleHighlights(highlights) {
    const list = Array.isArray(highlights) ? highlights : [];
    return list.filter((h) => !isKnownSampleHighlight(h));
  }

  /**
   * One-time migration: strip known samples from stored highlights.
   * Returns { highlights, migrated, removedCount }.
   */
  function migrateSampleHighlights(highlights, flags) {
    const alreadyMigrated = !!(flags && flags[MIGRATION_FLAG]);
    if (alreadyMigrated) {
      return {
        highlights: Array.isArray(highlights) ? highlights : [],
        migrated: false,
        removedCount: 0,
        flag: MIGRATION_FLAG
      };
    }
    const before = Array.isArray(highlights) ? highlights : [];
    const after = removeKnownSampleHighlights(before);
    return {
      highlights: after,
      migrated: true,
      removedCount: before.length - after.length,
      flag: MIGRATION_FLAG
    };
  }

  return {
    KNOWN_SAMPLE_HIGHLIGHTS,
    MIGRATION_FLAG,
    isKnownSampleHighlight,
    removeKnownSampleHighlights,
    migrateSampleHighlights
  };
});
