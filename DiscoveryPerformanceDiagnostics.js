/**
 * Discovery Performance Diagnostics - Apps Script Compatible
 *
 * Measures actual index construction, serialization, compression, and caching
 * performance using real production data in execution memory.
 *
 * SAFETY:
 * - Read-only: does not modify sheet data, triggers, or versions
 * - Isolated diagnostic keys: PERF_DIAG_* (auto-cleaned in finally blocks)
 * - Metrics-only persistence: <9KB scalar summary in document properties
 * - Reuses actual bundle in memory (not persisted)
 * - Index builder consumes/removes DISCOVERY_DIRTY cache flag when present
 *
 * USAGE:
 * 1. Copy to Apps Script editor
 * 2. Run runDiscoveryPerformanceDiagnostics()
 * 3. View execution log
 */

/**
 * Main diagnostic - measures full production data
 */
function runDiscoveryPerformanceDiagnostics() {
  console.log('=== DISCOVERY PERFORMANCE DIAGNOSTICS ===\n');
  console.log('⚠️ Note: Index builder consumes/removes DISCOVERY_DIRTY cache flag when present\n');

  const summary = {
    timestamp: new Date().toISOString(),
    recordCount: null,
    sheetRead: null,
    indexConstruction: null,
    bundleComponents: null,
    serialization: null,
    compression: null,
    cacheTest: null,
    compactRepresentation: null,
    warmCachePath: null
  };

  try {
    summary.recordCount = measureRecordCount();
    summary.sheetRead = measureSheetRead();

    // Build actual index once, keep in memory for all measurements
    const indexResult = measureIndexConstruction();
    summary.indexConstruction = {
      timeMs: indexResult.timeMs,
      recordCount: indexResult.recordCount,
      stages: indexResult.stages
    };

    // Measure bundle component sizes
    summary.bundleComponents = measureBundleComponents(indexResult.bundle);

    // Reuse actual bundle for serialization and compression measurements
    summary.serialization = measureSerialization(indexResult.bundle);
    summary.compression = measureCompression(summary.serialization.json);
    summary.cacheTest = measureCacheRoundTrip(summary.compression.compressedPayload);

    // Measure compact representation and warm cache path
    summary.compactRepresentation = measureCompactRepresentation(indexResult.bundle);
    summary.warmCachePath = measureWarmCachePath(summary.compactRepresentation.compressedPayload, indexResult.bundle);

    printSummary(summary);

    // Store scalar summary only (<9KB)
    const scalarSummary = extractScalarMetrics(summary);
    const summaryJson = JSON.stringify(scalarSummary);

    if (summaryJson.length > 9000) {
      console.warn('⚠️ Summary >9KB, truncating to core metrics only');
      PropertiesService.getDocumentProperties().setProperty(
        'PERF_DIAG_SUMMARY',
        JSON.stringify({
          timestamp: summary.timestamp,
          recordCount: summary.recordCount.total,
          indexTimeMs: summary.indexConstruction.timeMs,
          serializedBytes: summary.serialization.bytes,
          compressedBytes: summary.compression.compressedBytes,
          compressionRatio: summary.compression.ratio,
          compactBytes: summary.compactRepresentation ? summary.compactRepresentation.compactBytes : null,
          warmPathMs: summary.warmCachePath ? summary.warmCachePath.totalMs : null
        })
      );
    } else {
      PropertiesService.getDocumentProperties().setProperty(
        'PERF_DIAG_SUMMARY',
        summaryJson
      );
    }

    console.log('\n✅ Diagnostics complete');
    return scalarSummary;

  } catch (error) {
    console.error('❌ Diagnostic failed:', error);
    throw error;
  }
}

function measureRecordCount() {
  console.log('\n📊 Record counts...');

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const rm = ss.getSheetByName('Request_Master');
  const yt = ss.getSheetByName('YouTube_Responses');

  const counts = {
    requestMaster: rm ? rm.getLastRow() - 1 : 0,
    youtubeResponses: yt ? yt.getLastRow() - 1 : 0,
    total: (rm ? rm.getLastRow() - 1 : 0) + (yt ? yt.getLastRow() - 1 : 0)
  };

  console.log(`  Total: ${counts.total} records`);
  return counts;
}

function measureSheetRead() {
  console.log('\n📖 Sheet read performance (100-row sample)...');

  const sheet = getMasterSheet_();
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  const sampleSize = Math.min(100, lastRow - 1);

  if (sampleSize <= 0) return { skipped: true };

  const range = sheet.getRange(2, 1, sampleSize, lastCol);

  const t1 = Date.now();
  range.getDisplayValues();
  const displayTime = Date.now() - t1;

  const t2 = Date.now();
  range.getValues();
  const valuesTime = Date.now() - t2;

  const t3 = Date.now();
  range.getFormulas();
  const formulasTime = Date.now() - t3;

  console.log(`  Sample: ${sampleSize} rows × ${lastCol} cols`);
  console.log(`  getDisplayValues(): ${displayTime}ms`);
  console.log(`  getValues(): ${valuesTime}ms`);
  console.log(`  getFormulas(): ${formulasTime}ms`);

  return {
    sampleSize: sampleSize,
    displayValuesMs: displayTime,
    rawValuesMs: valuesTime,
    formulasMs: formulasTime
  };
}

