// Initialize SQLite DB and create payslips table
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const dir = './data';
if (!fs.existsSync(dir)) fs.mkdirSync(dir);
const db = new sqlite3.Database('./data/payslips.db');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS payslips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_name TEXT,
    designation TEXT,
    basic INTEGER,
    gross REAL,
    total_deductions REAL,
    net_pay REAL,
    data_json TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  console.log('Initialized DB at ./data/payslips.db');
});

db.close();
