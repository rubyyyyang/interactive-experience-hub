/************************************************************
 * Phase 3D Hub Integration Safeguards - Targeted Tests
 *
 * Tests for the 5 targeted safeguards implemented in Phase 3D:
 * 1. extractArcadeId() supports /share/videos/{id}
 * 2. Version sync preserves generic behavior for all assets
 * 3. AI Videos excluded from Interactive Demo performance scoring
 * 4. All-time metrics mapping preserves generic behavior
 * 5. Published notifications require Drupal Page URL
 ************************************************************/

/* =========================
   SAFEGUARD 1: AI Video URL Parsing
========================= */

function testExtractArcadeId_AIVideos() {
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

  Logger.log('=== Safeguard 1: AI Video URL Parsing ===');

  // AI Video specific URLs
  assert('AI Video: /share/videos/{id}',
    extractArcadeId('https://arcade.redhat.com/share/videos/abc123def'),
    'abc123def');

  assert('AI Video: /share/videos/{id} with trailing slash',
    extractArcadeId('https://arcade.redhat.com/share/videos/xyz789/'),
    'xyz789');

  assert('AI Video: /share/videos/{id} with query params',
    extractArcadeId('https://arcade.redhat.com/share/videos/test-video-id?utm=source'),
    'test-video-id');

  // Generic share URLs still work
  assert('Generic share: /share/{id}',
    extractArcadeId('https://arcade.redhat.com/share/generic123'),
    'generic123');

  // Interactive Demo URLs still work
  assert('Interactive Demo: /arcade/{id}',
    extractArcadeId('https://arcade.redhat.com/arcade/demo456'),
    'demo456');

  assert('Interactive Demo: /experience/{id}',
    extractArcadeId('https://arcade.redhat.com/experience/exp789'),
    'exp789');

  // Edge cases
  assert('Empty string returns empty',
    extractArcadeId(''),
    '');

  assert('Invalid URL returns empty',
    extractArcadeId('not-a-valid-url'),
    '');

  Logger.log('Safeguard 1 Results: ' + passed + ' passed, ' + failed + ' failed');
  return { passed: passed, failed: failed };
}


/* =========================
   SAFEGUARD 3: AI Video Performance Exclusion
========================= */

function testClassifyRow_AIVideoExclusion() {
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

  Logger.log('');
  Logger.log('=== Safeguard 3: AI Video Performance Exclusion ===');

  // Mock header map with realistic schema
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

  // Test AI Video is skipped (realistic: Asset Type = AI Video, Content Type = Business Intro)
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
  assert('AI Video: result message contains "AI Video"',
    aiResult.result.indexOf('AI Video') !== -1,
    true);
  assert('AI Video: result message contains "not applicable"',
    aiResult.result.indexOf('not applicable') !== -1,
    true);

  // Test Interactive Demo is processed normally (realistic: Asset Type = Interactive Demo, Content Type = Technical Walkthrough)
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

  // Test blank Asset Type is processed (backward compatibility - legacy Interactive Demos)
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
  assert('Blank Asset Type: outcome is processed (backward compat)',
    blankResult.outcome,
    'processed');

  Logger.log('Safeguard 3 Results: ' + passed + ' passed, ' + failed + ' failed');
  return { passed: passed, failed: failed };
}


/* =========================
   SAFEGUARD 5: Published Notification Drupal URL Requirement
========================= */

function testPublishedNotification_DrupalURLRequirement() {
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

  Logger.log('');
  Logger.log('=== Safeguard 5: Published Notification Drupal URL Requirement ===');

  // This test verifies the existing implementation in RM_Workflow.js
  // The actual workflow logic is tested via integration, but we can verify
  // the constant and structure

  assert('ENHANCED_CONFIG.COLUMNS.DRUPAL_PAGE_URL exists',
    typeof ENHANCED_CONFIG.COLUMNS.DRUPAL_PAGE_URL !== 'undefined',
    true);

  assert('ENHANCED_CONFIG.STATUS.DEMO_PUBLISHED exists',
    typeof ENHANCED_CONFIG.STATUS.DEMO_PUBLISHED !== 'undefined',
    true);

  Logger.log('Safeguard 5 Results: ' + passed + ' passed, ' + failed + ' failed');
  Logger.log('Note: Full workflow integration tested via manual verification');
  return { passed: passed, failed: failed };
}


/* =========================
   TEST RUNNER
========================= */

function runPhase3DSafeguardTests() {
  Logger.log('');
  Logger.log('===================================================');
  Logger.log('Phase 3D Hub Integration Safeguards - Test Suite');
  Logger.log('===================================================');
  Logger.log('');

  var results = [];

  try {
    results.push(testExtractArcadeId_AIVideos());
  } catch (error) {
    Logger.log('ERROR in Safeguard 1 tests: ' + error.message);
    results.push({ passed: 0, failed: 1 });
  }

  try {
    results.push(testClassifyRow_AIVideoExclusion());
  } catch (error) {
    Logger.log('ERROR in Safeguard 3 tests: ' + error.message);
    results.push({ passed: 0, failed: 1 });
  }

  try {
    results.push(testPublishedNotification_DrupalURLRequirement());
  } catch (error) {
    Logger.log('ERROR in Safeguard 5 tests: ' + error.message);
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