function measureIndexConstruction() {
  console.log('\n🏗️ Index construction (actual production data)...');
  console.log('  ⚠️ Consumes/removes DISCOVERY_DIRTY cache flag if present');

  // Clear runtime memo to force rebuild with timing
  if (typeof DISCOVERY_RUNTIME_MEMO !== 'undefined') {
    DISCOVERY_RUNTIME_MEMO.versionKey = '';
    DISCOVERY_RUNTIME_MEMO.bundle = null;
  }

  // Use actual production builder to ensure YouTube_Responses and all logic is included
  const totalStart = Date.now();
  const bundle = getDiscoveryIndexBundle_();
  const totalTimeMs = Date.now() - totalStart;

  const recordCount = bundle.index ? bundle.index.length : 0;

  // Check for YouTube records
  const ytRecords = bundle.index ? bundle.index.filter(r => String(r.recordId).indexOf('yt-') === 0).length : 0;
  const rmRecords = recordCount - ytRecords;

  console.log(`  Total time: ${totalTimeMs}ms`);
  console.log(`  Records: ${recordCount} (Request_Master: ${rmRecords}, YouTube_Responses: ${ytRecords})`);
  console.log(`  Per-record: ${recordCount > 0 ? (totalTimeMs / recordCount).toFixed(2) : 'N/A'}ms`);

  // Note: Stage-level timing would require instrumenting production code
  // Prioritizing correct measurement of complete production bundle
  const stages = {
    note: 'Stage-level timing omitted to avoid duplicating production logic'
  };

  return {
    timeMs: totalTimeMs,
    recordCount: recordCount,
    youtubeRecords: ytRecords,
    requestMasterRecords: rmRecords,
    stages: stages,
    bundle: bundle
  };
}

function measureSerialization(actualBundle) {
  console.log('\n📦 Serialization (actual production index)...');

  const t1 = Date.now();
  const json = JSON.stringify(actualBundle);
  const serializeTime = Date.now() - t1;

  const bytes = Utilities.newBlob(json).getBytes().length;
  const kb = (bytes / 1024).toFixed(2);

  const t2 = Date.now();
  const parsed = JSON.parse(json);
  const deserializeTime = Date.now() - t2;

  console.log(`  Serialize: ${serializeTime}ms`);
  console.log(`  Deserialize: ${deserializeTime}ms`);
  console.log(`  Size: ${bytes} bytes (${kb} KB)`);
  console.log(`  Exceeds 100KB: ${bytes > 102400 ? 'YES ⚠️' : 'No'}`);
  console.log(`  Chunks needed (90KB each): ${Math.ceil(bytes / 92160)}`);

  return {
    serializeMs: serializeTime,
    deserializeMs: deserializeTime,
    bytes: bytes,
    kb: parseFloat(kb),
    exceedsLimit: bytes > 102400,
    chunksNeeded: Math.ceil(bytes / 92160),
    json: json  // Keep for compression measurement
  };
}

function measureCompression(actualJson) {
  console.log('\n🗜️ Compression (native gzip + Base64)...');

  const originalBytes = Utilities.newBlob(actualJson).getBytes().length;

  const t1 = Date.now();
  const compressed = Utilities.gzip(Utilities.newBlob(actualJson));
  const compressTime = Date.now() - t1;

  const compressedBytes = compressed.getBytes().length;

  const t2 = Date.now();
  const decompressed = Utilities.ungzip(compressed);
  const decompressTime = Date.now() - t2;

  // Base64 encode for cache storage (actual cache payload)
  const t3 = Date.now();
  const base64 = Utilities.base64Encode(compressed.getBytes());
  const encodeTime = Date.now() - t3;

  const cachePayloadBytes = Utilities.newBlob(base64).getBytes().length;

  const ratio = ((originalBytes - cachePayloadBytes) / originalBytes * 100).toFixed(1);

  console.log(`  Original: ${originalBytes} bytes`);
  console.log(`  Gzipped: ${compressedBytes} bytes`);
  console.log(`  Gzipped+Base64: ${cachePayloadBytes} bytes`);
  console.log(`  Reduction: ${ratio}%`);
  console.log(`  Compress: ${compressTime}ms`);
  console.log(`  Decompress: ${decompressTime}ms`);
  console.log(`  Base64 encode: ${encodeTime}ms`);
  console.log(`  Total overhead: ${compressTime + decompressTime + encodeTime}ms`);

  // Verify round-trip
  const roundTrip = decompressed.getDataAsString() === actualJson;
  console.log(`  Round-trip OK: ${roundTrip ? 'YES' : 'FAILED ⚠️'}`);

  return {
    originalBytes: originalBytes,
    compressedBytes: compressedBytes,
    cachePayloadBytes: cachePayloadBytes,
    ratio: ratio + '%',
    compressMs: compressTime,
    decompressMs: decompressTime,
    encodeMs: encodeTime,
    totalOverheadMs: compressTime + decompressTime + encodeTime,
    roundTripOk: roundTrip,
    compressedPayload: base64  // Keep for cache test
  };
}

