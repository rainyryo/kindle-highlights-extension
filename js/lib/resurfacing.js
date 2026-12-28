/** Pure per-highlight resurfacing helpers. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HighlightZenResurfacing = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function scoreHighlight(highlight, options = {}) {
    const now = Number(options.now) || Date.now();
    const shown = Date.parse(highlight.lastShownAt || '');
    const ageDays = Number.isFinite(shown) ? Math.max(0, (now - shown) / 86400000) : 365;
    const views = Math.max(0, Number(highlight.viewCount) || 0);
    const favorite = (options.favorites || []).includes(highlight.id) ? 8 : 0;
    const category = (options.preferredCategories || []).includes(highlight.category) ? 3 : 0;
    return Math.min(ageDays, 90) * 2 + 24 / (1 + views) + favorite + category;
  }
  function selectHighlight(highlights, options = {}) {
    const items = Array.isArray(highlights) ? highlights : [];
    if (!items.length) return null;
    const excluded = options.excludeId;
    const eligible = items.length > 1 ? items.filter((item) => item.id !== excluded) : items;
    const random = typeof options.random === 'function' ? options.random : Math.random;
    return eligible.map((item) => ({ item, score: scoreHighlight(item, options) + random() * 2 }))
      .sort((a, b) => b.score - a.score)[0].item;
  }
  function markShown(highlight, now = new Date()) {
    return { ...highlight, lastShownAt: new Date(now).toISOString(), viewCount: (Number(highlight.viewCount) || 0) + 1 };
  }
  return { scoreHighlight, selectHighlight, markShown };
});
