#!/usr/bin/env node
/************************************************************
 * Notification Concurrency Regression Suite
 *
 * Reproduces the confirmed production incident (Request #391,
 * duplicate Published Slack message + duplicate Creator Published
 * email) and verifies the LockService-based check-send-mark
 * protection.
 *
 * These tests execute the ACTUAL production functions from the Hub
 * sources with mocked Apps Script dependencies. They do NOT assert
 * "lock code exists"; they drive deterministic OVERLAPPING executions
 * and STALE sent-state reads and assert on observable behavior
 * (number of Slack posts, number of emails, sent-flag writes, lock
 * acquire/release/flush ordering).
 *
 * Overlap model: Apps Script runs each trigger in a separate process.
 * We model that with an execution-context id (CURRENT_EXEC) and a
 * shared script-lock mutex that only the holding execution may use.
 * A send mock re-enters the "other" execution mid-send, before the
 * first execution has written its sent flag — exactly the window the
 * incident exploited.
 *
 * Run: node tests/notification-concurrency.test.js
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
// Silence production console.* noise; keep realConsole for test output.
global.console = { log: function () {}, warn: function () {}, error: function () {} };
global.Utilities = { getUuid: function () { return 'uuid'; } };

// ---- Execution context + script-lock mutex + flush/release ordering ----
let CURRENT_EXEC = 'A';
let lockOwner = null;          // execution id currently holding the script lock
let lockAcquireAttempts = [];  // log of (exec, outcome)
const events = [];             // ordered: acquire:/release:/flush: per exec

function resetLockWorld() {
  CURRENT_EXEC = 'A';
  lockOwner = null;
  lockAcquireAttempts = [];
  events.length = 0;
}

function FakeScriptLock() {}
FakeScriptLock.prototype.waitLock = function (timeoutMs) {
  if (lockOwner !== null && lockOwner !== CURRENT_EXEC) {
    lockAcquireAttempts.push({ exec: CURRENT_EXEC, outcome: 'timeout' });
    throw new Error('Could not acquire lock within ' + timeoutMs + 'ms (held by ' + lockOwner + ')');
  }
  lockOwner = CURRENT_EXEC;
  lockAcquireAttempts.push({ exec: CURRENT_EXEC, outcome: 'acquired' });
  events.push('acquire:' + CURRENT_EXEC);
};
FakeScriptLock.prototype.tryLock = function (timeoutMs) {
  try { this.waitLock(timeoutMs); return true; } catch (e) { return false; }
};
FakeScriptLock.prototype.releaseLock = function () {
  if (lockOwner === CURRENT_EXEC) lockOwner = null;
  events.push('release:' + CURRENT_EXEC);
};
global.LockService = { getScriptLock: function () { return new FakeScriptLock(); } };
global.SpreadsheetApp = { flush: function () { events.push('flush:' + CURRENT_EXEC); } };

// ---- diagnostic spies ----
let logErrorCalls = [];
global.logError = function (tag, err, ctx) { logErrorCalls.push({ tag: tag, err: err, ctx: ctx }); };
global.logWorkflowEvent = function () {};

// ---- Slack + email + doc spies (external side effects we count) ----
let slackPosts = [];
let onNextSlackPost = null; // one-shot interleave hook
global.postToSlack = function (message, threadTs) {
  slackPosts.push({ message: message, threadTs: threadTs, exec: CURRENT_EXEC });
  if (onNextSlackPost) { const cb = onNextSlackPost; onNextSlackPost = null; cb(); }
  return 'slack-ts-' + slackPosts.length;
};
global.postToSlackChannel = function () { return 'slack-ch-ts'; };
global.getCreatorSlackChannelId = function () { return 'C_CREATOR'; };
global.postCreatorApprovedRequest = function () { return 'slack-ch-ts'; };

let emailsSent = [];
let onNextEmail = null; // one-shot interleave hook
function recordEmail(kind) {
  emailsSent.push({ kind: kind, exec: CURRENT_EXEC });
  if (onNextEmail) { const cb = onNextEmail; onNextEmail = null; cb(); }
}
global.sendSubmissionReceivedEmail_ = function () { recordEmail('submission'); };
global.sendPublishedEmail_ = function () { recordEmail('published'); };
global.sendRetiredEmail_ = function () { recordEmail('retired'); };

// Creator dispatcher dependencies (overridden per-test where needed)
let resolveSourceRecordImpl = function () { return null; };
global.resolveSourceRecord = function (repo, number) { return resolveSourceRecordImpl(repo, number); };

// ---- load config + real helpers ----
const ROOT = path.join(__dirname, '..');
function read(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }
function loadFull(f) {
  const code = read(f).replace(/^(const|let)\s+/gm, 'var ');
  (0, eval)(code);
}
function loadFn(f, name) {
  const code = read(f);
  const re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}');
  const m = code.match(re);
  if (!m) throw new Error('Could not extract ' + name + ' from ' + f);
  (0, eval)(m[0]);
}
function tryLoadFn(f, name) {
  // New production helper may not exist yet during the RED phase.
  try { loadFn(f, name); return true; } catch (e) { return false; }
}

loadFull('RM_Config.js');
// Content classification helpers (classifyArcadeLifecycleLabel_ et al.) are
// referenced by processIEPublished for its Slack link label. Self-contained,
// pure URL logic — load the whole file so the dependency resolves.
loadFull('RM_ContentClassification.js');
// LIFECYCLE_EVENTS is a top-level const in the dispatcher's source file; the
// dispatcher references it, so the harness must provide it (mirrors source).
global.LIFECYCLE_EVENTS = {
  SUBMISSION_RECEIVED: 'SUBMISSION_RECEIVED',
  CONTENT_PUBLISHED: 'CONTENT_PUBLISHED',
  CONTENT_RETIRED: 'CONTENT_RETIRED'
};
loadFn('RM_Utils.js', 'safeGetByName');
loadFn('RM_Workflow.js', 'isStatusSent');
loadFn('RM_Workflow.js', 'markStatusAsSent');
loadFn('RM_Workflow.js', 'processSimpleStatusReply');
loadFn('RM_Workflow.js', 'processIEPublished');
loadFn('RM_Workflow.js', 'processIEReviewed');
loadFn('RM_Workflow.js', 'processStatusWorkflow');
loadFn('RM_Creator_Lifecycle_Notifications.js', 'getCreatorEmailSentColumn');
loadFn('RM_Creator_Lifecycle_Notifications.js', 'dispatchCreatorLifecycleNotification');
// Capture the real dispatcher so tests that spy on the global binding can
// restore it (assigning to global.dispatchCreatorLifecycleNotification also
// rebinds the bare identifier, so we must snapshot the original here).
const realDispatchCreator = dispatchCreatorLifecycleNotification;
const HELPER_PRESENT = tryLoadFn('RM_Workflow.js', 'runSlackNotificationWithLock_');

const C = ENHANCED_CONFIG.COLUMNS;
const S = ENHANCED_CONFIG.STATUS;

/* ---------------- Fake sheet ---------------- */
function FakeSheet(headers, rows) {
  this.grid = [headers.slice()].concat(rows.map(function (r) { return r.slice(); }));
}
FakeSheet.prototype.getRange = function (row, col, numRows, numCols) {
  const self = this;
  numRows = numRows || 1; numCols = numCols || 1;
  return {
    getValue: function () { const g = self.grid[row - 1]; return g ? g[col - 1] : ''; },
    setValue: function (v) {
      while (self.grid.length <= row - 1) self.grid.push([]);
      self.grid[row - 1][col - 1] = v;
      return this;
    },
    getValues: function () {
      const out = [];
      for (let r = 0; r < numRows; r++) {
        const line = [];
        for (let c = 0; c < numCols; c++) {
          const gr = self.grid[row - 1 + r];
          line.push(gr ? gr[col - 1 + c] : '');
        }
        out.push(line);
      }
      return out;
    }
  };
};

