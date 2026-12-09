#!/usr/bin/env node
/************************************************************
 * Phase 3E Behavioral Verification (Hub)
 *
 * Executes ACTUAL production functions with mocked Google
 * Apps Script dependencies. No production logic is
 * re-implemented in this file — every behavioral assertion
 * runs the real function from the production sources:
 *   - runPerformanceLabels()      (RM_Performance.js)
 *   - classifyRow_()              (RM_Performance.js)
 *   - buildCreatorPayload()       (RM_CreatorIntake.js)
 *   - buildCreatorOnlyMasterPayload() (RM_CreatorIntake.js)
 *   - extractArcadeId()           (RM_Datasync.js)
 *
 * Covers the four outstanding Hub behavioral items:
 *   1. Linked and standalone shared metadata payloads
 *   2. AI Video metrics exclusion
 *   3. Performance processing preserves existing AI Video
 *      Action, Assignment, and Action Status
 *   4. Legacy Interactive Demo behavior remains unchanged
 *
 * Run: node tests/phase3e-behavioral.test.js
 ************************************************************/

const fs = require('fs');
const path = require('path');

let passed = 0;
let failed = 0;
function assert(name, actual, expected) {
  if (actual === expected) {
    console.log('  ✓ ' + name);
    passed++;
  } else {
    console.log('  ✗ ' + name);
    console.log('      expected: ' + JSON.stringify(expected));
    console.log('      actual:   ' + JSON.stringify(actual));
    failed++;
  }
}
function assertTrue(name, actual) { assert(name, !!actual, true); }

/* ---------- Mock Google Apps Script globals ---------- */
global.Logger = { log: function () {} };
global.console.error = function () {};
global.Utilities = {
  getUuid: function () { return 'test-uuid'; },
  formatDate: function (d) {
    var dd = (Object.prototype.toString.call(d) === '[object Date]') ? d : new Date(d);
    return (dd.getMonth() + 1) + '/' + dd.getDate() + '/' + dd.getFullYear();
  }
};
global.Session = { getScriptTimeZone: function () { return 'America/New_York'; } };
// getHeaderMapFromSheet() internals
global.headerCache = new Map();
global.HEADER_CACHE_TTL = 5 * 60 * 1000;

const ROOT = path.join(__dirname, '..');
function read(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }
// Load whole files that only declare (no top-level side effects), converting
// top-level `const`/`let` declarations to `var` so repeated eval scopes share them.
function loadFull(f) {
  const code = read(f).replace(/^(const|let)\s+/gm, 'var ');
  (0, eval)(code);
}
// Extract a single real function definition by name (loads the ACTUAL source,
// not a re-implementation). Relies on the closing brace being at column 0.
function loadFn(f, name) {
  const code = read(f);
  const re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}');
  const m = code.match(re);
  if (!m) throw new Error('Could not extract ' + name + ' from ' + f);
  (0, eval)(m[0]);
}

// Config + performance module (declaration-only top level -> safe to fully load)
loadFull('RM_Config.js');
loadFull('RM_Performance.js');
// All-time metrics mapping module (declaration-only top level -> safe to fully load).
// Provides the REAL syncAllTimeMetricsToRequestMaster() exercised in Item 2b.
loadFull('RH_AllTimeMetricsMap.js');

// Real helpers needed by runPerformanceLabels / payload builders.
// RM_Utils.js and RM_CreatorIntake.js have top-level side effects, so we load
// only the specific real function bodies we exercise.
loadFn('RM_Utils.js', 'safeGetByName');
loadFn('RM_Utils.js', 'getHeaderMapFromSheet');
loadFn('RM_Utils.js', 'formatTimestamp');
loadFn('RM_CreatorIntake.js', 'normalizeDuration_');
loadFn('RM_CreatorIntake.js', 'buildCreatorPayload');
loadFn('RM_CreatorIntake.js', 'buildCreatorOnlyMasterPayload');
loadFn('RM_Datasync.js', 'extractArcadeId');

const C = ENHANCED_CONFIG.COLUMNS;
const S = ENHANCED_CONFIG.STATUS;

