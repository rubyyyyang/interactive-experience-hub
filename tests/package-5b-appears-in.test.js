/**
 * Package 5B: Appears in Feature - Test Suite
 *
 * Tests Placement_Registry integration with discovery records
 * and Display of placements in Detail Drawer
 */

const fs = require('fs');
const path = require('path');

// Read source files
const discoveryWebAppPath = path.join(__dirname, '..', 'DiscoveryWebApp.js');
const discoveryWebAppContent = fs.readFileSync(discoveryWebAppPath, 'utf8');

const discoveryJsPath = path.join(__dirname, '..', 'discovery_js.html');
const discoveryJsContent = fs.readFileSync(discoveryJsPath, 'utf8');

// Test results
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (e) {
    failed++;
    console.log(`✗ ${name}`);
    console.log(`  Error: ${e.message}`);
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

console.log('\n=== Package 5B: Appears in Feature Tests ===\n');

// Cache Schema Version
test('Cache schema version is current (v9)', () => {
  const versionMatch = discoveryWebAppContent.match(/DISCOVERY_CACHE_SCHEMA_VERSION\s*=\s*(\d+)/);
  assert(versionMatch, 'DISCOVERY_CACHE_SCHEMA_VERSION constant not found');
  const version = parseInt(versionMatch[1], 10);
  assert(version === 9, `Cache schema version should be 9 (per-section sort + arcade.software/share/videos), got ${version}`);
});

test('Cache version comment documents Package 5B fixes', () => {
  assert(discoveryWebAppContent.includes('Version 7'), 'Version 7 comment missing');
  assert(discoveryWebAppContent.includes('Version 8'), 'Version 8 comment missing');
  assert(discoveryWebAppContent.match(/Version 8.*YouTube.*placement.*leakage/i), 'Version 8 fix comment missing');
});

// Configuration
test('PLACEMENT_REGISTRY_SHEET constant added', () => {
  assert(discoveryWebAppContent.match(/PLACEMENT_REGISTRY_SHEET:\s*["']Placement_Registry["']/), 'PLACEMENT_REGISTRY_SHEET constant missing');
});

test('YOUTUBE_SHEET constant added for consistency', () => {
  assert(discoveryWebAppContent.match(/YOUTUBE_SHEET:\s*["']YouTube_Responses["']/), 'YOUTUBE_SHEET constant missing');
});

// Placement Map Building
test('buildPlacementMap_ function exists', () => {
  assert(discoveryWebAppContent.match(/function buildPlacementMap_\s*\(/), 'buildPlacementMap_ function missing');
});

test('buildPlacementMap_ handles missing sheet gracefully', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildPlacementMap_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'buildPlacementMap_ function not found');
  assert(funcMatch[0].match(/return\s+\{\s*\}/), 'Missing empty map return for error cases');
});

test('buildPlacementMap_ validates numeric Request_IDs', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildPlacementMap_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'buildPlacementMap_ function not found');
  assert(funcMatch[0].match(/\/\^\\d\+/), 'Missing numeric validation regex');
});

test('buildPlacementMap_ extracts placement fields only', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildPlacementMap_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'buildPlacementMap_ function not found');
  assert(funcMatch[0].includes('placementId:'), 'Missing placementId field');
  assert(funcMatch[0].includes('placementName:'), 'Missing placementName field');
  assert(funcMatch[0].includes('placementType:'), 'Missing placementType field');
  assert(funcMatch[0].includes('destinationUrl:'), 'Missing destinationUrl field');
});

test('buildPlacementMap_ does NOT extract administrative fields', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildPlacementMap_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'buildPlacementMap_ function not found');
  assert(!funcMatch[0].match(/\bNotes\b/), 'Should not extract Notes field');
  assert(!funcMatch[0].match(/\bOwner\b/), 'Should not extract Owner field');
});

test('buildPlacementMap_ deduplicates by Placement_ID', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildPlacementMap_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'buildPlacementMap_ function not found');
  assert(funcMatch[0].includes('seenPlacements'), 'Missing deduplication logic');
});

test('buildPlacementMap_ supports comma-separated Request_IDs', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildPlacementMap_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'buildPlacementMap_ function not found');
  assert(funcMatch[0].match(/\.split\s*\(\s*["'],["']\s*\)/), 'Missing comma split logic');
  assert(funcMatch[0].match(/\.trim\s*\(/), 'Missing whitespace trim');
});

// Record Model Integration
test('buildDiscoveryRecordFromRow_ accepts placementMap parameter', () => {
  assert(discoveryWebAppContent.match(/function buildDiscoveryRecordFromRow_\s*\([^)]*placementMap\s*\)/), 'placementMap parameter missing');
});

test('Record model includes placements field', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildDiscoveryRecordFromRow_[\s\S]*?return\s*\{[\s\S]*?\};/);
  assert(funcMatch, 'buildDiscoveryRecordFromRow_ return not found');
  assert(funcMatch[0].includes('placements'), 'placements field missing from return object');
});