const PUBLISHED_HEADERS = [
  C.NUMBER, C.STATUS, C.PUBLISHED_SENT, C.RETIRED_SENT, C.DRUPAL_PAGE_URL, C.FINAL_DEMO_TITLE, C.CREATOR_EMAIL
];
function buildHeaderMap(headers) {
  const m = {};
  headers.forEach(function (h, i) { if (h) m[h] = i; });
  return m;
}
function publishedRow(opts) {
  opts = opts || {};
  const row = new Array(PUBLISHED_HEADERS.length).fill('');
  const m = buildHeaderMap(PUBLISHED_HEADERS);
  row[m[C.NUMBER]] = opts.number || '391';
  row[m[C.STATUS]] = S.DEMO_PUBLISHED;
  row[m[C.PUBLISHED_SENT]] = opts.publishedSent || '';
  row[m[C.DRUPAL_PAGE_URL]] = opts.drupalUrl !== undefined ? opts.drupalUrl : 'https://drupal/page';
  row[m[C.FINAL_DEMO_TITLE]] = opts.title || 'Demo 391';
  row[m[C.CREATOR_EMAIL]] = opts.creatorEmail || 'creator@redhat.com';
  return row;
}
function publishedContext(sheet, opts) {
  return {
    sheet: sheet,
    headerMap: buildHeaderMap(PUBLISHED_HEADERS),
    rowNumber: 2,
    rowData: sheet.grid[1],
    originType: ENHANCED_CONFIG.ORIGIN_TYPES.CREATOR_ONLY
  };
}

