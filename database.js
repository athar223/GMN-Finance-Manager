const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { app } = require('electron');

class Database {
  constructor() {
    this.db = null;
    this.dbPath = null;
    this.SQL = null;
  }

  async init() {
    try {
      this.SQL = await initSqlJs();
      const userDataPath = app.getPath('userData');
      if (!fs.existsSync(userDataPath)) fs.mkdirSync(userDataPath, { recursive: true });

      this.dbPath = path.join(userDataPath, 'gmn_data.db');
      console.log('[DB] Database path:', this.dbPath);

      if (fs.existsSync(this.dbPath)) {
        this.db = new this.SQL.Database(fs.readFileSync(this.dbPath));
        console.log('[DB] Loaded existing database');
      } else {
        this.db = new this.SQL.Database();
        console.log('[DB] Created new database');
      }

      this.createTables();
      this.seedDefaults();
      this.save();
      console.log('[DB] Initialization complete');
    } catch (err) {
      console.error('[DB] Init error:', err);
      throw err;
    }
  }

  save() {
    try {
      fs.writeFileSync(this.dbPath, Buffer.from(this.db.export()));
    } catch (err) {
      console.error('[DB] Save error:', err);
    }
  }

  close() {
    if (this.db) { this.save(); this.db.close(); this.db = null; }
  }