function measureBundleComponents(bundle) {
  console.log('\n📊 Bundle component sizes (UTF-8 bytes)...');

  const sizes = {};
  // Use UTF-8 byte measurements for accurate size calculation
  sizes.index = Utilities.newBlob(JSON.stringify(bundle.index), 'text/plain', 'UTF-8').getBytes().length;
  sizes.recordMap = Utilities.newBlob(JSON.stringify(bundle.recordMap), 'text/plain', 'UTF-8').getBytes().length;
  sizes.facetMaps = Utilities.newBlob(JSON.stringify(bundle.facetMaps), 'text/plain', 'UTF-8').getBytes().length;
  sizes.sortedRecordIds = Utilities.newBlob(JSON.stringify(bundle.sortedRecordIds), 'text/plain', 'UTF-8').getBytes().length;
  sizes.searchIndex = Utilities.newBlob(JSON.stringify(bundle.searchIndex), 'text/plain', 'UTF-8').getBytes().length;
  sizes.total = Utilities.newBlob(JSON.stringify(bundle), 'text/plain', 'UTF-8').getBytes().length;

  const indexKB = (sizes.index / 1024).toFixed(2);
  const recordMapKB = (sizes.recordMap / 1024).toFixed(2);
  const facetMapsKB = (sizes.facetMaps / 1024).toFixed(2);
  const sortedKB = (sizes.sortedRecordIds / 1024).toFixed(2);
  const searchKB = (sizes.searchIndex / 1024).toFixed(2);
  const totalKB = (sizes.total / 1024).toFixed(2);

  console.log(`  index array: ${sizes.index} bytes (${indexKB} KB)`);
  console.log(`  recordMap object: ${sizes.recordMap} bytes (${recordMapKB} KB)`);
  console.log(`  facetMaps: ${sizes.facetMaps} bytes (${facetMapsKB} KB)`);
  console.log(`  sortedRecordIds: ${sizes.sortedRecordIds} bytes (${sortedKB} KB)`);
  console.log(`  searchIndex: ${sizes.searchIndex} bytes (${searchKB} KB)`);
  console.log(`  Total: ${sizes.total} bytes (${totalKB} KB)`);

  // Check for duplication
  const indexRecords = bundle.index ? bundle.index.length : 0;
  const mapRecords = bundle.recordMap ? Object.keys(bundle.recordMap).length : 0;
  const hasDuplication = indexRecords === mapRecords && indexRecords > 0;

  console.log(`\n  Redundancy analysis:`);
  console.log(`    index records: ${indexRecords}`);
  console.log(`    recordMap records: ${mapRecords}`);
  console.log(`    Contains duplicate data: ${hasDuplication ? 'YES ⚠️' : 'No'}`);

  if (hasDuplication) {
    const potentialSavings = Math.min(sizes.index, sizes.recordMap);
    const savingsKB = (potentialSavings / 1024).toFixed(2);
    const savingsPercent = ((potentialSavings / sizes.total) * 100).toFixed(1);
    console.log(`    Potential savings (remove one copy): ${potentialSavings} bytes (${savingsKB} KB, ${savingsPercent}%)`);
  }

  return {
    index: sizes.index,
    recordMap: sizes.recordMap,
    facetMaps: sizes.facetMaps,
    sortedRecordIds: sizes.sortedRecordIds,
    searchIndex: sizes.searchIndex,
    total: sizes.total,
    hasDuplication: hasDuplication,
    potentialSavings: hasDuplication ? Math.min(sizes.index, sizes.recordMap) : 0
  };
}

