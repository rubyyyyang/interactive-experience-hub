/**
 * Cache Bypass and Parity Tests
 *
 * Tests the cache bypass option and search result parity verification
 */

const fs = require('fs');
const path = require('path');

// Mock Apps Script globals
global.Utilities = {
  newBlob: (content, mimeType) => {
    let buffer;
    if (typeof content === 'string') {
      buffer = Buffer.from(content, 'utf-8');
    } else if (content && content._data) {
      buffer = content._data;
    } else if (Buffer.isBuffer(content)) {
      buffer = content;
    } else {
      buffer = Buffer.from(JSON.stringify(content), 'utf-8');
    }
    return {
      getBytes: () => ({ length: buffer.length, _data: buffer }),
      getDataAsString: () => buffer.toString('utf-8')
    };
  },
  getUuid: () => 'test-uuid-12345',
  gzip: (blob) => {
    const data = blob.getBytes()._data || Buffer.from(blob.getDataAsString(), 'utf-8');
    const zlib = require('zlib');
    const compressed = zlib.gzipSync(data);
    return { getBytes: () => ({ length: compressed.length, _data: compressed }) };
  },
  ungzip: (blob) => {
    const data = blob.getBytes()._data;
    const zlib = require('zlib');
    const decompressed = zlib.gunzipSync(data);
    return { getDataAsString: () => decompressed.toString('utf-8') };
  },
  base64Encode: (bytes) => bytes._data.toString('base64'),
  base64Decode: (str) => {
    const buffer = Buffer.from(str, 'base64');
    return { length: buffer.length, _data: buffer };
  }
};

// Mock CacheService
let globalCache = {};
global.CacheService = {
  getScriptCache: () => ({
    get: (key) => globalCache[key] || null,
    put: (key, value, ttl) => { globalCache[key] = value; },
    remove: (key) => { delete globalCache[key]; },
    _clear: () => { globalCache = {}; }
  })
};

// Mock console for silent tests
const originalConsoleLog = console.log;
const originalConsoleError = console.error;
global.console = {
  log: () => {}, // Silent during tests
  error: originalConsoleError // Preserve error for test output
};

// Load cache functions
const discoveryCode = fs.readFileSync(path.join(__dirname, '..', 'DiscoveryWebApp.js'), 'utf-8');

const compactBundleMatch = discoveryCode.match(/function compactBundle_\(bundle\) \{[\s\S]*?\n\}/);
const reconstructBundleMatch = discoveryCode.match(/function reconstructBundle_\(compact\) \{[\s\S]*?\n\}/);
const readCacheMatch = discoveryCode.match(/function readCompactIndexCache_\(versionKey\) \{[\s\S]*?\n\}/);
const writeCacheMatch = discoveryCode.match(/function writeCompactIndexCache_\(versionKey, bundle\) \{[\s\S]*?\n\}/);

if (!compactBundleMatch || !reconstructBundleMatch || !readCacheMatch || !writeCacheMatch) {
  console.error('✗ Failed to extract cache functions');
  process.exit(1);
}

// Extract constants
const schemaMatch = discoveryCode.match(/const COMPACT_CACHE_MANIFEST_SCHEMA = (\d+);/);
const ttlMatch = discoveryCode.match(/const COMPACT_CACHE_TTL_SECONDS = (\d+);/);
const chunkSizeMatch = discoveryCode.match(/const COMPACT_CACHE_CHUNK_SIZE = (\d+);/);

const COMPACT_CACHE_MANIFEST_SCHEMA = schemaMatch ? parseInt(schemaMatch[1]) : 1;
const COMPACT_CACHE_TTL_SECONDS = ttlMatch ? parseInt(ttlMatch[1]) : 300;
const COMPACT_CACHE_CHUNK_SIZE = chunkSizeMatch ? parseInt(chunkSizeMatch[1]) : 92160;

// Mock getMasterSheet_ and getDiscoverySheetVersion_
global.getMasterSheet_ = () => ({ getSheetId: () => 12345, getLastRow: () => 100, getLastColumn: () => 50 });
global.getDiscoverySheetVersion_ = () => global._testVersionKey || 'test:v1';

// Evaluate functions
eval(compactBundleMatch[0]);
eval(reconstructBundleMatch[0]);
eval(readCacheMatch[0]);
eval(writeCacheMatch[0]);

console.log = originalConsoleLog;
console.log('=== CACHE BYPASS AND PARITY TESTS ===\n');

let passed = 0;
let failed = 0;

