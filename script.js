/* ============================================================
   K-MAP SOLVER — SCRIPT.JS (v2.0 Enhanced)
   Changes:
   - SOP + POS dual-mode support
   - Custom variable names (any valid identifier)
   - NOT notation rendered as overline (bar) in all outputs
   - All existing features preserved
   ============================================================ */

// ─────────────────────────────────────────────
// OVERLINE NOT RENDERER
// Converts "X'" notation to HTML with CSS overline
// ─────────────────────────────────────────────
function renderNotation(termStr) {
  // termStr may be a full expression like "A'BC + AB'"
  // or a single term like "A'B"
  // We need to replace VarName' with <span class="not-var">VarName</span>
  // Variable names may be multi-char like X1, Y2
  // Strategy: tokenize into variable tokens + operators, then render

  // Escape the string first for HTML, but we need to handle ' carefully.
  // We'll process char by char.
  let result = '';
  let i = 0;
  const s = termStr;
  while (i < s.length) {
    // Try to match a variable token: one or more alphanumeric chars
    if (/[A-Za-z0-9]/.test(s[i])) {
      let varToken = '';
      while (i < s.length && /[A-Za-z0-9]/.test(s[i])) {
        varToken += s[i++];
      }
      // Check if followed by apostrophe
      if (i < s.length && s[i] === "'") {
        // Render with overline
        result += `<span class="not-var">${escHtml(varToken)}</span>`;
        i++; // consume apostrophe
      } else {
        result += escHtml(varToken);
      }
    } else if (s[i] === '+') {
      result += ' + ';
      i++;
    } else if (s[i] === ' ') {
      // skip extra spaces (we handle spacing ourselves)
      i++;
    } else if (s[i] === '·' || s[i] === '•') {
      result += ' · ';
      i++;
    } else if (s[i] === '(') {
      result += '(';
      i++;
    } else if (s[i] === ')') {
      result += ')';
      i++;
    } else {
      result += escHtml(s[i]);
      i++;
    }
  }
  return result;
}

// Wrap a rendered expression in a styled span
function renderExpr(str) {
  return `<span class="expr-rendered">${renderNotation(str)}</span>`;
}

