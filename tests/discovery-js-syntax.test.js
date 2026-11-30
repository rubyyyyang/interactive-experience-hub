/**
 * Discovery JavaScript Syntax Validation
 *
 * Full-file JavaScript syntax check to prevent deployment regressions.
 * Extracts JavaScript content from discovery_js.html and validates syntax.
 */

const fs = require('fs');
const path = require('path');

function extractJavaScript(htmlContent) {
  // Remove opening <script> tag
  let js = htmlContent.replace(/^\s*<script[^>]*>\s*/i, '');

  // Remove closing </script> tag
  js = js.replace(/\s*<\/script>\s*$/i, '');

  return js;
}

function validateJavaScriptSyntax(jsContent) {
  try {
    // Use Function constructor to validate syntax without executing
    new Function(jsContent);
    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      error: error.message,
      line: error.lineNumber || 'unknown',
      column: error.columnNumber || 'unknown'
    };
  }
}

function runDiscoveryJSSyntaxTest() {
  console.log('=== Discovery JavaScript Syntax Validation ===\n');

  try {
    // Read discovery_js.html
    const filePath = path.join(__dirname, '..', 'discovery_js.html');
    const htmlContent = fs.readFileSync(filePath, 'utf8');

    console.log(`Reading: ${filePath}`);
    console.log(`File size: ${htmlContent.length} bytes`);

    // Extract JavaScript content
    const jsContent = extractJavaScript(htmlContent);
    console.log(`Extracted JavaScript: ${jsContent.length} bytes`);

    // Validate syntax
    const result = validateJavaScriptSyntax(jsContent);

    if (!result.valid) {
      console.error(`\n❌ SYNTAX ERROR DETECTED:`);
      console.error(`  Error: ${result.error}`);
      console.error(`  Line: ${result.line}`);
      console.error(`  Column: ${result.column}`);
      console.error('\nThis syntax error will break the Discovery interface in production!');
      throw new Error(`JavaScript syntax validation failed: ${result.error}`);
    }

    console.log('\n✅ JavaScript syntax is valid');
    console.log('\n=== TEST SUMMARY ===');
    console.log('Total: 1');
    console.log('Passed: 1');
    console.log('Failed: 0');
    console.log('\n✓ All tests passed');
    return true;

  } catch (error) {
    if (error.code === 'ENOENT') {
      console.error(`\n❌ File not found: discovery_js.html`);
      console.error('Run this test from the repository root.');
    } else {
      console.error(`\n❌ Test failed:`, error.message);
    }
    return false;
  }
}

// Auto-run if executed as a script
if (require.main === module) {
  const passed = runDiscoveryJSSyntaxTest();
  process.exit(passed ? 0 : 1);
}

module.exports = { runDiscoveryJSSyntaxTest };
