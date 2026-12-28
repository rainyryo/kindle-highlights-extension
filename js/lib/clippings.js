/**
 * My Clippings.txt parser for Japanese and English Kindle exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HighlightZenClippings = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MONTHS = {
    january: 1,
    february: 2,
    march: 3,
    april: 4,
    may: 5,
    june: 6,
    july: 7,
    august: 8,
    september: 9,
    october: 10,
    november: 11,
    december: 12,
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    jun: 6,
    jul: 7,
    aug: 8,
    sep: 9,
    sept: 9,
    oct: 10,
    nov: 11,
    dec: 12
  };

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  /**
   * Parse a date fragment from a My Clippings metadata line into YYYY-MM-DD.
   * Supports JP (2024年3月15日) and EN (March 15, 2024 / 15 March 2024).
   */
  function parseClippingDate(metaLine) {
    if (!metaLine) return null;
    const line = String(metaLine);

    const jp = line.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
    if (jp) {
      return `${jp[1]}-${pad2(jp[2])}-${pad2(jp[3])}`;
    }

    const numeric = line.match(/(\d{4})\s*[\/\-]\s*(\d{1,2})\s*[\/\-]\s*(\d{1,2})/);
    if (numeric) {
      return `${numeric[1]}-${pad2(numeric[2])}-${pad2(numeric[3])}`;
    }

    const enMonthFirst = line.match(
      /\b([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/
    );
    if (enMonthFirst) {
      const month = MONTHS[enMonthFirst[1].toLowerCase()];
      if (month) {
        return `${enMonthFirst[3]}-${pad2(month)}-${pad2(enMonthFirst[2])}`;
      }
    }

    const enDayFirst = line.match(
      /\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(\d{4})\b/
    );
    if (enDayFirst) {
      const month = MONTHS[enDayFirst[2].toLowerCase()];
      if (month) {
        return `${enDayFirst[3]}-${pad2(month)}-${pad2(enDayFirst[1])}`;
      }
    }

    return null;
  }

  /**
   * Title line: "Book Title (Author)" or "Book Title（著者）"
   */
  function parseTitleLine(line) {
    const trimmed = String(line || '').trim();
    const match = trimmed.match(/^(.+?)\s*[（(]([^）)]+)[）)]\s*$/);
    if (match) {
      return {
        book: match[1].trim(),
        author: match[2].trim()
      };
    }
    return { book: trimmed, author: null };
  }

  function entryType(metaLine) {
    const line = String(metaLine || '');
    if (/ブックマーク|Bookmark/i.test(line)) return 'bookmark';
    if (/メモ|Note/i.test(line)) return 'note';
    if (/ハイライト|Highlight/i.test(line)) return 'highlight';
    return 'highlight';
  }

  function parseLocation(metaLine) {
    const locMatch = String(metaLine || '').match(
      /(?:位置(?:\s*No\.?)?|Location|Loc\.?)\s*[:：]?\s*(\d+(?:-\d+)?)/i
    );
    return locMatch ? locMatch[1] : null;
  }

  function parsePage(metaLine) {
    const pageMatch = String(metaLine || '').match(
      /(?:ページ|Page)\s*[:：]?\s*(\d+)/i
    );
    return pageMatch ? pageMatch[1] : null;
  }

  /**
   * Parse full My Clippings.txt content into highlight objects.
   * Bookmarks are excluded. Notes with text are kept as entries
   * (so they are not lost) without attaching them as corrupt highlight text.
   */
  function parseClippings(content, options) {
    const opts = options || {};
    const idFactory =
      typeof opts.idFactory === 'function'
        ? opts.idFactory
        : () => Date.now() + Math.random();

    const clippings = [];
    const chunks = String(content || '').split('==========');

    chunks.forEach((entry) => {
      const lines = entry
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (lines.length < 2) return;

      const { book, author } = parseTitleLine(lines[0]);
      if (!book) return;

      const metaLine = lines[1];
      const type = entryType(metaLine);
      if (type === 'bookmark') return;

      const text = lines.slice(2).join(' ').trim();
      if (!text) return;

      clippings.push({
        id: idFactory(),
        text,
        book,
        author,
        page: parsePage(metaLine),
        location: parseLocation(metaLine),
        highlightedAt: parseClippingDate(metaLine),
        category: null,
        source: type === 'note' ? 'clippings-note' : 'clippings'
      });
    });

    return clippings;
  }

  return {
    parseClippingDate,
    parseTitleLine,
    entryType,
    parseClippings
  };
});
