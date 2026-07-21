# Project: Karnataka Govt Salary Calculator (prototype)

Overview
- Simple Node.js + Express backend + SQLite + static frontend.
- Prototype calculates basic pay, allowances (DA/HRA/etc.), PF, Karnataka professional tax (sample 2026 rule), and configurable monthly TDS.
- Generates downloadable payslip PDF and stores records in SQLite.

Pay-matrix source
- The official Karnataka pay-matrix PDF is referenced here and not stored in the repository due to file size. Use the helper script to download it locally:
  - Official PDF URL: https://finance.karnataka.gov.in/storage/pdf-files/FD21SRP2024ENG.pdf
  - To download: `./scripts/download_paymatrix.sh` (requires curl)

Prerequisites
- Node.js 18+ and npm
- (Optional) Docker if you prefer containerized run

Run locally
1. Save the project files into a directory named `project/`.
2. Open a terminal in that folder.
3. npm install
4. npm run init-db     # creates SQLite DB and table
5. (Optional) ./scripts/download_paymatrix.sh  # download official paymatrix PDF to data/
6. npm start
7. Open http://localhost:3000 in your browser.

Project structure
- server.js                -- Express server and API endpoints
- package.json
- init_db.js               -- Initialize SQLite DB
- config/paymatrix.json    -- Sample pay-matrix entries (extend/replace with official data)
- config/paymatrix_source.json -- Source URL for official paymatrix PDF
- config/tax_rules.js      -- Professional tax & TDS calculation logic (configurable)
- scripts/download_paymatrix.sh -- helper to download official PDF
- public/                  -- Static frontend (index.html, styles.css, app.js)
- data/payslips.db         -- (created after init-db) SQLite DB

Notes on accuracy and data
- I fetched official Karnataka finance circular references and professional-tax notifications during setup. The authoritative pay-matrix and finance orders are available at:
  - https://finance.karnataka.gov.in/storage/pdf-files/FD21SRP2024ENG.pdf
  - Professional Tax notifications: https://ctax.karnataka.gov.in (Profession/Notifications)
- The TDS/income-tax module is configurable (update slabs in config/tax_rules.js). Default tax regime is set to 'new' as requested.

Next steps available
- Parse and import the full official Karnataka pay-matrix (from the downloaded PDF) into config/paymatrix.json
- Implement exact month-wise professional-tax deductions
- Add bulk CSV import/export, admin views, authentication, Dockerfile

