'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  parseClippingDate,
  parseTitleLine,
  entryType,
  parseClippings
} = require('../js/lib/clippings.js');
const { mergeHighlights } = require('../js/lib/highlights.js');

describe('parseClippingDate', () => {
  it('parses Japanese dates without spaces in the ISO result', () => {
    assert.equal(
      parseClippingDate('ハイライト | 位置No. 523-525 | 追加日：2024年3月15日土曜日 10:30:00'),
      '2024-03-15'
    );
  });

  it('parses numeric slash dates', () => {
    assert.equal(parseClippingDate('Added on 2024/3/15'), '2024-03-15');
  });

  it('parses English month-first dates', () => {
    assert.equal(
      parseClippingDate(
        '- Your Highlight on page 42 | location 523-525 | Added on Monday, March 15, 2024 10:30:00 AM'
      ),
      '2024-03-15'
    );
  });

  it('parses English day-first dates', () => {
    assert.equal(parseClippingDate('Added on 15 March 2024'), '2024-03-15');
  });

  it('returns a Date-parseable value', () => {
    const iso = parseClippingDate('追加日：2024年3月15日');
    assert.ok(iso);
    assert.equal(Number.isNaN(new Date(iso).getTime()), false);
  });
});

describe('parseTitleLine', () => {
  it('supports half-width author parentheses', () => {
    assert.deepEqual(parseTitleLine('Steve Jobs (Walter Isaacson)'), {
      book: 'Steve Jobs',
      author: 'Walter Isaacson'
    });
  });

  it('supports full-width author parentheses', () => {
    assert.deepEqual(parseTitleLine('自己発見の旅（山田太郎）'), {
      book: '自己発見の旅',
      author: '山田太郎'
    });
  });
});

describe('entryType / bookmarks', () => {
  it('detects bookmarks and notes', () => {
    assert.equal(entryType('- Your Bookmark on page 10'), 'bookmark');
    assert.equal(entryType('ブックマーク | 位置No. 100'), 'bookmark');
    assert.equal(entryType('- Your Note on page 10'), 'note');
    assert.equal(entryType('メモ | 位置No. 100'), 'note');
    assert.equal(entryType('- Your Highlight on page 10'), 'highlight');
  });
});

describe('parseClippings', () => {
  const sampleJp = [
    '自己発見の旅（山田太郎）',
    '- ハイライト | 位置No. 523-525 | 追加日：2024年3月15日土曜日',
    '',
    '人生で最も大切なこと',
    '==========',
    '自己発見の旅（山田太郎）',
    '- ブックマーク | 位置No. 600 | 追加日：2024年3月16日',
    '==========',
    '読書について（ショーペンハウアー）',
    '- メモ | 位置No. 1102 | 追加日：2024年1月10日',
    '',
    'これは読者メモです',
    '=========='
  ].join('\n');

  const sampleEn = [
    'Steve Jobs (Walter Isaacson)',
    '- Your Highlight on page 156 | location 2341-2345 | Added on Monday, March 15, 2024 10:30:00 AM',
    '',
    'The only way to do great work is to love what you do.',
    '==========',
    'Steve Jobs (Walter Isaacson)',
    '- Your Bookmark on page 200 | location 3000 | Added on Tuesday, March 16, 2024 10:30:00 AM',
    '=========='
  ].join('\n');

  it('parses JP highlights, excludes bookmarks, keeps notes with text', () => {
    const parsed = parseClippings(sampleJp, { idFactory: () => 1 });
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].book, '自己発見の旅');
    assert.equal(parsed[0].author, '山田太郎');
    assert.equal(parsed[0].highlightedAt, '2024-03-15');
    assert.equal(parsed[0].location, '523-525');
    assert.equal(parsed[1].source, 'clippings-note');
    assert.equal(parsed[1].text, 'これは読者メモです');
  });

  it('parses EN highlights and excludes bookmarks', () => {
    const parsed = parseClippings(sampleEn, { idFactory: () => 42 });
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].book, 'Steve Jobs');
    assert.equal(parsed[0].author, 'Walter Isaacson');
    assert.equal(parsed[0].highlightedAt, '2024-03-15');
    assert.equal(parsed[0].page, '156');
  });

  it('deduplicates imported highlights against existing storage', () => {
    const parsed = parseClippings(sampleEn, { idFactory: () => Math.random() });
    const existing = [
      {
        id: 1,
        text: 'The only way to do great work is to love what you do.',
        book: 'Steve Jobs'
      }
    ];
    const merged = mergeHighlights(existing, parsed);
    assert.equal(merged.addedCount, 0);
    assert.equal(merged.total, 1);
  });
});
