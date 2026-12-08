/**
 * Package 5B: Behavioral Tests with Mocked Spreadsheet Data
 *
 * Tests actual execution of Placement_Registry integration logic
 * using mock spreadsheet data to verify correct behavior.
 */

const { loadAppsScriptFile } = require('./node-loader.js');

// Load production code
const config = loadAppsScriptFile('./RM_Config.js');
global.ENHANCED_CONFIG = config.ENHANCED_CONFIG;

const utils = loadAppsScriptFile('./RM_Utils.js');
global.normalizeStatusCanonical = utils.normalizeStatusCanonical;

const webapp = loadAppsScriptFile('./DiscoveryWebApp.js');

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

console.log('\n=== Package 5B: Behavioral Tests ===\n');

// Test 1: buildPlacementMap_ with valid numeric Request_IDs
test('buildPlacementMap_ parses valid numeric Request_IDs', () => {
  // Mock spreadsheet object
  const mockSpreadsheet = {
    getSheetByName: function(name) {
      if (name === 'Placement_Registry') {
        return {
          getLastRow: function() { return 3; }, // Header + 2 data rows
          getLastColumn: function() { return 7; },
          getRange: function(row, col, numRows, numCols) {
            return {
              getDisplayValues: function() {
                return [
                  ['LIV-001', 'Livestream A', 'Livestream', '', 'https://example.com/a', 'MANUAL', '358'],
                  ['LIV-002', 'Livestream B', 'Livestream', '', 'https://example.com/b', 'MANUAL', '245,351']
                ];
              }
            };
          }
        };
      }
      return null;
    }
  };

  // Mock getHeaderMapFromSheet
  const originalGetHeaderMap = global.getHeaderMapFromSheet;
  global.getHeaderMapFromSheet = function(sheet, row) {
    return {
      'Placement_ID': 0,
      'Placement_Name': 1,
      'Placement_Type': 2,
      'Parent_Placement_ID': 3,
      'Destination_URL': 4,
      'Association_Method': 5,
      'Request_IDs': 6
    };
  };

  const map = webapp.buildPlacementMap_({ spreadsheet: mockSpreadsheet });

  assert(map['358'], 'Demo #358 should have placements');
  assert(map['358'].length === 1, 'Demo #358 should have 1 placement');
  assert(map['358'][0].placementId === 'LIV-001', 'Placement ID should be LIV-001');

  assert(map['245'], 'Demo #245 should have placements');
  assert(map['245'].length === 1, 'Demo #245 should have 1 placement');
  assert(map['245'][0].placementId === 'LIV-002', 'Placement ID should be LIV-002');

  assert(map['351'], 'Demo #351 should have placements');
  assert(map['351'].length === 1, 'Demo #351 should have 1 placement');
  assert(map['351'][0].placementId === 'LIV-002', 'Placement ID should be LIV-002');

  // Restore
  global.getHeaderMapFromSheet = originalGetHeaderMap;
});

// Test 2: buildPlacementMap_ skips URL_MATCH in Request_IDs
test('buildPlacementMap_ skips URL_MATCH and other non-numeric Request_IDs', () => {
  const mockSpreadsheet = {
    getSheetByName: function(name) {
      if (name === 'Placement_Registry') {
        return {
          getLastRow: function() { return 4; },
          getLastColumn: function() { return 7; },
          getRange: function(row, col, numRows, numCols) {
            return {
              getDisplayValues: function() {
                return [
                  ['LIV-003', 'Livestream C', 'Livestream', '', 'https://example.com/c', 'URL_MATCH', 'URL_MATCH'],
                  ['LIV-004', 'Livestream D', 'Livestream', '', 'https://example.com/d', 'MANUAL', 'MANUAL'],
                  ['EVT-001', 'Event A', 'Event', 'KSK-001', '', 'KIOSK_ALL', '']
                ];
              }
            };
          }
        };
      }
      return null;
    }
  };

  const originalGetHeaderMap = global.getHeaderMapFromSheet;
  global.getHeaderMapFromSheet = function(sheet, row) {
    return {
      'Placement_ID': 0,
      'Placement_Name': 1,
      'Placement_Type': 2,
      'Parent_Placement_ID': 3,
      'Destination_URL': 4,
      'Association_Method': 5,
      'Request_IDs': 6
    };
  };

  const map = webapp.buildPlacementMap_({ spreadsheet: mockSpreadsheet });

  // Map should be empty - no numeric Request_IDs found
  assert(Object.keys(map).length === 0, 'Map should be empty when only non-numeric Request_IDs present');

  global.getHeaderMapFromSheet = originalGetHeaderMap;
});

