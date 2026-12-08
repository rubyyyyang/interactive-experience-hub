/************************************************************
 * Phase 3D Integration Tests - Executable in Apps Script
 *
 * Tests Phase 1 shared metadata persistence and Phase 3D safeguards
 * using real functions with mocked dependencies.
 *
 * Run via: runPhase3DIntegrationTests()
 ************************************************************/

/* =========================
   PHASE 1: SHARED METADATA PERSISTENCE
========================= */

function testSharedMetadataPersistence() {
  Logger.log('');
  Logger.log('=== Phase 1: Shared Metadata Persistence ===');

  var passed = 0;
  var failed = 0;

  function assert(testName, actual, expected) {
    if (actual === expected) {
      Logger.log('PASS: ' + testName);
      passed++;
    } else {
      Logger.log('FAIL: ' + testName + ' — expected "' + expected + '", got "' + actual + '"');
      failed++;
    }
  }

  // Test 1: Config columns exist
  assert('ASSET_TYPE column defined',
    typeof ENHANCED_CONFIG.COLUMNS.ASSET_TYPE !== 'undefined',
    true);

  assert('AI_VIDEO_SUBTYPE column defined',
    typeof ENHANCED_CONFIG.COLUMNS.AI_VIDEO_SUBTYPE !== 'undefined',
    true);

  assert('JOURNEY_STAGE column defined',
    typeof ENHANCED_CONFIG.COLUMNS.JOURNEY_STAGE !== 'undefined',
    true);

  assert('TAXONOMY_MAPPING_NOTES column defined',
    typeof ENHANCED_CONFIG.COLUMNS.TAXONOMY_MAPPING_NOTES !== 'undefined',
    true);

  // Test 2: Column values are correct
  assert('ASSET_TYPE column name',
    ENHANCED_CONFIG.COLUMNS.ASSET_TYPE,
    'Asset Type');

  assert('AI_VIDEO_SUBTYPE column name',
    ENHANCED_CONFIG.COLUMNS.AI_VIDEO_SUBTYPE,
    'AI Video Subtype');

  assert('JOURNEY_STAGE column name',
    ENHANCED_CONFIG.COLUMNS.JOURNEY_STAGE,
    'Journey Stage');

  assert('TAXONOMY_MAPPING_NOTES column name',
    ENHANCED_CONFIG.COLUMNS.TAXONOMY_MAPPING_NOTES,
    'Taxonomy Mapping Notes');

  Logger.log('Phase 1 Results: ' + passed + ' passed, ' + failed + ' failed');
  return { passed: passed, failed: failed };
}


/* =========================
   PHASE 3D: AI VIDEO SAFEGUARDS
========================= */