// ─────────────────────────────────────────────
// LANGUAGE STRINGS
// ─────────────────────────────────────────────
const STRINGS = {
  en: {
    appTitle: "K-Map Solver",
    appSubtitle: "Interactive Karnaugh Map Simplifier",
    inputHeading: "Boolean Expression Input",
    inputHintSOP: "Enter a Sum of Products (SOP) expression. Use ' for NOT (e.g. A'B), + for OR, concatenation for AND.",
    inputHintPOS: "Enter a Product of Sums (POS) expression. Use ' for NOT (e.g. (A+B')(A'+B)), · or space for AND.",
    modeLabel: "Mode:",
    modeDescSOP: "Sum of Products",
    modeDescPOS: "Product of Sums",
    labelVars: "Variables:",
    customVarsLabel: "Variable names:",
    vkLabel: "Insert:",
    btnSolve: "Solve & Plot",
    btnReset: "Reset",
    exLabel: "Examples:",
    rulesHeading: "📋 K-Map Rules",
    rulesHeadingPOS: "📋 K-Map Rules (POS)",
    kmapHeading: "Karnaugh Map",
    stepsHeading: "Step-by-Step Solution",
    answerHeading: "✅ Simplified Expression",
    prevText: "Previous",
    nextText: "Next Step",
    footerText: "Built for ICT students · Karnaugh Map Simplifier · Supports Sinhala & English",
    stepOf: (cur, tot) => `Step ${cur} of ${tot}`,
    stepTitlesSOP: [
      "Parsing the Expression",
      "Plotting on K-Map",
      "Identifying Groups",
      "Extracting Simplified Terms",
      "Final Simplified Expression"
    ],
    stepTitlesPOS: [
      "Parsing the POS Expression",
      "Plotting on K-Map (Maxterms)",
      "Identifying Groups of 0s",
      "Extracting Simplified Sum Terms",
      "Final Simplified POS Expression"
    ],
    stepDescsSOP: {
      parse: (expr, minterms, varNames) =>
        `The expression <span class='expr-highlight'>${renderNotation(expr)}</span> has been parsed.<br>
         Variables detected: <span class='expr-highlight'>${varNames.join(', ')}</span> (${varNames.length}-variable K-map)<br>
         Minterms (cells with value 1): <span class='expr-highlight'>${minterms.join(', ')}</span>`,
      plot: (minterms, total) =>
        `The K-map has <strong>${total}</strong> cells (${Math.log2(total)}-variable map). Each minterm is placed in its corresponding cell using Gray code ordering to ensure only ONE bit changes between adjacent cells.<br>
         Cells with value <span class='expr-highlight'>1</span>: minterms ${minterms.join(', ')}`,
      group: (groups) => {
        let html = `Found <strong>${groups.length}</strong> group(s). Groups must be powers of 2 and as large as possible:<br><br>`;
        groups.forEach((g, i) => {
          const color = GROUP_COLORS[i % GROUP_COLORS.length];
          html += `<div class="group-term-row" style="border-color:${color.border};color:${color.border}">
            <span>Group ${i+1} (size ${g.cells.length}):</span>
            <span class="g-cells">cells: {${g.cells.join(',')}}</span>
            <span class="g-term">${renderNotation(g.term)}</span>
          </div>`;
        });
        return html;
      },
      extract: (groups) => {
        let html = `Each group eliminates variables that change within it. Only variables that stay constant contribute to the term:<br><br>`;
        groups.forEach((g, i) => {
          const color = GROUP_COLORS[i % GROUP_COLORS.length];
          html += `<div class="group-term-row" style="border-color:${color.border};color:${color.border}">
            <span style="color:var(--text2)">Group ${i+1}:</span>
            <span class="g-cells">${g.explanation}</span>
            <span class="g-term">${renderNotation(g.term)}</span>
          </div>`;
        });
        return html;
      },
      final: (expr, orig) =>
        `Original expression: <span class='expr-highlight'>${renderNotation(orig)}</span><br>
         Simplified result: <span class='expr-highlight' style='color:var(--accent2);font-size:1.05rem'>${renderNotation(expr)}</span>`
    },
    stepDescsPOS: {
      parse: (expr, maxterms, varNames) =>
        `The POS expression <span class='expr-highlight'>${renderNotation(expr)}</span> has been parsed.<br>
         Variables detected: <span class='expr-highlight'>${varNames.join(', ')}</span> (${varNames.length}-variable K-map)<br>
         Maxterms (cells with value 0): <span class='expr-highlight'>${maxterms.join(', ')}</span>`,
      plot: (maxterms, total) =>
        `The K-map has <strong>${total}</strong> cells. In POS mode, we group the <strong>0s</strong> (maxterms) to find the simplified sum terms.<br>
         Cells with value <span class='expr-highlight'>0</span>: maxterms ${maxterms.join(', ')}`,
      group: (groups) => {
        let html = `Found <strong>${groups.length}</strong> group(s) of 0s. Groups must be powers of 2 and as large as possible:<br><br>`;
        groups.forEach((g, i) => {
          const color = GROUP_COLORS[i % GROUP_COLORS.length];
          html += `<div class="group-term-row" style="border-color:${color.border};color:${color.border}">
            <span>Group ${i+1} (size ${g.cells.length}):</span>
            <span class="g-cells">cells: {${g.cells.join(',')}}</span>
            <span class="g-term">(${renderNotation(g.term)})</span>
          </div>`;
        });
        return html;
      },
      extract: (groups) => {
        let html = `Each group of 0s yields one sum factor. Variables constant at 0 appear uncomplemented; constant at 1 appear complemented:<br><br>`;
        groups.forEach((g, i) => {
          const color = GROUP_COLORS[i % GROUP_COLORS.length];
          html += `<div class="group-term-row" style="border-color:${color.border};color:${color.border}">
            <span style="color:var(--text2)">Group ${i+1}:</span>
            <span class="g-cells">${g.explanation}</span>
            <span class="g-term">(${renderNotation(g.term)})</span>
          </div>`;
        });
        return html;
      },
      final: (expr, orig) =>
        `Original expression: <span class='expr-highlight'>${renderNotation(orig)}</span><br>
         Simplified result: <span class='expr-highlight' style='color:var(--accent2);font-size:1.05rem'>${renderNotation(expr)}</span>`
    },
    rulesSOP: [
      "1s cannot be grouped with 0s.",
      "Diagonal grouping is NOT allowed.",
      "Groups must only be powers of 2 (1, 2, 4, 8, 16).",
      "Every group must be as large as possible.",
      "Any '1' that can't be grouped must remain as its own single-cell group.",
      "A single cell can belong to multiple groups (overlapping allowed).",
      "Wrap-around is allowed: left↔right and top↔bottom edges can group together.",
      "The total number of groups must be minimized."
    ],
    rulesPOS: [
      "0s cannot be grouped with 1s — in POS mode, we group 0s (maxterms).",
      "Diagonal grouping is NOT allowed.",
      "Groups must only be powers of 2 (1, 2, 4, 8, 16).",
      "Every group of 0s must be as large as possible.",
      "Any '0' that can't be grouped must remain as its own single-cell group.",
      "A single cell can belong to multiple groups (overlapping allowed).",
      "Wrap-around is allowed: left↔right and top↔bottom edges can group together.",
      "The total number of factors (groups of 0s) must be minimized."
    ],
    examplesSOP: [
      { label: "2-var: AB + A'B'", expr: "AB + A'B'", vars: 2 },
      { label: "3-var: A'BC + AB'C + ABC", expr: "A'BC + AB'C + ABC", vars: 3 },
      { label: "3-var: A'B'C' + A'BC' + AB'C' + ABC'", expr: "A'B'C' + A'BC' + AB'C' + ABC'", vars: 3 },
      { label: "4-var: A'B'C'D' + A'B'CD' + AB'C'D' + AB'CD'", expr: "A'B'C'D' + A'B'CD' + AB'C'D' + AB'CD'", vars: 4 },
      { label: "4-var: full simplification", expr: "A'B'C'D + A'B'CD + A'BC'D + A'BCD + AB'C'D + AB'CD + ABC'D + ABCD", vars: 4 }
    ],
    examplesPOS: [
      { label: "2-var: (A+B)(A'+B')", expr: "(A+B)(A'+B')", vars: 2 },
      { label: "3-var: (A+B+C)(A+B'+C)(A'+B+C)", expr: "(A+B+C)(A+B'+C)(A'+B+C)", vars: 3 },
      { label: "3-var: (A+B)(A'+C)(B+C')", expr: "(A+B)(A'+C)(B+C')", vars: 3 },
      { label: "4-var: (A+B+C+D)(A+B+C'+D)(A+B'+C+D)(A'+B+C+D)", expr: "(A+B+C+D)(A+B+C'+D)(A+B'+C+D)(A'+B+C+D)", vars: 4 },
    ],
    errNoExpr: "Please enter a Boolean expression.",
    errParse: "Could not parse expression. Check your syntax.",
    errParsePOS: "Could not parse POS expression. Use format: (A+B')(A'+B) — parentheses around each sum term, · or space between factors.",
    errVarMismatch: (found, expected) => `Expression uses ${found} variables but you selected ${expected}. Please match.`,
    noOnes: "The expression evaluates to all 0s — nothing to simplify.",
    allOnes: "All cells are 1 — the simplified expression is: 1",
    noZeros: "The expression evaluates to all 1s — the POS simplified expression is: 1",
    allZeros: "All cells are 0 — the simplified POS expression is: 0",
  },
  si: {
    appTitle: "කාර්නෝ සිතියම් විසඳුම්",
    appSubtitle: "අන්තර්ක්‍රියාකාරී කාර්නෝ සිතියම් සරල කිරීම",
    inputHeading: "බූලීය ප්‍රකාශනය ඇතුළත් කරන්න",
    inputHintSOP: "SOP ආකාරයේ ප්‍රකාශනය ඇතුළත් කරන්න. NOT සඳහා ' (prime), OR සඳහා +.",
    inputHintPOS: "POS ආකාරයේ ප්‍රකාශනය ඇතුළත් කරන්න. සෑම sum factor එකක්ම () තුළ. AND සඳහා · හෝ space.",
    modeLabel: "ආකාරය:",
    modeDescSOP: "ගුණිත-සමුදාය (SOP)",
    modeDescPOS: "සමුදාය-ගුණිත (POS)",
    labelVars: "විචල්‍ය:",
    customVarsLabel: "විචල්‍ය නාම:",
    vkLabel: "ඇතුළු කරන්න:",
    btnSolve: "විසඳීම & සිතියම",
    btnReset: "යළි පිහිටුවන්න",
    exLabel: "උදාහරණ:",
    rulesHeading: "📋 කාර්නෝ නීති",
    rulesHeadingPOS: "📋 කාර්නෝ නීති (POS)",
    kmapHeading: "කාර්නෝ සිතියම",
    stepsHeading: "පියවරෙන් පියවර විසඳුම",
    answerHeading: "✅ සරල කළ ප්‍රකාශනය",
    prevText: "පෙර",
    nextText: "ඊළඟ පියවර",
    footerText: "ICT සිසුන් සඳහා · කාර්නෝ සිතියම් · සිංහල සහ ඉංග්‍රීසි",
    stepOf: (cur, tot) => `පියවර ${cur} / ${tot}`,
    stepTitlesSOP: [
      "ප්‍රකාශනය විශ්ලේෂණය",
      "සිතියමේ නිරූපණය",
      "කාණ්ඩ හඳුනා ගැනීම",
      "සරල පද ලබා ගැනීම",
      "අවසාන SOP ප්‍රකාශනය"
    ],
    stepTitlesPOS: [
      "POS ප්‍රකාශනය විශ්ලේෂණය",
      "සිතියමේ maxterms නිරූපණය",
      "0 කාණ්ඩ හඳුනා ගැනීම",
      "sum factor ලබා ගැනීම",
      "අවසාන POS ප්‍රකාශනය"
    ],
    stepDescsSOP: {
      parse: (expr, minterms, varNames) =>
        `ප්‍රකාශනය <span class='expr-highlight'>${renderNotation(expr)}</span> විශ්ලේෂණය කරන ලදී.<br>
         හඳුනා ගත් විචල්‍ය: <span class='expr-highlight'>${varNames.join(', ')}</span> (${varNames.length}-විචල්‍ය සිතියම)<br>
         1 ලෙස ඇති කෝෂ (minterms): <span class='expr-highlight'>${minterms.join(', ')}</span>`,
      plot: (minterms, total) =>
        `කාර්නෝ සිතියමේ <strong>${total}</strong> කෝෂ ඇත. ග්‍රේ කේතය (Gray code) ප්‍රකාරව යාබද කෝෂ අතර එක් bit එකක් පමණක් වෙනස් වේ.<br>
         1 ලෙස ඇති කෝෂ: ${minterms.join(', ')}`,
      group: (groups) => {
        let html = `කාණ්ඩ <strong>${groups.length}</strong> ක් හඳුනා ගන්නා ලදී:<br><br>`;
        groups.forEach((g, i) => {
          const color = GROUP_COLORS[i % GROUP_COLORS.length];
          html += `<div class="group-term-row" style="border-color:${color.border};color:${color.border}">
            <span>කාණ්ඩ ${i+1} (ප්‍රමාණ ${g.cells.length}):</span>
            <span class="g-cells">කෝෂ: {${g.cells.join(',')}}</span>
            <span class="g-term">${renderNotation(g.term)}</span>
          </div>`;
        });
        return html;
      },
      extract: (groups) => {
        let html = `සෑම කාණ්ඩයකම නිරන්තරව 1 ව ඇති විචල්‍ය පමණක් සරල පදයට ගනු ලැබේ:<br><br>`;
        groups.forEach((g, i) => {
          const color = GROUP_COLORS[i % GROUP_COLORS.length];
          html += `<div class="group-term-row" style="border-color:${color.border};color:${color.border}">
            <span style="color:var(--text2)">කාණ්ඩ ${i+1}:</span>
            <span class="g-cells">${g.explanation}</span>
            <span class="g-term">${renderNotation(g.term)}</span>
          </div>`;
        });
        return html;
      },
      final: (expr, orig) =>
        `මුල් ප්‍රකාශනය: <span class='expr-highlight'>${renderNotation(orig)}</span><br>
         සරල කළ ප්‍රකාශනය: <span class='expr-highlight' style='color:var(--accent2);font-size:1.05rem'>${renderNotation(expr)}</span>`
    },
    stepDescsPOS: {
      parse: (expr, maxterms, varNames) =>
        `POS ප්‍රකාශනය <span class='expr-highlight'>${renderNotation(expr)}</span> විශ්ලේෂණය කරන ලදී.<br>
         හඳුනා ගත් විචල්‍ය: <span class='expr-highlight'>${varNames.join(', ')}</span><br>
         0 ලෙස ඇති කෝෂ (maxterms): <span class='expr-highlight'>${maxterms.join(', ')}</span>`,
      plot: (maxterms, total) =>
        `POS ආකාරයේදී අපි <strong>0</strong> කෝෂ (maxterms) කාණ්ඩ කරමු.<br>
         0 ලෙස ඇති කෝෂ: ${maxterms.join(', ')}`,
      group: (groups) => {
        let html = `0 කාණ්ඩ <strong>${groups.length}</strong> ක් හඳුනා ගන්නා ලදී:<br><br>`;
        groups.forEach((g, i) => {
          const color = GROUP_COLORS[i % GROUP_COLORS.length];
          html += `<div class="group-term-row" style="border-color:${color.border};color:${color.border}">
            <span>කාණ්ඩ ${i+1} (ප්‍රමාණ ${g.cells.length}):</span>
            <span class="g-cells">කෝෂ: {${g.cells.join(',')}}</span>
            <span class="g-term">(${renderNotation(g.term)})</span>
          </div>`;
        });
        return html;
      },
      extract: (groups) => {
        let html = `0 කාණ්ඩවලින් sum factor ලබා ගනු ලැබේ:<br><br>`;
        groups.forEach((g, i) => {
          const color = GROUP_COLORS[i % GROUP_COLORS.length];
          html += `<div class="group-term-row" style="border-color:${color.border};color:${color.border}">
            <span style="color:var(--text2)">කාණ්ඩ ${i+1}:</span>
            <span class="g-cells">${g.explanation}</span>
            <span class="g-term">(${renderNotation(g.term)})</span>
          </div>`;
        });
        return html;
      },
      final: (expr, orig) =>
        `මුල් ප්‍රකාශනය: <span class='expr-highlight'>${renderNotation(orig)}</span><br>
         සරල POS ප්‍රකාශනය: <span class='expr-highlight' style='color:var(--accent2);font-size:1.05rem'>${renderNotation(expr)}</span>`
    },
    rulesSOP: [
      "1 අගයන් 0 අගයන් සමඟ කාණ්ඩ කළ නොහැකිය.",
      "විකර්ණ ආකාරයට කාණ්ඩ කිරීම තහනම්.",
      "කාණ්ඩ ප්‍රමාණය 2 හි ගුණාකාර විය යුතුය (1, 2, 4, 8, 16).",
      "එක් කාණ්ඩයක් හැකි උපරිමයෙන් විශාල විය යුතුය.",
      "1 ක් කාණ්ඩ කළ නොහැකි නම්, එය තනි කාණ්ඩයක් ලෙස සලකන්න.",
      "එක් කෝෂයක් කාණ්ඩ කිහිපයකට අයත් විය හැකිය (overlap).",
      "Wrap-around (ඔතා ගැනීම) කළ හැකිය: වම/දකුණ, ඉහළ/පහළ.",
      "සාදන කාණ්ඩ ගණන හැකිතාක් අඩු කළ යුතුය."
    ],
    rulesPOS: [
      "POS ආකාරයේදී 0 අගයන් කාණ්ඩ කරනු ලැබේ (1 සමඟ කළ නොහැකිය).",
      "විකර්ණ ආකාරයට කාණ්ඩ කිරීම තහනම්.",
      "කාණ්ඩ ප්‍රමාණය 2 හි ගුණාකාර විය යුතුය (1, 2, 4, 8, 16).",
      "0 කාණ්ඩ හැකි උපරිමයෙන් විශාල විය යුතුය.",
      "0 ක් කාණ්ඩ කළ නොහැකි නම්, එය තනි කාණ්ඩයක් ලෙස සලකන්න.",
      "එක් කෝෂයක් කාණ්ඩ කිහිපයකට අයත් විය හැකිය (overlap).",
      "Wrap-around (ඔතා ගැනීම) කළ හැකිය: වම/දකුණ, ඉහළ/පහළ.",
      "සාදන sum factors ගණන හැකිතාක් අඩු කළ යුතුය."
    ],
    examplesSOP: [
      { label: "2-විචල්‍ය: AB + A'B'", expr: "AB + A'B'", vars: 2 },
      { label: "3-විචල්‍ය: A'BC + AB'C + ABC", expr: "A'BC + AB'C + ABC", vars: 3 },
      { label: "3-විචල්‍ය: A'B'C' + A'BC' + AB'C' + ABC'", expr: "A'B'C' + A'BC' + AB'C' + ABC'", vars: 3 },
      { label: "4-විචල්‍ය: සරල නිදර්ශකය", expr: "A'B'C'D' + A'B'CD' + AB'C'D' + AB'CD'", vars: 4 },
      { label: "4-විචල්‍ය: D ≡ 1", expr: "A'B'C'D + A'B'CD + A'BC'D + A'BCD + AB'C'D + AB'CD + ABC'D + ABCD", vars: 4 }
    ],
    examplesPOS: [
      { label: "2-විචල්‍ය: (A+B)(A'+B')", expr: "(A+B)(A'+B')", vars: 2 },
      { label: "3-විචල්‍ය: (A+B+C)(A+B'+C)(A'+B+C)", expr: "(A+B+C)(A+B'+C)(A'+B+C)", vars: 3 },
      { label: "4-විචල්‍ය: POS නිදර්ශකය", expr: "(A+B+C+D)(A+B+C'+D)(A+B'+C+D)(A'+B+C+D)", vars: 4 },
    ],
    errNoExpr: "කරුණාකර බූලීය ප්‍රකාශනයක් ඇතුළත් කරන්න.",
    errParse: "ප්‍රකාශනය විශ්ලේෂණය කළ නොහැකිය. ව්‍යාකරණය පරීක්ෂා කරන්න.",
    errParsePOS: "POS ප්‍රකාශනය විශ්ලේෂණය කළ නොහැකිය. (A+B')(A'+B) ආකාරයෙන් ලියන්න.",
    errVarMismatch: (found, expected) => `ප්‍රකාශනයේ ${found} විචල්‍ය ඇත, නමුත් ${expected} තෝරා ඇත.`,
    noOnes: "ප්‍රකාශනය සියල්ල 0 — සරල කිරීමට කිසිවක් නැත.",
    allOnes: "සියලු කෝෂ 1 — සරල ප්‍රකාශනය: 1",
    noZeros: "POS: සියලු කෝෂ 1 — සරල ප්‍රකාශනය: 1",
    allZeros: "POS: සියලු කෝෂ 0 — සරල ප්‍රකාශනය: 0",
  }
};