test('Placements looked up by itemNumber', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildDiscoveryRecordFromRow_[\s\S]*?return\s*\{[\s\S]*?\};/);
  assert(funcMatch, 'buildDiscoveryRecordFromRow_ return not found');
  assert(funcMatch[0].match(/placementMap\s*&&\s*itemNumber/), 'Missing conditional lookup by itemNumber');
});

test('Prevents YouTube records from getting placements solely by Number collision', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildDiscoveryRecordFromRow_[\s\S]*?return\s*\{[\s\S]*?\};/);
  assert(funcMatch, 'buildDiscoveryRecordFromRow_ return not found');
  // Should require itemNumber (which is 0 for YouTube records without Number field)
  assert(funcMatch[0].match(/placementMap\s*&&\s*itemNumber/), 'Missing itemNumber guard');
});

// Bootstrap Integration
test('Index bundle builds placementMap', () => {
  const funcMatch = discoveryWebAppContent.match(/function getDiscoveryIndexBundle_[\s\S]{0,5000}/);
  assert(funcMatch, 'getDiscoveryIndexBundle_ function not found');
  assert(funcMatch[0].includes('buildPlacementMap_'), 'Missing buildPlacementMap_ call');
});

test('Index bundle passes placementMap to record builder', () => {
  const funcMatch = discoveryWebAppContent.match(/function getDiscoveryIndexBundle_[\s\S]{0,5000}/);
  assert(funcMatch, 'getDiscoveryIndexBundle_ function not found');
  const calls = funcMatch[0].match(/buildDiscoveryRecordFromRow_\([^)]+placementMap\s*\)/g);
  assert(calls && calls.length > 0, 'placementMap not passed to buildDiscoveryRecordFromRow_');
});