function resetSpies() {
  resetLockWorld();
  logErrorCalls = [];
  slackPosts = [];
  emailsSent = [];
  onNextSlackPost = null;
  onNextEmail = null;
  // default: creator email path disabled unless a test enables it
  global.buildArcadeLifecycleContext = function () { return null; };
  global.dispatchCreatorLifecycleNotification = realDispatchCreator;
}

function publishedSentCell(sheet) {
  const col = buildHeaderMap(PUBLISHED_HEADERS)[C.PUBLISHED_SENT];
  return String(sheet.grid[1][col] || '').trim();
}

/* ===================================================================
   SECTION 1 — Slack Published: overlapping Production Link + Status edit
=================================================================== */
realConsole.log('\n--- Overlapping Production Link + Status edits (Published Slack) ---');
(function () {
  resetSpies();
  const sheet = new FakeSheet(PUBLISHED_HEADERS, [publishedRow()]);
  const ctxA = publishedContext(sheet);
  const ctxB = publishedContext(sheet);

  // Execution B (Status edit) re-enters mid-send of execution A (Prod Link edit),
  // before A has written "Published sent?".
  onNextSlackPost = function () {
    const prev = CURRENT_EXEC; CURRENT_EXEC = 'B';
    try { processIEPublished(ctxB, 'thread1'); } finally { CURRENT_EXEC = prev; }
  };

  CURRENT_EXEC = 'A';
  processIEPublished(ctxA, 'thread1');

  assert('exactly one Published Slack post across overlapping executions', slackPosts.length, 1);
  assert('Published sent? flag written once', publishedSentCell(sheet), '✅');
})();

/* ===================================================================
   SECTION 2 — Slack Published: overlapping Drupal URL + Status edit
=================================================================== */
realConsole.log('\n--- Overlapping Drupal URL + Status edits (Published Slack) ---');
(function () {
  resetSpies();
  const sheet = new FakeSheet(PUBLISHED_HEADERS, [publishedRow()]);
  const ctxA = publishedContext(sheet); // Drupal URL edit execution
  const ctxB = publishedContext(sheet); // Status edit execution

  onNextSlackPost = function () {
    const prev = CURRENT_EXEC; CURRENT_EXEC = 'B';
    try { processIEPublished(ctxB, 'thread1'); } finally { CURRENT_EXEC = prev; }
  };

  CURRENT_EXEC = 'A';
  processIEPublished(ctxA, 'thread1');

  assert('exactly one Published Slack post (Drupal/Status overlap)', slackPosts.length, 1);
})();

