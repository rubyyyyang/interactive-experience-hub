# Interactive Experience Runbook

## Normal development

The standard development flow is:

```text
local changes
→ targeted tests
→ clasp push (from main branch)
→ validate in the Apps Script development deployment
→ commit and push Git changes
→ manually update the versioned deployment in Google Apps Script
→ production smoke test
```

Git is the shared source of truth for the codebase. Google Apps Script is the runtime and deployment environment.

`.clasp.json` remains local and maps the local repository to the corresponding Apps Script project.

`clasp push` updates the Apps Script project source code. Production deployment is currently updated manually in Google Apps Script.

### Deployment Workflow Rules

**CRITICAL: Always deploy from the intended Git branch with verified configuration.**

1. **Deploy from the correct branch:**
   - DEV testing: Deploy from feature/worktree branch AFTER committing and pushing
   - Production: Deploy from `main` branch ONLY after PR merge

2. **Never manually copy files between branches/worktrees for deployment:**
   - Use `clasp push` directly from the target branch directory
   - Copying individual files risks incomplete deployments and version mismatches

3. **Before every `clasp push`, verify:**
   ```bash
   pwd                          # Confirm working directory
   git branch --show-current    # Confirm branch
   git status                   # Confirm clean or expected changes
   cat .clasp.json              # Confirm script ID matches target
   git log -1 --oneline         # Confirm intended commit
   ```

4. **After deployment, verify the deployment matches the commit:**
   ```bash
   clasp pull # In a temporary directory
   # Compare pulled files with git commit
   ```

5. **Production deployment checklist:**
   - [ ] PR merged to `main`
   - [ ] `git pull origin main` on clean main branch
   - [ ] `npm test` passes
   - [ ] On `main` branch (not worktree)
   - [ ] No modified files (`git status`)
   - [ ] Correct `.clasp.json` scriptId
   - [ ] `clasp push` from main repository directory
   - [ ] Verify deployment ID matches expected environment

## Development vs production deployment

The development and production deployments behave differently:

- `/dev` uses the latest Apps Script project code.
- `/exec` may point to a versioned deployment.
- `clasp push` does not automatically update the production `/exec` deployment.

After validating changes in development, manually update the production deployment in Google Apps Script.

## Tests

Run local deterministic tests:

```bash
npm test
```

Additional browser test commands supported by this repository are available in `package.json`.