// Test 3: buildPlacementMap_ deduplicates by Placement_ID
test('buildPlacementMap_ deduplicates placements by Placement_ID per demo', () => {
  const mockSpreadsheet = {
    getSheetByName: function(name) {
      if (name === 'Placement_Registry') {
        return {
          getLastRow: function() { return 2; },
          getLastColumn: function() { return 7; },
          getRange: function(row, col, numRows, numCols) {
            return {
              getDisplayValues: function() {
                return [
                  // Same placement (LIV-001) with duplicate Request_IDs for demo #358
                  ['LIV-001', 'Livestream A', 'Livestream', '', 'https://example.com/a', 'MANUAL', '358,358']
                ];
              }
            };
          }
        };
      }
      return null;
    }
  };

  const originalGetHeaderMap = global.getHeaderMapFromSheet;
  global.getHeaderMapFromSheet = function(sheet, row) {
    return {
      'Placement_ID': 0,
      'Placement_Name': 1,
      'Placement_Type': 2,
      'Parent_Placement_ID': 3,
      'Destination_URL': 4,
      'Association_Method': 5,
      'Request_IDs': 6
    };
  };

  const map = webapp.buildPlacementMap_({ spreadsheet: mockSpreadsheet });

  assert(map['358'], 'Demo #358 should have placements');
  assert(map['358'].length === 1, 'Demo #358 should have exactly 1 placement (deduplicated)');
  assert(map['358'][0].placementId === 'LIV-001', 'Placement ID should be LIV-001');

  global.getHeaderMapFromSheet = originalGetHeaderMap;
});

// Test 4: buildPlacementMap_ validates destination URLs
test('buildPlacementMap_ rejects [link removed] and malformed URLs', () => {
  const mockSpreadsheet = {
    getSheetByName: function(name) {
      if (name === 'Placement_Registry') {
        return {
          getLastRow: function() { return 4; },
          getLastColumn: function() { return 7; },
          getRange: function(row, col, numRows, numCols) {
            return {
              getDisplayValues: function() {
                return [
                  ['LIV-005', 'Livestream E', 'Livestream', '', '[link removed]', 'MANUAL', '100'],
                  ['LIV-006', 'Livestream F', 'Livestream', '', 'not-a-url', 'MANUAL', '101'],
                  ['LIV-007', 'Livestream G', 'Livestream', '', 'https://example.com/valid', 'MANUAL', '102']
                ];
              }
            };
          }
        };
      }
      return null;
    }
  };

  const originalGetHeaderMap = global.getHeaderMapFromSheet;
  global.getHeaderMapFromSheet = function(sheet, row) {
    return {
      'Placement_ID': 0,
      'Placement_Name': 1,
      'Placement_Type': 2,
      'Parent_Placement_ID': 3,
      'Destination_URL': 4,
      'Association_Method': 5,
      'Request_IDs': 6
    };
  };

  const map = webapp.buildPlacementMap_({ spreadsheet: mockSpreadsheet });

  // All placements should be in map (URL validation happens, but doesn't block entry)
  assert(map['100'], 'Demo #100 should have placement (even with [link removed])');
  assert(map['100'][0].destinationUrl === '', 'Destination URL should be empty for [link removed]');

  assert(map['101'], 'Demo #101 should have placement (even with malformed URL)');
  assert(map['101'][0].destinationUrl === '', 'Destination URL should be empty for malformed URL');

  assert(map['102'], 'Demo #102 should have placement');
  assert(map['102'][0].destinationUrl === 'https://example.com/valid', 'Valid URL should be preserved');

  global.getHeaderMapFromSheet = originalGetHeaderMap;
});