/* ---------- Minimal in-memory spreadsheet (dependency mock) ---------- */
function FakeSheet(headers, dataRows) {
  this.grid = [headers.slice()];
  for (var r = 0; r < dataRows.length; r++) this.grid.push(dataRows[r].slice());
}
FakeSheet.prototype.getSheetId = function () { return 1; };
FakeSheet.prototype.getLastRow = function () { return this.grid.length; };
FakeSheet.prototype.getLastColumn = function () { return this.grid[0].length; };
FakeSheet.prototype.getRange = function (row, col, numRows, numCols) {
  numRows = numRows || 1;
  numCols = numCols || 1;
  var self = this;
  return {
    getValues: function () {
      var out = [];
      for (var r = 0; r < numRows; r++) {
        var line = [];
        for (var c = 0; c < numCols; c++) {
          var gr = self.grid[row - 1 + r];
          line.push(gr ? gr[col - 1 + c] : '');
        }
        out.push(line);
      }
      return out;
    },
    setValues: function (vals) {
      for (var r = 0; r < vals.length; r++) {
        while (self.grid.length <= row - 1 + r) self.grid.push([]);
        for (var c = 0; c < vals[r].length; c++) {
          self.grid[row - 1 + r][col - 1 + c] = vals[r][c];
        }
      }
      return this;
    },
    setValue: function (v) {
      while (self.grid.length <= row - 1) self.grid.push([]);
      self.grid[row - 1][col - 1] = v;
      return this;
    },
    setNumberFormat: function () { return this; }
  };
};
function cell(sheet, dataRowIdx, headerName) {
  var idx = sheet.grid[0].indexOf(headerName);
  return sheet.grid[1 + dataRowIdx][idx];
}

/* =====================================================================
   ITEM 1: Linked and standalone shared metadata payloads (REAL builders)
===================================================================== */
console.log('\n--- Item 1: Shared metadata payloads (buildCreatorPayload / buildCreatorOnlyMasterPayload) ---');

// Linked submission carrying explicit AI Video metadata
var linked = buildCreatorPayload({
  creatorName: 'A', creatorEmail: 'a@x', assetType: 'AI Video',
  aiVideoSubtype: 'YouTube', journeyStage: 'Discover',
  taxonomyMappingNotes: 'mapping notes', duration: '90 sec'
}, '');
assert('Linked: Asset Type persisted', linked[C.ASSET_TYPE], 'AI Video');
assert('Linked: AI Video Subtype persisted', linked[C.AI_VIDEO_SUBTYPE], 'YouTube');
assert('Linked: Journey Stage persisted', linked[C.JOURNEY_STAGE], 'Discover');
assert('Linked: Taxonomy Mapping Notes persisted', linked[C.TAXONOMY_MAPPING_NOTES], 'mapping notes');

// Standalone (creator-only master) submission with no asset metadata -> defaults
var standalone = buildCreatorOnlyMasterPayload({
  creatorName: 'B', creatorEmail: 'b@x', journeyStage: 'Learn', duration: '2 min'
}, 'https://doc');
assert('Standalone: Asset Type defaults to Interactive Demo', standalone[C.ASSET_TYPE], 'Interactive Demo');
assert('Standalone: AI Video Subtype defaults to NA', standalone[C.AI_VIDEO_SUBTYPE], 'NA');
assert('Standalone: Journey Stage persisted', standalone[C.JOURNEY_STAGE], 'Learn');
assert('Standalone: Status set to Demo Received', standalone[C.STATUS], S.DEMO_RECEIVED);

// Standalone carrying explicit AI Video metadata still persists it
var standaloneAi = buildCreatorOnlyMasterPayload({
  creatorName: 'C', assetType: 'AI Video', aiVideoSubtype: 'Standalone', duration: '1 min'
}, 'https://doc');
assert('Standalone AI: Asset Type persisted', standaloneAi[C.ASSET_TYPE], 'AI Video');
assert('Standalone AI: AI Video Subtype persisted', standaloneAi[C.AI_VIDEO_SUBTYPE], 'Standalone');

/* =====================================================================
   ITEM 4 (direct): extractArcadeId handles AI Video + legacy demo URLs
===================================================================== */
console.log('\n--- extractArcadeId (real) AI Video + legacy URL parsing ---');
assert('AI Video /share/videos/{id}', extractArcadeId('https://arcade.redhat.com/share/videos/abc123'), 'abc123');
assert('Legacy demo /arcade/{id}', extractArcadeId('https://arcade.redhat.com/arcade/demo456'), 'demo456');