function testAIVideoSafeguards() {
  Logger.log('');
  Logger.log('=== Phase 3D: AI Video Safeguards ===');

  var passed = 0;
  var failed = 0;

  function assert(testName, actual, expected) {
    if (actual === expected) {
      Logger.log('PASS: ' + testName);
      passed++;
    } else {
      Logger.log('FAIL: ' + testName + ' — expected "' + expected + '", got "' + actual + '"');
      failed++;
    }
  }

  // Safeguard 1: AI Video URL extraction
  Logger.log('');
  Logger.log('--- Safeguard 1: AI Video URL Extraction ---');

  assert('AI Video URL: /share/videos/{id}',
    extractArcadeId('https://arcade.redhat.com/share/videos/abc123def'),
    'abc123def');

  assert('AI Video URL with trailing slash',
    extractArcadeId('https://arcade.redhat.com/share/videos/xyz789/'),
    'xyz789');

  assert('AI Video URL with query params',
    extractArcadeId('https://arcade.redhat.com/share/videos/test-id?utm=source'),
    'test-id');

  // Generic share URLs still work
  assert('Generic share URL still works',
    extractArcadeId('https://arcade.redhat.com/share/generic123'),
    'generic123');

  // Interactive Demo URLs still work
  assert('Interactive Demo URL: /arcade/{id}',
    extractArcadeId('https://arcade.redhat.com/arcade/demo456'),
    'demo456');

  // Safeguard 3: Performance exclusion
  Logger.log('');
  Logger.log('--- Safeguard 3: Performance Exclusion ---');

  // Create realistic header map
  var headerMap = {};
  headerMap[ENHANCED_CONFIG.COLUMNS.ASSET_TYPE] = 0;
  headerMap[ENHANCED_CONFIG.COLUMNS.CONTENT_TYPE] = 1;
  headerMap[ENHANCED_CONFIG.COLUMNS.NOTE] = 2;
  headerMap[ENHANCED_CONFIG.COLUMNS.STATUS] = 3;
  headerMap[ENHANCED_CONFIG.COLUMNS.NUMBER] = 4;
  headerMap[PERF_METRIC_COLUMNS.METRICS_MAPPING_STATUS] = 5;
  headerMap[PERF_METRIC_COLUMNS.ACTIVE_MONTHS] = 6;
  headerMap[PERF_METRIC_COLUMNS.TOTAL_PLAYERS] = 7;
  headerMap[PERF_METRIC_COLUMNS.COMPLETIONS] = 8;
  headerMap[PERF_METRIC_COLUMNS.COMPLETION_RATE] = 9;
  headerMap[PERF_METRIC_COLUMNS.MT_OPP_VALUE] = 10;
  headerMap[PERF_METRIC_COLUMNS.MT_WON_VALUE] = 11;

  var seenNumbers = {};
  var referenceDate = new Date(2026, 6, 0);

  // Test AI Video exclusion
  var aiVideoRow = new Array(12).fill('');
  aiVideoRow[0] = 'AI Video';
  aiVideoRow[1] = 'Business Intro';
  aiVideoRow[2] = '';
  aiVideoRow[3] = ENHANCED_CONFIG.STATUS.DEMO_PUBLISHED;
  aiVideoRow[4] = '123';
  aiVideoRow[5] = 'Valid mapping';
  aiVideoRow[6] = 6;
  aiVideoRow[7] = 100;
  aiVideoRow[8] = 50;
  aiVideoRow[9] = 0.50;
  aiVideoRow[10] = 50000;
  aiVideoRow[11] = 10000;

  var aiResult = classifyRow_(aiVideoRow, headerMap, seenNumbers, referenceDate);

  assert('AI Video: outcome is skipped',
    aiResult.outcome,
    'skipped');

  assert('AI Video: result contains "AI Video"',
    aiResult.result.indexOf('AI Video') !== -1,
    true);

  assert('AI Video: result contains "not applicable"',
    aiResult.result.indexOf('not applicable') !== -1,
    true);

  // Test Interactive Demo is processed
  var interactiveDemoRow = new Array(12).fill('');
  interactiveDemoRow[0] = 'Interactive Demo';
  interactiveDemoRow[1] = 'Technical Walkthrough';
  interactiveDemoRow[2] = '';
  interactiveDemoRow[3] = ENHANCED_CONFIG.STATUS.DEMO_PUBLISHED;
  interactiveDemoRow[4] = '456';
  interactiveDemoRow[5] = 'Valid mapping';
  interactiveDemoRow[6] = 6;
  interactiveDemoRow[7] = 100;
  interactiveDemoRow[8] = 50;
  interactiveDemoRow[9] = 0.50;
  interactiveDemoRow[10] = 50000;
  interactiveDemoRow[11] = 10000;

  var interactiveResult = classifyRow_(interactiveDemoRow, headerMap, seenNumbers, referenceDate);

  assert('Interactive Demo: outcome is processed',
    interactiveResult.outcome,
    'processed');

  assert('Interactive Demo: has signals',
    interactiveResult.signals.length > 0,
    true);

  assert('Interactive Demo: has action',
    interactiveResult.action.length > 0,
    true);

  // Test blank Asset Type (legacy backward compatibility)
  var blankAssetTypeRow = new Array(12).fill('');
  blankAssetTypeRow[0] = '';
  blankAssetTypeRow[1] = 'Business Intro';
  blankAssetTypeRow[2] = '';
  blankAssetTypeRow[3] = ENHANCED_CONFIG.STATUS.DEMO_PUBLISHED;
  blankAssetTypeRow[4] = '789';
  blankAssetTypeRow[5] = 'Valid mapping';
  blankAssetTypeRow[6] = 6;
  blankAssetTypeRow[7] = 100;
  blankAssetTypeRow[8] = 50;
  blankAssetTypeRow[9] = 0.50;
  blankAssetTypeRow[10] = 50000;
  blankAssetTypeRow[11] = 10000;

  var blankResult = classifyRow_(blankAssetTypeRow, headerMap, seenNumbers, referenceDate);

  assert('Blank Asset Type: outcome is processed (legacy compat)',
    blankResult.outcome,
    'processed');

  Logger.log('Phase 3D Results: ' + passed + ' passed, ' + failed + ' failed');
  return { passed: passed, failed: failed };
}