// ─────────────────────────────────────────────
// GROUP COLORS
// ─────────────────────────────────────────────
const GROUP_COLORS = [
  { bg: 'rgba(91,141,238,0.18)', border: '#5b8dee' },
  { bg: 'rgba(247,201,72,0.18)', border: '#f7c948' },
  { bg: 'rgba(76,175,125,0.18)', border: '#4caf7d' },
  { bg: 'rgba(239,83,80,0.18)', border: '#ef5350' },
  { bg: 'rgba(186,104,200,0.18)', border: '#ba68c8' },
  { bg: 'rgba(255,152,0,0.18)', border: '#ff9800' },
  { bg: 'rgba(38,198,218,0.18)', border: '#26c6da' },
  { bg: 'rgba(240,98,146,0.18)', border: '#f06292' },
];

// ─────────────────────────────────────────────
// STATE
// ─────────────────────────────────────────────
let lang = 'en';
let varCount = 3;
let currentMode = 'sop'; // 'sop' or 'pos'
let customVarNames = ['A', 'B', 'C', 'D']; // user-editable
let currentStep = 0;
let totalSteps = 0;
let solverState = null;

// ─────────────────────────────────────────────
// GRAY CODE ORDERINGS
// ─────────────────────────────────────────────
const GRAY_2 = [0, 1];
const GRAY_4 = [0, 1, 3, 2];