function measureCompactRepresentation(bundle) {
  console.log('\n🗜️ Compact representation (Strategy B: No index array)...');

  // Create compact bundle (remove index array)
  const compactBundle = {
    r: bundle.recordMap,
    f: bundle.facetMaps,
    s: bundle.searchIndex,
    o: bundle.sortedRecordIds
  };

  // Measure sizes (UTF-8 bytes)
  const t1 = Date.now();
  const compactJson = JSON.stringify(compactBundle);
  const serializeTime = Date.now() - t1;

  const compactSize = Utilities.newBlob(compactJson, 'text/plain', 'UTF-8').getBytes().length;
  const compactKB = (compactSize / 1024).toFixed(2);

  // Compress
  const t2 = Date.now();
  const compressed = Utilities.gzip(Utilities.newBlob(compactJson, 'text/plain', 'UTF-8'));
  const compressTime = Date.now() - t2;

  const compressedBytes = compressed.getBytes().length;
  const compressedKB = (compressedBytes / 1024).toFixed(2);

  // Base64 encode
  const t3 = Date.now();
  const base64 = Utilities.base64Encode(compressed.getBytes());
  const encodeTime = Date.now() - t3;

  const payloadBytes = Utilities.newBlob(base64, 'text/plain', 'UTF-8').getBytes().length;
  const payloadKB = (payloadBytes / 1024).toFixed(2);

  const originalSize = Utilities.newBlob(JSON.stringify(bundle), 'text/plain', 'UTF-8').getBytes().length;
  const reduction = ((originalSize - compactSize) / originalSize * 100).toFixed(1);
  const compressionRatio = ((originalSize - payloadBytes) / originalSize * 100).toFixed(1);

  const chunksNeeded = Math.ceil(payloadBytes / 92160); // 90KB chunks, consistent with other measurements

  console.log(`  Original bundle: ${originalSize} bytes`);
  console.log(`  Compact bundle (no index): ${compactSize} bytes (${compactKB} KB)`);
  console.log(`  Size reduction: ${reduction}%`);
  console.log(`  Compressed: ${compressedBytes} bytes (${compressedKB} KB)`);
  console.log(`  Gzipped+Base64 payload: ${payloadBytes} bytes (${payloadKB} KB)`);
  console.log(`  Overall compression: ${compressionRatio}%`);
  console.log(`  Cache chunks needed (90KB): ${chunksNeeded}`);
  console.log(`  Serialize time: ${serializeTime}ms`);
  console.log(`  Compress time: ${compressTime}ms`);
  console.log(`  Base64 encode time: ${encodeTime}ms`);

  // Comprehensive reconstruction verification
  const t4 = Date.now();
  const reconstructed = {
    index: compactBundle.o.map(id => compactBundle.r[id]),
    recordMap: compactBundle.r,
    facetMaps: compactBundle.f,
    sortedRecordIds: compactBundle.o,
    searchIndex: compactBundle.s
  };
  const reconstructTime = Date.now() - t4;

  // Verify reconstruction correctness
  let reconstructionErrors = [];

  // Check array lengths
  if (reconstructed.index.length !== bundle.index.length) {
    reconstructionErrors.push(`index length mismatch: ${reconstructed.index.length} vs ${bundle.index.length}`);
  }

  // Check record IDs match
  for (let i = 0; i < Math.min(reconstructed.index.length, bundle.index.length); i++) {
    if (reconstructed.index[i].recordId !== bundle.index[i].recordId) {
      reconstructionErrors.push(`index[${i}] recordId mismatch: ${reconstructed.index[i].recordId} vs ${bundle.index[i].recordId}`);
      break; // Report first mismatch only
    }
  }

  // Check ordering preserved
  const origOrder = bundle.index.map(r => r.recordId).join(',');
  const reconOrder = reconstructed.index.map(r => r.recordId).join(',');
  if (origOrder !== reconOrder) {
    reconstructionErrors.push('sort order not preserved');
  }

  // Check facet maps preserved
  const facetKeys = Object.keys(bundle.facetMaps || {});
  for (const key of facetKeys) {
    if (JSON.stringify(bundle.facetMaps[key]) !== JSON.stringify(reconstructed.facetMaps[key])) {
      reconstructionErrors.push(`facetMaps.${key} mismatch`);
      break;
    }
  }

  // Check search index preserved
  if (JSON.stringify(bundle.searchIndex) !== JSON.stringify(reconstructed.searchIndex)) {
    reconstructionErrors.push('searchIndex mismatch');
  }

  const reconstructCorrect = reconstructionErrors.length === 0;

  console.log(`  Reconstruction time: ${reconstructTime}ms`);
  console.log(`  Reconstruction correct: ${reconstructCorrect ? 'YES' : 'FAILED ⚠️'}`);
  if (!reconstructCorrect) {
    console.warn(`  Reconstruction errors: ${reconstructionErrors.join('; ')}`);
  }

  return {
    originalBytes: originalSize,
    compactBytes: compactSize,
    compressedBytes: compressedBytes,
    payloadBytes: payloadBytes,
    reduction: reduction + '%',
    compressionRatio: compressionRatio + '%',
    chunksNeeded: chunksNeeded,
    serializeMs: serializeTime,
    compressMs: compressTime,
    encodeMs: encodeTime,
    reconstructMs: reconstructTime,
    reconstructionCorrect: reconstructCorrect,
    compressedPayload: base64
  };
}