// Test 5: buildPlacementMap_ handles missing sheet gracefully
test('buildPlacementMap_ returns empty map when Placement_Registry missing', () => {
  const mockSpreadsheet = {
    getSheetByName: function(name) {
      return null; // Sheet not found
    }
  };

  const map = webapp.buildPlacementMap_({ spreadsheet: mockSpreadsheet });

  assert(Object.keys(map).length === 0, 'Should return empty map when sheet missing');
});

// Test 6: buildPlacementMap_ handles errors gracefully
test('buildPlacementMap_ returns empty map on errors', () => {
  const mockSpreadsheet = {
    getSheetByName: function(name) {
      throw new Error('Spreadsheet access error');
    }
  };

  const map = webapp.buildPlacementMap_({ spreadsheet: mockSpreadsheet });

  assert(Object.keys(map).length === 0, 'Should return empty map on error');
});

// Test 7: Explicit numeric Request_IDs work even when Association_Method is URL_MATCH
test('Numeric Request_IDs valid regardless of Association_Method', () => {
  const mockSpreadsheet = {
    getSheetByName: function(name) {
      if (name === 'Placement_Registry') {
        return {
          getLastRow: function() { return 2; },
          getLastColumn: function() { return 7; },
          getRange: function(row, col, numRows, numCols) {
            return {
              getDisplayValues: function() {
                return [
                  // Association_Method is URL_MATCH, but Request_IDs has numeric value
                  ['LIV-008', 'Livestream H', 'Livestream', '', 'https://example.com/h', 'URL_MATCH', '353']
                ];
              }
            };
          }
        };
      }
      return null;
    }
  };

  const originalGetHeaderMap = global.getHeaderMapFromSheet;
  global.getHeaderMapFromSheet = function(sheet, row) {
    return {
      'Placement_ID': 0,
      'Placement_Name': 1,
      'Placement_Type': 2,
      'Parent_Placement_ID': 3,
      'Destination_URL': 4,
      'Association_Method': 5,
      'Request_IDs': 6
    };
  };

  const map = webapp.buildPlacementMap_({ spreadsheet: mockSpreadsheet });

  assert(map['353'], 'Demo #353 should have placement');
  assert(map['353'][0].placementId === 'LIV-008', 'Placement ID should be LIV-008');

  global.getHeaderMapFromSheet = originalGetHeaderMap;
});

// Test 8: Malformed URLs are rejected (missing hostname)
test('buildPlacementMap_ rejects malformed URLs with missing hostnames', () => {
  const mockSpreadsheet = {
    getSheetByName: function(name) {
      if (name === 'Placement_Registry') {
        return {
          getLastRow: function() { return 5; },
          getLastColumn: function() { return 7; },
          getRange: function(row, col, numRows, numCols) {
            return {
              getDisplayValues: function() {
                return [
                  ['LIV-M1', 'Malformed 1', 'Livestream', '', 'http://', '', '400'],
                  ['LIV-M2', 'Malformed 2', 'Event', '', 'https://', '', '401'],
                  ['LIV-M3', 'Malformed 3', 'Event', '', 'http:///', '', '402'],
                  ['LIV-VALID', 'Valid URL', 'Event', '', 'https://example.com', '', '403']
                ];
              }
            };
          }
        };
      }
      return null;
    }
  };

  const originalGetHeaderMap = global.getHeaderMapFromSheet;
  global.getHeaderMapFromSheet = function(sheet, row) {
    return {
      'Placement_ID': 0,
      'Placement_Name': 1,
      'Placement_Type': 2,
      'Parent_Placement_ID': 3,
      'Destination_URL': 4,
      'Association_Method': 5,
      'Request_IDs': 6
    };
  };

  const map = webapp.buildPlacementMap_({ spreadsheet: mockSpreadsheet });

  // Malformed URLs should have empty destinationUrl
  assert(map['400'], 'Demo #400 should exist');
  assert(map['400'][0].destinationUrl === '', 'Malformed http:// should have empty URL');

  assert(map['401'], 'Demo #401 should exist');
  assert(map['401'][0].destinationUrl === '', 'Malformed https:// should have empty URL');

  assert(map['402'], 'Demo #402 should exist');
  assert(map['402'][0].destinationUrl === '', 'Malformed http:/// should have empty URL');

  // Valid URL should be preserved (and upgraded to HTTPS)
  assert(map['403'], 'Demo #403 should exist');
  assert(map['403'][0].destinationUrl.startsWith('https://'), 'Valid URL should be HTTPS');
  assert(map['403'][0].destinationUrl.includes('example.com'), 'Valid URL should contain hostname');

  global.getHeaderMapFromSheet = originalGetHeaderMap;
});

