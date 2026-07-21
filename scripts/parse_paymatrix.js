#!/usr/bin/env node
// scripts/parse_paymatrix.js
// Downloads the paymatrix PDF (if not present) and attempts to parse the pay matrix into structured JSON.
// This is a best-effort parser and will likely need manual verification and cleanup due to PDF table formatting.

const fs = require('fs');
const path = require('path');
const fetch = global.fetch || require('node-fetch');
const pdf = require('pdf-parse');

const src = require('../config/paymatrix_source.json');
const OUT_PDF = path.join(__dirname, '..', 'data', 'FD21SRP2024ENG.pdf');
const OUT_JSON = path.join(__dirname, '..', 'config', 'paymatrix_full.json');

async function downloadIfMissing() {
  if (fs.existsSync(OUT_PDF)) {
    console.log('PDF already exists at', OUT_PDF);
    return;
  }
  console.log('Downloading paymatrix PDF from', src.url);
  const res = await fetch(src.url);
  if (!res.ok) throw new Error('Failed to download PDF: ' + res.statusText);
  const buffer = await res.arrayBuffer();
  fs.mkdirSync(path.dirname(OUT_PDF), { recursive: true });
  fs.writeFileSync(OUT_PDF, Buffer.from(buffer));
  console.log('Saved PDF to', OUT_PDF);
}

function guessTableLines(text) {
  // Heuristic: return lines that contain multiple numbers formatted with commas and are likely rows of the pay matrix
  const lines = text.split(/\n/).map(l => l.trim()).filter(Boolean);
  const candidateLines = lines.filter(l => /\d{1,2}[,\d{3}]*|\d+/.test(l) && /\d/.test(l));
  return candidateLines.slice(0, 500); // limit to avoid huge output
}

function parseMatrixFromText(text) {
  // Very rough approach:
  // - Find the section that mentions "PAY MATRIX" or "Pay Matrix" and then collect following lines with numbers
  // - Try to split lines by multiple spaces to get columns
  const markerIdx = text.search(/PAY\s+MATRIX|Pay\s+Matrix|PAY MATRIX/);
  const lines = text.split(/\n/).map(l => l.replace(/\u00A0/g,' ').trim());
  let start = 0;
  if (markerIdx >= 0) {
    // find line index containing the marker
    start = lines.findIndex(l => /PAY\s+MATRIX|Pay\s+Matrix|PAY MATRIX/.test(l));
  }

  // Collect candidate lines after start
  const collected = [];
  for (let i = start; i < Math.min(lines.length, start + 1000); i++) {
    const l = lines[i];
    // Accept lines that look like a row: contain multiple numbers or a 'Level' word
    if (/Level\s*\d+|LEVEL\s*\d+/i.test(l) || (l.match(/\d+[,\d]*/g) || []).length >= 2) {
      collected.push(l);
    }
    // stop when we hit a new major header
    if (/ANNEXURE|SCHEDULE|By Order|By Order of the Governor/i.test(l)) break;
  }

  // Now attempt to group into levels. This is heuristic: lines containing 'Level' indicate a new level
  const levels = {};
  let currentLevel = null;
  collected.forEach(line => {
    const lvlMatch = line.match(/Level\s*(\d+)/i);
    if (lvlMatch) {
      currentLevel = 'Level ' + lvlMatch[1];
      if (!levels[currentLevel]) levels[currentLevel] = [];
      // try to extract numbers after the level
      const nums = (line.match(/\d+[,\d]*/g) || []).map(n => Number(n.replace(/,/g,'')).toString());
      if (nums.length) levels[currentLevel].push(nums);
      return;
    }
    // else, if line contains multiple numeric columns, push as a row
    const nums = (line.match(/\d+[,\d]*/g) || []).map(n => Number(n.replace(/,/g,'')));
    if (!nums.length) return;
    if (!currentLevel) currentLevel = 'Unassigned';
    if (!levels[currentLevel]) levels[currentLevel] = [];
    levels[currentLevel].push(nums);
  });

  return levels;
}

(async function main(){
  try {
    await downloadIfMissing();
    const data = fs.readFileSync(OUT_PDF);
    console.log('Parsing PDF (this may take a moment)...');
    const parsed = await pdf(data);
    const text = parsed.text || '';

    // naive extraction
    const levels = parseMatrixFromText(text);

    // Save raw extracted structure for manual review
    fs.writeFileSync(OUT_JSON, JSON.stringify({ source: src.url, extractedAt: new Date().toISOString(), levels }, null, 2));
    console.log('Wrote extracted paymatrix to', OUT_JSON);
    console.log('NOTE: This is a best-effort parse. Please review and clean up config/paymatrix_full.json before using in production.');
  } catch (e) {
    console.error('Error parsing paymatrix:', e);
    process.exit(1);
  }
})();
