'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  shouldSkipAutoSync,
  buildSyncStatusUpdate,
  hasBookPanelSwitched,
  shouldContinueLibraryScroll,
  hoursSince
} = require('../js/lib/sync-helpers.js');

describe('auto-sync timing', () => {
  it('skips when last success was recent', () => {
    const now = new Date('2026-01-02T12:00:00Z');
    const recent = new Date('2026-01-02T01:00:00Z').toISOString();
    assert.equal(shouldSkipAutoSync(recent, now), true);
  });

  it('does not skip when last sync is old or missing', () => {
    const now = new Date('2026-01-02T12:00:00Z');
    const old = new Date('2025-12-01T12:00:00Z').toISOString();
    assert.equal(shouldSkipAutoSync(old, now), false);
    assert.equal(shouldSkipAutoSync(null, now), false);
    assert.ok(hoursSince(null, now) === Infinity);
  });
});

describe('buildSyncStatusUpdate', () => {
  it('updates lastSyncTime only on success', () => {
    const now = new Date('2026-01-02T12:00:00Z');
    const ok = buildSyncStatusUpdate({ success: true, count: 3 }, now);
    assert.equal(ok.lastSyncTime, now.toISOString());
    assert.equal(ok.lastSyncStatus, 'success');
    assert.equal(ok.lastSyncError, null);

    const fail = buildSyncStatusUpdate({ success: false, error: 'boom' }, now);
    assert.equal('lastSyncTime' in fail, false);
    assert.equal(fail.lastSyncStatus, 'error');
    assert.equal(fail.lastSyncError, 'boom');
  });
});

describe('hasBookPanelSwitched', () => {
  it('requires asin or title identity — not merely highlight count > 0', () => {
    assert.equal(
      hasBookPanelSwitched({
        expectedAsin: 'B001',
        activeAsin: 'B000',
        expectedTitle: 'Next Book',
        panelTitle: 'Previous Book',
        prevCount: 5,
        currentCount: 5
      }),
      false
    );

    assert.equal(
      hasBookPanelSwitched({
        expectedAsin: 'B001',
        activeAsin: 'B001',
        expectedTitle: 'Next Book',
        panelTitle: 'Next Book',
        prevCount: 5,
        currentCount: 5
      }),
      true
    );

    assert.equal(
      hasBookPanelSwitched({
        expectedAsin: null,
        activeAsin: null,
        expectedTitle: 'Deep Work',
        panelTitle: 'Deep Work',
        prevCount: 0,
        currentCount: 0
      }),
      true
    );
  });
});

describe('library scroll guards', () => {
  it('resets stability when new books appear and stops after stable rounds', () => {
    const grew = shouldContinueLibraryScroll(10, 15, 2);
    assert.equal(grew.continue, true);
    assert.equal(grew.stableRounds, 0);
    assert.equal(grew.prevCount, 15);

    let state = { prevCount: 20, stableRounds: 0 };
    for (let i = 0; i < 3; i++) {
      state = shouldContinueLibraryScroll(state.prevCount, 20, state.stableRounds);
    }
    assert.equal(state.continue, false);
    assert.equal(state.stableRounds, 3);
  });
});