  // ── Password hashing ──
  hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    return `${salt}:${hash}`;
  }

  verifyPassword(password, stored) {
    const [salt, hash] = stored.split(':');
    const verify = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    return hash === verify;
  }

  // ── Schema ──
  createTables() {
    this.db.run(`CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      last_login TEXT
    )`);

    this.db.run(`CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id INTEGER,
      details TEXT,
      performed_by TEXT,
      performed_at TEXT DEFAULT (datetime('now'))
    )`);

    this.db.run(`CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at TEXT DEFAULT (datetime('now'))
    )`);

    this.db.run(`CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      role_id INTEGER,
      contact TEXT,
      monthly_salary REAL DEFAULT 0,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (role_id) REFERENCES roles(id)
    )`);

    this.db.run(`CREATE TABLE IF NOT EXISTS salary_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      month TEXT NOT NULL,
      year INTEGER NOT NULL,
      status TEXT DEFAULT 'unpaid',
      paid_date TEXT,
      paid_by TEXT,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (employee_id) REFERENCES employees(id)
    )`);

    this.db.run(`CREATE TABLE IF NOT EXISTS expense_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at TEXT DEFAULT (datetime('now'))
    )`);

    this.db.run(`CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category_id INTEGER,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES expense_categories(id)
    )`);

    // Add paid_by column if missing (migration for existing DBs)
    try {
      this.db.run("ALTER TABLE salary_records ADD COLUMN paid_by TEXT");
    } catch (e) { /* column already exists */ }
  }

  seedDefaults() {
    // Seed default admin if none exists
    const adminCount = this.db.exec("SELECT COUNT(*) FROM admin_users");
    if (adminCount.length > 0 && adminCount[0].values[0][0] === 0) {
      const hash = this.hashPassword('admin123');
      this.db.run("INSERT INTO admin_users (username, display_name, password_hash) VALUES (?, ?, ?)",
        ['admin', 'Administrator', hash]);
      console.log('[DB] Default admin created (username: admin, password: admin123)');
    }

    const roleCount = this.db.exec("SELECT COUNT(*) FROM roles");
    if (roleCount.length > 0 && roleCount[0].values[0][0] === 0) {
      for (const role of ['Editor', 'Reporter', 'Camera Operator', 'Anchor', 'Producer', 'Social Media Manager', 'Admin']) {
        this.db.run("INSERT OR IGNORE INTO roles (name) VALUES (?)", [role]);
      }
    }

    const catCount = this.db.exec("SELECT COUNT(*) FROM expense_categories");
    if (catCount.length > 0 && catCount[0].values[0][0] === 0) {
      for (const cat of ['Office Rent', 'Electricity', 'Internet', 'Equipment', 'Transport', 'Miscellaneous']) {
        this.db.run("INSERT OR IGNORE INTO expense_categories (name) VALUES (?)", [cat]);
      }
    }
  }

  // ── Helpers ──
  queryAll(sql, params = []) {
    try {
      const stmt = this.db.prepare(sql);
      if (params.length > 0) stmt.bind(params);
      const results = [];
      while (stmt.step()) results.push(stmt.getAsObject());
      stmt.free();
      return results;
    } catch (err) {
      console.error('[DB] queryAll error:', err.message, 'SQL:', sql);
      return [];
    }
  }

  queryOne(sql, params = []) {
    const r = this.queryAll(sql, params);
    return r.length > 0 ? r[0] : null;
  }

  runAndSave(sql, params = []) {
    try {
      this.db.run(sql, params);
      const lastId = this.getLastInsertId();
      const changes = this.db.getRowsModified();
      this.save();
      return { changes, lastId };
    } catch (err) {
      console.error('[DB] runAndSave error:', err.message);
      throw err;
    }
  }

  getLastInsertId() {
    try {
      const r = this.db.exec("SELECT last_insert_rowid() as id");
      return (r.length > 0 && r[0].values.length > 0) ? r[0].values[0][0] : 0;
    } catch { return 0; }
  }

  // ── Auth ──
  authenticate(username, password) {
    const user = this.queryOne("SELECT * FROM admin_users WHERE username=?", [username]);
    if (!user) return null;
    if (!this.verifyPassword(password, user.password_hash)) return null;
    this.runAndSave("UPDATE admin_users SET last_login=datetime('now') WHERE id=?", [user.id]);
    this.addAuditLog('LOGIN', 'admin_users', user.id, 'User logged in', user.display_name);
    return { id: user.id, username: user.username, display_name: user.display_name };
  }

  changePassword(userId, oldPassword, newPassword) {
    const user = this.queryOne("SELECT * FROM admin_users WHERE id=?", [userId]);
    if (!user) throw new Error('User not found');
    if (!this.verifyPassword(oldPassword, user.password_hash)) throw new Error('Current password is incorrect');
    const hash = this.hashPassword(newPassword);
    this.runAndSave("UPDATE admin_users SET password_hash=? WHERE id=?", [hash, userId]);
    this.addAuditLog('PASSWORD_CHANGE', 'admin_users', userId, 'Password changed', user.display_name);
    return true;
  }

  // ── Audit Log ──
  addAuditLog(action, entityType, entityId, details, performedBy) {
    try {
      this.db.run(
        "INSERT INTO audit_log (action, entity_type, entity_id, details, performed_by) VALUES (?, ?, ?, ?, ?)",
        [action, entityType || null, entityId || null, details || '', performedBy || 'System']
      );
      this.save();
    } catch (err) {
      console.error('[DB] Audit log error:', err.message);
    }
  }

  getAuditLog(limit = 50) {
    return this.queryAll("SELECT * FROM audit_log ORDER BY performed_at DESC LIMIT ?", [limit]);
  }

  // ── Employees ──
  getAllEmployees() {
    return this.queryAll(`
      SELECT e.*, r.name as role_name FROM employees e
      LEFT JOIN roles r ON e.role_id = r.id
      WHERE e.status = 'active' ORDER BY e.full_name
    `);
  }

  addEmployee(emp, performedBy) {
    const result = this.runAndSave(
      "INSERT INTO employees (full_name, role_id, contact, monthly_salary) VALUES (?, ?, ?, ?)",
      [emp.full_name, emp.role_id || null, emp.contact || '', emp.monthly_salary || 0]
    );
    this.addAuditLog('ADD_EMPLOYEE', 'employees', result.lastId, `Added employee: ${emp.full_name}`, performedBy);
    return result;
  }

  updateEmployee(emp, performedBy) {
    const result = this.runAndSave(
      "UPDATE employees SET full_name=?, role_id=?, contact=?, monthly_salary=? WHERE id=?",
      [emp.full_name, emp.role_id || null, emp.contact || '', emp.monthly_salary || 0, emp.id]
    );
    this.addAuditLog('UPDATE_EMPLOYEE', 'employees', emp.id, `Updated employee: ${emp.full_name}`, performedBy);
    return result;
  }

  deleteEmployee(id, performedBy) {
    const emp = this.queryOne("SELECT full_name FROM employees WHERE id=?", [id]);
    this.runAndSave("DELETE FROM salary_records WHERE employee_id=?", [id]);
    const result = this.runAndSave("DELETE FROM employees WHERE id=?", [id]);
    this.addAuditLog('DELETE_EMPLOYEE', 'employees', id, `Deleted employee: ${emp ? emp.full_name : id}`, performedBy);
    return result;
  }

  // ── Roles ──
  getAllRoles() { return this.queryAll("SELECT * FROM roles ORDER BY name"); }

  addRole(name, performedBy) {
    const result = this.runAndSave("INSERT INTO roles (name) VALUES (?)", [name]);
    this.addAuditLog('ADD_ROLE', 'roles', result.lastId, `Added role: ${name}`, performedBy);
    return result;
  }

  updateRole(role, performedBy) {
    const result = this.runAndSave("UPDATE roles SET name=? WHERE id=?", [role.name, role.id]);
    this.addAuditLog('UPDATE_ROLE', 'roles', role.id, `Updated role: ${role.name}`, performedBy);
    return result;
  }

  deleteRole(id, performedBy) {
    const role = this.queryOne("SELECT name FROM roles WHERE id=?", [id]);
    this.runAndSave("UPDATE employees SET role_id=NULL WHERE role_id=?", [id]);
    const result = this.runAndSave("DELETE FROM roles WHERE id=?", [id]);
    this.addAuditLog('DELETE_ROLE', 'roles', id, `Deleted role: ${role ? role.name : id}`, performedBy);
    return result;
  }

  // ── Salaries ──
  getAllSalaries(filters = {}) {
    let sql = `SELECT s.*, e.full_name, r.name as role_name FROM salary_records s
      JOIN employees e ON s.employee_id = e.id
      LEFT JOIN roles r ON e.role_id = r.id WHERE 1=1`;
    const params = [];
    if (filters && filters.month) { sql += " AND s.month = ?"; params.push(String(filters.month)); }
    if (filters && filters.year) { sql += " AND s.year = ?"; params.push(Number(filters.year)); }
    if (filters && filters.status) { sql += " AND s.status = ?"; params.push(String(filters.status)); }
    if (filters && filters.employee_id) { sql += " AND s.employee_id = ?"; params.push(Number(filters.employee_id)); }
    sql += " ORDER BY s.year DESC, s.month DESC, e.full_name";
    return this.queryAll(sql, params);
  }

  addSalary(sal, performedBy) {
    const result = this.runAndSave(
      "INSERT INTO salary_records (employee_id, amount, month, year, status, notes) VALUES (?, ?, ?, ?, ?, ?)",
      [Number(sal.employee_id), Number(sal.amount), String(sal.month), Number(sal.year), sal.status || 'unpaid', sal.notes || '']
    );
    this.addAuditLog('ADD_SALARY', 'salary_records', result.lastId, `Salary record: Rs.${sal.amount}`, performedBy);
    return result;
  }

  updateSalary(sal, performedBy) {
    const result = this.runAndSave(
      "UPDATE salary_records SET employee_id=?, amount=?, month=?, year=?, status=?, notes=? WHERE id=?",
      [Number(sal.employee_id), Number(sal.amount), String(sal.month), Number(sal.year), sal.status || 'unpaid', sal.notes || '', Number(sal.id)]
    );
    this.addAuditLog('UPDATE_SALARY', 'salary_records', sal.id, `Updated salary: Rs.${sal.amount}`, performedBy);
    return result;
  }

  deleteSalary(id, performedBy) {
    const result = this.runAndSave("DELETE FROM salary_records WHERE id=?", [Number(id)]);
    this.addAuditLog('DELETE_SALARY', 'salary_records', id, 'Deleted salary record', performedBy);
    return result;
  }

  markSalaryPaid(id, performedBy) {
    const sal = this.queryOne("SELECT s.*, e.full_name FROM salary_records s JOIN employees e ON s.employee_id=e.id WHERE s.id=?", [Number(id)]);
    const result = this.runAndSave(
      "UPDATE salary_records SET status='paid', paid_date=datetime('now'), paid_by=? WHERE id=?",
      [performedBy || 'Admin', Number(id)]
    );
    const detail = sal ? `Marked PAID: ${sal.full_name} - Rs.${sal.amount} (${sal.month}/${sal.year})` : `Marked salary #${id} as paid`;
    this.addAuditLog('MARK_PAID', 'salary_records', id, detail, performedBy);
    return result;
  }

  // ── Expenses ──
  getAllExpenses(filters = {}) {
    let sql = `SELECT ex.*, ec.name as category_name FROM expenses ex
      LEFT JOIN expense_categories ec ON ex.category_id = ec.id WHERE 1=1`;
    const params = [];
    if (filters && filters.category_id) { sql += " AND ex.category_id = ?"; params.push(Number(filters.category_id)); }
    if (filters && filters.date_from) { sql += " AND ex.date >= ?"; params.push(String(filters.date_from)); }
    if (filters && filters.date_to) { sql += " AND ex.date <= ?"; params.push(String(filters.date_to)); }
    sql += " ORDER BY ex.date DESC";
    return this.queryAll(sql, params);
  }

  addExpense(exp, performedBy) {
    const result = this.runAndSave(
      "INSERT INTO expenses (title, category_id, amount, date, notes) VALUES (?, ?, ?, ?, ?)",
      [exp.title, exp.category_id ? Number(exp.category_id) : null, Number(exp.amount), exp.date, exp.notes || '']
    );
    this.addAuditLog('ADD_EXPENSE', 'expenses', result.lastId, `Added expense: ${exp.title} - Rs.${exp.amount}`, performedBy);
    return result;
  }

  updateExpense(exp, performedBy) {
    const result = this.runAndSave(
      "UPDATE expenses SET title=?, category_id=?, amount=?, date=?, notes=? WHERE id=?",
      [exp.title, exp.category_id ? Number(exp.category_id) : null, Number(exp.amount), exp.date, exp.notes || '', Number(exp.id)]
    );
    this.addAuditLog('UPDATE_EXPENSE', 'expenses', exp.id, `Updated expense: ${exp.title}`, performedBy);
    return result;
  }

  deleteExpense(id, performedBy) {
    const exp = this.queryOne("SELECT title FROM expenses WHERE id=?", [Number(id)]);
    const result = this.runAndSave("DELETE FROM expenses WHERE id=?", [Number(id)]);
    this.addAuditLog('DELETE_EXPENSE', 'expenses', id, `Deleted expense: ${exp ? exp.title : id}`, performedBy);
    return result;
  }

  // ── Expense Categories ──
  getAllExpenseCategories() { return this.queryAll("SELECT * FROM expense_categories ORDER BY name"); }

  addExpenseCategory(name, performedBy) {
    const result = this.runAndSave("INSERT INTO expense_categories (name) VALUES (?)", [name]);
    this.addAuditLog('ADD_CATEGORY', 'expense_categories', result.lastId, `Added category: ${name}`, performedBy);
    return result;
  }

  updateExpenseCategory(cat, performedBy) {
    const result = this.runAndSave("UPDATE expense_categories SET name=? WHERE id=?", [cat.name, Number(cat.id)]);
    this.addAuditLog('UPDATE_CATEGORY', 'expense_categories', cat.id, `Updated category: ${cat.name}`, performedBy);
    return result;
  }

  deleteExpenseCategory(id, performedBy) {
    const cat = this.queryOne("SELECT name FROM expense_categories WHERE id=?", [Number(id)]);
    this.runAndSave("UPDATE expenses SET category_id=NULL WHERE category_id=?", [Number(id)]);
    const result = this.runAndSave("DELETE FROM expense_categories WHERE id=?", [Number(id)]);
    this.addAuditLog('DELETE_CATEGORY', 'expense_categories', id, `Deleted category: ${cat ? cat.name : id}`, performedBy);
    return result;
  }

  // ── Dashboard ──
  getDashboardSummary(period = {}) {
    const now = new Date();
    const currentMonth = (period && period.month) || String(now.getMonth() + 1).padStart(2, '0');
    const currentYear = (period && period.year) || now.getFullYear();

    const totalEmployees = this.queryOne("SELECT COUNT(*) as count FROM employees WHERE status='active'") || { count: 0 };
    const monthlySalaries = this.queryOne("SELECT COALESCE(SUM(amount),0) as total FROM salary_records WHERE month=? AND year=?", [currentMonth, currentYear]) || { total: 0 };
    const paidSalaries = this.queryOne("SELECT COALESCE(SUM(amount),0) as total FROM salary_records WHERE month=? AND year=? AND status='paid'", [currentMonth, currentYear]) || { total: 0 };
    const unpaidSalaries = this.queryOne("SELECT COALESCE(SUM(amount),0) as total FROM salary_records WHERE month=? AND year=? AND status='unpaid'", [currentMonth, currentYear]) || { total: 0 };

    const monthStart = `${currentYear}-${currentMonth}-01`;
    const monthEnd = `${currentYear}-${currentMonth}-31`;
    const monthlyExpenses = this.queryOne("SELECT COALESCE(SUM(amount),0) as total FROM expenses WHERE date>=? AND date<=?", [monthStart, monthEnd]) || { total: 0 };
    const yearlyExpenses = this.queryOne("SELECT COALESCE(SUM(amount),0) as total FROM expenses WHERE date>=? AND date<=?", [`${currentYear}-01-01`, `${currentYear}-12-31`]) || { total: 0 };
    const yearlySalaries = this.queryOne("SELECT COALESCE(SUM(amount),0) as total FROM salary_records WHERE year=?", [currentYear]) || { total: 0 };

    const expenseByCategory = this.queryAll(`SELECT ec.name, COALESCE(SUM(ex.amount),0) as total FROM expense_categories ec
      LEFT JOIN expenses ex ON ec.id=ex.category_id AND ex.date>=? AND ex.date<=? GROUP BY ec.id, ec.name ORDER BY total DESC`, [monthStart, monthEnd]);

    const monthlyTrend = [];
    const mNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Number(currentYear), parseInt(currentMonth) - 1 - i, 1);
      const m = String(d.getMonth() + 1).padStart(2, '0'), y = d.getFullYear();
      const salT = this.queryOne("SELECT COALESCE(SUM(amount),0) as total FROM salary_records WHERE month=? AND year=?", [m, y]) || { total: 0 };
      const expT = this.queryOne("SELECT COALESCE(SUM(amount),0) as total FROM expenses WHERE date>=? AND date<=?", [`${y}-${m}-01`, `${y}-${m}-31`]) || { total: 0 };
      monthlyTrend.push({ label: `${mNames[d.getMonth()]} ${y}`, salaries: salT.total || 0, expenses: expT.total || 0 });
    }

    const salaryByRole = this.queryAll(`SELECT r.name, COUNT(e.id) as emp_count, COALESCE(SUM(e.monthly_salary),0) as total_salary
      FROM roles r LEFT JOIN employees e ON r.id=e.role_id AND e.status='active' GROUP BY r.id, r.name HAVING emp_count>0 ORDER BY total_salary DESC`);
    const recentExpenses = this.queryAll(`SELECT ex.*, ec.name as category_name FROM expenses ex LEFT JOIN expense_categories ec ON ex.category_id=ec.id ORDER BY ex.date DESC LIMIT 5`);

    return {
      totalEmployees: totalEmployees.count || 0, monthlySalaries: monthlySalaries.total || 0,
      paidSalaries: paidSalaries.total || 0, unpaidSalaries: unpaidSalaries.total || 0,
      monthlyExpenses: monthlyExpenses.total || 0, yearlyExpenses: yearlyExpenses.total || 0,
      yearlySalaries: yearlySalaries.total || 0, expenseByCategory: expenseByCategory || [],
      monthlyTrend: monthlyTrend || [], salaryByRole: salaryByRole || [],
      recentExpenses: recentExpenses || [], currentMonth, currentYear
    };
  }

  // ── Backup ──
  createBackup(filePath) { fs.writeFileSync(filePath, Buffer.from(this.db.export())); return filePath; }

  async restoreBackup(filePath) {
    this.db.close();
    this.db = new this.SQL.Database(fs.readFileSync(filePath));
    this.createTables(); // ensure new tables exist after restore
    this.save();
    return true;
  }
}

module.exports = Database;
