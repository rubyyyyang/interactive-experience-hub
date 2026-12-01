# Package 4 Performance Diagnostic — Execution Instructions

## Deployment Status

✅ **Enhanced diagnostic deployed to DEV**
- **Branch:** feature/package-4-performance-investigation
- **Commit:** 98fc429
- **Deployment:** DEV (clasp push completed at 10:36:28 PM)
- **Script ID:** 1j9kP2ZqJpQoUdszg4-X1Nvc0BaMG23KB2uMKLvf3T35k4KfpoZac_xpQ

## Running the Diagnostic

### Step 1: Open Apps Script Editor

1. Navigate to: https://script.google.com/home/projects/1j9kP2ZqJpQoUdszg4-X1Nvc0BaMG23KB2uMKLvf3T35k4KfpoZac_xpQ/edit
2. Or from Google Sheet: Extensions → Apps Script

### Step 2: Select Diagnostic Function

1. In the Apps Script editor, locate the file: `DiscoveryPerformanceDiagnostics.js`
2. In the function dropdown (top toolbar), select: `runDiscoveryPerformanceDiagnostics`

### Step 3: Execute Diagnostic

1. Click **Run** (▶️ button)
2. If prompted, **grant permissions**:
   - Read-only access to Sheets
   - Cache access for testing
   - Document properties for metrics storage
3. Wait for execution to complete (~10-30 seconds depending on data size)

### Step 4: View Results

**Option A: Real-time Execution Log**
1. Click **View** → **Executions** (or Ctrl/Cmd + Enter)
2. Click the most recent execution
3. View detailed logs with measurements

**Option B: Stored Results (Retrievable Later)**
1. In function dropdown, select: `getPreviousDiagnosticResults`
2. Click **Run**
3. View formatted summary in execution log

**Option C: Raw JSON (For Analysis)**
1. In function dropdown, select: `getPreviousDiagnosticResults`
2. Run function
3. Copy JSON output for analysis

## Expected Output

### Console Log Sections

```
=== DISCOVERY PERFORMANCE DIAGNOSTICS ===

📊 Record counts...
  Total: [NUMBER] records

📖 Sheet read performance...
  Sample: [NUMBER] rows × [NUMBER] cols
  getDisplayValues(): [NUMBER]ms
  getValues(): [NUMBER]ms
  getFormulas(): [NUMBER]ms

🏗️ Index construction...
  Total time: [NUMBER]ms
  Records: [NUMBER]
  Per-record: [NUMBER]ms
  
  Stage breakdown:
    Sheet read: [NUMBER]ms
    Link overrides: [NUMBER]ms
    Record normalization: [NUMBER]ms
    Facet maps: [NUMBER]ms
    Search index: [NUMBER]ms
    Sorting: [NUMBER]ms

📊 Bundle component sizes...
  index array: [NUMBER] bytes ([NUMBER] KB)
  recordMap object: [NUMBER] bytes ([NUMBER] KB)
  facetMaps: [NUMBER] bytes ([NUMBER] KB)
  sortedRecordIds: [NUMBER] bytes ([NUMBER] KB)
  searchIndex: [NUMBER] bytes ([NUMBER] KB)
  Total: [NUMBER] bytes ([NUMBER] KB)
  
  Redundancy analysis:
    index records: [NUMBER]
    recordMap records: [NUMBER]
    Contains duplicate data: [YES/NO]
    Potential savings: [NUMBER] bytes ([NUMBER] KB, [NUMBER]%)

📦 Serialization...
  Serialize: [NUMBER]ms
  Deserialize: [NUMBER]ms
  Size: [NUMBER] bytes ([NUMBER] KB)
  Exceeds 100KB: [YES/NO]
  Chunks needed: [NUMBER]

🗜️ Compact representation (Strategy B)...
  Original bundle: [NUMBER] bytes
  Compact bundle (no index): [NUMBER] bytes ([NUMBER] KB)
  Size reduction: [NUMBER]%
  Compressed: [NUMBER] bytes ([NUMBER] KB)
  Gzipped+Base64 payload: [NUMBER] bytes ([NUMBER] KB)
  Overall compression: [NUMBER]%
  Cache chunks needed (90KB): [NUMBER]
  Reconstruction time: [NUMBER]ms
  Reconstruction correct: [YES/NO]

⚡ Warm cache path (complete)...
  Cache read ([NUMBER] chunks): [NUMBER]ms
  Chunk assembly: [NUMBER]ms
  Base64 decode: [NUMBER]ms
  Gzip decompress: [NUMBER]ms
  JSON parse: [NUMBER]ms
  Reconstruct bundle: [NUMBER]ms
  TOTAL: [NUMBER]ms

🗜️ Compression (native gzip + Base64)...
  Original: [NUMBER] bytes
  Gzipped: [NUMBER] bytes
  Gzipped+Base64: [NUMBER] bytes
  Reduction: [NUMBER]%
  Total overhead: [NUMBER]ms

💾 Cache round-trip...
  Payload: [NUMBER] bytes
  Chunks: [NUMBER]
  Write ([NUMBER] chunks): [NUMBER]ms
  Read ([NUMBER] chunks): [NUMBER]ms
  Round-trip: [OK/FAILED]

============================================================
DIAGNOSTIC SUMMARY
============================================================

📊 DATA VOLUME:
  Total records: [NUMBER]
  Discoverable records: [NUMBER]

⚡ INDEX CONSTRUCTION (Cold Path):
  Total time: [NUMBER]ms
  [Stage-by-stage breakdown...]

📦 BUNDLE COMPONENTS:
  [Component sizes...]
  Duplicate data detected: [YES/NO]
  Potential savings: [NUMBER] KB

🗜️ COMPACT REPRESENTATION (Strategy B):
  Original size: [NUMBER] KB
  Compact size: [NUMBER] KB
  Reduction: [NUMBER]%
  Compressed payload: [NUMBER] KB
  Overall compression: [NUMBER]%
  Chunks needed: [NUMBER]
  Reconstruction time: [NUMBER]ms
  Reconstruction correct: [YES/NO]

⚡ WARM CACHE PATH (Complete):
  Cache read: [NUMBER]ms
  [Detailed breakdown...]
  TOTAL: [NUMBER]ms

🚀 PERFORMANCE COMPARISON:
  Cold path (rebuild): [NUMBER]ms
  Warm path (cached): [NUMBER]ms
  Speedup: [NUMBER]x ([NUMBER]% faster)
  Time saved per cache hit: [NUMBER]ms

💡 RECOMMENDATIONS:
  ✅ Implement Strategy B (remove index array duplication)
  ✅ Use [NUMBER]-chunk caching strategy
  ✅ Expected cache hit performance: <[NUMBER]ms (vs. [NUMBER]ms cold)
  ⚠️ Fix cache invalidation gaps
  ⚠️ Use short cache TTL for time-based features

============================================================

✅ Diagnostics complete
```

