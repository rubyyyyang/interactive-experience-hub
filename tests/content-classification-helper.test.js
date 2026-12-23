/**
 * content-classification-helper.test.js
 * Tests for the centralized content classification helpers in
 * RM_ContentClassification.js (Package 1: centralized format detection + labels).
 * Run with: npm test
 */

const { loadAppsScriptFile } = require('./node-loader.js');

const helper = loadAppsScriptFile('./RM_ContentClassification.js');
const classifyContentFormat_ = helper.classifyContentFormat_;
const getContentDisplayLabel_ = helper.getContentDisplayLabel_;
const classifyArcadeLifecycleLabel_ = helper.classifyArcadeLifecycleLabel_;

const results = { passed: 0, failed: 0, tests: [] };

function test(name, fn) {
  try {
    fn();
    results.passed++;
    results.tests.push({ name, status: 'PASS' });
    console.log(`✓ ${name}`);
  } catch (e) {
    results.failed++;
    results.tests.push({ name, status: 'FAIL', error: e.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${e.message}`);
  }
}

function assertEquals(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

console.log('\n=== CONTENT CLASSIFICATION HELPER TESTS ===\n');

// --- YouTube ---
test('YouTube: youtube.com -> YouTube', () => {
  assertEquals(classifyContentFormat_('https://www.youtube.com/watch?v=abc', ''), 'YouTube');
});
test('YouTube: youtu.be -> YouTube', () => {
  assertEquals(classifyContentFormat_('', 'https://youtu.be/abc'), 'YouTube');
});

// --- Video Demo: Arcade video share URLs (the B2 gap) ---
test('Video Demo: interact.redhat.com/share/videos/ -> Video Demo', () => {
  assertEquals(classifyContentFormat_('https://interact.redhat.com/share/videos/vid123', ''), 'Video Demo');
});
test('Video Demo: arcade.software/share/videos/ -> Video Demo (NEW)', () => {
  assertEquals(classifyContentFormat_('https://arcade.software/share/videos/vid123', ''), 'Video Demo');
});
test('Video Demo: app.arcade.software/share/videos/ -> Video Demo (NEW)', () => {
  assertEquals(classifyContentFormat_('https://app.arcade.software/share/videos/vid123', ''), 'Video Demo');
});

// --- Interactive Demo ---
test('Interactive Demo: interact.redhat.com/share/{id} -> Interactive Demo', () => {
  assertEquals(classifyContentFormat_('https://interact.redhat.com/share/abc123', ''), 'Interactive Demo');
});
test('Interactive Demo: app.arcade.software flow -> Interactive Demo', () => {
  assertEquals(classifyContentFormat_('', 'https://app.arcade.software/flows/xyz/edit'), 'Interactive Demo');
});

// --- Lab / legacy ---
test('Lab: demo.redhat.com -> Lab', () => {
  assertEquals(classifyContentFormat_('https://demo.redhat.com/workshop/x', ''), 'Lab');
});
test('Legacy: unrecognized URL -> empty', () => {
  assertEquals(classifyContentFormat_('https://example.com/thing', ''), '');
});
test('Empty inputs -> empty', () => {
  assertEquals(classifyContentFormat_('', ''), '');
  assertEquals(classifyContentFormat_(null, undefined), '');
});

// --- Precedence ---
test('Precedence: YouTube beats Arcade when both present', () => {
  assertEquals(
    classifyContentFormat_('https://www.youtube.com/watch?v=abc', 'https://interact.redhat.com/share/xyz'),
    'YouTube'
  );
});
test('Precedence: /share/videos/ beats generic Arcade share', () => {
  assertEquals(
    classifyContentFormat_('https://interact.redhat.com/share/videos/vid', 'https://app.arcade.software/flows/x/edit'),
    'Video Demo'
  );
});

// --- Display label mapping ---
test('Label: formats map to themselves', () => {
  assertEquals(getContentDisplayLabel_('YouTube'), 'YouTube');
  assertEquals(getContentDisplayLabel_('Video Demo'), 'Video Demo');
  assertEquals(getContentDisplayLabel_('Interactive Demo'), 'Interactive Demo');
  assertEquals(getContentDisplayLabel_('Lab'), 'Lab');
  assertEquals(getContentDisplayLabel_(''), '');
});

// --- Arcade lifecycle label (emails) ---
test('Arcade lifecycle: video share URL -> Video Demo', () => {
  assertEquals(classifyArcadeLifecycleLabel_('https://interact.redhat.com/share/videos/vid', ''), 'Video Demo');
});
test('Arcade lifecycle: standard demo -> Interactive Demo', () => {
  assertEquals(classifyArcadeLifecycleLabel_('https://interact.redhat.com/share/abc', ''), 'Interactive Demo');
});
test('Arcade lifecycle: no link yet -> defaults to Interactive Demo', () => {
  assertEquals(classifyArcadeLifecycleLabel_('', ''), 'Interactive Demo');
});

console.log('\n=== TEST SUMMARY ===');
console.log(`Total: ${results.passed + results.failed}`);
console.log(`Passed: ${results.passed}`);
console.log(`Failed: ${results.failed}`);

if (results.failed > 0) {
  console.log('\nFailed tests:');
  results.tests.filter(t => t.status === 'FAIL').forEach(t => {
    console.log(`  - ${t.name}: ${t.error}`);
  });
  process.exit(1);
}

console.log('\n✓ All tests passed\n');