// Single Record Retrieval
test('getDiscoveryRecord builds placementMap', () => {
  const funcMatch = discoveryWebAppContent.match(/function getDiscoveryRecord\s*\([\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'getDiscoveryRecord function not found');
  assert(funcMatch[0].includes('buildPlacementMap_'), 'Missing buildPlacementMap_ call in getDiscoveryRecord');
});

test('getDiscoveryRecord passes null to YouTube records, placementMap to Request_Master only', () => {
  const funcMatch = discoveryWebAppContent.match(/function getDiscoveryRecord\s*\([\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'getDiscoveryRecord function not found');
  // YouTube path should pass null
  assert(funcMatch[0].match(/buildDiscoveryRecordFromRow_[^;]*,\s*null\s*\)/), 'YouTube path should pass null for placementMap');
  // Request_Master path should pass placementMap
  const rmMatch = funcMatch[0].match(/\/\/ Handle Request_Master[\s\S]*buildDiscoveryRecordFromRow_[^;]*placementMap/);
  assert(rmMatch, 'Request_Master path should pass placementMap');
});

// Cache Version Key
test('getDiscoverySheetVersion_ includes Placement_Registry', () => {
  const funcMatch = discoveryWebAppContent.match(/function getDiscoverySheetVersion_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'getDiscoverySheetVersion_ function not found');
  assert(funcMatch[0].includes('PLACEMENT_REGISTRY_SHEET'), 'Missing Placement_Registry in version key');
});

test('getDiscoverySheetVersion_ includes placementRows', () => {
  const funcMatch = discoveryWebAppContent.match(/function getDiscoverySheetVersion_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'getDiscoverySheetVersion_ function not found');
  assert(funcMatch[0].includes('placementRows'), 'Missing placementRows variable');
});

test('getDiscoverySheetVersion_ handles missing Placement_Registry sheet', () => {
  const funcMatch = discoveryWebAppContent.match(/function getDiscoverySheetVersion_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'getDiscoverySheetVersion_ function not found');
  assert(funcMatch[0].match(/try\s*\{[\s\S]*?placementSheet/), 'Missing try-catch for placementSheet');
});

// Frontend Integration
test('Detail Drawer includes Appears in section', () => {
  assert(discoveryJsContent.includes('Appears in'), 'Appears in section missing from drawer');
});

test('Appears in section conditionally rendered', () => {
  assert(discoveryJsContent.match(/rec\.placements.*length\s*>\s*0/), 'Missing conditional rendering check');
});

test('Placement name rendered as link if destinationUrl valid', () => {
  const appearsInMatch = discoveryJsContent.match(/Appears in[\s\S]{0,800}/);
  assert(appearsInMatch, 'Appears in section not found');
  assert(appearsInMatch[0].includes('hasValidUrl'), 'Missing URL validation');
  assert(appearsInMatch[0].includes('destinationUrl'), 'Missing destination URL');
});

test('Placement type rendered as badge', () => {
  const appearsInMatch = discoveryJsContent.match(/Appears in[\s\S]{0,800}/);
  assert(appearsInMatch, 'Appears in section not found');
  assert(appearsInMatch[0].includes('placementType'), 'Missing placement type');
});

test('URL validation checks http/https protocol', () => {
  const appearsInMatch = discoveryJsContent.match(/Appears in[\s\S]{0,800}/);
  assert(appearsInMatch, 'Appears in section not found');
  assert(appearsInMatch[0].match(/http[s]?:\/\//), 'Missing http/https check');
});

test('Administrative fields NOT exposed in drawer', () => {
  const appearsInMatch = discoveryJsContent.match(/Appears in[\s\S]{0,1000}/);
  assert(appearsInMatch, 'Appears in section not found');
  assert(!appearsInMatch[0].match(/\bNotes\b/), 'Notes field should not be displayed');
  assert(!appearsInMatch[0].match(/\bOwner\b/), 'Owner field should not be displayed');
  assert(!appearsInMatch[0].match(/\bTactic_ID\b/), 'Tactic_ID field should not be displayed');
});

// Error Handling
test('buildPlacementMap_ catches errors and returns empty map', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildPlacementMap_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'buildPlacementMap_ function not found');
  assert(funcMatch[0].match(/try\s*\{[\s\S]*?catch/), 'Missing try-catch block');
  assert(funcMatch[0].includes('console.error'), 'Missing error logging');
  assert(funcMatch[0].match(/return\s+\{\s*\}/), 'Missing empty map return in catch');
});

// Cache Invalidation Trigger
test('Placement_Registry edits trigger cache invalidation', () => {
  const triggersFile = require('fs').readFileSync(require('path').join(__dirname, '..', 'RM_Triggers.js'), 'utf8');
  assert(triggersFile.match(/Placement_Registry/), 'RM_Triggers should handle Placement_Registry edits');
  assert(triggersFile.match(/Placement_Registry[\s\S]*?bumpDiscoveryDataVersion_/), 'Should invalidate cache on Placement_Registry edit');
});

// URL Validation
test('buildPlacementMap_ validates destination URLs', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildPlacementMap_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'buildPlacementMap_ function not found');
  assert(funcMatch[0].match(/link removed/i), 'Should check for [link removed] placeholder');
  assert(funcMatch[0].includes('http') || funcMatch[0].includes('https'), 'Should validate HTTP/HTTPS protocol');
});

test('buildPlacementMap_ uses Apps Script-compatible URL validation', () => {
  const funcMatch = discoveryWebAppContent.match(/function buildPlacementMap_[\s\S]*?(?=\nfunction\s+\w+|$)/);
  assert(funcMatch, 'buildPlacementMap_ function not found');
  assert(!funcMatch[0].includes('new URL'), 'Should NOT use URL constructor (unavailable in Apps Script V8)');
  assert(funcMatch[0].match(/hostnamePattern/i) || funcMatch[0].match(/hostname.*test/i), 'Should validate hostname with regex pattern');
});

// Client Cache Versioning
test('Bootstrap cache key includes version suffix', () => {
  assert(discoveryJsContent.match(/BOOTSTRAP_CACHE_KEY\s*=\s*['"]discovery_bootstrap_cache_v\d+['"]/), 'Bootstrap cache key should include version suffix');
});

test('Bootstrap cache version is current (v3: arcade.software/share/videos classification)', () => {
  assert(discoveryJsContent.match(/BOOTSTRAP_CACHE_KEY\s*=\s*['"]discovery_bootstrap_cache_v3['"]/), 'Bootstrap cache should be v3');
});

test('Discover cache key version is current (v3: per-section newest-first sort)', () => {
  assert(discoveryJsContent.match(/DISCOVER_CACHE_KEY\s*=\s*['"]discover-sections-v3['"]/), 'Discover cache should be v3');
});

console.log('\n=== TEST SUMMARY ===');
console.log(`Total: ${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failed > 0) {
  console.log('\n✗ Some Package 5B tests failed');
  process.exit(1);
} else {
  console.log('\n✓ All Package 5B tests passed');
}
