# Interactive Experience Hub: Deployment Log

**Last Updated**: 2026-12-24  
**Purpose**: Track Apps Script deployments to DEV and Production environments

---

## Important Distinctions

**Git Merge Status** ≠ **Apps Script Deployment**

- **Merged to main**: Code is in GitHub main branch
- **DEV Deployed**: Code pushed to Apps Script @HEAD (serves DEV URL)
- **Production Deployed**: Code deployed to versioned Apps Script deployment

This log tracks **actual Apps Script deployments**, not just Git merges.

---

## Current Production Version

**Status**: ✅ Deployed — **version 165**  
**Released**: 2026-12-24 (DEV-verified Hub rollup)  
**Git**: PR #18 squash-merged to `main` as `9fdce0a`. `origin/main` runtime matches the accepted, DEV-verified release runtime (verified: `git diff` of `origin/main` against the DEV-verified branch is empty across all runtime files).  
**Apps Script Project ID**: 1j9kP2ZqJpQoUdszg4-X1Nvc0BaMG23KB2uMKLvf3T35k4KfpoZac_xpQ

**Production deployment ID**: AKfycbw-i5dNh9DOHOyGuo9-pbfrQCazwImd48wfxTDD8wecsg4tk5h6yXGy25OJFx1F5COgsw (stable `/exec` URL; updated in place to v165 — the deployment ID is unchanged from prior releases)  
**Production URL**: https://script.google.com/a/macros/redhat.com/s/AKfycbw-i5dNh9DOHOyGuo9-pbfrQCazwImd48wfxTDD8wecsg4tk5h6yXGy25OJFx1F5COgsw/exec

**Verified via `clasp deployments`**: two active deployments — `@HEAD` (`AKfycbxvHiD1…m21`, DEV `/dev`) and `@165` (Production, ID above).

**Rollback reference**: current production is **v165**. To roll back, edit the Production deployment in Apps Script **Deployments → Manage deployments** and point it to the previous working version (confirm the prior version number there before rollback). Reverting code does **not** undo spreadsheet writes.

**Cross-app links** (verified 2026-12-24): Hub → Intake production endpoints resolve correctly — `DiscoveryWebApp.js` (`intakeBaseUrl` production branch), `RM_Creator_Lifecycle_Notifications.js` (`STATUS_TRACKER_URL` / `SUBMIT_NEW_DEMO_URL` → Intake prod `AKfycby41BSo…dSTAg`; `INTERACT_HUB_URL` → Hub prod `AKfycbw-i5dN…F5COgsw`), and `email_gen.js` all point at production `/exec` endpoints.

---

## Deployment History

### Content Classification & Terminology Hardening (Arcade AI Video as Video Demo)

**Scope**: Frozen 3-label classification (Interactive Demo / Video Demo / YouTube) made consistent across Discovery, lifecycle email, and Slack; centralized `RM_ContentClassification.js`; Discover per-section newest-first sort + loading fix + cache bump; YouTube Slack/email status resolved from the persisted record; Slack/email channel failure isolation. Paired with the Intake repository's Status Tracker classification work.

**Git Status**:
- Merged: ✅ Yes — PR #18 squash-merged to `origin/main` as `9fdce0a` (base commit 94cba2b).

**DEV Deployment**:
- Status: ✅ Pushed to DEV HEAD (`clasp push`)
- Deployed: 2026-12-23 ~22:33 PST
- Apps Script Project ID: 1j9kP2ZqJpQoUdszg4-X1Nvc0BaMG23KB2uMKLvf3T35k4KfpoZac_xpQ
- DEV deployment: AKfycbxvHiD1Xab3gsf0pYA-k5ZejnRyabPupv6gULcY4m21 (@HEAD, serves `/dev`)
- Files changed: `RM_ContentClassification.js` (new), `RM_Creator_Lifecycle_Notifications.js`, `RM_CreatorIntake.js`, `DiscoveryWebApp.js`, `discovery_js.html` (22 files uploaded total)
- Verification before push: full `npm test` suite passing (incl. new `lifecycle-terminology`, `content-classification-helper`, `discover-sorting` suites); `node -c` clean on modified files
- Manual DEV browser acceptance: ⏸️ Pending