function measureWarmCachePath(compressedPayload, originalBundle) {
  console.log('\n⚡ Warm cache path (complete retrieval + reconstruction)...');

  const payloadBytes = Utilities.newBlob(compressedPayload, 'text/plain', 'UTF-8').getBytes().length;
  const chunksNeeded = Math.ceil(payloadBytes / 92160); // 90KB = 92160 bytes

  console.log(`  Payload: ${payloadBytes} bytes`);
  console.log(`  Chunks: ${chunksNeeded}`);

  // Split into chunks (92160 bytes = 90KB, consistent with all measurements)
  const chunkSize = 92160;
  const chunks = [];
  for (let i = 0; i < compressedPayload.length; i += chunkSize) {
    chunks.push(compressedPayload.substring(i, i + chunkSize));
  }

  const cache = CacheService.getScriptCache();
  const testKey = 'PERF_WARM_PATH_' + Date.now();

  try {
    // Write chunks to cache
    for (let i = 0; i < chunks.length; i++) {
      cache.put(testKey + '_' + i, chunks[i], 300);
    }

    // Measure complete warm path
    const timings = {};

    // Step 1: Cache read (chunked)
    const t1 = Date.now();
    const retrieved = [];
    let missingChunks = [];
    for (let i = 0; i < chunksNeeded; i++) {
      const chunk = cache.get(testKey + '_' + i);
      if (!chunk) {
        missingChunks.push(i);
      }
      retrieved.push(chunk);
    }
    timings.cacheRead = Date.now() - t1;

    // Detect missing chunks
    if (missingChunks.length > 0) {
      console.warn(`  ⚠️ Missing cache chunks: ${missingChunks.join(', ')}`);
      return {
        cacheReadMs: timings.cacheRead,
        missingChunks: missingChunks,
        success: false,
        error: `Cache retrieval failed: missing ${missingChunks.length} of ${chunksNeeded} chunks`
      };
    }

    // Step 2: Chunk assembly
    const t2 = Date.now();
    const reassembled = retrieved.join('');
    timings.chunkAssembly = Date.now() - t2;

    // Step 3: Base64 decode
    const t3 = Date.now();
    const compressedBytes = Utilities.base64Decode(reassembled);
    timings.base64Decode = Date.now() - t3;

    // Step 4: Gzip decompress
    const t4 = Date.now();
    const decompressed = Utilities.ungzip(Utilities.newBlob(compressedBytes, 'application/gzip'));
    const json = decompressed.getDataAsString();
    timings.decompress = Date.now() - t4;

    // Step 5: JSON parse
    const t5 = Date.now();
    const compactBundle = JSON.parse(json);
    timings.jsonParse = Date.now() - t5;

    // Step 6: Reconstruct full bundle
    const t6 = Date.now();
    const reconstructed = {
      index: compactBundle.o.map(id => compactBundle.r[id]),
      recordMap: compactBundle.r,
      facetMaps: compactBundle.f,
      sortedRecordIds: compactBundle.o,
      searchIndex: compactBundle.s
    };
    timings.reconstruction = Date.now() - t6;

    timings.total = Date.now() - t1;

    // Verify reconstruction against original bundle
    let verificationErrors = [];
    if (originalBundle) {
      if (reconstructed.index.length !== originalBundle.index.length) {
        verificationErrors.push(`index length: ${reconstructed.index.length} vs ${originalBundle.index.length}`);
      }

      // Check full record contents for first 5 records
      for (let i = 0; i < Math.min(5, reconstructed.index.length, originalBundle.index.length); i++) {
        const origRecord = originalBundle.index[i];
        const reconRecord = reconstructed.index[i];

        if (origRecord.recordId !== reconRecord.recordId) {
          verificationErrors.push(`recordId[${i}]: ${reconRecord.recordId} vs ${origRecord.recordId}`);
          break;
        }

        // Compare full record contents (all fields)
        const origStr = JSON.stringify(origRecord);
        const reconStr = JSON.stringify(reconRecord);
        if (origStr !== reconStr) {
          verificationErrors.push(`record[${i}] content mismatch (recordId: ${origRecord.recordId})`);
          break;
        }
      }

      // Check ordering
      const origOrder = originalBundle.index.map(r => r.recordId).join(',');
      const reconOrder = reconstructed.index.map(r => r.recordId).join(',');
      if (origOrder !== reconOrder) {
        verificationErrors.push('sort order mismatch');
      }

      // Check facet maps
      if (JSON.stringify(originalBundle.facetMaps) !== JSON.stringify(reconstructed.facetMaps)) {
        verificationErrors.push('facetMaps mismatch');
      }

      // Check search index
      if (JSON.stringify(originalBundle.searchIndex) !== JSON.stringify(reconstructed.searchIndex)) {
        verificationErrors.push('searchIndex mismatch');
      }
    }

    const verified = verificationErrors.length === 0 && originalBundle;

    console.log(`  Cache read (${chunksNeeded} chunks): ${timings.cacheRead}ms`);
    console.log(`  Chunk assembly: ${timings.chunkAssembly}ms`);
    console.log(`  Base64 decode: ${timings.base64Decode}ms`);
    console.log(`  Gzip decompress: ${timings.decompress}ms`);
    console.log(`  JSON parse: ${timings.jsonParse}ms`);
    console.log(`  Reconstruct bundle: ${timings.reconstruction}ms`);
    console.log(`  TOTAL WARM PATH: ${timings.total}ms`);
    console.log(`  Verification: ${verified ? 'PASS' : 'FAILED'}`);
    if (verificationErrors.length > 0) {
      console.warn(`  Verification errors: ${verificationErrors.join('; ')}`);
    }

    return {
      cacheReadMs: timings.cacheRead,
      chunkAssemblyMs: timings.chunkAssembly,
      base64DecodeMs: timings.base64Decode,
      decompressMs: timings.decompress,
      jsonParseMs: timings.jsonParse,
      reconstructionMs: timings.reconstruction,
      totalMs: timings.total,
      verified: verified,
      verificationErrors: verificationErrors,
      success: true
    };

  } finally {
    // Cleanup
    try {
      for (let i = 0; i < chunksNeeded; i++) {
        cache.remove(testKey + '_' + i);
      }
    } catch (e) {
      console.warn('Cleanup warning:', e.message);
    }
  }
}