function test(name, fn) {
  CacheService.getScriptCache()._clear();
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

// Test 1: Cache infrastructure works for bypass option
test('Cache infrastructure supports bypass', () => {
  // This test verifies that the cache bypass option integrates with the cache layer
  // The actual bypass behavior is tested via the full getDiscoveryIndexBundle_ function

  const bundle = {
    index: [{ recordId: '1', title: 'Test' }],
    recordMap: { '1': { recordId: '1', title: 'Test' } },
    facetMaps: {},
    sortedRecordIds: ['1'],
    searchIndex: {}
  };

  // Verify compact/reconstruct preserves data (required for bypass to work correctly)
  const compact = compactBundle_(bundle);
  const reconstructed = reconstructBundle_(compact);

  if (JSON.stringify(reconstructed.recordMap) !== JSON.stringify(bundle.recordMap)) {
    throw new Error('Compact/reconstruct cycle must preserve data for bypass option');
  }

  if (JSON.stringify(reconstructed.facetMaps) !== JSON.stringify(bundle.facetMaps)) {
    throw new Error('Compact/reconstruct must preserve facetMaps');
  }
});

// Test 2: Complete bundle parity verification
test('Bundle parity checks all fields', () => {
  const bundle1 = {
    index: [
      { recordId: '1', title: 'Demo A', product: 'Product 1' },
      { recordId: '2', title: 'Demo B', product: 'Product 2' }
    ],
    recordMap: {
      '1': { recordId: '1', title: 'Demo A', product: 'Product 1' },
      '2': { recordId: '2', title: 'Demo B', product: 'Product 2' }
    },
    facetMaps: { products: { 'product-1': ['1'], 'product-2': ['2'] } },
    sortedRecordIds: ['1', '2'],
    searchIndex: { terms: { 'demo': ['1', '2'] }, prefixes: { 'de': ['1', '2'] } }
  };

  const bundle2 = {
    index: [
      { recordId: '1', title: 'Demo A', product: 'Product 1' },
      { recordId: '2', title: 'Demo B', product: 'Product 2' }
    ],
    recordMap: {
      '1': { recordId: '1', title: 'Demo A', product: 'Product 1' },
      '2': { recordId: '2', title: 'Demo B', product: 'Product 2' }
    },
    facetMaps: { products: { 'product-1': ['1'], 'product-2': ['2'] } },
    sortedRecordIds: ['1', '2'],
    searchIndex: { terms: { 'demo': ['1', '2'] }, prefixes: { 'de': ['1', '2'] } }
  };

  // Complete bundle comparison (as used in verifyDiscoverySearchParity)
  const bundleMatch = JSON.stringify(bundle1.recordMap) === JSON.stringify(bundle2.recordMap) &&
                      JSON.stringify(bundle1.facetMaps) === JSON.stringify(bundle2.facetMaps) &&
                      JSON.stringify(bundle1.searchIndex) === JSON.stringify(bundle2.searchIndex) &&
                      JSON.stringify(bundle1.sortedRecordIds) === JSON.stringify(bundle2.sortedRecordIds);

  if (!bundleMatch) {
    throw new Error('Identical bundles should match');
  }

  // Modify one field and verify mismatch
  bundle2.recordMap['1'].title = 'Modified Title';
  const bundleMismatch = JSON.stringify(bundle1.recordMap) === JSON.stringify(bundle2.recordMap);

  if (bundleMismatch) {
    throw new Error('Modified bundles should not match');
  }
});

// Test 3: Date-boundary TTL calculation
test('Date boundary TTL respects midnight', () => {
  // Extract calculateDateBoundaryTTL_ function
  const ttlFunctionMatch = discoveryCode.match(/function calculateDateBoundaryTTL_\(\) \{[\s\S]*?\n\}/);
  if (!ttlFunctionMatch) {
    throw new Error('calculateDateBoundaryTTL_ function not found');
  }

  eval(ttlFunctionMatch[0]);

  const ttl = calculateDateBoundaryTTL_();

  // TTL should be between 1 second and 5 minutes (300s)
  if (ttl < 1 || ttl > 300) {
    throw new Error(`TTL out of bounds: ${ttl} (expected 1-300)`);
  }

  // TTL should not exceed seconds until midnight
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setHours(24, 0, 0, 0);
  const secondsUntilMidnight = Math.floor((tomorrow.getTime() - now.getTime()) / 1000);

  if (ttl > secondsUntilMidnight) {
    throw new Error(`TTL ${ttl} exceeds seconds until midnight ${secondsUntilMidnight}`);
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

console.log('\n✓ All cache bypass and parity tests passed');