## Key Metrics to Collect

### Confirm Estimates

Compare diagnostic measurements against estimates:

| Metric | Estimate | Measurement | Match? |
|--------|----------|-------------|--------|
| **Component Duplication** | ~46% | ___ % | ☐ |
| **Compact Bundle Size** | ~600-700 KB compressed | ___ KB | ☐ |
| **Cache Chunks Needed** | 7-8 chunks | ___ chunks | ☐ |
| **Warm Path Latency** | ~400-600 ms | ___ ms | ☐ |
| **Cold vs. Warm Speedup** | 12x-18x | ___x | ☐ |
| **Reconstruction Time** | ~50-100 ms | ___ ms | ☐ |

### Decision Criteria

✅ **Approve implementation if:**
- Compact bundle achieves ~50% size reduction
- Warm path completes in <1,000 ms
- Reconstruction correctness: YES
- Cache round-trip: OK

⚠️ **Re-evaluate if:**
- Size reduction <30%
- Warm path >1,500 ms
- Reconstruction fails
- Cache write failures

## Diagnostic Safety

**Read-only operations:**
- ✅ Does not modify Request_Master
- ✅ Does not modify YouTube_Responses
- ✅ Does not modify triggers or versions
- ✅ Does not invalidate production cache

**Temporary test data:**
- Creates PERF_WARM_PATH_* cache keys (auto-cleaned)
- Writes <9KB summary to document property `PERF_DIAG_SUMMARY`

**Side effects:**
- ⚠️ If DISCOVERY_DIRTY cache flag exists, it will be consumed (same as production index build)
- ⚠️ Rebuilds in-memory index (clears DISCOVERY_RUNTIME_MEMO)

**No production impact:** Diagnostic uses isolated test keys separate from production cache.

## Next Steps After Diagnostic

### 1. Document Results

Copy the diagnostic summary to a new file: `PERFORMANCE_DIAGNOSTIC_RESULTS_[DATE].md`

### 2. Compare Against Estimates

Fill in the "Key Metrics to Collect" table above with actual measurements.

### 3. Decision Point

**If estimates confirmed:**
- Proceed to implementation Phase 2 (see PERFORMANCE_INVESTIGATION_SUMMARY.md)
- Complete PERFORMANCE_FINDINGS.md with actual measurements
- Complete PERFORMANCE_RECOMMENDATION.md with confirmed implementation plan

**If estimates NOT confirmed:**
- Analyze discrepancies
- Re-evaluate strategy (see alternative strategies in investigation docs)
- Adjust estimates or choose different approach

### 4. Report Findings

Share diagnostic results with decision-makers:
- Cold path: ___ ms
- Warm path: ___ ms
- Speedup: ___x
- Size reduction: ___%
- Recommendation: Proceed / Re-evaluate

## Troubleshooting

### "ReferenceError: getMasterSheet_ is not defined"

**Cause:** Diagnostic code not in same Apps Script project as DiscoveryWebApp.js

**Fix:** Verify deployment via `clasp push` from correct branch

### "ReferenceError: getDiscoveryIndexBundle_ is not defined"

**Cause:** DiscoveryWebApp.js not loaded or missing

**Fix:** Verify all files deployed correctly

### Cache write failures

**Expected behavior:** If bundle >100 KB, write will fail for single-key strategy and fall back to chunking

**Not an error:** Diagnostic reports failure and recommends chunking (this is expected)

### Execution timeout

**Cause:** Large dataset takes >6 minutes to process

**Fix:** Diagnostic is production-safe, can be re-run. Consider reducing sample size in future optimization.

## Support

For diagnostic issues or questions:
1. Check Apps Script Executions panel for error details
2. Verify deployment matches commit 98fc429
3. Confirm diagnostic file has 759 lines (enhanced version)
4. Review PERFORMANCE_INVESTIGATION_SUMMARY.md for context

---

**Deployment:** DEV only (do NOT run in Production)
**Status:** Ready for execution
**Branch:** feature/package-4-performance-investigation
**Commit:** 98fc429
