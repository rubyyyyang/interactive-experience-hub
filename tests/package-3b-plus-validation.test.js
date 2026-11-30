/**
 * Package 3B+ URL Validation Tests
 *
 * Isolated executable tests for YouTube hostname and Arcade edit link validation.
 * These tests run in Node.js without requiring browser context.
 */

// Test assertion helpers
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertEquals(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}\n  Expected: ${expected}\n  Actual: ${actual}`);
  }
}

// Copy validation functions from discovery_js.html for isolated testing
function isValidArcadeEditLink(link) {
  if (!link) return false;
  try {
    const url = new URL(link);
    // Require HTTPS, exact Arcade hostname, and valid /flows/{id}/edit path
    if (url.protocol !== 'https:') return false;
    if (url.hostname.toLowerCase() !== 'app.arcade.software') return false;

    // Validate path structure: /flows/{id}/edit
    const pathMatch = url.pathname.match(/^\/flows\/([A-Za-z0-9_-]+)\/edit$/);
    if (!pathMatch) return false;

    return true;
  } catch (e) {
    // Invalid URL
  }
  return false;
}

function isValidYouTubeHostname(hostname) {
  if (!hostname) return false;
  const lower = hostname.toLowerCase();
  // Exact hostname match or valid subdomain
  return lower === 'youtube.com' ||
         lower === 'www.youtube.com' ||
         lower === 'youtu.be' ||
         lower === 'm.youtube.com' ||
         lower.endsWith('.youtube.com');
}

// Test 1: Arcade edit link validation - valid cases
function testArcadeEditLinkValid() {
  console.log('Test 1: Arcade edit link validation - valid cases');

  const validCases = [
    'https://app.arcade.software/flows/abc123/edit',
    'https://app.arcade.software/flows/ABC-123_xyz/edit',
    'https://app.arcade.software/flows/flow-id-with-dashes/edit'
  ];

  validCases.forEach((link, i) => {
    assert(isValidArcadeEditLink(link), `FAIL: Valid case ${i + 1} should pass: ${link}`);
  });

  console.log('✓ Test 1 passed');
}

// Test 2: Arcade edit link validation - invalid protocol
function testArcadeEditLinkInvalidProtocol() {
  console.log('Test 2: Arcade edit link validation - invalid protocol');

  const invalidProtocol = [
    'http://app.arcade.software/flows/abc123/edit',  // HTTP not HTTPS
    'ftp://app.arcade.software/flows/abc123/edit',
    '//app.arcade.software/flows/abc123/edit'
  ];

  invalidProtocol.forEach((link, i) => {
    assert(!isValidArcadeEditLink(link), `FAIL: Invalid protocol case ${i + 1} should fail: ${link}`);
  });

  console.log('✓ Test 2 passed');
}

// Test 3: Arcade edit link validation - invalid hostname
function testArcadeEditLinkInvalidHostname() {
  console.log('Test 3: Arcade edit link validation - invalid hostname');

  const invalidHostname = [
    'https://arcade.software/flows/abc123/edit',           // Missing 'app.'
    'https://www.app.arcade.software/flows/abc123/edit',  // Extra subdomain
    'https://app.arcade.software.evil.com/flows/abc123/edit',  // Subdomain attack
    'https://fakeapp.arcade.software/flows/abc123/edit',  // Different subdomain
    'https://interact.redhat.com/flows/abc123/edit'       // Different domain
  ];

  invalidHostname.forEach((link, i) => {
    assert(!isValidArcadeEditLink(link), `FAIL: Invalid hostname case ${i + 1} should fail: ${link}`);
  });

  console.log('✓ Test 3 passed');
}

// Test 4: Arcade edit link validation - invalid path
function testArcadeEditLinkInvalidPath() {
  console.log('Test 4: Arcade edit link validation - invalid path');

  const invalidPath = [
    'https://app.arcade.software/flows/abc123',           // Missing /edit
    'https://app.arcade.software/flows/abc123/view',      // Wrong action
    'https://app.arcade.software/share/abc123/edit',      // Wrong base path
    'https://app.arcade.software/flows//edit',            // Missing ID
    'https://app.arcade.software/flows/abc123/edit/',     // Trailing slash
    'https://app.arcade.software/flows/abc/123/edit'      // Slash in ID
  ];

  invalidPath.forEach((link, i) => {
    assert(!isValidArcadeEditLink(link), `FAIL: Invalid path case ${i + 1} should fail: ${link}`);
  });

  console.log('✓ Test 4 passed');
}

// Test 5: Arcade edit link validation - edge cases
function testArcadeEditLinkEdgeCases() {
  console.log('Test 5: Arcade edit link validation - edge cases');

  assert(!isValidArcadeEditLink(''), 'FAIL: Empty string should fail');
  assert(!isValidArcadeEditLink(null), 'FAIL: Null should fail');
  assert(!isValidArcadeEditLink(undefined), 'FAIL: Undefined should fail');
  assert(!isValidArcadeEditLink('not-a-url'), 'FAIL: Invalid URL should fail');
  assert(!isValidArcadeEditLink('https://'), 'FAIL: Incomplete URL should fail');

  console.log('✓ Test 5 passed');
}

// Test 6: YouTube hostname validation - valid cases
function testYouTubeHostnameValid() {
  console.log('Test 6: YouTube hostname validation - valid cases');

  const validHostnames = [
    'youtube.com',
    'www.youtube.com',
    'youtu.be',
    'm.youtube.com',
    'music.youtube.com',
    'gaming.youtube.com'
  ];

  validHostnames.forEach((hostname, i) => {
    assert(isValidYouTubeHostname(hostname), `FAIL: Valid hostname ${i + 1} should pass: ${hostname}`);
  });

  console.log('✓ Test 6 passed');
}

// Test 7: YouTube hostname validation - invalid cases
function testYouTubeHostnameInvalid() {
  console.log('Test 7: YouTube hostname validation - invalid cases');

  const invalidHostnames = [
    'fakeyoutube.com',                      // Different domain
    'youtube.com.evil.com',                 // Subdomain attack
    'evilyoutube.com',                      // Prefix attack
    'notyoutube.com',                       // Different domain
    'redhat.com',                           // Completely different
    '',                                     // Empty
    null,                                   // Null
    'youtube',                              // Incomplete
    'www.youtube.co.uk'                     // Different TLD
  ];

  invalidHostnames.forEach((hostname, i) => {
    assert(!isValidYouTubeHostname(hostname), `FAIL: Invalid hostname ${i + 1} should fail: ${hostname}`);
  });

  console.log('✓ Test 7 passed');
}

// Run all validation tests
function runPackage3BPlusValidationTests() {
  console.log('=== Package 3B+ URL Validation Tests ===\n');

  try {
    testArcadeEditLinkValid();
    testArcadeEditLinkInvalidProtocol();
    testArcadeEditLinkInvalidHostname();
    testArcadeEditLinkInvalidPath();
    testArcadeEditLinkEdgeCases();
    testYouTubeHostnameValid();
    testYouTubeHostnameInvalid();

    console.log('\n=== TEST SUMMARY ===');
    console.log('Total: 7');
    console.log('Passed: 7');
    console.log('Failed: 0');
    console.log('\n✓ All tests passed');
    return true;
  } catch (error) {
    console.error('\n❌ Test suite failed:', error);
    return false;
  }
}

// Auto-run if executed as a script
if (typeof window === 'undefined') {
  const passed = runPackage3BPlusValidationTests();
  process.exit(passed ? 0 : 1);
}

// Export for browser console if needed
if (typeof window !== 'undefined') {
  window.runPackage3BPlusValidationTests = runPackage3BPlusValidationTests;
}