function measureCacheRoundTrip(actualPayload) {
  console.log('\n💾 Cache round-trip (actual compressed payload)...');

  const cache = CacheService.getScriptCache();
  const testKey = 'PERF_DIAG_TEST_' + Date.now();

  // Check if payload exceeds cache limit
  const payloadBytes = Utilities.newBlob(actualPayload).getBytes().length;
  const cacheLimit = 100 * 1024; // 100KB

  console.log(`  Payload: ${payloadBytes} bytes`);
  console.log(`  Cache limit: ${cacheLimit} bytes`);
  console.log(`  Fits in single key: ${payloadBytes < cacheLimit ? 'YES' : 'NO ⚠️'}`);

  try {
    if (payloadBytes >= cacheLimit) {
      console.log('  ⚠️ Payload exceeds 100KB limit - testing with chunk strategy');

      // Test chunked cache strategy
      const chunkSize = 90 * 1024; // 90KB chunks
      const chunks = [];
      for (let i = 0; i < actualPayload.length; i += chunkSize) {
        chunks.push(actualPayload.substring(i, i + chunkSize));
      }

      console.log(`  Chunks: ${chunks.length}`);

      // Write chunks
      const t1 = Date.now();
      chunks.forEach((chunk, i) => {
        cache.put(testKey + '_' + i, chunk, 60);
      });
      const writeMs = Date.now() - t1;

      // Read chunks
      const t2 = Date.now();
      let retrieved = '';
      for (let i = 0; i < chunks.length; i++) {
        const chunk = cache.get(testKey + '_' + i);
        if (!chunk) {
          console.error(`  ⚠️ Chunk ${i} failed to retrieve`);
          return { error: 'Chunk retrieval failed', chunksNeeded: chunks.length };
        }
        retrieved += chunk;
      }
      const readMs = Date.now() - t2;

      const success = retrieved === actualPayload;

      console.log(`  Write (${chunks.length} chunks): ${writeMs}ms`);
      console.log(`  Read (${chunks.length} chunks): ${readMs}ms`);
      console.log(`  Round-trip: ${success ? 'OK' : 'FAILED'}`);

      return {
        writeMs: writeMs,
        readMs: readMs,
        success: success,
        chunksNeeded: chunks.length,
        chunkStrategy: true
      };

    } else {
      // Single-key cache test
      const t1 = Date.now();
      cache.put(testKey, actualPayload, 60);
      const writeMs = Date.now() - t1;

      const t2 = Date.now();
      const retrieved = cache.get(testKey);
      const readMs = Date.now() - t2;

      const success = retrieved === actualPayload;

      console.log(`  Write: ${writeMs}ms`);
      console.log(`  Read: ${readMs}ms`);
      console.log(`  Round-trip: ${success ? 'OK' : 'FAILED'}`);

      return {
        writeMs: writeMs,
        readMs: readMs,
        success: success,
        chunksNeeded: 1,
        chunkStrategy: false
      };
    }

  } finally {
    // Guaranteed cleanup
    try {
      if (payloadBytes >= cacheLimit) {
        const chunkCount = Math.ceil(actualPayload.length / (90 * 1024));
        for (let i = 0; i < chunkCount; i++) {
          cache.remove(testKey + '_' + i);
        }
      } else {
        cache.remove(testKey);
      }
    } catch (e) {
      console.warn('Cleanup warning:', e.message);
    }
  }
}

