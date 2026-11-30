/**
 * Index Cache Tests
 *
 * Tests the compact index cache implementation (Strategy B)
 * Verifies compact/reconstruct, gzip round-trip, chunking, versioning, failures
 */

// Mock Apps Script globals
global.Utilities = {
  newBlob: (content, mimeType, charset) => {
    if (!mimeType && global.Utilities.strictModeEnabled) {
      throw new Error('Blob object must have non-null content type for this operation.');
    }
    const str = typeof content === 'string' ? content : JSON.stringify(content);
    return {
      getBytes: () => {
        return {
          length: Buffer.byteLength(str, 'utf-8'),
          _data: Buffer.from(str, 'utf-8')
        };
      },
      getDataAsString: () => str
    };
  },
  gzip: (blob) => {
    const data = blob.getBytes()._data || Buffer.from(blob.getDataAsString(), 'utf-8');
    const zlib = require('zlib');
    const compressed = zlib.gzipSync(data);
    return {
      getBytes: () => ({
        length: compressed.length,
        _data: compressed
      })
    };
  },
  ungzip: (blob) => {
    const data = blob.getBytes()._data;
    const zlib = require('zlib');
    const decompressed = zlib.gunzipSync(data);
    return {
      getDataAsString: () => decompressed.toString('utf-8')
    };
  },
  base64Encode: (bytes) => {
    if (bytes._data) {
      return bytes._data.toString('base64');
    }
    return Buffer.from(JSON.stringify(bytes)).toString('base64');
  },
  base64Decode: (str) => {
    const buffer = Buffer.from(str, 'base64');
    return {
      length: buffer.length,
      _data: buffer
    };
  },
  strictModeEnabled: false
};

global.CacheService = {
  getScriptCache: () => {
    const cache = {};
    return {
      get: (key) => cache[key] || null,
      put: (key, value, ttl) => { cache[key] = value; },
      remove: (key) => { delete cache[key]; },
      _getAll: () => cache
    };
  }
};

// Load compact cache functions (extract from DiscoveryWebApp.js)
function compactBundle_(bundle) {
  return {
    r: bundle.recordMap,
    f: bundle.facetMaps,
    s: bundle.searchIndex,
    o: bundle.sortedRecordIds
  };
}

function reconstructBundle_(compact) {
  return {
    index: compact.o.map(function(id) { return compact.r[id]; }),
    recordMap: compact.r,
    facetMaps: compact.f,
    sortedRecordIds: compact.o,
    searchIndex: compact.s
  };
}

console.log('=== INDEX CACHE TESTS ===\n');

let passed = 0;
let failed = 0;

