// Run this to populate sample data: node seed.js
// This creates sample employees, salaries, and expenses for demonstration

const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

async function seed() {
  const SQL = await initSqlJs();

  // Match the exact path Electron uses: %APPDATA%/gmn-salary-expense-manager/
  const appData = process.env.APPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Roaming');
  const dbDir = path.join(appData, 'gmn-salary-expense-manager');
  if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
  const dbPath = path.join(dbDir, 'gmn_data.db');

  console.log('Database path:', dbPath);

  let db;
  if (fs.existsSync(dbPath)) {
    db = new SQL.Database(fs.readFileSync(dbPath));
    console.log('Opened existing database');
  } else {
    db = new SQL.Database();
    console.log('Created new database');
  }

  // Create tables
  db.run(`CREATE TABLE IF NOT EXISTS roles (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, created_at TEXT DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS employees (id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT NOT NULL, role_id INTEGER, contact TEXT, monthly_salary REAL DEFAULT 0, status TEXT DEFAULT 'active', created_at TEXT DEFAULT (datetime('now')), FOREIGN KEY (role_id) REFERENCES roles(id))`);
  db.run(`CREATE TABLE IF NOT EXISTS salary_records (id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id INTEGER NOT NULL, amount REAL NOT NULL, month TEXT NOT NULL, year INTEGER NOT NULL, status TEXT DEFAULT 'unpaid', paid_date TEXT, notes TEXT, created_at TEXT DEFAULT (datetime('now')), FOREIGN KEY (employee_id) REFERENCES employees(id))`);
  db.run(`CREATE TABLE IF NOT EXISTS expense_categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, created_at TEXT DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, category_id INTEGER, amount REAL NOT NULL, date TEXT NOT NULL, notes TEXT, created_at TEXT DEFAULT (datetime('now')), FOREIGN KEY (category_id) REFERENCES expense_categories(id))`);

  // Seed roles
  const roles = ['Editor', 'Reporter', 'Camera Operator', 'Anchor', 'Producer', 'Social Media Manager', 'Admin'];
  for (const r of roles) db.run("INSERT OR IGNORE INTO roles (name) VALUES (?)", [r]);

  // Seed expense categories
  const cats = ['Office Rent', 'Electricity', 'Internet', 'Equipment', 'Transport', 'Miscellaneous'];
  for (const c of cats) db.run("INSERT OR IGNORE INTO expense_categories (name) VALUES (?)", [c]);

  // Check if employees already exist
  const empCount = db.exec("SELECT COUNT(*) FROM employees");
  if (empCount[0].values[0][0] > 0) {
    console.log('Sample data already exists. Skipping employee/salary/expense seeding.');
    const data = db.export();
    fs.writeFileSync(dbPath, Buffer.from(data));
    db.close();
    return;
  }

  // Seed employees
  const employees = [
    { name: 'Ahmad Khan', role: 1, contact: '0345-1234567', salary: 45000 },
    { name: 'Fatima Ali', role: 4, contact: '0312-9876543', salary: 50000 },
    { name: 'Hassan Raza', role: 2, contact: '0300-5551234', salary: 35000 },
    { name: 'Sadia Hussain', role: 6, contact: '0333-7778899', salary: 30000 },
    { name: 'Karim Shah', role: 3, contact: '0321-4445566', salary: 32000 },
    { name: 'Nadia Begum', role: 5, contact: '0345-6667788', salary: 40000 },
    { name: 'Zain Abbas', role: 2, contact: '0311-2223344', salary: 35000 },
    { name: 'Amina Bibi', role: 7, contact: '0300-8889900', salary: 55000 }
  ];

  for (const emp of employees) {
    db.run("INSERT INTO employees (full_name, role_id, contact, monthly_salary) VALUES (?,?,?,?)",
      [emp.name, emp.role, emp.contact, emp.salary]);
  }

  // Seed salary records for last 3 months
  const now = new Date();
  for (let i = 0; i < 3; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    for (let empId = 1; empId <= employees.length; empId++) {
      const emp = employees[empId - 1];
      const isPaid = i > 0 || Math.random() > 0.4;
      db.run("INSERT INTO salary_records (employee_id, amount, month, year, status, paid_date) VALUES (?,?,?,?,?,?)",
        [empId, emp.salary, month, year, isPaid ? 'paid' : 'unpaid', isPaid ? `${year}-${month}-28` : null]);
    }
  }

  // Seed expenses
  const sampleExpenses = [
    { title: 'Office Rent - April', cat: 1, amount: 25000, date: '2026-04-01', notes: 'Monthly rent' },
    { title: 'Electricity Bill', cat: 2, amount: 8500, date: '2026-04-05', notes: 'March billing' },
    { title: 'Internet Service', cat: 3, amount: 5000, date: '2026-04-01', notes: 'Broadband' },
    { title: 'Camera Lens Repair', cat: 4, amount: 12000, date: '2026-03-20', notes: 'Nikon 50mm repair' },
    { title: 'Fuel for Field Reporting', cat: 5, amount: 3500, date: '2026-03-15', notes: '' },
    { title: 'Office Supplies', cat: 6, amount: 2200, date: '2026-03-10', notes: 'Stationery' },
    { title: 'Office Rent - March', cat: 1, amount: 25000, date: '2026-03-01', notes: 'Monthly rent' },
    { title: 'Electricity Bill', cat: 2, amount: 7800, date: '2026-03-05', notes: 'Feb billing' },
    { title: 'Internet Service', cat: 3, amount: 5000, date: '2026-03-01', notes: 'Broadband' },
    { title: 'Microphone Set', cat: 4, amount: 15000, date: '2026-02-25', notes: 'Wireless mic' },
    { title: 'Office Rent - February', cat: 1, amount: 25000, date: '2026-02-01', notes: '' },
    { title: 'Electricity Bill', cat: 2, amount: 6500, date: '2026-02-05', notes: '' },
    { title: 'Internet Service', cat: 3, amount: 5000, date: '2026-02-01', notes: '' },
    { title: 'Tea & Refreshments', cat: 6, amount: 4000, date: '2026-02-15', notes: '' },
  ];

  for (const exp of sampleExpenses) {
    db.run("INSERT INTO expenses (title, category_id, amount, date, notes) VALUES (?,?,?,?,?)",
      [exp.title, exp.cat, exp.amount, exp.date, exp.notes]);
  }

  const data = db.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
  db.close();

  console.log('Sample data seeded successfully!');
  console.log('  - ' + employees.length + ' employees');
  console.log('  - ' + (employees.length * 3) + ' salary records');
  console.log('  - ' + sampleExpenses.length + ' expenses');
}

seed().catch(console.error);
