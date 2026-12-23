/**
 * Lifecycle Notification Terminology + Status Resolution Tests
 *
 * Source-assertion tests over the real production files to lock in the
 * frozen terminology table and the YouTube status-resolution behavior:
 *
 *   - Arcade Interactive Demo  -> "Interactive Demo"
 *   - Arcade AI Video          -> "Video Demo"   (via classifyArcadeLifecycleLabel_)
 *   - YouTube Video/Short/etc. -> "YouTube"
 *
 * Also verifies that lifecycle/Slack notifications reflect the real
 * persisted status instead of hardcoding "Published", and that Slack and
 * email failures are isolated from each other.
 */

const fs = require('fs');
const path = require('path');

const lifecyclePath = path.join(__dirname, '..', 'RM_Creator_Lifecycle_Notifications.js');
const lifecycleSrc = fs.readFileSync(lifecyclePath, 'utf8');

const intakePath = path.join(__dirname, '..', 'RM_CreatorIntake.js');
const intakeSrc = fs.readFileSync(intakePath, 'utf8');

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

// Extract a named function body heuristically (up to the next top-level
// function, or end-of-file when it is the last function in the file).
function fnBody(src, name) {
  const re = new RegExp(`function ${name}\\s*\\([\\s\\S]*?(?=\\nfunction\\s+\\w+|$)`);
  const m = src.match(re);
  return m ? m[0] : '';
}

console.log('\n=== Lifecycle Notification Terminology Tests ===\n');

/* ---------- YouTube terminology ---------- */

test('YouTube submission email uses "YouTube submission" (not "Video Demo")', () => {
  const body = fnBody(lifecycleSrc, 'sendSubmissionReceivedEmail_');
  assert(body, 'sendSubmissionReceivedEmail_ not found');
  const yt = body.split('else')[0]; // YOUTUBE branch comes first
  assert(/YouTube submitted:/.test(yt), 'YouTube subject should say "YouTube submitted:"');
  assert(/received your YouTube submission/.test(yt), 'YouTube body should say "received your YouTube submission"');
  assert(!/Video Demo/.test(yt), 'YouTube submission branch should not mention "Video Demo"');
});

test('YouTube retired email uses "YouTube retired" (not "Video Demo retired")', () => {
  const body = fnBody(lifecycleSrc, 'sendRetiredEmail_');
  assert(body, 'sendRetiredEmail_ not found');
  const yt = body.split('} else {')[0]; // YOUTUBE branch
  assert(/YouTube retired:/.test(yt), 'YouTube retired subject should say "YouTube retired:"');
  assert(/your YouTube video, /i.test(yt), 'YouTube retired body should reference "your YouTube video"');
  assert(!/Video Demo/.test(yt), 'YouTube retired branch should not mention "Video Demo"');
});

/* ---------- Arcade label driven by classifier ---------- */

test('Arcade submission email derives label via classifyArcadeLifecycleLabel_', () => {
  const body = fnBody(lifecycleSrc, 'sendSubmissionReceivedEmail_');
  const arcade = body.split('} else {')[1] || '';
  assert(/classifyArcadeLifecycleLabel_\(/.test(arcade), 'Arcade submission branch should call classifyArcadeLifecycleLabel_');
  assert(!/Interactive Demo submission/.test(arcade), 'Arcade submission branch should not hardcode "Interactive Demo submission"');
});

test('Arcade published email derives label via classifyArcadeLifecycleLabel_', () => {
  const body = fnBody(lifecycleSrc, 'sendPublishedEmail_');
  assert(body, 'sendPublishedEmail_ not found');
  assert(/classifyArcadeLifecycleLabel_\(/.test(body), 'sendPublishedEmail_ should call classifyArcadeLifecycleLabel_');
  assert(!/Your Interactive Demo is live/.test(body), 'sendPublishedEmail_ should not hardcode "Your Interactive Demo is live"');
});

test('Arcade retired email derives label via classifyArcadeLifecycleLabel_', () => {
  const body = fnBody(lifecycleSrc, 'sendRetiredEmail_');
  const arcade = body.split('} else {')[1] || '';
  assert(/classifyArcadeLifecycleLabel_\(/.test(arcade), 'Arcade retired branch should call classifyArcadeLifecycleLabel_');
  assert(!/Interactive Demo retired:/.test(arcade), 'Arcade retired branch should not hardcode "Interactive Demo retired:"');
});

/* ---------- YouTube status resolution ---------- */

test('buildYouTubeLifecycleContext no longer hardcodes currentStatus: "Published"', () => {
  const body = fnBody(lifecycleSrc, 'buildYouTubeLifecycleContext');
  assert(body, 'buildYouTubeLifecycleContext not found');
  assert(!/currentStatus:\s*'Published'/.test(body), 'Should not hardcode currentStatus: \'Published\'');
  assert(/resolveYouTubePersistedStatus_\(/.test(body), 'Should resolve persisted status');
});

test('resolveYouTubePersistedStatus_ helper exists and reads Status via resolveSourceRecord', () => {
  const body = fnBody(lifecycleSrc, 'resolveYouTubePersistedStatus_');
  assert(body, 'resolveYouTubePersistedStatus_ not found');
  assert(/resolveSourceRecord\('YouTube_Responses'/.test(body), 'Should resolve from YouTube_Responses');
  assert(/'Status'/.test(body), 'Should read the Status column');
});

test('postYouTubeSlackNotification_ resolves real status instead of always "Published"', () => {
  const body = fnBody(intakeSrc, 'postYouTubeSlackNotification_');
  assert(body, 'postYouTubeSlackNotification_ not found');
  assert(/resolveYouTubePersistedStatus_\(/.test(body), 'Should call resolveYouTubePersistedStatus_');
  // Header must be conditional, not an unconditional "Published" string.
  assert(/YouTube Video Submitted/.test(body), 'Should have a non-published "Submitted" header path');
});

/* ---------- Channel isolation ---------- */

test('doPost youtubeNotification isolates Slack failures from email', () => {
  // The Slack call should be wrapped in its own try/catch so a Slack
  // failure does not prevent the creator email dispatch.
  const idx = intakeSrc.indexOf("payload.action === 'youtubeNotification'");
  assert(idx >= 0, 'youtubeNotification handler not found');
  const segment = intakeSrc.slice(idx, idx + 900);
  assert(/try\s*\{\s*postYouTubeSlackNotification_\(/.test(segment), 'Slack call should be wrapped in try/catch');
  assert(/youtubeNotification_slack/.test(segment), 'Slack failure should be logged independently');
});

console.log('\n=== TEST SUMMARY ===');
console.log(`Total: ${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failed > 0) {
  console.log('\n✗ Some terminology tests failed');
  process.exit(1);
} else {
  console.log('\n✓ All terminology tests passed');
}