function extractScalarMetrics(summary) {
  return {
    timestamp: summary.timestamp,
    recordCount: summary.recordCount,
    sheetRead: summary.sheetRead ? {
      sampleSize: summary.sheetRead.sampleSize,
      displayValuesMs: summary.sheetRead.displayValuesMs,
      rawValuesMs: summary.sheetRead.rawValuesMs,
      formulasMs: summary.sheetRead.formulasMs
    } : null,
    indexConstruction: summary.indexConstruction ? {
      timeMs: summary.indexConstruction.timeMs,
      recordCount: summary.indexConstruction.recordCount,
      stages: summary.indexConstruction.stages
    } : null,
    bundleComponents: summary.bundleComponents ? {
      indexBytes: summary.bundleComponents.index,
      recordMapBytes: summary.bundleComponents.recordMap,
      facetMapsBytes: summary.bundleComponents.facetMaps,
      searchIndexBytes: summary.bundleComponents.searchIndex,
      sortedRecordIdsBytes: summary.bundleComponents.sortedRecordIds,
      totalBytes: summary.bundleComponents.total,
      hasDuplication: summary.bundleComponents.hasDuplication,
      potentialSavings: summary.bundleComponents.potentialSavings
    } : null,
    serialization: summary.serialization ? {
      serializeMs: summary.serialization.serializeMs,
      deserializeMs: summary.serialization.deserializeMs,
      bytes: summary.serialization.bytes,
      kb: summary.serialization.kb,
      exceedsLimit: summary.serialization.exceedsLimit,
      chunksNeeded: summary.serialization.chunksNeeded
    } : null,
    compression: summary.compression ? {
      originalBytes: summary.compression.originalBytes,
      compressedBytes: summary.compression.compressedBytes,
      cachePayloadBytes: summary.compression.cachePayloadBytes,
      ratio: summary.compression.ratio,
      compressMs: summary.compression.compressMs,
      decompressMs: summary.compression.decompressMs,
      encodeMs: summary.compression.encodeMs,
      totalOverheadMs: summary.compression.totalOverheadMs,
      roundTripOk: summary.compression.roundTripOk
    } : null,
    cache: summary.cacheTest ? {
      writeMs: summary.cacheTest.writeMs,
      readMs: summary.cacheTest.readMs,
      success: summary.cacheTest.success,
      chunksNeeded: summary.cacheTest.chunksNeeded,
      chunkStrategy: summary.cacheTest.chunkStrategy
    } : null,
    compactRepresentation: summary.compactRepresentation ? {
      originalBytes: summary.compactRepresentation.originalBytes,
      compactBytes: summary.compactRepresentation.compactBytes,
      compressedBytes: summary.compactRepresentation.compressedBytes,
      payloadBytes: summary.compactRepresentation.payloadBytes,
      reduction: summary.compactRepresentation.reduction,
      compressionRatio: summary.compactRepresentation.compressionRatio,
      chunksNeeded: summary.compactRepresentation.chunksNeeded,
      serializeMs: summary.compactRepresentation.serializeMs,
      compressMs: summary.compactRepresentation.compressMs,
      encodeMs: summary.compactRepresentation.encodeMs,
      reconstructMs: summary.compactRepresentation.reconstructMs,
      reconstructionCorrect: summary.compactRepresentation.reconstructionCorrect
    } : null,
    warmCachePath: summary.warmCachePath ? {
      cacheReadMs: summary.warmCachePath.cacheReadMs,
      chunkAssemblyMs: summary.warmCachePath.chunkAssemblyMs,
      base64DecodeMs: summary.warmCachePath.base64DecodeMs,
      decompressMs: summary.warmCachePath.decompressMs,
      jsonParseMs: summary.warmCachePath.jsonParseMs,
      reconstructionMs: summary.warmCachePath.reconstructionMs,
      totalMs: summary.warmCachePath.totalMs,
      success: summary.warmCachePath.success
    } : null
  };
}

