#!/usr/bin/env node
/************************************************************
 * Version Sync Lock-Timeout Logging Suite
 *
 * The Version-sync triggers (onEdit_VersionSync, onChange_VersionCleanup)
 * share the SAME project-wide script lock as the notification path. They
 * acquire it with a bounded tryLock and, on contention, return early.
 *
 * Historically that early return was SILENT: a skipped Version re-sync left
 * no trace, so a stale Version row (e.g. a Production Link edit that lost the
 * lock race) was invisible in the logs. These tests drive the ACTUAL trigger
 * functions with the shared lock already held and assert that the timeout is
 * logged explicitly (via logError) before the early return — and that the
 * happy path and other early returns do NOT emit a spurious lock-timeout log.
 *
 * Run: node tests/version-sync-lock-logging.test.js
 ************************************************************/

const fs = require('fs');
const path = require('path');

const realConsole = console;
let passed = 0;
let failed = 0;

function assert(name, actual, expected) {
  if (actual === expected) {
    realConsole.log('  ✓ ' + name);
    passed++;
  } else {
    realConsole.log('  ✗ ' + name);
    realConsole.log('      expected: ' + JSON.stringify(expected));
    realConsole.log('      actual:   ' + JSON.stringify(actual));
    failed++;
  }
}
function assertTrue(name, actual) { assert(name, !!actual, true); }

/* ---------------- Apps Script globals ---------------- */
global.console = { log: function () {}, warn: function () {}, error: function () {} };

// Controllable script-lock: when lockHeld is true, tryLock fails (contention).
let lockHeld = false;
let releaseCount = 0;
function FakeScriptLock() {}
FakeScriptLock.prototype.tryLock = function () { return !lockHeld; };
FakeScriptLock.prototype.waitLock = function (ms) {
  if (lockHeld) throw new Error('Could not acquire lock within ' + ms + 'ms');
};
FakeScriptLock.prototype.releaseLock = function () { releaseCount++; };
global.LockService = { getScriptLock: function () { return new FakeScriptLock(); } };

// logError spy — the diagnostic surface under test.
let logErrorCalls = [];
global.logError = function (tag, err, ctx) { logErrorCalls.push({ tag: tag, err: err, ctx: ctx }); };

function resetWorld() {
  lockHeld = false;
  releaseCount = 0;
  logErrorCalls = [];
}
function lockTimeoutLogs() {
  return logErrorCalls.filter(function (c) { return /_lock$/.test(String(c.tag)); });
}

/* ---------------- load real functions ---------------- */
const ROOT = path.join(__dirname, '..');
function read(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }
function loadFn(f, name) {
  const code = read(f);
  const re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}');
  const m = code.match(re);
  if (!m) throw new Error('Could not extract ' + name + ' from ' + f);
  (0, eval)(m[0]);
}

loadFn('RM_Datasync.js', 'onEdit_VersionSync');
loadFn('RM_Datasync.js', 'onChange_VersionCleanup');

/* ==================================================================== */
realConsole.log('\nVersion Sync lock-timeout logging\n');

// 1. onEdit_VersionSync logs an explicit lock-timeout on contention.
resetWorld();
lockHeld = true;
onEdit_VersionSync({ range: {} });
assert('onEdit_VersionSync: emits a lock-timeout log on contention',
  lockTimeoutLogs().length, 1);
assertTrue('onEdit_VersionSync: timeout log tag identifies the function',
  lockTimeoutLogs().some(function (c) { return String(c.tag).indexOf('onEdit_VersionSync') === 0; }));

// 2. onChange_VersionCleanup logs an explicit lock-timeout on contention.
resetWorld();
lockHeld = true;
onChange_VersionCleanup({ changeType: 'REMOVE_ROW' });
assert('onChange_VersionCleanup: emits a lock-timeout log on contention',
  lockTimeoutLogs().length, 1);
assertTrue('onChange_VersionCleanup: timeout log tag identifies the function',
  lockTimeoutLogs().some(function (c) { return String(c.tag).indexOf('onChange_VersionCleanup') === 0; }));

// 3. No lock-timeout log when the lock IS acquired (happy-path early return).
//    onEdit_VersionSync with no event range returns before any work, but must
//    NOT report a lock timeout — the lock was granted.
resetWorld();
lockHeld = false;
onEdit_VersionSync({});
assert('onEdit_VersionSync: no lock-timeout log when lock acquired',
  lockTimeoutLogs().length, 0);

resetWorld();
lockHeld = false;
onChange_VersionCleanup(null);
assert('onChange_VersionCleanup: no lock-timeout log when lock acquired',
  lockTimeoutLogs().length, 0);

// 4. On contention the function returns early WITHOUT releasing a lock it
//    never held (it must not steal/release the holder's lock).
resetWorld();
lockHeld = true;
onEdit_VersionSync({ range: {} });
assert('onEdit_VersionSync: does not release a lock it failed to acquire',
  releaseCount, 0);

resetWorld();
lockHeld = true;
onChange_VersionCleanup({ changeType: 'REMOVE_ROW' });
assert('onChange_VersionCleanup: does not release a lock it failed to acquire',
  releaseCount, 0);

/* ==================================================================== */
realConsole.log('\n' + passed + ' passed, ' + failed + ' failed\n');
process.exit(failed === 0 ? 0 : 1);
