/**
 * discover-sorting.test.js
 * Tests for newest-first Discover section sorting with legacy/invalid timestamp
 * fallback and deterministic tie-breaking (Package 1: Discover sorting).
 * Run with: npm test
 */

const { loadAppsScriptFile } = require('./node-loader.js');

// DiscoveryWebApp references these globals at runtime.
const config = loadAppsScriptFile('./RM_Config.js');
global.ENHANCED_CONFIG = config.ENHANCED_CONFIG;
const utils = loadAppsScriptFile('./RM_Utils.js');
global.normalizeStatusCanonical = utils.normalizeStatusCanonical;

const webapp = loadAppsScriptFile('./DiscoveryWebApp.js');
const compareByPublishTsDesc_ = webapp.compareByPublishTsDesc_;
const discoveryPublishTsValue_ = webapp.discoveryPublishTsValue_;

const results = { passed: 0, failed: 0, tests: [] };

function test(name, fn) {
  try {
    fn();
    results.passed++;
    console.log(`✓ ${name}`);
  } catch (e) {
    results.failed++;
    results.tests.push({ name, error: e.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${e.message}`);
  }
}

function assertEquals(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}
function assert(cond, message) {
  if (!cond) throw new Error(message || 'Assertion failed');
}

function order(records) {
  return records.slice().sort(compareByPublishTsDesc_).map(r => r.number);
}

console.log('\n=== DISCOVER SORTING TESTS ===\n');

test('Newest publication timestamp sorts first', () => {
  const recs = [
    { number: 1, sortTs: '2024-01-01T00:00:00Z' },
    { number: 2, sortTs: '2026-06-01T00:00:00Z' },
    { number: 3, sortTs: '2025-03-01T00:00:00Z' },
  ];
  assertEquals(JSON.stringify(order(recs)), JSON.stringify([2, 3, 1]), 'Descending by timestamp');
});

test('Missing timestamp sorts last', () => {
  const recs = [
    { number: 1, sortTs: '' },
    { number: 2, sortTs: '2025-01-01T00:00:00Z' },
  ];
  assertEquals(JSON.stringify(order(recs)), JSON.stringify([2, 1]), 'Dated record before undated');
});

test('Invalid/unparseable timestamp sorts last (no NaN scramble)', () => {
  const recs = [
    { number: 1, sortTs: 'not-a-date' },
    { number: 2, sortTs: '2025-01-01T00:00:00Z' },
    { number: 3, sortTs: 'garbage' },
  ];
  // Valid date first; invalid ones last, deterministically by number desc.
  assertEquals(JSON.stringify(order(recs)), JSON.stringify([2, 3, 1]), 'Invalid dates last, number tie-break');
});

test('discoveryPublishTsValue_ returns 0 for missing/invalid', () => {
  assertEquals(discoveryPublishTsValue_({ sortTs: '' }), 0);
  assertEquals(discoveryPublishTsValue_({ sortTs: 'nope' }), 0);
  assertEquals(discoveryPublishTsValue_(null), 0);
  assert(discoveryPublishTsValue_({ sortTs: '2025-01-01T00:00:00Z' }) > 0, 'valid date > 0');
});

test('Equal timestamps break ties by Number descending', () => {
  const ts = '2025-05-05T00:00:00Z';
  const recs = [
    { number: 10, sortTs: ts },
    { number: 30, sortTs: ts },
    { number: 20, sortTs: ts },
  ];
  assertEquals(JSON.stringify(order(recs)), JSON.stringify([30, 20, 10]), 'Higher number first on tie');
});

test('All-missing timestamps still deterministic by Number', () => {
  const recs = [
    { number: 5, sortTs: '' },
    { number: 9, sortTs: '' },
    { number: 1, sortTs: '' },
  ];
  assertEquals(JSON.stringify(order(recs)), JSON.stringify([9, 5, 1]), 'Deterministic fallback');
});

test('Sort is stable/idempotent when applied twice', () => {
  const recs = [
    { number: 1, sortTs: '2024-01-01T00:00:00Z' },
    { number: 2, sortTs: '2026-06-01T00:00:00Z' },
    { number: 3, sortTs: 'bad' },
  ];
  const once = order(recs);
  const twice = once.slice().map(n => ({ number: n, sortTs: recs.find(r => r.number === n).sortTs }))
    .sort(compareByPublishTsDesc_).map(r => r.number);
  assertEquals(JSON.stringify(once), JSON.stringify(twice), 'Idempotent');
});

console.log('\n=== TEST SUMMARY ===');
console.log(`Total: ${results.passed + results.failed}`);
console.log(`Passed: ${results.passed}`);
console.log(`Failed: ${results.failed}`);

if (results.failed > 0) {
  console.log('\nFailed tests:');
  results.tests.forEach(t => console.log(`  - ${t.name}: ${t.error}`));
  process.exit(1);
}

console.log('\n✓ All tests passed\n');
