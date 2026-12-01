/**
 * Cache Freshness Tests
 *
 * Tests date-boundary TTL and mismatched bundle detection
 * Executes actual production functions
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
  getUuid: () => 'test-uuid-freshness',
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
    put: (key, value, ttl) => {
      globalCache[key] = value;
      // Track TTL for verification
      globalCache['__ttl__' + key] = ttl;
    },
    remove: (key) => { delete globalCache[key]; },
    _clear: () => { globalCache = {}; }
  })
};

// Mock getMasterSheet_ and getDiscoverySheetVersion_
global.getMasterSheet_ = () => ({ getSheetId: () => 12345, getLastRow: () => 100, getLastColumn: () => 50 });
global.getDiscoverySheetVersion_ = () => global._testVersionKey || 'test:v1';

// Load production code
const discoveryCode = fs.readFileSync(path.join(__dirname, '..', 'DiscoveryWebApp.js'), 'utf-8');

// Extract functions
const compactBundleMatch = discoveryCode.match(/function compactBundle_\(bundle\) \{[\s\S]*?\n\}/);
const reconstructBundleMatch = discoveryCode.match(/function reconstructBundle_\(compact\) \{[\s\S]*?\n\}/);
const readCacheMatch = discoveryCode.match(/function readCompactIndexCache_\(versionKey\) \{[\s\S]*?\n\}/);
const writeCacheMatch = discoveryCode.match(/function writeCompactIndexCache_\(versionKey, bundle\) \{[\s\S]*?\n\}/);
const dateBoundaryTTLMatch = discoveryCode.match(/function calculateDateBoundaryTTL_\(\) \{[\s\S]*?\n\}/);

if (!compactBundleMatch || !reconstructBundleMatch || !readCacheMatch || !writeCacheMatch || !dateBoundaryTTLMatch) {
  console.error('✗ Failed to extract production functions');
  process.exit(1);
}

// Extract constants
const schemaMatch = discoveryCode.match(/const COMPACT_CACHE_MANIFEST_SCHEMA = (\d+);/);
const ttlMatch = discoveryCode.match(/const COMPACT_CACHE_TTL_SECONDS = (\d+);/);
const chunkSizeMatch = discoveryCode.match(/const COMPACT_CACHE_CHUNK_SIZE = (\d+);/);

const COMPACT_CACHE_MANIFEST_SCHEMA = schemaMatch ? parseInt(schemaMatch[1]) : 1;
const COMPACT_CACHE_TTL_SECONDS = ttlMatch ? parseInt(ttlMatch[1]) : 300;
const COMPACT_CACHE_CHUNK_SIZE = chunkSizeMatch ? parseInt(chunkSizeMatch[1]) : 92160;

// Evaluate production functions
eval(compactBundleMatch[0]);
eval(reconstructBundleMatch[0]);
eval(readCacheMatch[0]);
eval(writeCacheMatch[0]);
eval(dateBoundaryTTLMatch[0]);

console.log('=== CACHE FRESHNESS TESTS ===\n');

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

// Test 1: Intentionally mismatched bundle detection
test('Mismatched bundle detected on read', () => {
  const originalBundle = {
    index: [
      { recordId: '1', title: 'Demo A' },
      { recordId: '2', title: 'Demo B' }
    ],
    recordMap: {
      '1': { recordId: '1', title: 'Demo A' },
      '2': { recordId: '2', title: 'Demo B' }
    },
    facetMaps: {},
    sortedRecordIds: ['1', '2'],
    searchIndex: {},
    expiresAt: Date.now() + 300000
  };

  const versionKey = 'test:v1';
  global._testVersionKey = versionKey;

  // Write original bundle
  writeCompactIndexCache_(versionKey, originalBundle);

  // Verify write succeeded
  const retrieved = readCompactIndexCache_(versionKey);
  if (!retrieved) {
    throw new Error('Cache write failed');
  }

  // Now corrupt the cache by modifying a record in the compact payload
  const cache = CacheService.getScriptCache();
  const manifestRaw = cache.get('idx_manifest:' + versionKey);
  const manifest = JSON.parse(manifestRaw);

  // Read chunk, decompress, modify, recompress, write back
  const chunkKey = 'idx_chunk:' + manifest.gen + '_0';
  const compressedPayload = cache.get(chunkKey);
  const compressedBytes = Utilities.base64Decode(compressedPayload);
  const decompressed = Utilities.ungzip(Utilities.newBlob(compressedBytes, 'application/gzip'));
  const compact = JSON.parse(decompressed.getDataAsString());

  // Corrupt the bundle - remove record '2' from recordMap but keep it in sortedRecordIds
  delete compact.r['2'];

  // Re-serialize
  const json = JSON.stringify(compact);
  const compressed = Utilities.gzip(Utilities.newBlob(json, 'text/plain', 'UTF-8'));
  const payload = Utilities.base64Encode(compressed.getBytes());
  cache.put(chunkKey, payload, 300);

  // Try to read corrupted cache - should return null (invalid record reference)
  const corrupted = readCompactIndexCache_(versionKey);
  if (corrupted !== null) {
    throw new Error('Corrupted bundle should return null (record validation failed)');
  }
});

// Test 2: Date boundary TTL prevents midnight extension
test('TTL respects midnight boundary', () => {
  // Create a time near midnight
  const mockNow = new Date();
  mockNow.setHours(23, 58, 0, 0); // 11:58 PM

  // Mock Date constructor
  const OriginalDate = global.Date;
  global.Date = function(...args) {
    if (args.length === 0) {
      return mockNow;
    }
    return new OriginalDate(...args);
  };
  global.Date.now = () => mockNow.getTime();

  try {
    const ttl = calculateDateBoundaryTTL_();

    // TTL should be ~120 seconds (2 minutes until midnight), not 300
    if (ttl > 130) {
      throw new Error(`TTL ${ttl}s exceeds expected ~120s for 11:58 PM`);
    }

    if (ttl < 110) {
      throw new Error(`TTL ${ttl}s is too low for 11:58 PM (expected ~120s)`);
    }
  } finally {
    global.Date = OriginalDate;
  }
});

// Test 3: Date boundary TTL caps at 5 minutes
test('TTL caps at 5 minutes during daytime', () => {
  // Create a time early in the day
  const mockNow = new Date();
  mockNow.setHours(10, 0, 0, 0); // 10:00 AM

  const OriginalDate = global.Date;
  global.Date = function(...args) {
    if (args.length === 0) {
      return mockNow;
    }
    return new OriginalDate(...args);
  };
  global.Date.now = () => mockNow.getTime();

  try {
    const ttl = calculateDateBoundaryTTL_();

    // TTL should be capped at 300 seconds (5 minutes)
    if (ttl !== 300) {
      throw new Error(`TTL ${ttl}s should be capped at 300s during daytime`);
    }
  } finally {
    global.Date = OriginalDate;
  }
});

// Test 4: Cache write uses calculated TTL
test('Cache write applies date-boundary TTL', () => {
  const bundle = {
    index: [{ recordId: '1', title: 'Test' }],
    recordMap: { '1': { recordId: '1', title: 'Test' } },
    facetMaps: {},
    sortedRecordIds: ['1'],
    searchIndex: {}
  };

  const versionKey = 'test:v1';
  global._testVersionKey = versionKey;

  // Mock near midnight
  const mockNow = new Date();
  mockNow.setHours(23, 59, 0, 0); // 11:59 PM

  const OriginalDate = global.Date;
  global.Date = function(...args) {
    if (args.length === 0) {
      return mockNow;
    }
    return new OriginalDate(...args);
  };
  global.Date.now = () => mockNow.getTime();

  try {
    writeCompactIndexCache_(versionKey, bundle);

    const cache = CacheService.getScriptCache();
    const manifestKey = 'idx_manifest:' + versionKey;
    const manifestTTL = globalCache['__ttl__' + manifestKey];

    // TTL should be ~60 seconds (1 minute until midnight), not 300
    if (manifestTTL > 70) {
      throw new Error(`Manifest TTL ${manifestTTL}s should be ~60s near midnight`);
    }

    if (manifestTTL < 50) {
      throw new Error(`Manifest TTL ${manifestTTL}s is too low`);
    }
  } finally {
    global.Date = OriginalDate;
  }
});

// Test 5: Legacy entries without expiresAt are rejected
test('Legacy entries without expiresAt rejected', () => {
  const bundle = {
    index: [{ recordId: '1', title: 'Test' }],
    recordMap: { '1': { recordId: '1', title: 'Test' } },
    facetMaps: {},
    sortedRecordIds: ['1'],
    searchIndex: {}
  };

  const versionKey = 'test:v1';
  global._testVersionKey = versionKey;

  // Simulate legacy cache write (no expiresAt in bundle)
  const legacyBundle = {
    r: bundle.recordMap,
    f: bundle.facetMaps,
    s: bundle.searchIndex,
    o: bundle.sortedRecordIds
    // Missing 'e' (expiresAt)
  };

  const json = JSON.stringify(legacyBundle);
  const compressed = Utilities.gzip(Utilities.newBlob(json, 'text/plain', 'UTF-8'));
  const payload = Utilities.base64Encode(compressed.getBytes());

  const generationId = versionKey + ':legacy';
  const manifest = {
    v: versionKey,
    gen: generationId,
    chunks: 1,
    ts: Date.now(),
    schema: COMPACT_CACHE_MANIFEST_SCHEMA
  };

  const cache = CacheService.getScriptCache();
  cache.put('idx_manifest:' + versionKey, JSON.stringify(manifest), 300);
  cache.put('idx_chunk:' + generationId + '_0', payload, 300);

  // Try to read - should reject entries with missing expiresAt
  const retrieved = readCompactIndexCache_(versionKey);

  // Must reject legacy entries (return null)
  if (retrieved !== null) {
    throw new Error('Legacy bundle without expiresAt must be rejected (cache miss)');
  }
});

// Test 6: Expiration deadline preserved across cache reads
test('Expiration deadline preserved across reads', () => {
  const originalExpiresAt = Date.now() + 120000; // 2 minutes from now

  const bundle = {
    index: [{ recordId: '1', title: 'Test' }],
    recordMap: { '1': { recordId: '1', title: 'Test' } },
    facetMaps: {},
    sortedRecordIds: ['1'],
    searchIndex: {},
    expiresAt: originalExpiresAt
  };

  const versionKey = 'test:v1';
  global._testVersionKey = versionKey;

  // Write bundle with expiration
  writeCompactIndexCache_(versionKey, bundle);

  // Read back and verify expiration preserved
  const retrieved = readCompactIndexCache_(versionKey);

  if (!retrieved) {
    throw new Error('Cache read failed');
  }

  if (retrieved.expiresAt !== originalExpiresAt) {
    throw new Error(`Expiration not preserved: expected ${originalExpiresAt}, got ${retrieved.expiresAt}`);
  }

  // Read again - should still have same expiration (not regenerated)
  const retrieved2 = readCompactIndexCache_(versionKey);

  if (!retrieved2 || retrieved2.expiresAt !== originalExpiresAt) {
    throw new Error('Expiration deadline changed on second read');
  }
});

// Test 7: Controlled-clock acceptance test
test('Derived caches reject at original expiresAt', () => {
  const OriginalDate = global.Date;

  // Index created at 12:00, expiresAt = 12:05
  const indexCreateTime = new Date(2026, 11, 1, 12, 0, 0, 0);
  const expiresAt = new Date(2026, 11, 1, 12, 5, 0, 0).getTime();

  global.Date = function(...args) {
    if (args.length === 0) return indexCreateTime;
    return new OriginalDate(...args);
  };
  global.Date.now = () => indexCreateTime.getTime();

  try {
    // Create index bundle at 12:00
    const bundle = {
      index: [{ recordId: '1', title: 'Test' }],
      recordMap: { '1': { recordId: '1', title: 'Test' } },
      facetMaps: {},
      sortedRecordIds: ['1'],
      searchIndex: {},
      expiresAt: expiresAt
    };

    const versionKey = 'test:v1';
    global._testVersionKey = versionKey;

    // Write to compact cache at 12:00
    writeCompactIndexCache_(versionKey, bundle);

    // Verify cache readable at 12:00
    let retrieved = readCompactIndexCache_(versionKey);
    if (!retrieved) {
      throw new Error('Cache should be readable at 12:00 (before expiration)');
    }

    // Move time to 12:04 (derived cache creation)
    const derivedCacheTime = new Date(2026, 11, 1, 12, 4, 0, 0);
    global.Date = function(...args) {
      if (args.length === 0) return derivedCacheTime;
      return new OriginalDate(...args);
    };
    global.Date.now = () => derivedCacheTime.getTime();

    // Cache still readable at 12:04
    retrieved = readCompactIndexCache_(versionKey);
    if (!retrieved) {
      throw new Error('Cache should be readable at 12:04 (before expiration)');
    }

    // Move time to 12:05:00.001 (after expiration)
    const expirationTime = new Date(2026, 11, 1, 12, 5, 0, 1);
    global.Date = function(...args) {
      if (args.length === 0) return expirationTime;
      return new OriginalDate(...args);
    };
    global.Date.now = () => expirationTime.getTime();

    // Cache must reject after 12:05
    retrieved = readCompactIndexCache_(versionKey);
    if (retrieved !== null) {
      throw new Error('All derived caches must reject snapshot at original expiresAt (12:05)');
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

console.log('\n✓ All cache freshness tests passed');