/* =====================================================================
   Build a shared Request_Master-like sheet and run REAL runPerformanceLabels
===================================================================== */
console.log('\n--- Items 2, 3, 4: runPerformanceLabels() (real) over mocked sheet ---');

const PLC = PERF_LABEL_COLUMNS;
const PMC = PERF_METRIC_COLUMNS;

var headers = [
  C.NOTE, C.ASSET_TYPE, C.CONTENT_TYPE, C.STATUS, C.NUMBER, C.CREATOR_NAME, C.FINAL_DEMO_TITLE,
  PMC.METRICS_MAPPING_STATUS, PMC.ACTIVE_MONTHS, PMC.TOTAL_PLAYERS, PMC.COMPLETIONS,
  PMC.COMPLETION_RATE, PMC.MT_OPP_VALUE, PMC.MT_WON_VALUE,
  PLC.PERF_SIGNALS, PLC.PERF_FLAGS, PLC.PERF_ACTION, PLC.PERF_ACTION_REASON, PLC.PRIORITY,
  PLC.PERF_SCORE, PLC.PERF_TIER, PLC.PERF_TREND, PLC.AGE, PLC.PROCESSING_RESULT,
  PLC.ASSIGNED, PLC.ACTION_STATUS, PLC.ACTION_COMPLETED_DATE, PLC.RESPONSE
];
function blankRow() { return new Array(headers.length).fill(''); }
function set(row, name, val) { row[headers.indexOf(name)] = val; }

// Row 0: AI Video with EXISTING lifecycle fields that must be preserved
var aiRow = blankRow();
set(aiRow, C.ASSET_TYPE, 'AI Video');
set(aiRow, C.CONTENT_TYPE, 'Business Intro');
set(aiRow, C.STATUS, S.DEMO_PUBLISHED);
set(aiRow, C.NUMBER, '501');
set(aiRow, C.FINAL_DEMO_TITLE, 'AI Video Asset');
set(aiRow, PMC.METRICS_MAPPING_STATUS, 'Valid mapping');
set(aiRow, PMC.ACTIVE_MONTHS, 6);
set(aiRow, PMC.TOTAL_PLAYERS, 100);
set(aiRow, PMC.COMPLETIONS, 50);
set(aiRow, PMC.COMPLETION_RATE, 0.50);
set(aiRow, PMC.MT_OPP_VALUE, 50000);
set(aiRow, PMC.MT_WON_VALUE, 10000);
set(aiRow, PLC.PERF_ACTION, 'Improve completion');   // existing Action
set(aiRow, PLC.ASSIGNED, 'Creator');                 // existing Assignment
set(aiRow, PLC.ACTION_STATUS, 'Pending review');     // existing Action Status

// Row 1: Legacy Interactive Demo (blank Asset Type) with full metrics
var legacyRow = blankRow();
set(legacyRow, C.ASSET_TYPE, '');
set(legacyRow, C.CONTENT_TYPE, 'Technical Walkthrough');
set(legacyRow, C.STATUS, S.DEMO_PUBLISHED);
set(legacyRow, C.NUMBER, '502');
set(legacyRow, C.FINAL_DEMO_TITLE, 'Legacy Demo');
set(legacyRow, PMC.METRICS_MAPPING_STATUS, 'Valid mapping');
set(legacyRow, PMC.ACTIVE_MONTHS, 6);
set(legacyRow, PMC.TOTAL_PLAYERS, 100);
set(legacyRow, PMC.COMPLETIONS, 50);
set(legacyRow, PMC.COMPLETION_RATE, 0.50);
set(legacyRow, PMC.MT_OPP_VALUE, 50000);
set(legacyRow, PMC.MT_WON_VALUE, 10000);

