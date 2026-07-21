const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const sqlite3 = require('sqlite3').verbose();
const taxRules = require('./config/tax_rules');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Ensure data folder exists
if (!fs.existsSync(path.join(__dirname, 'data'))) {
  fs.mkdirSync(path.join(__dirname, 'data'));
}

// open DB
const db = new sqlite3.Database('./data/payslips.db', (err) => {
  if (err) console.error(err);
});

// Load paymatrix sample
const paymatrix = require('./config/paymatrix.json');

// API: list paymatrix entries
app.get('/api/paymatrix', (req, res) => {
  res.json(paymatrix);
});

// API: calculate salary and store payslip
app.post('/api/calculate', (req, res) => {
  try {
    const payload = req.body;
    // Expected fields: employeeName, designationKey (optional), basic, daPercent, hraPercent, allowances {special, ta, other}, deductions {pfPercent, profTax, other}
    const basic = Number(payload.basic) || 0;
    const daPercent = Number(payload.daPercent) || 0;
    const hraPercent = Number(payload.hraPercent) || 0;
    const special = Number(payload.allowances?.special) || 0;
    const ta = Number(payload.allowances?.ta) || 0;
    const otherAllow = Number(payload.allowances?.other) || 0;
    const pfPercent = Number(payload.deductions?.pfPercent) || 0;
    const otherDed = Number(payload.deductions?.other) || 0;

    const da = basic * daPercent / 100;
    const hra = basic * hraPercent / 100;
    const gross = basic + da + hra + special + ta + otherAllow;

    const pf = basic * pfPercent / 100;
    // professional tax computed by rule module (based on gross)
    const profTax = taxRules.computeProfessionalTax(gross);

    const totalDeductions = pf + profTax + otherDed;

    // TDS (monthly) computed by taxRules: it annualizes gross and returns monthly TDS
    // Default regime set to 'new'
    const tdsMonthly = taxRules.computeMonthlyTds(gross, { regime: 'new', standardDeduction: 75000 });

    const totalDeductionsWithTds = totalDeductions + tdsMonthly;
    const netPay = gross - totalDeductionsWithTds;

    const result = {
      basic, da, hra, special, ta, otherAllow, gross,
      pf, profTax, otherDed, tdsMonthly, totalDeductions: totalDeductionsWithTds, netPay
    };

    // save to DB
    const stmt = db.prepare(`INSERT INTO payslips (employee_name, designation, basic, gross, total_deductions, net_pay, data_json) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    stmt.run(payload.employeeName || '', payload.designationKey || '', basic, gross, totalDeductionsWithTds, netPay, JSON.stringify(result), function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'DB insert failed' });
      }
      const recordId = this.lastID;
      res.json({ id: recordId, result });
    });
    stmt.finalize();
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Calculation error' });
  }
});

// API: get payslip record
app.get('/api/payslip/:id', (req, res) => {
  const id = Number(req.params.id);
  db.get(`SELECT * FROM payslips WHERE id = ?`, [id], (err, row) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    if (!row) return res.status(404).json({ error: 'Not found' });
    row.data = JSON.parse(row.data_json);
    res.json(row);
  });
});

// API: generate PDF payslip for id
app.get('/api/payslip/:id/pdf', (req, res) => {
  const id = Number(req.params.id);
  db.get(`SELECT * FROM payslips WHERE id = ?`, [id], (err, row) => {
    if (err) return res.status(500).send('DB error');
    if (!row) return res.status(404).send('Not found');

    const data = JSON.parse(row.data_json);
    // generate PDF using pdfkit
    const doc = new PDFDocument({ margin: 40 });
    res.setHeader('Content-disposition', `attachment; filename=payslip-${id}.pdf`);
    res.setHeader('Content-type', 'application/pdf');
    doc.pipe(res);

    // Minimal, no-branding header
    doc.fontSize(14).text('Payslip', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Employee: ${row.employee_name}`);
    doc.text(`Designation: ${row.designation}`);
    doc.text(`Date: ${new Date(row.created_at).toLocaleString()}`);
    doc.moveDown();

    function r(label, val) {
      doc.font('Helvetica-Bold').text(label, { continued: true }).font('Helvetica').text(` : ₹ ${Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
    }

    r('Basic Pay', data.basic); r('DA', data.da); r('HRA', data.hra);
    r('Special Allowance', data.special); r('TA', data.ta); r('Other Allowances', data.otherAllow);
    doc.moveDown();
    r('Gross Pay', data.gross);
    doc.moveDown();
    r('PF (deduction)', data.pf); r('Professional Tax', data.profTax); r('Other Deductions', data.otherDed); r('TDS (Monthly)', data.tdsMonthly);
    doc.moveDown();
    r('Total Deductions', data.totalDeductions); r('Net Pay', data.netPay);

    doc.end();
  });
});

// API: list payslips (simple)
app.get('/api/payslips', (req, res) => {
  db.all(`SELECT id, employee_name, designation, gross, net_pay, created_at FROM payslips ORDER BY id DESC LIMIT 200`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json(rows);
  });
});

// fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