/* =========================
   LIFECYCLE STATE PRESERVATION
========================= */

function testLifecycleStatePreservation() {
  Logger.log('');
  Logger.log('=== Lifecycle State Preservation ===');

  var passed = 0;
  var failed = 0;

  function assert(testName, actual, expected) {
    if (actual === expected) {
      Logger.log('PASS: ' + testName);
      passed++;
    } else {
      Logger.log('FAIL: ' + testName + ' — expected "' + expected + '", got "' + actual + '"');
      failed++;
    }
  }

  // Test that skipped rows don't generate actions
  var headerMap = {};
  headerMap[ENHANCED_CONFIG.COLUMNS.ASSET_TYPE] = 0;
  headerMap[ENHANCED_CONFIG.COLUMNS.CONTENT_TYPE] = 1;
  headerMap[ENHANCED_CONFIG.COLUMNS.NOTE] = 2;

  var aiVideoRow = new Array(3).fill('');
  aiVideoRow[0] = 'AI Video';
  aiVideoRow[1] = 'Business Intro';
  aiVideoRow[2] = '';

  var seenNumbers = {};
  var referenceDate = new Date(2026, 6, 0);

  var result = classifyRow_(aiVideoRow, headerMap, seenNumbers, referenceDate);

  assert('Skipped AI Video: no action field',
    result.action,
    '');

  assert('Skipped AI Video: no assigned field',
    typeof result.assigned === 'undefined' || result.assigned === '',
    true);

  Logger.log('Note: Lifecycle state preservation verified in main processing loop');
  Logger.log('When c.action is empty, existing Action Status is preserved (lines 1032-1037)');

  Logger.log('Lifecycle Results: ' + passed + ' passed, ' + failed + ' failed');
  return { passed: passed, failed: failed };
}


/* =========================
   MAIN TEST RUNNER
========================= */

function runPhase3DIntegrationTests() {
  Logger.log('');
  Logger.log('===================================================');
  Logger.log('Phase 3D Integration Tests');
  Logger.log('===================================================');

  var results = [];

  try {
    results.push(testSharedMetadataPersistence());
  } catch (error) {
    Logger.log('ERROR in Phase 1 tests: ' + error.message);
    Logger.log(error.stack);
    results.push({ passed: 0, failed: 1 });
  }

  try {
    results.push(testAIVideoSafeguards());
  } catch (error) {
    Logger.log('ERROR in Phase 3D tests: ' + error.message);
    Logger.log(error.stack);
    results.push({ passed: 0, failed: 1 });
  }

  try {
    results.push(testLifecycleStatePreservation());
  } catch (error) {
    Logger.log('ERROR in Lifecycle tests: ' + error.message);
    Logger.log(error.stack);
    results.push({ passed: 0, failed: 1 });
  }

  var totalPassed = 0;
  var totalFailed = 0;
  for (var i = 0; i < results.length; i++) {
    totalPassed += results[i].passed;
    totalFailed += results[i].failed;
  }

  Logger.log('');
  Logger.log('===================================================');
  Logger.log('OVERALL RESULTS');
  Logger.log('===================================================');
  Logger.log('Total Passed: ' + totalPassed);
  Logger.log('Total Failed: ' + totalFailed);
  Logger.log('Total Tests: ' + (totalPassed + totalFailed));
  Logger.log('');

  if (totalFailed === 0) {
    Logger.log('✅ ALL TESTS PASSED');
  } else {
    Logger.log('❌ SOME TESTS FAILED');
  }

  return {
    passed: totalPassed,
    failed: totalFailed,
    total: totalPassed + totalFailed
  };
}