/* ===================================================================
   SECTION 3 — Published requires BOTH Published status AND Drupal URL
   (eligibility rule preserved; URL-arrives-later still fires once)
=================================================================== */
realConsole.log('\n--- Published eligibility: status before URL, then URL available ---');
(function () {
  resetSpies();
  // Spy processIEPublished to observe routing decisions in processStatusWorkflow.
  const realProcessIEPublished = processIEPublished;
  let publishedCalls = 0;
  global.processIEPublished = function (ctx, tts) { publishedCalls++; return realProcessIEPublished(ctx, tts); };

  // Status Published but NO Drupal URL yet -> must NOT notify.
  const sheet1 = new FakeSheet(PUBLISHED_HEADERS, [publishedRow({ drupalUrl: '' })]);
  const ctx1 = {
    status: S.DEMO_PUBLISHED, rowNumber: 2, requestThreadTs: 'thread1', receivedThreadTs: '',
    sheet: sheet1, headerMap: buildHeaderMap(PUBLISHED_HEADERS), rowData: sheet1.grid[1],
    originType: ENHANCED_CONFIG.ORIGIN_TYPES.CREATOR_ONLY
  };
  const r1 = processStatusWorkflow(ctx1);
  assert('no notification when Drupal URL missing', slackPosts.length, 0);
  assert('routing result: skipped_no_drupal_url', r1.posted, 'skipped_no_drupal_url');
  assert('processIEPublished not called without URL', publishedCalls, 0);

  // URL now present -> notification fires exactly once.
  const sheet2 = new FakeSheet(PUBLISHED_HEADERS, [publishedRow({ drupalUrl: 'https://drupal/page' })]);
  const ctx2 = {
    status: S.DEMO_PUBLISHED, rowNumber: 2, requestThreadTs: 'thread1', receivedThreadTs: '',
    sheet: sheet2, headerMap: buildHeaderMap(PUBLISHED_HEADERS), rowData: sheet2.grid[1],
    originType: ENHANCED_CONFIG.ORIGIN_TYPES.CREATOR_ONLY
  };
  processStatusWorkflow(ctx2);
  assert('notification fires once when URL becomes available', slackPosts.length, 1);
  assert('processIEPublished called once with URL', publishedCalls, 1);

  global.processIEPublished = realProcessIEPublished;
})();

/* ===================================================================
   SECTION 4 — Existing sent flag prevents duplicate delivery
=================================================================== */
realConsole.log('\n--- Existing Published sent? flag prevents duplicate ---');
(function () {
  resetSpies();
  const sheet = new FakeSheet(PUBLISHED_HEADERS, [publishedRow({ publishedSent: '✅' })]);
  const ctx = publishedContext(sheet);
  CURRENT_EXEC = 'A';
  const r = processIEPublished(ctx, 'thread1');
  assert('no Slack post when already sent', slackPosts.length, 0);
  assert('result is already_sent', r.posted, 'already_sent');
})();

/* ===================================================================
   SECTION 5 — Slack already sent but creator email not yet sent
   (independent sent flags: email must still be attempted)
=================================================================== */
realConsole.log('\n--- Slack already sent, creator email still dispatched ---');
(function () {
  resetSpies();
  const sheet = new FakeSheet(PUBLISHED_HEADERS, [publishedRow({ publishedSent: '✅' })]);
  const ctx = publishedContext(sheet);

  let dispatchCalls = 0;
  global.buildArcadeLifecycleContext = function () { return { event: 'CONTENT_PUBLISHED' }; };
  global.dispatchCreatorLifecycleNotification = function () { dispatchCalls++; };

  CURRENT_EXEC = 'A';
  const r = processIEPublished(ctx, 'thread1');

  assert('Slack suppressed (already sent)', slackPosts.length, 0);
  assert('creator email dispatcher still invoked', dispatchCalls, 1);
  assert('result still already_sent', r.posted, 'already_sent');

  global.dispatchCreatorLifecycleNotification = realDispatchCreator;
})();

/* ===================================================================
   SECTION 6 — Failed Slack delivery does NOT set the sent flag
=================================================================== */
realConsole.log('\n--- Failed Slack delivery leaves sent flag unset ---');
(function () {
  resetSpies();
  const sheet = new FakeSheet(PUBLISHED_HEADERS, [publishedRow()]);
  const ctx = publishedContext(sheet);

  const okPost = global.postToSlack;
  global.postToSlack = function () { throw new Error('Slack API error: timeout'); };

  let threw = false;
  CURRENT_EXEC = 'A';
  try { processIEPublished(ctx, 'thread1'); } catch (e) { threw = true; }

  assert('Published sent? NOT written after failed send', publishedSentCell(sheet), '');
  assert('lock released after failed send', lockOwner, null);
  // threw may be true (propagated) — either way the flag must remain unset.
  assertTrue('failure surfaced (propagated or logged)', threw || logErrorCalls.length > 0);

  global.postToSlack = okPost;
})();