// Row 2: Explicit Interactive Demo with identical metrics (parity check vs legacy)
var demoRow = blankRow();
set(demoRow, C.ASSET_TYPE, 'Interactive Demo');
set(demoRow, C.CONTENT_TYPE, 'Technical Walkthrough');
set(demoRow, C.STATUS, S.DEMO_PUBLISHED);
set(demoRow, C.NUMBER, '503');
set(demoRow, C.FINAL_DEMO_TITLE, 'Explicit Demo');
set(demoRow, PMC.METRICS_MAPPING_STATUS, 'Valid mapping');
set(demoRow, PMC.ACTIVE_MONTHS, 6);
set(demoRow, PMC.TOTAL_PLAYERS, 100);
set(demoRow, PMC.COMPLETIONS, 50);
set(demoRow, PMC.COMPLETION_RATE, 0.50);
set(demoRow, PMC.MT_OPP_VALUE, 50000);
set(demoRow, PMC.MT_WON_VALUE, 10000);

var sheet = new FakeSheet(headers, [aiRow, legacyRow, demoRow]);

// Install dependency: real runPerformanceLabels() calls getMasterSheet()
getMasterSheet = function () { return sheet; };

// Execute the ACTUAL production entry point
runPerformanceLabels();

// ----- Item 2: AI Video metrics exclusion -----
var aiResult = cell(sheet, 0, PLC.PROCESSING_RESULT);
assertTrue('AI Video: Processing Result is a Skip', String(aiResult).indexOf('Skipped') === 0);
assertTrue('AI Video: skip message cites "AI Video"', String(aiResult).indexOf('AI Video') !== -1);
assertTrue('AI Video: skip message cites "not applicable"', String(aiResult).indexOf('not applicable') !== -1);
assert('AI Video: no Performance Signals written', cell(sheet, 0, PLC.PERF_SIGNALS), '');
assert('AI Video: no Performance Score written', cell(sheet, 0, PLC.PERF_SCORE), '');
assert('AI Video: no Performance Tier written', cell(sheet, 0, PLC.PERF_TIER), '');

// ----- Item 3: AI Video lifecycle preservation -----
assert('AI Video: existing Action preserved', cell(sheet, 0, PLC.PERF_ACTION), 'Improve completion');
assert('AI Video: existing Assignment preserved', cell(sheet, 0, PLC.ASSIGNED), 'Creator');
assert('AI Video: existing Action Status preserved', cell(sheet, 0, PLC.ACTION_STATUS), 'Pending review');

// ----- Item 4: Legacy Interactive Demo behavior unchanged -----
assert('Legacy (blank Asset Type): processed', cell(sheet, 1, PLC.PROCESSING_RESULT), 'Processed');
assertTrue('Legacy: Performance Signals produced', String(cell(sheet, 1, PLC.PERF_SIGNALS)).length > 0);
assert('Explicit Interactive Demo: processed', cell(sheet, 2, PLC.PROCESSING_RESULT), 'Processed');
// Parity: blank Asset Type and explicit "Interactive Demo" produce identical labels
assert('Parity: Signals identical (blank vs Interactive Demo)',
  cell(sheet, 1, PLC.PERF_SIGNALS), cell(sheet, 2, PLC.PERF_SIGNALS));
assert('Parity: Recommended action identical',
  cell(sheet, 1, PLC.PERF_ACTION), cell(sheet, 2, PLC.PERF_ACTION));
assert('Parity: Performance Tier identical',
  cell(sheet, 1, PLC.PERF_TIER), cell(sheet, 2, PLC.PERF_TIER));

// ----- Item 3 (negative control): non-AI-Video skip does NOT preserve stale Action -----
// Retired demo with a stale Action should be cleared (preservation is AI-Video-scoped).
var retiredRow = blankRow();
set(retiredRow, C.ASSET_TYPE, 'Interactive Demo');
set(retiredRow, C.STATUS, S.DEMO_RETIRED);
set(retiredRow, C.NUMBER, '504');
set(retiredRow, PLC.PERF_ACTION, 'Improve completion');  // stale
set(retiredRow, PLC.ASSIGNED, 'Creator');                // stale
var sheet2 = new FakeSheet(headers, [retiredRow]);
getMasterSheet = function () { return sheet2; };
runPerformanceLabels();
assertTrue('Retired (non-AI) skip: Processing Result is a Skip',
  String(cell(sheet2, 0, PLC.PROCESSING_RESULT)).indexOf('Skipped') === 0);
assert('Retired (non-AI) skip: stale Action cleared', cell(sheet2, 0, PLC.PERF_ACTION), '');
assert('Retired (non-AI) skip: stale Assignment cleared', cell(sheet2, 0, PLC.ASSIGNED), '');

