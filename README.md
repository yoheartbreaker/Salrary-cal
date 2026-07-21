# Project: Karnataka Govt Salary Calculator (prototype)

Overview
- Simple Node.js + Express backend + SQLite + static frontend.
- Prototype calculates basic pay, allowances (DA/HRA/etc.), PF, Karnataka professional tax (sample 2026 rule), and configurable monthly TDS.
- Generates downloadable payslip PDF and stores records in SQLite.

Prerequisites
- Node.js 18+ and npm
- (Optional) Docker if you prefer containerized run

Run locally
1. Save the project files into a directory named `project/`.
2. Open a terminal in that folder.
3. npm install
4. npm run init-db     # creates SQLite DB and table
5. npm start
6. Open http://localhost:3000 in your browser.

Project structure
- server.js                -- Express server and API endpoints
- package.json
- init_db.js               -- Initialize SQLite DB
- config/paymatrix.json    -- Sample pay-matrix entries (extend/replace with official data)
- config/tax_rules.js      -- Professional tax & TDS calculation logic (configurable)
- templates/               -- EJS template for payslip (used by PDF generator)
- public/                  -- Static frontend (index.html, styles.css, app.js)
- data/payslips.db         -- (created after init-db) SQLite DB

Notes on accuracy and data
- I fetched official Karnataka finance circular references and professional-tax notifications during setup. The authoritative pay-matrix and finance orders should be downloaded from the Karnataka Finance Department:
  - https://finance.karnataka.gov.in/
  - Professional Tax notifications: https://ctax.karnataka.gov.in (Profession/Notifications)
- The TDS/income-tax module is configurable (update slabs in config/tax_rules.js). I intentionally left slabs configurable because central tax slabs change by fiscal year and must be verified against official Income Tax notifications.

Next steps I can do on request
- Parse and import the full official Karnataka pay-matrix (from the G.O./PDF) into config/paymatrix.json
- Implement exact FY 2026–27 TDS rules (I will fetch official income-tax circulars and add logic)
- Add bulk CSV import/export, admin views, authentication, Dockerfile, and GitHub repo push

If you want, I can now:
- (A) embed the authoritative pay-matrix (I already found the PDFs) and update paymatrix.json, and/or
- (B) implement full TDS slabs for FY 2026–27 now.

Which of (A) or (B) should I work on next?