For Intake-specific authenticated browser testing, see the [Interactive Experience Intake](https://github.com/rubyyyyyang/interactive-experience-intake) repository.

## Triggers

The Hub uses installable triggers for privileged spreadsheet workflows.

`handleSpreadsheetEdit` is used as the installable spreadsheet edit handler. This installable handler runs with the Apps Script permissions authorized for the project.

Do not introduce a reserved top-level `onEdit(event)` handler for the same privileged workflow. A simple trigger can execute separately with limited authorization, which can cause duplicate executions and authorization failures.

When adding edit-based workflow logic, either extend the existing `handleSpreadsheetEdit` routing or intentionally create a separate installable trigger.

Triggers can be reviewed in the Google Apps Script Triggers panel.

`installTriggers()` is used by the project to configure supported triggers.

`deleteAllTriggers()` removes all installable triggers for the project. Review the existing trigger configuration before using it. It should not be treated as a routine development step.

## Manual metrics refresh

The Hub supports two metrics workflows:

**YTD metrics (automated):**
- Run "Pull Metrics from Databricks" from the Admin menu
- Retrieves year-to-date engagement and sales metrics via Databricks API
- Updates YTD columns in Request_Master

**All-time and L90 metrics (manual):**
1. Run external SQL query to generate all-time and L90 metrics
2. Paste SQL results into the "All Time Metrics" sheet
3. Run "Sync All-Time Metrics" from the Admin menu
4. All-time and L90 columns are updated in Request_Master
5. Run "Run Performance Labels" when updated performance recommendations are needed

"Clear All-Time Metrics" is destructive to all-time and L90 metric columns and should only be used intentionally before a full re-sync.

## Troubleshooting

For workflow or notification failures, check:

1. Apps Script Executions
2. whether the expected development or production deployment is running
3. installable trigger configuration
4. expected Google Sheet columns and status values
5. Script Properties and configuration
6. notification sent-state columns used for idempotency

For creator lifecycle email issues, also verify:

- the creator email address is available
- the record qualifies for creator lifecycle notifications
- the raw status maps to the expected normalized lifecycle event
- the corresponding creator email sent flag has not already been set

### Creator lifecycle notifications

See [Creator Lifecycle Email Reference](creator-lifecycle-emails.md) for complete email specifications including:
- Five lifecycle email templates (Interactive Demo and Video Demo)
- Subject lines and body copy
- CTA labels and destinations
- Send conditions and workflow rules
- Shared email behavior (sender, footer, contact)

**Key workflow rules**:
- Published notifications require **both** Status = Published **and** Drupal Page URL
- If Drupal Page URL is added after Status is already Published, the `processDrupalPageUrlEdit` trigger reprocesses the workflow
- Each email uses idempotency tracking to prevent duplicate sends

### Notification concurrency protection

A single lifecycle change can fire `handleSpreadsheetEdit` more than once at
nearly the same time — for example a Production Link edit and a Status edit, or
a Drupal Page URL edit and a Status edit. Two overlapping executions can each
read an unset sent flag before either has posted and persisted its flag, which
previously produced duplicate Slack messages and duplicate creator emails.

Both notification channels now serialize their check-send-mark window with an
Apps Script script lock:

- **Slack** — `runSlackNotificationWithLock_` (`RM_Workflow.js`) wraps every
  Slack lifecycle notification. Under the lock it re-reads the sent flag fresh
  from the live cell, posts to Slack, marks the flag, and calls
  `SpreadsheetApp.flush()` before releasing. Used by the Request Approved,
  Demo Received, Demo Reviewed, Prod link, Published, Retired, and Closed
  notifications.
- **Creator email** — `dispatchCreatorLifecycleNotification`
  (`RM_Creator_Lifecycle_Notifications.js`) acquires the same script lock,
  re-reads the sent flag fresh from the live cell (not the pre-lock record
  snapshot), sends the email, marks the flag, and flushes before releasing.

Design rules:

- The sent flag is always re-read **after** the lock is acquired, never from a
  row snapshot loaded earlier.
- The lock spans the sent-state check, the external send, and the successful
  sent-state write; the write is flushed before the lock is released.
- Locks are released in a `finally` block on success, skip, and exception.
- A lock-acquisition timeout (`ENHANCED_CONFIG.LOCKS.NOTIFICATION_TIMEOUT_MS`,
  30s) is logged and handled explicitly — it is **never** treated as a
  successful send, and the other execution's lock is not released or stolen.
- Slack and creator-email sent flags remain independent: an already-sent Slack
  notification does not suppress an unsent eligible creator email.
- Locking is scoped to the per-notification window only. The notification path
  acquires no other locks, so no nested lock acquisition occurs.

Limitations:

- This does not provide exactly-once delivery across separate Apps Script
  projects, nor across an external send that succeeds followed by a failed
  spreadsheet write. If Slack/Gmail delivery succeeds but the sent-flag write
  later fails, a subsequent run may resend. The protection prevents the
  observed duplicate-delivery race within this project's trigger executions.

Interaction with Version sync:

- The notification lock is the **same** project-wide script lock used by
  `onEdit_VersionSync` and `onChange_VersionCleanup` in `RM_Datasync.js`. A
  single edit (e.g. a Production Link edit) fires both `handleSpreadsheetEdit`
  and `onEdit_VersionSync`, so they can briefly compete for the lock.
- Contention is normally harmless: the notification lock is held only for one
  send (check → Slack/Gmail → mark → flush), typically a second or two, which
  is well inside `onEdit_VersionSync`'s bounded 5s `tryLock` ceiling (cleanup
  uses 10s). A version-sync run that wins the race re-reads the whole master
  row and upserts/prunes all Version rows for that Number — it is idempotent,
  so repeating it is safe.
- **Recovery is not guaranteed to be automatic.** If `onEdit_VersionSync` does
  lose the race, it skips that run. The skip is now **logged explicitly**
  (`logError` tags `onEdit_VersionSync_lock` / `onChange_VersionCleanup_lock`)
  so it is visible in Apps Script logs rather than silent. But there is no
  scheduled reconciliation, and the skipped row only re-syncs if a *later
  user edit* to a watched column for that row fires the trigger again. Note:
  - `Status` is **not** in `VERSION_SYNC_CONFIG.WATCH_COLUMNS`, so a status
    change alone does not trigger a re-sync.
  - Status timestamps and auto-advanced fields written programmatically with
    `setValue()` (e.g. by `processProdLinkEdit` / `stampStatusTimestamp`) do
    **not** fire the edit trigger at all.
  - Therefore a skipped Production Link sync can remain stale until a
    subsequent manual watched-column edit on that row, or until a manual
    reconciliation.
- To recover a suspected-stale row deterministically, run the manual full
  reconciliation `syncRequestMasterToVersionFull`, which rebuilds all Version
  rows. No scheduled full-sync trigger is installed; reconciliation is
  edit-driven plus manual.
- **Operational guidance:** if `onEdit_VersionSync_lock` /
  `onChange_VersionCleanup_lock` entries appear in the logs, treat the
  affected rows as possibly stale and run `syncRequestMasterToVersionFull`.
  The lock ceilings (5s/10s) are intentionally kept short and bounded: the
  shared lock's normal hold time is ~1-2s, so these ceilings already outlast
  it, and raising them toward the notification acquire ceiling (30s) would
  lengthen worst-case trigger runtime without improving the common case.

## Deployment safety

Before updating production:

- validate changes in the development deployment
- remember that `clasp push` does not update `/exec`
- preserve the current trigger configuration unless intentionally changing it
- run a small production smoke test after deployment