function printSummary(summary) {
  console.log('\n' + '='.repeat(60));
  console.log('DIAGNOSTIC SUMMARY');
  console.log('='.repeat(60));

  console.log('\n📊 DATA VOLUME:');
  console.log(`  Total records: ${summary.recordCount.total}`);
  console.log(`  Request_Master: ${summary.recordCount.requestMaster}`);
  console.log(`  YouTube_Responses: ${summary.recordCount.youtubeResponses}`);
  console.log(`  Discoverable records: ${summary.indexConstruction.recordCount}`);

  console.log('\n⚡ INDEX CONSTRUCTION (Cold Path):');
  console.log(`  Total time: ${summary.indexConstruction.timeMs}ms`);
  if (summary.indexConstruction.stages) {
    console.log(`    Sheet read: ${summary.indexConstruction.stages.sheetRead}ms`);
    console.log(`    Link overrides: ${summary.indexConstruction.stages.linkOverrides}ms`);
    console.log(`    Record normalization: ${summary.indexConstruction.stages.recordNormalization}ms`);
    console.log(`    Facet maps: ${summary.indexConstruction.stages.facetMaps}ms`);
    console.log(`    Search index: ${summary.indexConstruction.stages.searchIndex}ms`);
    console.log(`    Sorting: ${summary.indexConstruction.stages.sorting}ms`);
  }

  console.log('\n📦 BUNDLE COMPONENTS:');
  if (summary.bundleComponents) {
    console.log(`  index array: ${(summary.bundleComponents.index / 1024).toFixed(2)} KB`);
    console.log(`  recordMap: ${(summary.bundleComponents.recordMap / 1024).toFixed(2)} KB`);
    console.log(`  facetMaps: ${(summary.bundleComponents.facetMaps / 1024).toFixed(2)} KB`);
    console.log(`  searchIndex: ${(summary.bundleComponents.searchIndex / 1024).toFixed(2)} KB`);
    console.log(`  sortedRecordIds: ${(summary.bundleComponents.sortedRecordIds / 1024).toFixed(2)} KB`);
    console.log(`  Total: ${(summary.bundleComponents.total / 1024).toFixed(2)} KB`);
    console.log(`  Duplicate data detected: ${summary.bundleComponents.hasDuplication ? 'YES ⚠️' : 'No'}`);
    if (summary.bundleComponents.hasDuplication) {
      console.log(`  Potential savings: ${(summary.bundleComponents.potentialSavings / 1024).toFixed(2)} KB`);
    }
  }

  console.log('\n🗜️ COMPACT REPRESENTATION (Strategy B):');
  if (summary.compactRepresentation) {
    console.log(`  Original size: ${(summary.compactRepresentation.originalBytes / 1024).toFixed(2)} KB`);
    console.log(`  Compact size: ${(summary.compactRepresentation.compactBytes / 1024).toFixed(2)} KB`);
    console.log(`  Reduction: ${summary.compactRepresentation.reduction}`);
    console.log(`  Compressed payload: ${(summary.compactRepresentation.payloadBytes / 1024).toFixed(2)} KB`);
    console.log(`  Overall compression: ${summary.compactRepresentation.compressionRatio}`);
    console.log(`  Chunks needed (90KB): ${summary.compactRepresentation.chunksNeeded}`);
    console.log(`  Reconstruction time: ${summary.compactRepresentation.reconstructMs}ms`);
    console.log(`  Reconstruction correct: ${summary.compactRepresentation.reconstructionCorrect ? 'YES' : 'FAILED ⚠️'}`);
  }

  console.log('\n⚡ WARM CACHE PATH (Complete):');
  if (summary.warmCachePath) {
    console.log(`  Cache read (${summary.compactRepresentation.chunksNeeded} chunks): ${summary.warmCachePath.cacheReadMs}ms`);
    console.log(`  Chunk assembly: ${summary.warmCachePath.chunkAssemblyMs}ms`);
    console.log(`  Base64 decode: ${summary.warmCachePath.base64DecodeMs}ms`);
    console.log(`  Gzip decompress: ${summary.warmCachePath.decompressMs}ms`);
    console.log(`  JSON parse: ${summary.warmCachePath.jsonParseMs}ms`);
    console.log(`  Reconstruct bundle: ${summary.warmCachePath.reconstructionMs}ms`);
    console.log(`  TOTAL: ${summary.warmCachePath.totalMs}ms`);
  }

  console.log('\n🚀 PERFORMANCE COMPARISON:');
  if (summary.indexConstruction && summary.warmCachePath) {
    const coldMs = summary.indexConstruction.timeMs;
    const warmMs = summary.warmCachePath.totalMs;
    const speedup = (coldMs / warmMs).toFixed(1);
    const reduction = ((coldMs - warmMs) / coldMs * 100).toFixed(1);
    console.log(`  Cold path (rebuild): ${coldMs}ms`);
    console.log(`  Warm path (cached): ${warmMs}ms`);
    console.log(`  Speedup: ${speedup}x (${reduction}% faster)`);
    console.log(`  Time saved per cache hit: ${coldMs - warmMs}ms`);
  }

  console.log('\n💡 FINDINGS:');
  if (summary.compactRepresentation && summary.bundleComponents && summary.warmCachePath) {
    const reconstructOk = summary.compactRepresentation.reconstructionCorrect;
    const warmPathOk = summary.warmCachePath.verified;
    const cachesOk = summary.cacheTest && summary.cacheTest.success;

    if (reconstructOk && warmPathOk && cachesOk) {
      console.log(`  ✅ Reconstruction verified`);
      console.log(`  ✅ Cache round-trip successful`);
      console.log(`  ✅ Warm path: ${summary.warmCachePath.totalMs}ms (vs. ${summary.indexConstruction.timeMs}ms cold)`);
      console.log(`  ℹ️ Compact bundle: ${summary.compactRepresentation.chunksNeeded} chunks`);
      console.log(`  ℹ️ Size reduction: ${summary.compactRepresentation.reduction}`);
    } else {
      console.warn(`  ⚠️ Verification incomplete:`);
      if (!reconstructOk) console.warn(`     - Reconstruction failed`);
      if (!warmPathOk) console.warn(`     - Warm path verification failed`);
      if (!cachesOk) console.warn(`     - Cache round-trip failed`);
    }
  }

  console.log('\n' + '='.repeat(60));
}

/**
 * Retrieve previous results
 */
function getPreviousDiagnosticResults() {
  const json = PropertiesService.getDocumentProperties().getProperty('PERF_DIAG_SUMMARY');
  if (!json) {
    console.log('No previous results');
    return null;
  }
  return JSON.parse(json);
}