// Test 9: Valid URLs with query strings and fragments are preserved (no URL constructor)
test('buildPlacementMap_ preserves valid URLs with query strings and fragments', () => {
  const mockSpreadsheet = {
    getSheetByName: function(name) {
      if (name === 'Placement_Registry') {
        return {
          getLastRow: function() { return 5; },
          getLastColumn: function() { return 7; },
          getRange: function(row, col, numRows, numCols) {
            return {
              getDisplayValues: function() {
                return [
                  ['LIV-Q1', 'URL with query', 'Livestream', '', 'https://example.com/path?param=value', '', '500'],
                  ['LIV-Q2', 'URL with fragment', 'Event', '', 'http://example.org/page#section', '', '501'],
                  ['LIV-Q3', 'URL with both', 'Event', '', 'https://example.net/path?q=1#anchor', '', '502'],
                  ['LIV-Q4', 'Simple URL', 'Event', '', 'https://redhat.com/', '', '503']
                ];
              }
            };
          }
        };
      }
      return null;
    }
  };

  const originalGetHeaderMap = global.getHeaderMapFromSheet;
  global.getHeaderMapFromSheet = function(sheet, row) {
    return {
      'Placement_ID': 0,
      'Placement_Name': 1,
      'Placement_Type': 2,
      'Parent_Placement_ID': 3,
      'Destination_URL': 4,
      'Association_Method': 5,
      'Request_IDs': 6
    };
  };

  const map = webapp.buildPlacementMap_({ spreadsheet: mockSpreadsheet });

  // All valid URLs should be preserved (ensureHttps_ returns protocol as-is)
  assert(map['500'], 'Demo #500 should exist');
  assert(map['500'][0].destinationUrl === 'https://example.com/path?param=value', 'HTTPS URL with query preserved');
  assert(map['500'][0].destinationUrl.includes('?param=value'), 'Query string should be preserved');

  assert(map['501'], 'Demo #501 should exist');
  assert(map['501'][0].destinationUrl === 'http://example.org/page#section', 'HTTP URL with fragment preserved as-is');
  assert(map['501'][0].destinationUrl.includes('#section'), 'Fragment should be preserved');

  assert(map['502'], 'Demo #502 should exist');
  assert(map['502'][0].destinationUrl === 'https://example.net/path?q=1#anchor', 'URL with query and fragment preserved');
  assert(map['502'][0].destinationUrl.includes('?q=1'), 'Query in combined URL preserved');
  assert(map['502'][0].destinationUrl.includes('#anchor'), 'Fragment in combined URL preserved');

  assert(map['503'], 'Demo #503 should exist');
  assert(map['503'][0].destinationUrl === 'https://redhat.com/', 'Simple HTTPS URL preserved');

  global.getHeaderMapFromSheet = originalGetHeaderMap;
});

console.log('\n=== TEST SUMMARY ===');
console.log(`Total: ${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failed > 0) {
  console.log('\n✗ Some Package 5B behavioral tests failed');
  process.exit(1);
} else {
  console.log('\n✓ All Package 5B behavioral tests passed');
}
