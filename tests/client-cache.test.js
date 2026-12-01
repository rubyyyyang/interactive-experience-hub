/**
 * Client Cache Tests
 *
 * Tests actual client cache functions with controlled clock
 */

const fs = require('fs');
const path = require('path');

// Extract client functions from discovery_js.html
const discoveryJsPath = path.join(__dirname, '..', 'discovery_js.html');
const discoveryJs = fs.readFileSync(discoveryJsPath, 'utf-8');

// Extract getCachedResults_ function
const getCachedMatch = discoveryJs.match(/function getCachedResults_\(requestKey\) \{[\s\S]*?\n      \}/);
if (!getCachedMatch) {
  console.error('✗ Failed to extract getCachedResults_');
  process.exit(1);
}

// Extract putCachedResults_ function
const putCachedMatch = discoveryJs.match(/function putCachedResults_\(requestKey, value\) \{[\s\S]*?\n      \}/);
if (!putCachedMatch) {
  console.error('✗ Failed to extract putCachedResults_');
  process.exit(1);
}

// Mock RESULTS_CACHE
let RESULTS_CACHE = new Map();
const RESULTS_CACHE_MAX_SIZE = 50;

// Evaluate functions
eval(getCachedMatch[0]);
eval(putCachedMatch[0]);

console.log('=== CLIENT CACHE TESTS ===\n');

let passed = 0;
let failed = 0;

function test(name, fn) {
  RESULTS_CACHE.clear();
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (error) {
    console.error(`✗ ${name}`);
    console.error(`  ${error.message}`);
    failed++;
  }
}

// Test 1: Reject missing expiresAt
test('Reject missing expiresAt in getCachedResults_', () => {
  const requestKey = 'test-key-1';

  // Manually insert cache entry without expiresAt
  RESULTS_CACHE.set(requestKey, {
    value: { items: [], totalRows: 0 }
    // Missing expiresAt
  });

  const result = getCachedResults_(requestKey);

  if (result !== null) {
    throw new Error('Should reject entry without expiresAt');
  }

  // Verify entry was removed
  if (RESULTS_CACHE.has(requestKey)) {
    throw new Error('Entry should be deleted after rejection');
  }
});

// Test 2: Reject non-finite expiresAt
test('Reject non-finite expiresAt in getCachedResults_', () => {
  const requestKey = 'test-key-2';

  RESULTS_CACHE.set(requestKey, {
    expiresAt: NaN,
    value: { items: [], totalRows: 0 }
  });

  const result = getCachedResults_(requestKey);

  if (result !== null) {
    throw new Error('Should reject entry with NaN expiresAt');
  }
});

// Test 3: Reject expired entries (Date.now() >= expiresAt)
test('Reject expired entries with >= check', () => {
  const OriginalDate = global.Date;
  const now = new Date(2026, 11, 1, 12, 0, 0, 0);

  global.Date = function(...args) {
    if (args.length === 0) return now;
    return new OriginalDate(...args);
  };
  global.Date.now = () => now.getTime();

  try {
    const requestKey = 'test-key-3';
    const expiresAt = now.getTime(); // Exactly equal to now

    RESULTS_CACHE.set(requestKey, {
      expiresAt: expiresAt,
      value: { items: [], totalRows: 0 }
    });

    // Should reject when Date.now() >= expiresAt (not just >)
    const result = getCachedResults_(requestKey);

    if (result !== null) {
      throw new Error('Should reject entry when Date.now() >= expiresAt');
    }
  } finally {
    global.Date = OriginalDate;
  }
});

// Test 4: Reject missing expiresAt in putCachedResults_
test('Reject missing expiresAt in putCachedResults_', () => {
  const requestKey = 'test-key-4';

  putCachedResults_(requestKey, {
    items: [],
    totalRows: 0
    // Missing expiresAt
  });

  // Should not be cached
  if (RESULTS_CACHE.has(requestKey)) {
    throw new Error('Should not cache entries without expiresAt');
  }
});

// Test 5: Reject non-finite expiresAt in putCachedResults_
test('Reject non-finite expiresAt in putCachedResults_', () => {
  const requestKey = 'test-key-5';

  putCachedResults_(requestKey, {
    items: [],
    totalRows: 0,
    expiresAt: Infinity
  });

  // Should not be cached
  if (RESULTS_CACHE.has(requestKey)) {
    throw new Error('Should not cache entries with non-finite expiresAt');
  }
});

// Test 6: Repeating same search after expiration
test('Repeating search after expiration fetches fresh', () => {
  const OriginalDate = global.Date;
  const startTime = new Date(2026, 11, 1, 12, 0, 0, 0);

  global.Date = function(...args) {
    if (args.length === 0) return startTime;
    return new OriginalDate(...args);
  };
  global.Date.now = () => startTime.getTime();

  try {
    const requestKey = 'test-search';
    const expiresAt = startTime.getTime() + 5000; // 5 seconds from start

    // Cache result at 12:00
    putCachedResults_(requestKey, {
      items: [{ id: 1 }],
      totalRows: 1,
      expiresAt: expiresAt
    });

    // Verify cached at 12:00
    let result = getCachedResults_(requestKey);
    if (!result || result.totalRows !== 1) {
      throw new Error('Should return cached result before expiration');
    }

    // Move time to exactly expiration
    const expirationTime = new Date(2026, 11, 1, 12, 0, 5, 0);
    global.Date = function(...args) {
      if (args.length === 0) return expirationTime;
      return new OriginalDate(...args);
    };
    global.Date.now = () => expirationTime.getTime();

    // Same search after expiration should return null (requires fresh fetch)
    result = getCachedResults_(requestKey);
    if (result !== null) {
      throw new Error('Should return null after expiration to trigger fresh fetch');
    }

    // Verify entry was removed
    if (RESULTS_CACHE.has(requestKey)) {
      throw new Error('Expired entry should be deleted');
    }
  } finally {
    global.Date = OriginalDate;
  }
});

console.log('\n=== TEST SUMMARY ===');
console.log(`Total: ${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failed > 0) {
  console.error('\n✗ Some tests failed');
  process.exit(1);
}

console.log('\n✓ All client cache tests passed');