/* =====================================================================
   ITEM 2b: AI Video metrics mapping exclusion (REAL syncAllTimeMetricsToRequestMaster)
   Exercises the SECOND, independent AI Video exclusion path — the metrics
   mapping sync — not runPerformanceLabels(). AI Video rows must NOT receive
   Interactive Demo metrics attribution even when a matching metrics record
   exists in the source sheet; a matched Interactive Demo row still receives
   its metrics.
===================================================================== */
console.log('\n--- Item 2b: syncAllTimeMetricsToRequestMaster() (real) metrics exclusion ---');

// Source "All Time Metrics" sheet: request_number + every configured source column.
var ATM = ALL_TIME_METRICS_CONFIG.OUTPUT_COLUMNS;
var atmSourceHeaders = ['request_number'];
Object.keys(ATM).forEach(function (k) {
  if (ATM[k].source) atmSourceHeaders.push(ATM[k].source);
});
function atmSourceRow(requestNumber) {
  var row = new Array(atmSourceHeaders.length).fill('');
  row[0] = requestNumber;
  // Populate every source column so getSourceMetricColumns_ resolves and the
  // matched row produces real values. Numeric vs text handled by conversion.
  for (var i = 1; i < atmSourceHeaders.length; i++) {
    var h = atmSourceHeaders[i];
    if (h === 'metrics_mapping_status') row[i] = 'Valid mapping';
    else if (h === 'arcade_ids') row[i] = 'id-' + requestNumber;
    else if (h === 'mapped_page_urls') row[i] = 'https://redhat.com/p';
    else if (h === 'first_activity_month' || h === 'last_activity_month') row[i] = '2026-01';
    else row[i] = 100; // numeric metrics
  }
  return row;
}
// Both the Interactive Demo (601) and the AI Video (701) have matching metrics.
var atmSource = new FakeSheet(atmSourceHeaders, [atmSourceRow('601'), atmSourceRow('701')]);

// Target Request_Master: minimal headers; output columns are auto-created.
var atmMasterHeaders = ['Request Number', 'Asset Type'];
var atmMaster = new FakeSheet(atmMasterHeaders, [
  ['601', 'Interactive Demo'],
  ['701', 'AI Video']
]);

// Dependencies of the real function: active spreadsheet (source lookup + toast),
// getMasterSheet(), and SpreadsheetApp.flush().
global.SpreadsheetApp = {
  getActiveSpreadsheet: function () {
    return {
      getSheetByName: function (name) {
        return name === ALL_TIME_METRICS_CONFIG.SOURCE_SHEET ? atmSource : null;
      },
      toast: function () {}
    };
  },
  flush: function () {}
};
getMasterSheet = function () { return atmMaster; };

// Execute the ACTUAL metrics-mapping entry point.
syncAllTimeMetricsToRequestMaster();

// Interactive Demo (601) is matched -> receives metrics.
assert('Metrics sync: Interactive Demo mapping status set',
  cell(atmMaster, 0, ATM.MAPPING_STATUS.header), 'Valid mapping');
assert('Metrics sync: Interactive Demo players populated',
  cell(atmMaster, 0, ATM.PLAYERS.header), 100);

// AI Video (701) is excluded even though a matching metrics record exists.
assert('Metrics sync: AI Video mapping status flags not-applicable',
  cell(atmMaster, 1, ATM.MAPPING_STATUS.header),
  'AI Video - not applicable to Interactive Demo metrics');
assert('Metrics sync: AI Video players NOT attributed',
  cell(atmMaster, 1, ATM.PLAYERS.header), '');
assert('Metrics sync: AI Video MT opportunity NOT attributed',
  cell(atmMaster, 1, ATM.MT_OPP_VALUE.header), '');

/* ---------- Summary ---------- */
console.log('\n=== Phase 3E Behavioral Results ===');
console.log('Passed: ' + passed);
console.log('Failed: ' + failed);
console.log('Total:  ' + (passed + failed));
if (failed === 0) {
  console.log('\n✅ ALL PHASE 3E BEHAVIORAL TESTS PASSED\n');
  process.exit(0);
} else {
  console.log('\n❌ ' + failed + ' TEST(S) FAILED\n');
  process.exit(1);
}
