/**
 * Shared highlight helpers (normalize / dedupe / merge).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HighlightZenHighlights = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function normalizeText(str) {
    return String(str || '').replace(/\s+/g, '').trim();
  }

  function highlightKey(highlight) {
    return `${normalizeText(highlight && highlight.book)}|${normalizeText(highlight && highlight.text)}`;
  }

  function isDuplicate(existing, candidate) {
    if (!existing || !candidate) return false;
    return highlightKey(existing) === highlightKey(candidate);
  }

  /**
   * Return candidates that are not already present in existingHighlights
   * (same book + normalized text), matching Amazon sync dedupe logic.
   */
  function filterNewHighlights(existingHighlights, candidates) {
    const existing = Array.isArray(existingHighlights) ? existingHighlights : [];
    const incoming = Array.isArray(candidates) ? candidates : [];
    const seen = new Set(existing.map(highlightKey));
    return incoming.filter((candidate) => {
      const key = highlightKey(candidate);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function mergeHighlights(existingHighlights, candidates) {
    const existing = Array.isArray(existingHighlights) ? existingHighlights : [];
    const fresh = filterNewHighlights(existing, candidates);
    return {
      highlights: existing.concat(fresh),
      added: fresh,
      addedCount: fresh.length,
      total: existing.length + fresh.length
    };
  }

  return {
    normalizeText,
    highlightKey,
    isDuplicate,
    filterNewHighlights,
    mergeHighlights
  };
});