function buildKmapLayout(vars) {
  const varNames = customVarNames.slice(0, vars);
  if (vars === 2) {
    const rows = GRAY_2;
    const cols = GRAY_2;
    const layout = [];
    for (const r of rows) {
      const row = [];
      for (const c of cols) {
        row.push((r << 1) | c);
      }
      layout.push(row);
    }
    return { layout, rowGray: rows, colGray: cols, rowVars: [varNames[0]], colVars: [varNames[1]] };
  } else if (vars === 3) {
    const rows = GRAY_2;
    const cols = GRAY_4;
    const layout = [];
    for (const r of rows) {
      const row = [];
      for (const c of cols) {
        const A = (c >> 1) & 1;
        const B = c & 1;
        const C = r;
        row.push(A * 4 + B * 2 + C);
      }
      layout.push(row);
    }
    return { layout, rowGray: rows, colGray: cols, rowVars: [varNames[2]], colVars: [varNames[0], varNames[1]] };
  } else {
    const rows = GRAY_4;
    const cols = GRAY_4;
    const layout = [];
    for (const r of rows) {
      const row = [];
      for (const c of cols) {
        const A = (c >> 1) & 1;
        const B = c & 1;
        const C = (r >> 1) & 1;
        const D = r & 1;
        row.push(A * 8 + B * 4 + C * 2 + D);
      }
      layout.push(row);
    }
    return { layout, rowGray: rows, colGray: cols, rowVars: [varNames[2], varNames[3]], colVars: [varNames[0], varNames[1]] };
  }
}

// ─────────────────────────────────────────────
// EXPRESSION PARSER — SOP
// Supports custom variable names
// ─────────────────────────────────────────────
function parseExpressionSOP(expr, vars) {
  const varNames = customVarNames.slice(0, vars);
  // Normalize: remove spaces, uppercase
  expr = expr.replace(/\s/g, '').toUpperCase();
  // Build uppercase custom var names too
  const upperVarNames = varNames.map(v => v.toUpperCase());

  const terms = expr.split('+').filter(t => t.length > 0);
  const minterms = new Set();
  const nVars = vars;

  for (const term of terms) {
    const bits = {};
    let i = 0;
    const t = term.trim();
    while (i < t.length) {
      // Try to match a variable name (may be multi-char)
      let matched = null;
      // Try longest match first
      for (let len = 4; len >= 1; len--) {
        const candidate = t.slice(i, i + len).toUpperCase();
        const idx = upperVarNames.indexOf(candidate);
        if (idx !== -1) {
          matched = { name: upperVarNames[idx], idx };
          break;
        }
      }
      if (matched !== null) {
        const complemented = (i + matched.name.length < t.length && t[i + matched.name.length] === "'");
        bits[matched.idx] = complemented ? 0 : 1;
        i += matched.name.length + (complemented ? 1 : 0);
      } else if (t[i] === '(' || t[i] === ')') {
        i++;
      } else {
        throw new Error('syntax:' + t[i]);
      }
    }

    const missing = [];
    for (let v = 0; v < nVars; v++) {
      if (!(v in bits)) missing.push(v);
    }
    const numMissing = missing.length;

    for (let mask = 0; mask < (1 << numMissing); mask++) {
      const fullBits = { ...bits };
      for (let m = 0; m < numMissing; m++) {
        fullBits[missing[m]] = (mask >> (numMissing - 1 - m)) & 1;
      }
      let minterm = 0;
      for (let v = 0; v < nVars; v++) {
        minterm = (minterm << 1) | (fullBits[v] ?? 0);
      }
      minterms.add(minterm);
    }
  }

  return [...minterms].sort((a, b) => a - b);
}

