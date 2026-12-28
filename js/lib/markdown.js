/** Pure Obsidian/Notion friendly Markdown formatting. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HighlightZenMarkdown = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();
  const heading = (value) => clean(value).replace(/^#+\s*/, '').replace(/[\r\n]/g, ' ');
  function formatHighlight(highlight) {
    const quote = String(highlight.text || '').trim().split(/\r?\n/).map((line) => `> ${line.trim()}`).join('\n');
    const meta = [];
    if (highlight.page) meta.push(`p. ${clean(highlight.page)}`);
    if (highlight.location) meta.push(`Loc. ${clean(highlight.location)}`);
    if (highlight.highlightedAt) meta.push(clean(highlight.highlightedAt).slice(0, 10));
    return `${quote}${meta.length ? `\n\n*${meta.join(' · ')}*` : ''}`;
  }
  function formatBook(book, highlights) {
    const author = highlights.find((h) => h.author)?.author;
    return [`## ${heading(book || 'Untitled')}`, author ? `**Author:** ${clean(author)}` : null,
      ...highlights.map(formatHighlight)].filter(Boolean).join('\n\n');
  }
  function formatCurrent(highlight) {
    return highlight ? `${formatBook(highlight.book, [highlight])}\n` : '';
  }
  function formatAll(highlights) {
    const groups = new Map();
    for (const highlight of highlights || []) {
      const book = highlight.book || 'Untitled';
      if (!groups.has(book)) groups.set(book, []);
      groups.get(book).push(highlight);
    }
    return [...groups].map(([book, items]) => formatBook(book, items)).join('\n\n---\n\n') + (groups.size ? '\n' : '');
  }
  return { formatHighlight, formatCurrent, formatAll };
});