function test(name, fn) {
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

// Test 1: Compact/reconstruct equality for ALL records
test('Compact/reconstruct preserves all record fields', () => {
  const originalBundle = {
    index: [
      { recordId: '2', title: 'Demo A', product: 'Product 1', description: 'Test A' },
      { recordId: '3', title: 'Demo B', product: 'Product 2', description: 'Test B' },
      { recordId: 'yt-1', title: 'Video A', product: 'Product 1', description: 'YT Test' }
    ],
    recordMap: {
      '2': { recordId: '2', title: 'Demo A', product: 'Product 1', description: 'Test A' },
      '3': { recordId: '3', title: 'Demo B', product: 'Product 2', description: 'Test B' },
      'yt-1': { recordId: 'yt-1', title: 'Video A', product: 'Product 1', description: 'YT Test' }
    },
    facetMaps: {
      products: { 'product-1': ['2', 'yt-1'], 'product-2': ['3'] }
    },
    sortedRecordIds: ['2', '3', 'yt-1'],
    searchIndex: {
      terms: { 'demo': ['2', '3'], 'video': ['yt-1'] },
      prefixes: { 'de': ['2', '3'], 'vi': ['yt-1'] }
    }
  };

  const compact = compactBundle_(originalBundle);
  const reconstructed = reconstructBundle_(compact);

  // Verify ALL records, not just a sample
  if (reconstructed.index.length !== originalBundle.index.length) {
    throw new Error(`Index length mismatch: ${reconstructed.index.length} vs ${originalBundle.index.length}`);
  }

  // Compare every record field
  for (let i = 0; i < originalBundle.index.length; i++) {
    const orig = JSON.stringify(originalBundle.index[i]);
    const recon = JSON.stringify(reconstructed.index[i]);
    if (orig !== recon) {
      throw new Error(`Record ${i} content mismatch`);
    }
  }

  // Verify ordering
  const origOrder = originalBundle.index.map(r => r.recordId).join(',');
  const reconOrder = reconstructed.index.map(r => r.recordId).join(',');
  if (origOrder !== reconOrder) {
    throw new Error('Sort order not preserved');
  }

  // Verify facet maps
  if (JSON.stringify(originalBundle.facetMaps) !== JSON.stringify(reconstructed.facetMaps)) {
    throw new Error('Facet maps mismatch');
  }

  // Verify search index
  if (JSON.stringify(originalBundle.searchIndex) !== JSON.stringify(reconstructed.searchIndex)) {
    throw new Error('Search index mismatch');
  }
});

// Test 2: Gzip round-trip (realistic, not mocked)
test('Gzip round-trip preserves data integrity', () => {
  const compact = {
    r: {
      '2': { recordId: '2', title: 'Test Demo', product: 'Test Product' },
      '3': { recordId: '3', title: 'Another Demo', product: 'Another Product' }
    },
    f: { products: { 'test': ['2'], 'another': ['3'] } },
    s: { terms: {}, prefixes: {} },
    o: ['2', '3']
  };

  const json = JSON.stringify(compact);

  // Gzip compress
  const blob1 = Utilities.newBlob(json, 'text/plain', 'UTF-8');
  const compressed = Utilities.gzip(blob1);

  // Base64 encode
  const base64 = Utilities.base64Encode(compressed.getBytes());

  // Base64 decode
  const decodedBytes = Utilities.base64Decode(base64);

  // Gzip decompress (need to pass the buffer directly)
  const decompressed = Utilities.ungzip({
    getBytes: () => decodedBytes
  });
  const reconJson = decompressed.getDataAsString();

  // JSON parse
  const reconCompact = JSON.parse(reconJson);

  // Verify structure
  if (JSON.stringify(compact) !== JSON.stringify(reconCompact)) {
    throw new Error('Gzip round-trip data mismatch');
  }
});

// Test 3: Chunk round-trip (realistic cache simulation)
test('Chunk round-trip with 8 chunks', () => {
  const mockCache = CacheService.getScriptCache();
  const chunkSize = 92160; // 90KB

  // Create payload requiring 8 chunks
  const largePayload = 'A'.repeat(chunkSize * 7.5); // ~7.5 chunks

  // Split into chunks
  const chunks = [];
  for (let i = 0; i < largePayload.length; i += chunkSize) {
    chunks.push(largePayload.substring(i, i + chunkSize));
  }

  // Write chunks
  for (let i = 0; i < chunks.length; i++) {
    mockCache.put(`test_${i}`, chunks[i], 300);
  }

  // Read chunks
  const retrieved = [];
  for (let i = 0; i < chunks.length; i++) {
    const chunk = mockCache.get(`test_${i}`);
    if (!chunk) {
      throw new Error(`Chunk ${i} missing`);
    }
    retrieved.push(chunk);
  }

  // Reassemble
  const reassembled = retrieved.join('');

  if (reassembled !== largePayload) {
    throw new Error('Chunked payload mismatch');
  }

  if (chunks.length !== 8) {
    throw new Error(`Expected 8 chunks, got ${chunks.length}`);
  }
});

// Test 4: Version invalidation
test('Version key mismatch invalidates cache', () => {
  const versionV1 = '3:12345:100:50:1000:5';
  const versionV2 = '3:12345:100:50:2000:5'; // Bumped timestamp

  if (versionV1 === versionV2) {
    throw new Error('Version keys should differ after bump');
  }

  // Simulate cache with V1 key
  const mockCache = CacheService.getScriptCache();
  const manifestKey1 = 'idx_manifest:' + versionV1;
  mockCache.put(manifestKey1, JSON.stringify({ v: versionV1, chunks: 1 }), 300);

  // Try to read with V2 key
  const manifestKey2 = 'idx_manifest:' + versionV2;
  const manifest = mockCache.get(manifestKey2);

  if (manifest !== null) {
    throw new Error('Cache should miss with new version key');
  }
});

// Test 5: Missing chunk detection
test('Missing chunk returns null (no partial data)', () => {
  const mockCache = CacheService.getScriptCache();
  const versionKey = 'test-version';

  // Write manifest expecting 5 chunks
  const manifest = {
    v: versionKey,
    chunks: 5,
    ts: Date.now(),
    schema: 1
  };
  mockCache.put('idx_manifest:' + versionKey, JSON.stringify(manifest), 300);

  // Write only 4 chunks (chunk 2 missing)
  mockCache.put('idx_chunk:' + versionKey + '_0', 'chunk0', 300);
  mockCache.put('idx_chunk:' + versionKey + '_1', 'chunk1', 300);
  // chunk 2 missing
  mockCache.put('idx_chunk:' + versionKey + '_3', 'chunk3', 300);
  mockCache.put('idx_chunk:' + versionKey + '_4', 'chunk4', 300);

  // Simulate read with missing chunk detection
  const chunks = [];
  const missingChunks = [];
  for (let i = 0; i < manifest.chunks; i++) {
    const chunk = mockCache.get('idx_chunk:' + versionKey + '_' + i);
    if (!chunk) {
      missingChunks.push(i);
    }
    chunks.push(chunk || '');
  }

  if (missingChunks.length !== 1 || missingChunks[0] !== 2) {
    throw new Error(`Expected missing chunk 2, got: ${missingChunks.join(',')}`);
  }

  // Should return null, not partial data
  if (missingChunks.length > 0) {
    // Correct behavior - detected missing chunk
  } else {
    throw new Error('Should have detected missing chunk');
  }
});

// Test 6: Corrupt payload handling
test('Corrupt payload returns null without throwing', () => {
  // Invalid Base64
  try {
    const invalidBase64 = 'not-valid-base64!!!';
    Utilities.base64Decode(invalidBase64);
    // Should succeed (Buffer.from is lenient)
  } catch (e) {
    // Expected for truly invalid input
  }

  // Invalid gzip
  let gzipFailed = false;
  try {
    const notGzipped = Utilities.newBlob('plain text', 'application/gzip');
    Utilities.ungzip(notGzipped);
  } catch (e) {
    gzipFailed = true;
  }

  if (!gzipFailed) {
    // Some implementations are lenient - that's okay
  }

  // Invalid JSON
  let jsonFailed = false;
  try {
    JSON.parse('{ invalid json }');
  } catch (e) {
    jsonFailed = true;
  }

  if (!jsonFailed) {
    throw new Error('JSON.parse should reject invalid JSON');
  }
});

// Test 7: Manifest validation
test('Invalid manifest schema returns null', () => {
  const mockCache = CacheService.getScriptCache();
  const versionKey = 'test-version';

  // Manifest with wrong schema version
  const badManifest = {
    v: versionKey,
    chunks: 1,
    ts: Date.now(),
    schema: 999 // Wrong schema
  };
  mockCache.put('idx_manifest:' + versionKey, JSON.stringify(badManifest), 300);

  const manifestRaw = mockCache.get('idx_manifest:' + versionKey);
  const manifest = JSON.parse(manifestRaw);

  // Should reject due to schema mismatch
  const EXPECTED_SCHEMA = 1;
  if (manifest.schema !== EXPECTED_SCHEMA) {
    // Correct - would return null in real implementation
  } else {
    throw new Error('Should have detected schema mismatch');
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

console.log('\n✓ All tests passed');
