'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeText,
  isDuplicate,
  filterNewHighlights,
  mergeHighlights
} = require('../js/lib/highlights.js');

describe('highlight dedupe helpers', () => {
  it('normalizes whitespace for comparison', () => {
    assert.equal(normalizeText('  a  b\nc  '), 'abc');
  });

  it('treats same book + normalized text as duplicate', () => {
    assert.equal(
      isDuplicate(
        { book: 'Book', text: 'hello  world' },
        { book: 'Book', text: 'hello world' }
      ),
      true
    );
    assert.equal(
      isDuplicate(
        { book: 'Book A', text: 'hello' },
        { book: 'Book B', text: 'hello' }
      ),
      false
    );
  });

  it('filters and merges like Amazon sync', () => {
    const existing = [{ id: 1, book: 'A', text: 'one' }];
    const incoming = [
      { id: 2, book: 'A', text: 'one' },
      { id: 3, book: 'A', text: 'two' }
    ];
    assert.equal(filterNewHighlights(existing, incoming).length, 1);
    const merged = mergeHighlights(existing, incoming);
    assert.equal(merged.addedCount, 1);
    assert.equal(merged.total, 2);
    assert.equal(merged.highlights[1].text, 'two');
  });
});