// ─────────────────────────────────────────────
// EXPRESSION PARSER — POS
// Parses (A+B')(A'+C) style expressions
// Returns list of maxterms (indices where expression = 0)
// ─────────────────────────────────────────────
function parseExpressionPOS(expr, vars) {
  const varNames = customVarNames.slice(0, vars);
  const upperVarNames = varNames.map(v => v.toUpperCase());
  const nVars = vars;
  const total = 1 << nVars;

  // Normalize
  expr = expr.replace(/\s/g, '').toUpperCase();

  // Extract sum terms between parentheses: (...)(...) 
  // Also support dot · as AND between factors
  // Replace )(, )·( with a separator
  const cleaned = expr.replace(/\)\s*·?\s*\(/g, ')|(');

  // Extract individual factors
  let factors = [];

  // Try parenthesized form first
  const parenMatch = cleaned.match(/\(([^)]+)\)/g);
  if (parenMatch && parenMatch.length > 0) {
    factors = parenMatch.map(f => f.slice(1, -1)); // strip parens
  } else {
    // No parentheses — treat whole expr as single sum term
    factors = [expr];
  }

  if (factors.length === 0) throw new Error('no_factors');

  // For each minterm index, evaluate all factors.
  // The POS expression is 0 when ANY factor equals 0.
  // A sum factor (A+B'+C) equals 0 only when all literals are 0.
  //   - uncomplemented literal A is 0 when A=0
  //   - complemented literal A' is 0 when A=1
  // So the factor = 0 when: for each literal, if uncomplemented → bit=0, if complemented → bit=1

  const maxterms = new Set();

  for (let m = 0; m < total; m++) {
    let exprVal = true; // assume 1 (POS is product → all must be 1)
    for (const factor of factors) {
      // factor is like "A+B'+C"
      // evaluate: factor = 0 if ALL literals are 0
      let factorVal = false; // OR of all literals
      let fi = 0;
      while (fi < factor.length) {
        let matched = null;
        for (let len = 4; len >= 1; len--) {
          const candidate = factor.slice(fi, fi + len).toUpperCase();
          const vIdx = upperVarNames.indexOf(candidate);
          if (vIdx !== -1) {
            matched = { idx: vIdx, name: candidate };
            break;
          }
        }
        if (matched !== null) {
          fi += matched.name.length;
          const complemented = fi < factor.length && factor[fi] === "'";
          if (complemented) fi++;
          const bit = (m >> (nVars - 1 - matched.idx)) & 1;
          const litVal = complemented ? (bit === 0 ? 1 : 0) : bit;
          if (litVal === 1) factorVal = true;
        } else if (factor[fi] === '+') {
          fi++;
        } else {
          fi++;
        }
      }
      if (!factorVal) { exprVal = false; break; }
    }
    if (!exprVal) maxterms.add(m);
  }

  return [...maxterms].sort((a, b) => a - b);
}

// ─────────────────────────────────────────────
// VARIABLE DETECTION
// ─────────────────────────────────────────────
function detectVarCountFromExpr(expr) {
  // Look for which of the custom variables appear
  const upper = expr.toUpperCase().replace(/\s/g, '');
  const upperVarNames = customVarNames.map(v => v.toUpperCase());
  const found = new Set();
  for (let len = 4; len >= 1; len--) {
    for (let i = 0; i <= upper.length - len; i++) {
      const candidate = upper.slice(i, i + len);
      const idx = upperVarNames.indexOf(candidate);
      if (idx !== -1) found.add(idx);
    }
  }
  if (found.size === 0) return 0;
  const maxIdx = Math.max(...found);
  return maxIdx + 1; // e.g. if found indices 0,1,2 → 3 vars
}

// ─────────────────────────────────────────────
// K-MAP GROUPING (shared for SOP and POS)
// ─────────────────────────────────────────────
function findAllGroups(targetCells, vars) {
  const total = 1 << vars;
  const cells = new Array(total).fill(0);
  for (const m of targetCells) cells[m] = 1;

  const { layout } = buildKmapLayout(vars);
  const numRows = layout.length;
  const numCols = layout[0].length;

  const groups = [];

  for (let groupSize = total; groupSize >= 1; groupSize >>= 1) {
    for (let rowSpan = 1; rowSpan <= numRows; rowSpan <<= 1) {
      if (groupSize % rowSpan !== 0) continue;
      const colSpan = groupSize / rowSpan;
      if (colSpan > numCols || (colSpan & (colSpan - 1)) !== 0) continue;
      if ((rowSpan & (rowSpan - 1)) !== 0) continue;

      for (let sr = 0; sr < numRows; sr++) {
        for (let sc = 0; sc < numCols; sc++) {
          const groupCells = [];
          let valid = true;
          for (let dr = 0; dr < rowSpan; dr++) {
            for (let dc = 0; dc < colSpan; dc++) {
              const r = (sr + dr) % numRows;
              const c = (sc + dc) % numCols;
              const minterm = layout[r][c];
              if (cells[minterm] !== 1) { valid = false; break; }
              groupCells.push(minterm);
            }
            if (!valid) break;
          }
          if (valid && groupCells.length === groupSize) {
            const key = [...new Set(groupCells)].sort((a,b)=>a-b).join(',');
            if (!groups.some(g => g.key === key)) {
              groups.push({ cells: [...new Set(groupCells)].sort((a,b)=>a-b), key, size: groupSize });
            }
          }
        }
      }
    }
  }

  return groups;
}

function selectMinCover(allGroups, targetCells) {
  if (targetCells.length === 0) return [];
  const cellSet = new Set(targetCells);
  const covered = new Set();
  const selected = [];

  const sorted = [...allGroups].sort((a, b) => b.size - a.size);

  for (const m of cellSet) {
    const covering = sorted.filter(g => g.cells.includes(m));
    if (covering.length === 1) {
      const g = covering[0];
      if (!selected.includes(g)) {
        selected.push(g);
        for (const c of g.cells) covered.add(c);
      }
    }
  }

  let remaining = [...cellSet].filter(m => !covered.has(m));
  while (remaining.length > 0) {
    let best = null, bestCount = 0;
    for (const g of sorted) {
      if (selected.includes(g)) continue;
      const count = g.cells.filter(c => remaining.includes(c)).length;
      if (count > bestCount || (count === bestCount && best && g.size > best.size)) {
        best = g;
        bestCount = count;
      }
    }
    if (!best) break;
    selected.push(best);
    for (const c of best.cells) covered.add(c);
    remaining = remaining.filter(m => !covered.has(m));
  }

  return selected;
}

// ─────────────────────────────────────────────
// TERM EXTRACTION — SOP
// ─────────────────────────────────────────────
function extractTermSOP(group, vars) {
  const varNames = customVarNames.slice(0, vars);
  const n = vars;
  let term = '';
  const explanations = [];

  for (let v = 0; v < n; v++) {
    const bit = n - 1 - v;
    const values = group.cells.map(m => (m >> bit) & 1);
    const allOne = values.every(x => x === 1);
    const allZero = values.every(x => x === 0);
    if (allOne) {
      term += varNames[v];
      explanations.push(`${varNames[v]}=1 (constant)`);
    } else if (allZero) {
      term += varNames[v] + "'";
      explanations.push(`${varNames[v]}=0 → ${varNames[v]}'`);
    } else {
      explanations.push(`${varNames[v]} varies → eliminated`);
    }
  }

  if (term === '') term = '1';
  return { term, explanation: explanations.join(', ') };
}

// ─────────────────────────────────────────────
// TERM EXTRACTION — POS (groups of 0s)
// In POS, group of 0s yields a SUM factor.
// Variable constant at 0 in group → appears uncomplemented (A)
// Variable constant at 1 in group → appears complemented (A')
// ─────────────────────────────────────────────
function extractTermPOS(group, vars) {
  const varNames = customVarNames.slice(0, vars);
  const n = vars;
  let literals = [];
  const explanations = [];

  for (let v = 0; v < n; v++) {
    const bit = n - 1 - v;
    const values = group.cells.map(m => (m >> bit) & 1);
    const allOne = values.every(x => x === 1);
    const allZero = values.every(x => x === 0);
    if (allZero) {
      // Cell values are 0 → in POS sum factor, A appears uncomplemented
      literals.push(varNames[v]);
      explanations.push(`${varNames[v]}=0 → ${varNames[v]} in sum`);
    } else if (allOne) {
      // Cell values are 1 → appears complemented in sum factor
      literals.push(varNames[v] + "'");
      explanations.push(`${varNames[v]}=1 → ${varNames[v]}' in sum`);
    } else {
      explanations.push(`${varNames[v]} varies → eliminated`);
    }
  }

  const term = literals.join('+') || '0';
  return { term, explanation: explanations.join(', ') };
}

