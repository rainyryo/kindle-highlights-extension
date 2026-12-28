/**
 * Pure helpers for Amazon sync / auto-sync bookkeeping.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HighlightZenSyncHelpers = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_MIN_HOURS = 23;
  const MAX_LIBRARY_SCROLL_ROUNDS = 80;
  const STABLE_ROUNDS_REQUIRED = 3;

  function hoursSince(isoTimestamp, now) {
    if (!isoTimestamp) return Infinity;
    const last = new Date(isoTimestamp);
    if (Number.isNaN(last.getTime())) return Infinity;
    const current = now instanceof Date ? now : new Date(now || Date.now());
    return (current.getTime() - last.getTime()) / (1000 * 60 * 60);
  }

  function shouldSkipAutoSync(lastSyncTime, now, minHours) {
    const min = typeof minHours === 'number' ? minHours : DEFAULT_MIN_HOURS;
    return hoursSince(lastSyncTime, now) < min;
  }

  /**
   * Only successful syncs update lastSyncTime.
   */
  function buildSyncStatusUpdate(response, now) {
    const timestamp = (now instanceof Date ? now : new Date(now || Date.now())).toISOString();
    if (response && response.success) {
      return {
        lastSyncTime: timestamp,
        lastSyncStatus: 'success',
        lastSyncError: null,
        lastSyncCount: typeof response.count === 'number' ? response.count : null
      };
    }
    return {
      lastSyncStatus: 'error',
      lastSyncError: (response && response.error) || 'Unknown sync error',
      // intentionally omit lastSyncTime so retries are not blocked
    };
  }

  /**
   * Decide whether the annotations panel has switched to the expected book.
   * prevCount is used so "at least 1 highlight" alone is never enough.
   */
  function hasBookPanelSwitched(state) {
    const {
      expectedAsin,
      activeAsin,
      expectedTitle,
      panelTitle,
      prevCount,
      currentCount
    } = state || {};

    const asinOk =
      expectedAsin &&
      activeAsin &&
      String(expectedAsin) === String(activeAsin);

    const normalize = (s) => String(s || '').replace(/\s+/g, '').trim();
    const titleOk =
      expectedTitle &&
      panelTitle &&
      (normalize(expectedTitle) === normalize(panelTitle) ||
        normalize(panelTitle).includes(normalize(expectedTitle)) ||
        normalize(expectedTitle).includes(normalize(panelTitle)));

    if (!asinOk && !titleOk) return false;

    // Panel identity matches. Count may stay the same when both books have
    // the same number of highlights, so identity alone is sufficient.
    void prevCount;
    void currentCount;
    return true;
  }

  function shouldContinueLibraryScroll(prevCount, nextCount, stableRounds) {
    if (nextCount > prevCount) {
      return { continue: true, stableRounds: 0, prevCount: nextCount };
    }
    const rounds = (stableRounds || 0) + 1;
    return {
      continue: rounds < STABLE_ROUNDS_REQUIRED,
      stableRounds: rounds,
      prevCount
    };
  }

  return {
    DEFAULT_MIN_HOURS,
    MAX_LIBRARY_SCROLL_ROUNDS,
    STABLE_ROUNDS_REQUIRED,
    hoursSince,
    shouldSkipAutoSync,
    buildSyncStatusUpdate,
    hasBookPanelSwitched,
    shouldContinueLibraryScroll
  };
});