**Production Deployment**:
- Status: ✅ Deployed — version 165 on production deployment AKfycbw-i5dN…F5COgsw (stable `/exec`, updated in place), 2026-12-24.
- Rollback: revert the Production deployment to the previous version via Apps Script "Manage deployments" (confirm the prior version number there before rollback). Reverting code does not undo spreadsheet writes.

---

### Package 5B: Appears in - Placement Registry Integration

**Git Status**:
- Merged: ⏸️ Pending (PR #16, feature/package-5b-appears-in-clean)
- Branch: feature/package-5b-appears-in-clean (based on main with merged Package 5A)

**DEV Deployment**:
- Status: ✅ Deployed and Verified
- Deployed: 2026-12-08 22:01 PST
- Commit: f2d03ec (from original feature/package-5b-appears-in worktree)
- Verifier: User acceptance
- Worktree: /Users/rubyyang/Arcade Finder/.claude/worktrees/package-5b-appears-in

**DEV Verification Results**:
- ✅ 5 demos with placements rendering correctly (Demo #358, #351, #245, #207, #179)
- ✅ "Appears in" section displays after "About this experience"
- ✅ Placement links clickable, type badges display
- ✅ YouTube records show no placements (no Number collision)
- ✅ Cache invalidation on Placement_Registry edits verified
- ✅ Apps Script V8 compatible (URL validation without URL constructor)
- ✅ All 270 tests passing (262 baseline + 8 Package 5B)

**Production Deployment**:
- Status: ⏸️ Blocked - Awaiting Publish states tag finalization from Rohan
- Note: DEV deployment verified, Production release pending product confirmation

**Cache Schema Version**: 8 (DISCOVERY_CACHE_SCHEMA_VERSION)
- Incremented from 7 to invalidate Package 5A client caches
- Bootstrap cache v2, Discover cache v2

---

### Package 5A: Discover View, Catalog UX, Loading Improvements

**Git Status**:
- Merged: ✅ 2026-12-08 (PR #15, commit ff12452)
- Branch: main

**DEV Deployment**:
- Status: ✅ Deployed and Verified (combined with Package 5B)
- Deployed: 2026-12-08 22:01 PST
- Commit: Included in Package 5B deployment (f2d03ec based on Package 5A)
- Verifier: User acceptance
- Note: Package 5A and 5B validated together in single DEV deployment

**DEV Verification Results**:
- ✅ Discover view as default (section-based browsing)
- ✅ Discover sections render: Featured, Recently Added, custom tags
- ✅ View all → Browse Catalog with tag filter applied
- ✅ View switching (Discover ↔ Browse Catalog)
- ✅ Browser history navigation works correctly
- ✅ No section card limit (all tagged demos displayed)
- ✅ Case-insensitive tag matching
- ✅ All 257 tests passing (Package 5A baseline)

**Production Deployment**:
- Status: ⏸️ Blocked - Same as Package 5B (awaiting Publish states finalization)

**Cache Schema Version**: 6 → 7 (then 7 → 8 in Package 5B)
- Added publishStateTags array to record model
- Changed publishStateTags facet map to lowercase keys
- Removed 8-record section limit

---

### Package 4: Discovery Performance (Strategy B Caching)

**Git Status**:
- Merged: ✅ 2026-12-01 (PR #14, commit f67c78b)
- Branch: main

**DEV Deployment**:
- Status: ✅ Deployed and Verified
- Deployed: 2026-12-01 (before or during PR #14 merge)
- Commit: f67c78b or earlier
- Verifier: Unknown
- Evidence: PR #14 body documents complete DEV verification with performance benchmarks

**DEV Verification Results** (from PR #14):
- ✅ Cold path: 4,711 ms
- ✅ Warm path: 1,295–2,290 ms
- ✅ 60-67% performance improvement on cache hits
- ✅ Search parity: MATCH (all 320 discoverable records preserved)
- ✅ Cache freshness: Original deadline preserved across all layers
- ✅ Legacy cache rejection: Validated
- ✅ All 192 tests passing

**Production Deployment**:
- Status: ⚠️ Unknown
- Note: PR #14 body states "Ready for Production Deployment" but no confirmation of actual deployment

**Cache Schema Version**: 3 (DISCOVERY_CACHE_SCHEMA_VERSION)

---

### Package 3B: Compact Demo Cards + Summary-first Detail Drawer

**Git Status**:
- Merged: ✅ 2026-11-30 (PR #12)
- Branch: main

**DEV Deployment**:
- Status: ⚠️ Unknown
- Note: PR #12 body warns "Do NOT merge or deploy to Production until manual verification complete"
- Verification Status: Blocked pending manual browser tests

**Production Deployment**:
- Status: ⚠️ Unknown

---

### Hub Beta Feedback (PR #13)

**Git Status**:
- Merged: ✅ 2026-11-30 (PR #13)
- Branch: main
- Scope: Hub Discovery interface only - **Separate from Package 2B**

**DEV Deployment**:
- Status: ⚠️ Unknown

**Production Deployment**:
- Status: ⚠️ Unknown

**Changes**:
- Content Type toggle to deselect (fix)
- Filter discoverability enhancement (icon, chevron, helper text)
- Performance investigation diagnostic tools

**Note**: PR #13 built on Package 3B branch per PR body

---

### Package 2B: Global Header for Intake and Status Tracker

**Approved**: November 17, 2026

**Scope**:
- Phase 1: Shared Global Header component for Intake and Status Tracker
- Theme integration deferred
- Preserve: Gemini, Submission, Lifecycle, Permissions
- No backend workflow changes

**Git Status**:
- Repository: rubyyyyyang/interactive-experience-intake
- Status: ⚠️ Unknown - requires Intake repository evidence

**DEV Deployment**:
- Status: ⚠️ Unknown - requires Intake repository verification

**Production Deployment**:
- Status: ⚠️ Unknown

**Note**: Track separately from Hub Beta Feedback PR #13 - different scope and repository

---

### Package 3A: Hub Filter UI & Browse by Experience

**Git Status**:
- Merged: ✅ 2026-11-24 (PR #11)
- Branch: main

**DEV Deployment**:
- Status: ⚠️ Unknown
- Evidence: DEPLOY_TO_DEV.md and VERIFICATION_REPORT.md exist but no completion records

**Production Deployment**:
- Status: ⚠️ Unknown

---

### Package 2A: Global Header with Environment-Aware Navigation

**Git Status**:
- Merged: ✅ 2026-11-19 (PR #8, commit a6d1f06)
- Branch: main

**DEV Deployment**:
- Status: ✅ Deployed and Verified
- Deployed: 2026-11-19 or 2026-11-20
- Commit: a6d1f06 or later
- DEV URL: https://script.google.com/macros/s/AKfycbxvHiD1Xab3gsf0pYA-k5ZejnRyabPupv6gULcY4m21/dev
- Evidence: PR #8 body explicitly states "DEV Browser Acceptance: ✅ COMPLETED (2026-11-20)"

**DEV Verification Results** (from PR #8):
- ✅ Global Header visible and functional
- ✅ Resources dropdown contains 5 links + Submit Feedback button
- ✅ Mobile menu (≤768px) works correctly
- ✅ Environment-aware navigation functional (DEV → Intake DEV)
- ✅ Layout alignment correct (1600px content, full-width header)
- ✅ No regressions in existing functionality

**Production Deployment**:
- Status: ⚠️ Unknown
- Note: DEPLOYMENT.md warns "Do not deploy to Production without explicit approval"

---

### Package 1: Content Type Foundation

**Git Status**:
- Merged: ✅ 2026-11-13 (commit ccec7b6, direct to main)
- Branch: main

**DEV Deployment**:
- Status: ⚠️ Unknown
- Evidence: DEV-VERIFICATION-CHECKLIST.md exists but no completion record

**Production Deployment**:
- Status: ⚠️ Unknown

**Cache Schema Version**: Incremented from 2 to 3

---

### Package 5A: Discover View with Section-Based Browsing

**Git Status**:
- Merged: ❌ No
- Branch: feature/package-5a-discover
- Commits: 480314a, 15dceee, e85908e

**DEV Deployment**:
- Status: ⏸️ Pending
- Blocker: DEV verification checklist not yet created

**Production Deployment**:
- Status: No (not merged)

**Cache Schema Version**: Will increment from 3 to 4

---

## Deployment Workflow

### Standard Process

1. **Merge to main**: Code review and approval, merge PR
2. **Create deployment worktree**: Isolated Git worktree from verified main commit
3. **Run tests**: `npm test` must pass
4. **Deploy to DEV**: `clasp push` updates @HEAD
5. **DEV Verification**: Execute verification checklist, record results
6. **Production Approval**: Stakeholder review and sign-off
7. **Version Creation**: Create named version in Apps Script
8. **Production Deployment**: Deploy versioned build to Production URL
9. **Production Verification**: Smoke tests, monitor for issues
10. **Update Deployment Log**: Record deployment with commit SHA and verification status

### clasp Configuration

**Project ID**: 1j9kP2ZqJpQoUdszg4-X1Nvc0BaMG23KB2uMKLvf3T35k4KfpoZac_xpQ

**.clasp.json** (for deployment worktree):
```json
{
  "scriptId": "1j9kP2ZqJpQoUdszg4-X1Nvc0BaMG23KB2uMKLvf3T35k4KfpoZac_xpQ",
  "rootDir": "."
}
```

**DEV URL (@HEAD)**: https://script.google.com/macros/s/AKfycbxvHiD1Xab3gsf0pYA-k5ZejnRyabPupv6gULcY4m21/dev

---

## Deployment Rules

**From `docs/runbook.md` and existing deployment guides**:

1. **GitHub main is source of truth** - Start work from latest main, test in DEV, commit tested source to main
2. **Never skip DEV verification** - All changes must be validated in DEV environment before Production
3. **Document verification results** - Record test results, screenshots, and sign-off
4. **Coordinate concurrent sessions** - Check for active worktrees and development before deploying
5. **Version numbering** - Use semantic versioning or date-based versions in Apps Script
6. **Rollback plan** - Keep previous Production version available for quick rollback

---

## Verification Status Summary

| Package | Automated Tests | DEV Checklist | DEV Verified | Production Verified |
|---------|----------------|---------------|--------------|---------------------|
| Package 1 | ✅ 35 tests | ⚠️ Created but incomplete | Unknown | Unknown |
| Package 2A | ✅ 29 tests | ✅ Executed | ✅ 2026-11-20 | Unknown |
| Package 2B | ✅ Existing tests | ❌ Not created | Unknown | Unknown |
| Package 3A | ✅ 7 tests + existing | ⚠️ Created but incomplete | Unknown | Unknown |
| Package 3B | ✅ 15 tests + existing | ⚠️ Mentioned not created | ⚠️ Blocked | Unknown |
| Package 4 | ✅ 31 new + 161 existing | ✅ Executed inline | ✅ 2026-12-01 | Unknown |
| Package 5A | ✅ 47 tests + existing | ⏸️ Pending creation | ⏸️ Pending | No |

---

## Unknown Deployments Record

**Production Baseline**: Unknown commit/version deployed before Package 1  
**Recommendation**: 
1. Access Apps Script "Manage deployments" to identify current Production version
2. Compare deployed files to Git history to determine commit
3. Update this log with baseline version
4. Document what code is currently live before deploying new packages

---

## Rollback Procedures

**If Production deployment causes issues**:

1. **Immediate**: Revert to previous version via Apps Script "Manage deployments"
2. **Identify issue**: Review error logs, user reports, verification results
3. **Fix in Git**: Create fix commit on main branch
4. **Re-test in DEV**: Deploy fix to DEV, verify correction
5. **Re-deploy to Production**: Create new version with fix
6. **Document incident**: Record issue, root cause, fix in deployment log

---

## Next Actions

1. **Verify Production Version**: Determine what code is currently live
2. **Complete Missing Verifications**: Execute DEV checklists for Packages 1, 2B, 3A, 3B
3. **Decide Production Deployments**: Review merged packages and approve for Production
4. **Establish Cadence**: Define when/how often to deploy to Production
5. **Automate Tracking**: Consider adding deployment metadata to Git tags or commit messages