// ─────────────────────────────────────────────
// K-MAP TABLE RENDERER
// ─────────────────────────────────────────────
function renderKmap(vars, cells, highlightCells, groups, activeGroupIdx) {
  const { layout, rowGray, colGray, rowVars, colVars } = buildKmapLayout(vars);
  const numRows = layout.length;
  const numCols = layout[0].length;
  const isPOS = currentMode === 'pos';

  let html = '<div class="kmap-table-wrapper"><table class="kmap-table">';

  html += '<thead><tr>';
  html += `<th class="corner-th">
    <span class="row-var-label">${rowVars.join('')}</span>
    <span class="col-var-label">${colVars.join('')}</span>
  </th>`;

  for (const cg of colGray) {
    const label = cg.toString(2).padStart(colVars.length, '0');
    html += `<th>${label}</th>`;
  }
  html += '</tr></thead>';

  html += '<tbody>';
  for (let r = 0; r < numRows; r++) {
    html += '<tr>';
    const rowLabel = rowGray[r].toString(2).padStart(rowVars.length, '0');
    html += `<th>${rowLabel}</th>`;

    for (let c = 0; c < numCols; c++) {
      const minterm = layout[r][c];
      const val = cells[minterm];
      let cellClass = `cell-${val}`;
      if (highlightCells && highlightCells.includes(minterm)) {
        cellClass += ' cell-highlight';
      }

      let bgStyle = '';
      if (groups && groups.length > 0) {
        const memberOf = [];
        for (let gi = 0; gi < groups.length; gi++) {
          if (activeGroupIdx !== undefined && gi > activeGroupIdx) continue;
          if (groups[gi].cells.includes(minterm)) memberOf.push(gi);
        }
        if (memberOf.length > 0) {
          const gi = memberOf[memberOf.length - 1];
          const color = GROUP_COLORS[gi % GROUP_COLORS.length];
          bgStyle = `background:${color.bg};`;
        }
      }

      const cellLabel = isPOS ? `M${minterm}` : `m${minterm}`;
      html += `<td class="${cellClass}" data-minterm="${minterm}" style="${bgStyle}">
        <span class="cell-minterm">${minterm}</span>
        ${val === 'x' ? 'x' : val}
      </td>`;
    }
    html += '</tr>';
  }
  html += '</tbody></table>';

  if (groups && groups.length > 0) {
    html += '<div id="group-overlays">';
    groups.forEach((g, gi) => {
      if (activeGroupIdx !== undefined && gi > activeGroupIdx) return;
      const color = GROUP_COLORS[gi % GROUP_COLORS.length];
      html += `<div class="group-overlay visible" id="overlay-${gi}" 
        data-cells="${g.cells.join(',')}" 
        style="border-color:${color.border};box-shadow:inset 0 0 0 2px ${color.border}20;">
      </div>`;
    });
    html += '</div>';
  }

  html += '</div>';
  return html;
}

function positionOverlays(vars, groups, activeGroupIdx) {
  const { layout } = buildKmapLayout(vars);
  const numRows = layout.length;
  const numCols = layout[0].length;

  setTimeout(() => {
    const table = document.querySelector('.kmap-table');
    if (!table) return;
    const wrapper = document.querySelector('.kmap-table-wrapper');
    if (!wrapper) return;

    const cellEls = table.querySelectorAll('td[data-minterm]');
    if (!cellEls.length) return;

    groups.forEach((g, gi) => {
      if (activeGroupIdx !== undefined && gi > activeGroupIdx) return;
      const overlay = document.getElementById(`overlay-${gi}`);
      if (!overlay) return;

      const groupCellEls = [];
      g.cells.forEach(m => {
        const el = table.querySelector(`td[data-minterm="${m}"]`);
        if (el) groupCellEls.push(el);
      });
      if (!groupCellEls.length) return;

      let minLeft = Infinity, minTop = Infinity, maxRight = -Infinity, maxBottom = -Infinity;
      groupCellEls.forEach(el => {
        const r = el.getBoundingClientRect();
        const wR = wrapper.getBoundingClientRect();
        const left = r.left - wR.left;
        const top = r.top - wR.top;
        minLeft = Math.min(minLeft, left);
        minTop = Math.min(minTop, top);
        maxRight = Math.max(maxRight, left + r.width);
        maxBottom = Math.max(maxBottom, top + r.height);
      });

      overlay.style.position = 'absolute';
      overlay.style.left = (minLeft + 2) + 'px';
      overlay.style.top = (minTop + 2) + 'px';
      overlay.style.width = (maxRight - minLeft - 4) + 'px';
      overlay.style.height = (maxBottom - minTop - 4) + 'px';
    });
  }, 50);
}

// ─────────────────────────────────────────────
// RULES PANEL
// ─────────────────────────────────────────────
function renderRules() {
  const S = STRINGS[lang];
  const rules = currentMode === 'pos' ? S.rulesPOS : S.rulesSOP;
  const list = document.getElementById('rules-list');
  list.innerHTML = rules.map((r, i) =>
    `<li id="rule-${i}"><span class="rule-num">${i+1}.</span><span>${r}</span></li>`
  ).join('');
  // Update heading
  const heading = document.getElementById('rules-heading');
  if (heading) heading.textContent = currentMode === 'pos' ? S.rulesHeadingPOS : S.rulesHeading;
}

