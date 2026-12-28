'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { mergeHighlights } = require('../js/lib/highlights.js');
const { isAmazonSignInUrl, summarizeScrapeResults, buildSyncStatusUpdate } = require('../js/lib/sync-helpers.js');
const { selectHighlight, markShown } = require('../js/lib/resurfacing.js');
const { formatCurrent, formatAll } = require('../js/lib/markdown.js');

const repo = path.join(__dirname, '..');
describe('v2.2 post-merge regression fixes', () => {
  it('recognizes Amazon sign-in redirects, including co.jp, without matching unrelated sites', () => {
    assert.equal(isAmazonSignInUrl('https://www.amazon.co.jp/ap/signin?openid=1'), true);
    assert.equal(isAmazonSignInUrl('https://amazon.com/ap/signin'), true);
    assert.equal(isAmazonSignInUrl('https://amazon.co.jp.evil.test/ap/signin'), false);
    assert.equal(isAmazonSignInUrl('https://read.amazon.co.jp/notebook'), false);
  });
  it('treats exceptions, failed switches, and zero confirmations as failed syncs', () => {
    for (const frame of [
      { error: 'scrape threw', foundBooks: true },
      { foundBooks: true, confirmedSwitches: 0, highlights: [] },
      { foundBooks: true, confirmedSwitches: 1, failedSwitches: 1, highlights: [{ text: 'partial' }] }
    ]) {
      const result = summarizeScrapeResults([{ result: frame }]);
      assert.equal(result.success, false);
      assert.equal('lastSyncTime' in buildSyncStatusUpdate(result, new Date()), false);
    }
    assert.equal(summarizeScrapeResults([{ result: { foundBooks: true, confirmedSwitches: 1, highlights: [] } }]).success, true);
  });
  it('deduplicates entries within the same My Clippings import', () => {
    const incoming = [{ book: 'A', text: 'one' }, { book: 'A', text: 'one  ' }, { book: 'A', text: 'two' }];
    const merged = mergeHighlights([], incoming);
    assert.equal(merged.addedCount, 2);
    assert.equal(merged.total, 2);
  });
  it('applies a visible import result class for success and error', () => {
    const script = fs.readFileSync(path.join(repo, 'js/newtab.js'), 'utf8');
    const css = fs.readFileSync(path.join(repo, 'css/newtab.css'), 'utf8');
    assert.match(script, /importResult\.className = `import-result \$\{importState\.kind\}`/);
    assert.match(script, /kind: 'success'/);
    assert.match(script, /kind: 'error'/);
    assert.match(css, /\.import-result\.success\s*\{\s*display:\s*block/);
    assert.match(css, /\.import-result\.error\s*\{\s*display:\s*block/);
  });
  it('keeps the sign-in tab open and never injects a scraper after redirect', async () => {
    const removed = []; const activated = [];
    const chrome = {
      runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onMessage: { addListener() {} } },
      alarms: { onAlarm: { addListener() {} }, get: async () => ({}), create() {} },
      tabs: { query: async () => [], create: async () => ({ id: 3 }), get: async () => ({ id: 3, status: 'complete', url: 'https://www.amazon.co.jp/ap/signin?x=1' }), update: async (id, data) => activated.push([id, data]), remove: async (id) => removed.push(id) },
      scripting: { executeScript: async () => { throw new Error('should not inject'); } },
      storage: { local: { get: async () => ({}), set: async () => {} } }
    };
    const context = vm.createContext({ chrome, console, setTimeout, clearTimeout, importScripts() {}, HighlightZenSyncHelpers: require('../js/lib/sync-helpers.js'), HighlightZenHighlights: require('../js/lib/highlights.js') });
    vm.runInContext(fs.readFileSync(path.join(repo, 'js/background.js'), 'utf8'), context);
    const response = await new Promise((resolve) => vm.runInContext('startSync', context)(resolve));
    assert.equal(response.success, false);
    assert.equal(response.needsLogin, true);
    assert.equal(activated.length, 1);
    assert.deepEqual(removed, []);
  });
});

describe('v2.3 pure helpers', () => {
  it('prioritizes never-shown highlights over recent favorites and preserves old data', () => {
    const now = Date.parse('2026-12-28T00:00:00Z');
    const old = { id: 1, text: 'old', book: 'B' };
    const recent = { id: 2, text: 'recent', book: 'B', lastShownAt: '2026-12-27T00:00:00Z', viewCount: 8 };
    assert.equal(selectHighlight([recent, old], { now, favorites: [2], random: () => 0 }).id, 1);
    assert.equal(markShown(old, now).viewCount, 1);
    assert.equal(markShown(old, now).lastShownAt, '2026-12-28T00:00:00.000Z');
  });
  it('wraps Japanese punctuation without starting a line with a closing mark', () => {
    const { wrap } = require('../js/lib/quote-card.js');
    const context = { measureText: (value) => ({ width: Array.from(value).length }) };
    assert.deepEqual(wrap(context, 'あいう、か', 3), ['あいう、', 'か']);
  });
  it('has translations for all static UI keys in both languages', () => {
    const context = vm.createContext({});
    vm.runInContext(fs.readFileSync(path.join(repo, 'js/i18n.js'), 'utf8'), context);
    const locales = vm.runInContext('LOCALES', context);
    const markup = ['newtab.html', 'popup.html'].map((file) => fs.readFileSync(path.join(repo, file), 'utf8')).join('\n');
    for (const [, key] of markup.matchAll(/data-i18n(?:-placeholder|-title)?="([^"]+)"/g)) {
      assert.ok(key in locales.ja, `Missing ja: ${key}`);
      assert.ok(key in locales.en, `Missing en: ${key}`);
    }
  });
  it('groups bulk Markdown by book with author, blockquotes, and metadata', () => {
    const items = [
      { book: 'Book A', author: 'Writer A', text: 'First\nsecond', page: '12', location: '20', highlightedAt: '2026-01-02T00:00:00Z' },
      { book: 'Book B', author: 'Writer B', text: 'Other' },
      { book: 'Book A', author: 'Writer A', text: 'Third' }
    ];
    const markdown = formatAll(items);
    assert.match(markdown, /## Book A\n\n\*\*Author:\*\* Writer A/);
    assert.match(markdown, /> First\n> second\n\n\*p\. 12 · Loc\. 20 · 2026-01-02\*/);
    assert.equal((markdown.match(/## Book A/g) || []).length, 1);
    assert.ok(markdown.indexOf('## Book B') > markdown.indexOf('> Third'));
    assert.equal(formatCurrent(items[1]).includes('## Book A'), false);
  });
});