/* ===================================================================
   SECTION 7 — Lock timeout handled explicitly (not treated as success)
=================================================================== */
realConsole.log('\n--- Lock acquisition timeout handled explicitly ---');
(function () {
  resetSpies();
  const sheet = new FakeSheet(PUBLISHED_HEADERS, [publishedRow()]);
  const ctx = publishedContext(sheet);

  // A different, never-releasing execution holds the script lock.
  CURRENT_EXEC = 'Z';
  lockOwner = 'Z';

  CURRENT_EXEC = 'A';
  const r = processIEPublished(ctx, 'thread1');

  assert('no Slack post on lock timeout', slackPosts.length, 0);
  assert('sent flag NOT written on lock timeout', publishedSentCell(sheet), '');
  assert('lock still held by other execution (not stolen/released)', lockOwner, 'Z');
  assertTrue('lock timeout logged explicitly',
    logErrorCalls.some(function (c) { return String(c.tag).toLowerCase().indexOf('lock') !== -1; }));
  assertTrue('result is not a success "published_reply"', r.posted !== 'published_reply');
})();

/* ===================================================================
   SECTION 8 — Lock released + flush ordering on the success path
=================================================================== */
realConsole.log('\n--- Lock released after success; flush precedes release ---');
(function () {
  resetSpies();
  const sheet = new FakeSheet(PUBLISHED_HEADERS, [publishedRow()]);
  const ctx = publishedContext(sheet);
  CURRENT_EXEC = 'A';
  processIEPublished(ctx, 'thread1');

  assert('lock released on success', lockOwner, null);
  const flushIdx = events.indexOf('flush:A');
  const relIdx = events.indexOf('release:A');
  assertTrue('flush happened before release', flushIdx !== -1 && relIdx !== -1 && flushIdx < relIdx);
})();

/* ===================================================================
   SECTION 9 — processSimpleStatusReply (Retired/Closed) overlap safe
=================================================================== */
realConsole.log('\n--- Retired reply: overlapping executions post once ---');
(function () {
  resetSpies();
  const headers = [C.NUMBER, C.STATUS, C.RETIRED_SENT];
  const row = [ '391', S.DEMO_RETIRED, '' ];
  const sheet = new FakeSheet(headers, [row]);
  const hm = buildHeaderMap(headers);
  const ctxA = { sheet: sheet, headerMap: hm, rowNumber: 2 };
  const ctxB = { sheet: sheet, headerMap: hm, rowNumber: 2 };

  onNextSlackPost = function () {
    const prev = CURRENT_EXEC; CURRENT_EXEC = 'B';
    try {
      processSimpleStatusReply(ctxB, 'thread1', C.RETIRED_SENT,
        ENHANCED_CONFIG.SLACK.MESSAGE_TEMPLATES.DEMO_RETIRED, 'retired_reply');
    } finally { CURRENT_EXEC = prev; }
  };

  CURRENT_EXEC = 'A';
  processSimpleStatusReply(ctxA, 'thread1', C.RETIRED_SENT,
    ENHANCED_CONFIG.SLACK.MESSAGE_TEMPLATES.DEMO_RETIRED, 'retired_reply');

  assert('exactly one Retired Slack post across overlap', slackPosts.length, 1);
  assert('lock released after retired reply', lockOwner, null);
})();

/* ===================================================================
   SECTION 10 — Creator email: STALE sent-state read (fresh read required)
   resolveSourceRecord snapshot says "unsent", but the live cell is already
   marked by a concurrent execution. Fresh-under-lock read must skip.
=================================================================== */
realConsole.log('\n--- Creator email: stale snapshot vs fresh live cell ---');
(function () {
  resetSpies();
  const headers = ['Number', 'Creator Email', 'Final Demo Title', 'Creator Published Email Sent?'];
  const hm = buildHeaderMap(headers);
  const sentCol = hm['Creator Published Email Sent?'];

  // Live sheet cell already marked ✅ by a concurrent execution.
  const liveSheet = new FakeSheet(headers, [[ '391', 'creator@redhat.com', 'Demo 391', '✅' ]]);
  // Snapshot captured BEFORE that mark (flag empty) — the stale read.
  const staleRowData = [ '391', 'creator@redhat.com', 'Demo 391', '' ];

  resolveSourceRecordImpl = function () {
    return { rowIndex: 2, rowData: staleRowData, headerMap: hm, sheet: liveSheet };
  };

  const ctx = {
    assetType: 'ARCADE', sourceRepository: 'Request_Master', number: '391',
    event: 'CONTENT_PUBLISHED', title: 'Demo 391', creatorName: 'C',
    creatorEmail: 'creator@redhat.com', isCreatorIntake: true, currentStatus: S.DEMO_PUBLISHED
  };

  CURRENT_EXEC = 'A';
  realDispatchCreator(ctx);

  assert('no email sent when live cell already marked (fresh read)', emailsSent.length, 0);
  assert('lock released after stale-read skip', lockOwner, null);
})();