function highlightRule(idx) {
  document.querySelectorAll('#rules-list li').forEach(li => li.classList.remove('rule-active'));
  const rule = document.getElementById(`rule-${idx}`);
  if (rule) {
    rule.classList.add('rule-active');
    rule.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

// ─────────────────────────────────────────────
// STEP DEFINITIONS
// ─────────────────────────────────────────────
function buildSteps(state) {
  const S = STRINGS[lang];
  const { expr, targetCells, vars, varNames, cells, groups, simplified, mode } = state;
  const isPOS = mode === 'pos';
  const descs = isPOS ? S.stepDescsPOS : S.stepDescsSOP;
  const titles = isPOS ? S.stepTitlesPOS : S.stepTitlesSOP;

  const steps = [];

  // Step 0: Parse
  steps.push({
    title: titles[0],
    content: descs.parse(expr, targetCells, varNames),
    ruleIdx: null,
    kmapHighlight: targetCells,
    activeGroupIdx: -1
  });

  // Step 1: Plot
  steps.push({
    title: titles[1],
    content: descs.plot(targetCells, 1 << vars),
    ruleIdx: null,
    kmapHighlight: targetCells,
    activeGroupIdx: -1
  });

  // Steps 2…n: Groups
  groups.forEach((g, gi) => {
    const ruleIdx = g.cells.length === 1 ? 4 : (gi === 0 ? 3 : 5);
    const isWrap = detectWrapAround(g, vars);
    steps.push({
      title: titles[2],
      content: descs.group(groups.slice(0, gi + 1)),
      ruleIdx: isWrap ? 6 : ruleIdx,
      kmapHighlight: targetCells,
      activeGroupIdx: gi
    });
  });

  // Extraction step
  steps.push({
    title: titles[3],
    content: descs.extract(groups),
    ruleIdx: 7,
    kmapHighlight: targetCells,
    activeGroupIdx: groups.length - 1
  });

  // Final
  steps.push({
    title: titles[4],
    content: descs.final(simplified, expr),
    ruleIdx: null,
    kmapHighlight: targetCells,
    activeGroupIdx: groups.length - 1
  });

  return steps;
}

function detectWrapAround(group, vars) {
  const { layout } = buildKmapLayout(vars);
  const numRows = layout.length;
  const numCols = layout[0].length;
  const cellPos = {};
  for (let r = 0; r < numRows; r++)
    for (let c = 0; c < numCols; c++)
      cellPos[layout[r][c]] = { r, c };
  const positions = group.cells.map(m => cellPos[m]);
  const rows = positions.map(p => p.r);
  const cols = positions.map(p => p.c);
  const hasTopBottom = Math.min(...rows) === 0 && Math.max(...rows) === numRows - 1;
  const hasLeftRight = Math.min(...cols) === 0 && Math.max(...cols) === numCols - 1;
  return hasTopBottom || hasLeftRight;
}

// ─────────────────────────────────────────────
// RENDER STEPS UI
// ─────────────────────────────────────────────
function renderStepsUI(steps) {
  const container = document.getElementById('steps-container');
  container.innerHTML = steps.map((s, i) =>
    `<div class="step-block ${i === 0 ? 'active' : ''}" id="step-block-${i}">
      <div class="step-header">
        <div class="step-badge">${i + 1}</div>
        <div class="step-title">${s.title}</div>
      </div>
      <div class="step-body">${s.content}</div>
    </div>`
  ).join('');

  const dots = document.getElementById('step-dots');
  dots.innerHTML = steps.map((_, i) =>
    `<div class="dot ${i === 0 ? 'active' : ''}" id="dot-${i}"></div>`
  ).join('');

  updateStepCounter(0, steps.length);
}

function updateStepCounter(cur, tot) {
  document.getElementById('step-counter').textContent = STRINGS[lang].stepOf(cur + 1, tot);
}

// ─────────────────────────────────────────────
// STEP NAVIGATION
// ─────────────────────────────────────────────
function showStep(idx) {
  const steps = solverState.steps;
  if (idx < 0 || idx >= steps.length) return;

  document.querySelectorAll('.step-block').forEach((el, i) => {
    el.classList.toggle('active', i === idx);
  });
  document.querySelectorAll('.dot').forEach((el, i) => {
    el.classList.toggle('active', i === idx);
  });

  currentStep = idx;
  updateStepCounter(idx, steps.length);

  document.getElementById('btn-prev').disabled = idx === 0;
  const btnNext = document.getElementById('btn-next');
  if (idx === steps.length - 1) {
    btnNext.disabled = true;
    document.getElementById('answer-card').style.display = 'block';
    const isPOS = solverState.mode === 'pos';
    const answerHtml = isPOS
      ? `<div class="answer-expr">${renderNotation(solverState.simplified)}</div>
         <div class="answer-meta">${solverState.groups.length} factor(s) → ${solverState.simplified}</div>`
      : `<div class="answer-expr">${renderNotation(solverState.simplified)}</div>
         <div class="answer-meta">${solverState.groups.length} group(s) → ${solverState.simplified}</div>`;
    document.getElementById('answer-display').innerHTML = answerHtml;
  } else {
    btnNext.disabled = false;
    document.getElementById('answer-card').style.display = 'none';
  }

  const step = steps[idx];
  const { vars, cells, groups } = solverState;
  const container = document.getElementById('kmap-container');
  container.innerHTML = renderKmap(vars, cells, step.kmapHighlight, groups, step.activeGroupIdx);
  positionOverlays(vars, groups, step.activeGroupIdx);

  if (step.ruleIdx !== null) {
    highlightRule(step.ruleIdx);
  } else {
    document.querySelectorAll('#rules-list li').forEach(li => li.classList.remove('rule-active'));
  }

  renderGroupLegend(groups, step.activeGroupIdx);
}

function nextStep() {
  if (currentStep < solverState.steps.length - 1) showStep(currentStep + 1);
}

function prevStep() {
  if (currentStep > 0) showStep(currentStep - 1);
}

function renderGroupLegend(groups, activeIdx) {
  const legend = document.getElementById('group-legend');
  if (!groups || groups.length === 0) { legend.innerHTML = ''; return; }
  const isPOS = solverState && solverState.mode === 'pos';
  legend.innerHTML = groups.map((g, gi) => {
    const color = GROUP_COLORS[gi % GROUP_COLORS.length];
    const visible = activeIdx === undefined || gi <= activeIdx;
    const label = isPOS ? `(${renderNotation(g.term)})` : renderNotation(g.term);
    return `<div class="legend-item ${visible ? 'visible' : ''}" style="border-color:${color.border};color:${color.border}">
      <div class="legend-dot" style="background:${color.border}"></div>
      <span>G${gi+1}: ${label}</span>
    </div>`;
  }).join('');
}

// ─────────────────────────────────────────────
// MAIN SOLVE FUNCTION
// ─────────────────────────────────────────────
function solve() {
  const S = STRINGS[lang];
  const expr = document.getElementById('expr-input').value.trim();
  const errEl = document.getElementById('input-error');
  errEl.style.display = 'none';

  if (!expr) {
    showError(S.errNoExpr);
    return;
  }

  // Detect variable count
  const detectedVars = detectVarCountFromExpr(expr);
  if (detectedVars === 0) {
    showError(S.errParse);
    return;
  }
  if (detectedVars > varCount) {
    setVarCount(Math.min(detectedVars, 4), false);
  }

  const total = 1 << varCount;
  let targetCells; // minterms for SOP, maxterms for POS

  try {
    if (currentMode === 'sop') {
      targetCells = parseExpressionSOP(expr, varCount);
    } else {
      targetCells = parseExpressionPOS(expr, varCount);
    }
  } catch (e) {
    showError(currentMode === 'pos' ? S.errParsePOS : S.errParse);
    return;
  }

  const cells = new Array(total).fill(currentMode === 'pos' ? 1 : 0);
  for (const m of targetCells) {
    if (m < total) cells[m] = currentMode === 'pos' ? 0 : 1;
  }

  if (targetCells.length === 0) {
    showError(currentMode === 'pos' ? S.noZeros : S.noOnes);
    return;
  }

  if (targetCells.length === total) {
    showError(currentMode === 'pos' ? S.allZeros : S.allOnes);
    return;
  }

  const allGroups = findAllGroups(targetCells, varCount);
  const selectedGroups = selectMinCover(allGroups, targetCells);

  const varNames = customVarNames.slice(0, varCount);
  selectedGroups.forEach(g => {
    const result = currentMode === 'pos'
      ? extractTermPOS(g, varCount)
      : extractTermSOP(g, varCount);
    g.term = result.term;
    g.explanation = result.explanation;
  });

  let simplified;
  if (currentMode === 'pos') {
    // POS: product of sum terms → (A+B')(A'+C)
    simplified = selectedGroups.map(g => `(${g.term})`).join('') || '0';
  } else {
    simplified = selectedGroups.map(g => g.term).join(' + ') || '0';
  }

  solverState = {
    expr,
    targetCells,
    vars: varCount,
    varNames,
    cells,
    groups: selectedGroups,
    simplified,
    mode: currentMode
  };
  solverState.steps = buildSteps(solverState);

  document.getElementById('kmap-card').style.display = 'block';
  document.getElementById('steps-card').style.display = 'block';
  document.getElementById('answer-card').style.display = 'none';
  document.getElementById('kmap-mode-badge').textContent = currentMode.toUpperCase();

  currentStep = 0;
  renderStepsUI(solverState.steps);
  showStep(0);

  document.getElementById('kmap-card').scrollIntoView({ behavior: 'smooth' });
}

// ─────────────────────────────────────────────
// UI HELPERS
// ─────────────────────────────────────────────
function showError(msg) {
  const errEl = document.getElementById('input-error');
  errEl.textContent = msg;
  errEl.style.display = 'block';
}

function resetAll() {
  document.getElementById('expr-input').value = '';
  document.getElementById('input-error').style.display = 'none';
  document.getElementById('kmap-card').style.display = 'none';
  document.getElementById('steps-card').style.display = 'none';
  document.getElementById('answer-card').style.display = 'none';
  document.getElementById('kmap-container').innerHTML = '';
  document.getElementById('steps-container').innerHTML = '';
  document.getElementById('answer-display').innerHTML = '';
  document.getElementById('group-legend').innerHTML = '';
  document.getElementById('step-dots').innerHTML = '';
  document.querySelectorAll('#rules-list li').forEach(li => li.classList.remove('rule-active'));
  solverState = null;
  currentStep = 0;
}

function setVarCount(n, updateUI = true) {
  varCount = n;
  // Pad or trim customVarNames to always have enough
  const defaults = ['A', 'B', 'C', 'D'];
  while (customVarNames.length < n) {
    customVarNames.push(defaults[customVarNames.length] || `V${customVarNames.length}`);
  }
  if (updateUI) {
    document.querySelectorAll('.var-btn').forEach(btn => {
      btn.classList.toggle('active', parseInt(btn.dataset.v) === n);
    });
    buildCustomVarInputs();
    buildVirtualKeyboard();
    buildExamples();
  }
}

function setMode(mode) {
  currentMode = mode;
  document.getElementById('btn-sop').classList.toggle('active', mode === 'sop');
  document.getElementById('btn-pos').classList.toggle('active', mode === 'pos');
  document.body.classList.toggle('mode-pos', mode === 'pos');

  const S = STRINGS[lang];
  document.getElementById('mode-desc').textContent = mode === 'pos' ? S.modeDescPOS : S.modeDescSOP;
  document.getElementById('input-hint').textContent = mode === 'pos' ? S.inputHintPOS : S.inputHintSOP;
  document.getElementById('kmap-mode-badge').textContent = mode.toUpperCase();

  // Update placeholder
  const inp = document.getElementById('expr-input');
  inp.placeholder = mode === 'pos' ? "e.g. (A+B')(A'+C)" : "e.g. A'BC + AB'C + ABC";

  renderRules();
  buildExamples();
  buildVirtualKeyboard();
}

// Build custom variable name input boxes
function buildCustomVarInputs() {
  const container = document.getElementById('custom-var-inputs');
  container.innerHTML = '';
  for (let i = 0; i < varCount; i++) {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'custom-var-input';
    inp.maxLength = 3;
    inp.value = customVarNames[i] || '';
    inp.dataset.idx = i;
    inp.title = `Variable ${i + 1} name`;
    inp.addEventListener('input', (e) => {
      const raw = e.target.value.trim();
      // Only allow alphanumeric
      const clean = raw.replace(/[^A-Za-z0-9]/g, '').slice(0, 3);
      e.target.value = clean;
      if (clean.length > 0) {
        customVarNames[i] = clean;
        buildVirtualKeyboard();
      }
    });
    inp.addEventListener('blur', () => {
      // Reset to last valid value if empty
      if (inp.value.trim() === '') {
        inp.value = customVarNames[i];
      }
    });
    container.appendChild(inp);
  }
}

function buildVirtualKeyboard() {
  const varNames = customVarNames.slice(0, varCount);
  const container = document.getElementById('vk-btns');
  container.innerHTML = '';

  // Variables and their NOT versions
  varNames.forEach(v => {
    const btn = document.createElement('button');
    btn.className = 'vk-btn';
    btn.textContent = v;
    btn.onclick = () => insertAtCursor(v);
    container.appendChild(btn);
  });

  varNames.forEach(v => {
    const btn = document.createElement('button');
    btn.className = 'vk-btn';
    // Show with overline visually in keyboard
    btn.innerHTML = `<span class="not-var">${escHtml(v)}</span>`;
    btn.onclick = () => insertAtCursor(v + "'");
    btn.title = `NOT ${v} (inserts ${v}')`;
    container.appendChild(btn);
  });

  // Operators
  const ops = currentMode === 'pos' ? ['+', "'", '(', ')', '·'] : ['+', "'"];
  ops.forEach(t => {
    const btn = document.createElement('button');
    btn.className = 'vk-btn vk-op';
    btn.textContent = t;
    btn.onclick = () => insertAtCursor(t);
    container.appendChild(btn);
  });
}

function insertAtCursor(text) {
  const inp = document.getElementById('expr-input');
  const start = inp.selectionStart;
  const end = inp.selectionEnd;
  const val = inp.value;
  inp.value = val.slice(0, start) + text + val.slice(end);
  inp.setSelectionRange(start + text.length, start + text.length);
  inp.focus();
}

function buildExamples() {
  const S = STRINGS[lang];
  const examples = currentMode === 'pos' ? S.examplesPOS : S.examplesSOP;
  const container = document.getElementById('examples-list');
  container.innerHTML = '';
  const relevant = examples.filter(e => e.vars === varCount);
  relevant.forEach(e => {
    const btn = document.createElement('button');
    btn.className = 'ex-btn';
    btn.textContent = e.label;
    btn.onclick = () => {
      setVarCount(e.vars);
      document.getElementById('expr-input').value = e.expr;
    };
    container.appendChild(btn);
  });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─────────────────────────────────────────────
// LANGUAGE SWITCH
// ─────────────────────────────────────────────
function setLang(l) {
  lang = l;
  const S = STRINGS[lang];
  document.body.classList.toggle('lang-si', l === 'si');
  document.getElementById('btn-en').classList.toggle('active', l === 'en');
  document.getElementById('btn-si').classList.toggle('active', l === 'si');
  document.documentElement.lang = l === 'si' ? 'si' : 'en';

  document.getElementById('app-title').textContent = S.appTitle;
  document.getElementById('app-subtitle').textContent = S.appSubtitle;
  document.getElementById('input-heading').textContent = S.inputHeading;
  document.getElementById('input-hint').textContent = currentMode === 'pos' ? S.inputHintPOS : S.inputHintSOP;
  document.getElementById('label-vars').textContent = S.labelVars;
  document.getElementById('custom-vars-label').textContent = S.customVarsLabel;
  document.getElementById('vk-label').textContent = S.vkLabel;
  document.getElementById('btn-solve-text').textContent = S.btnSolve;
  document.getElementById('btn-reset-text').textContent = S.btnReset;
  document.getElementById('ex-label').textContent = S.exLabel;
  document.getElementById('kmap-heading').textContent = S.kmapHeading;
  document.getElementById('steps-heading').textContent = S.stepsHeading;
  document.getElementById('answer-heading').textContent = S.answerHeading;
  document.getElementById('prev-text').textContent = S.prevText;
  document.getElementById('next-text').textContent = S.nextText;
  document.getElementById('footer-text').textContent = S.footerText;
  document.getElementById('mode-label').textContent = S.modeLabel;
  document.getElementById('mode-desc').textContent = currentMode === 'pos' ? S.modeDescPOS : S.modeDescSOP;

  renderRules();
  buildVirtualKeyboard();
  buildExamples();

  if (solverState) {
    solverState.steps = buildSteps(solverState);
    renderStepsUI(solverState.steps);
    showStep(Math.min(currentStep, solverState.steps.length - 1));
  }
}

// ─────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  customVarNames = ['A', 'B', 'C', 'D'];
  setLang('en');
  setVarCount(3);
  setMode('sop');

  document.getElementById('expr-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') solve();
  });
});
