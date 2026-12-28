'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  KNOWN_SAMPLE_HIGHLIGHTS,
  MIGRATION_FLAG,
  isKnownSampleHighlight,
  removeKnownSampleHighlights,
  migrateSampleHighlights
} = require('../js/lib/samples.js');

describe('sample highlight detection', () => {
  it('recognizes the three known demo samples', () => {
    for (const sample of KNOWN_SAMPLE_HIGHLIGHTS) {
      assert.equal(isKnownSampleHighlight(sample), true);
    }
  });

  it('does not flag real user highlights that share only an id', () => {
    assert.equal(
      isKnownSampleHighlight({
        id: 1,
        text: '本物のハイライト',
        book: '本物の本',
        author: '実在の著者'
      }),
      false
    );
  });

  it('matches by text+book even if id drifted', () => {
    assert.equal(
      isKnownSampleHighlight({
        id: 999,
        text: KNOWN_SAMPLE_HIGHLIGHTS[0].text,
        book: KNOWN_SAMPLE_HIGHLIGHTS[0].book
      }),
      true
    );
  });
});

describe('sample migration', () => {
  it('removes known samples and leaves real highlights', () => {
    const mixed = [
      ...KNOWN_SAMPLE_HIGHLIGHTS,
      { id: 100, text: '本物', book: '本物の本', author: '著者' }
    ];
    const cleaned = removeKnownSampleHighlights(mixed);
    assert.equal(cleaned.length, 1);
    assert.equal(cleaned[0].book, '本物の本');
  });

  it('runs once and sets the migration flag key', () => {
    const first = migrateSampleHighlights(KNOWN_SAMPLE_HIGHLIGHTS, {});
    assert.equal(first.migrated, true);
    assert.equal(first.removedCount, 3);
    assert.equal(first.flag, MIGRATION_FLAG);
    assert.equal(first.highlights.length, 0);

    const second = migrateSampleHighlights(KNOWN_SAMPLE_HIGHLIGHTS, {
      [MIGRATION_FLAG]: true
    });
    assert.equal(second.migrated, false);
    assert.equal(second.removedCount, 0);
    // Already-migrated path does not re-filter; callers should not reintroduce samples.
    assert.equal(second.highlights.length, 3);
  });

  it('does not persist sample seeding — empty storage stays empty', () => {
    const result = migrateSampleHighlights([], {});
    assert.deepEqual(result.highlights, []);
    assert.equal(result.migrated, true);
  });
});