/* ===================================================================
   SECTION 11 — Creator email: overlapping executions send once
=================================================================== */
realConsole.log('\n--- Creator email: overlapping executions dispatch once ---');
(function () {
  resetSpies();
  const headers = ['Number', 'Creator Email', 'Final Demo Title', 'Creator Published Email Sent?'];
  const hm = buildHeaderMap(headers);
  const liveSheet = new FakeSheet(headers, [[ '391', 'creator@redhat.com', 'Demo 391', '' ]]);

  // Both executions resolve the SAME live sheet.
  resolveSourceRecordImpl = function () {
    return { rowIndex: 2, rowData: liveSheet.grid[1], headerMap: hm, sheet: liveSheet };
  };

  const makeCtx = function () {
    return {
      assetType: 'ARCADE', sourceRepository: 'Request_Master', number: '391',
      event: 'CONTENT_PUBLISHED', title: 'Demo 391', creatorName: 'C',
      creatorEmail: 'creator@redhat.com', isCreatorIntake: true, currentStatus: S.DEMO_PUBLISHED
    };
  };

  onNextEmail = function () {
    const prev = CURRENT_EXEC; CURRENT_EXEC = 'B';
    try { realDispatchCreator(makeCtx()); } finally { CURRENT_EXEC = prev; }
  };

  CURRENT_EXEC = 'A';
  realDispatchCreator(makeCtx());

  assert('exactly one creator email across overlapping executions', emailsSent.length, 1);
  assert('lock released after creator dispatch', lockOwner, null);
  const flushIdx = events.indexOf('flush:A');
  const relIdx = events.indexOf('release:A');
  assertTrue('creator dispatch flushes before release', flushIdx !== -1 && relIdx !== -1 && flushIdx < relIdx);
})();

/* ===================================================================
   SECTION 12 — Creator email: failed delivery leaves flag unset
=================================================================== */
realConsole.log('\n--- Creator email: failed send does not mark sent ---');
(function () {
  resetSpies();
  const headers = ['Number', 'Creator Email', 'Final Demo Title', 'Creator Published Email Sent?'];
  const hm = buildHeaderMap(headers);
  const sentCol = hm['Creator Published Email Sent?'];
  const liveSheet = new FakeSheet(headers, [[ '391', 'creator@redhat.com', 'Demo 391', '' ]]);
  resolveSourceRecordImpl = function () {
    return { rowIndex: 2, rowData: liveSheet.grid[1], headerMap: hm, sheet: liveSheet };
  };

  const okEmail = global.sendPublishedEmail_;
  global.sendPublishedEmail_ = function () { throw new Error('Gmail quota exceeded'); };

  const ctx = {
    assetType: 'ARCADE', sourceRepository: 'Request_Master', number: '391',
    event: 'CONTENT_PUBLISHED', title: 'Demo 391', creatorName: 'C',
    creatorEmail: 'creator@redhat.com', isCreatorIntake: true, currentStatus: S.DEMO_PUBLISHED
  };

  CURRENT_EXEC = 'A';
  realDispatchCreator(ctx);

  assert('sent flag NOT written after failed email', String(liveSheet.grid[1][sentCol] || '').trim(), '');
  assert('lock released after failed email', lockOwner, null);

  global.sendPublishedEmail_ = okEmail;
})();

/* ---------------- summary ---------------- */
realConsole.log('\n' + (failed === 0
  ? ('✅ ' + passed + ' passed, all notification concurrency tests passed')
  : ('❌ ' + failed + ' failed, ' + passed + ' passed')));
realConsole.log('   (helper runSlackNotificationWithLock_ present: ' + HELPER_PRESENT + ')');

process.exit(failed === 0 ? 0 : 1);
