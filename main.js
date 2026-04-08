const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const Database = require('./database');

let mainWindow;
let db;
let currentUser = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: 'GMN Finance Manager',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    frame: true,
    backgroundColor: '#0f172a'
  });

  mainWindow.loadFile('index.html');
  mainWindow.setMenuBarVisibility(false);

  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    if (level >= 2) console.log(`[RENDERER] ${message} (${sourceId}:${line})`);
  });

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(async () => {
  try {
    db = new Database();
    await db.init();
    console.log('[MAIN] Database initialized');
    registerIpcHandlers();
    console.log('[MAIN] IPC handlers registered');
    createWindow();
    console.log('[MAIN] Window created');
  } catch (err) {
    console.error('[MAIN] Startup error:', err);
    dialog.showErrorBox('Startup Error', err.message);
    app.quit();
  }
});

app.on('window-all-closed', () => {
  if (db) db.close();
  app.quit();
});

function userName() {
  return currentUser ? currentUser.display_name : 'System';
}

function registerIpcHandlers() {
  // ── Auth ──
  ipcMain.handle('auth:login', async (_, username, password) => {
    try {
      const user = db.authenticate(username, password);
      if (user) { currentUser = user; return user; }
      return null;
    } catch (e) { console.error(e); return null; }
  });

  ipcMain.handle('auth:logout', async () => {
    if (currentUser) db.addAuditLog('LOGOUT', 'admin_users', currentUser.id, 'User logged out', currentUser.display_name);
    currentUser = null;
    return true;
  });

  ipcMain.handle('auth:getUser', async () => currentUser);

  ipcMain.handle('auth:changePassword', async (_, oldPw, newPw) => {
    try {
      if (!currentUser) throw new Error('Not logged in');
      return db.changePassword(currentUser.id, oldPw, newPw);
    } catch (e) { console.error(e); throw e; }
  });

  // ── Audit ──
  ipcMain.handle('audit:getLog', async (_, limit) => {
    try { return db.getAuditLog(limit || 50); } catch (e) { return []; }
  });

  // ── Employees ──
  ipcMain.handle('employees:getAll', async () => {
    try { return db.getAllEmployees(); } catch (e) { console.error(e); return []; }
  });
  ipcMain.handle('employees:add', async (_, emp) => {
    try { return db.addEmployee(emp, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('employees:update', async (_, emp) => {
    try { return db.updateEmployee(emp, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('employees:delete', async (_, id) => {
    try { return db.deleteEmployee(id, userName()); } catch (e) { console.error(e); throw e; }
  });

  // ── Roles ──
  ipcMain.handle('roles:getAll', async () => {
    try { return db.getAllRoles(); } catch (e) { console.error(e); return []; }
  });
  ipcMain.handle('roles:add', async (_, name) => {
    try { return db.addRole(name, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('roles:update', async (_, role) => {
    try { return db.updateRole(role, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('roles:delete', async (_, id) => {
    try { return db.deleteRole(id, userName()); } catch (e) { console.error(e); throw e; }
  });

  // ── Salaries ──
  ipcMain.handle('salaries:getAll', async (_, filters) => {
    try { return db.getAllSalaries(filters || {}); } catch (e) { console.error(e); return []; }
  });
  ipcMain.handle('salaries:add', async (_, sal) => {
    try { return db.addSalary(sal, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('salaries:update', async (_, sal) => {
    try { return db.updateSalary(sal, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('salaries:delete', async (_, id) => {
    try { return db.deleteSalary(id, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('salaries:markPaid', async (_, id) => {
    try { return db.markSalaryPaid(id, userName()); } catch (e) { console.error(e); throw e; }
  });

  // ── Expenses ──
  ipcMain.handle('expenses:getAll', async (_, filters) => {
    try { return db.getAllExpenses(filters || {}); } catch (e) { console.error(e); return []; }
  });
  ipcMain.handle('expenses:add', async (_, exp) => {
    try { return db.addExpense(exp, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('expenses:update', async (_, exp) => {
    try { return db.updateExpense(exp, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('expenses:delete', async (_, id) => {
    try { return db.deleteExpense(id, userName()); } catch (e) { console.error(e); throw e; }
  });

  // ── Expense Categories ──
  ipcMain.handle('expenseCategories:getAll', async () => {
    try { return db.getAllExpenseCategories(); } catch (e) { console.error(e); return []; }
  });
  ipcMain.handle('expenseCategories:add', async (_, name) => {
    try { return db.addExpenseCategory(name, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('expenseCategories:update', async (_, cat) => {
    try { return db.updateExpenseCategory(cat, userName()); } catch (e) { console.error(e); throw e; }
  });
  ipcMain.handle('expenseCategories:delete', async (_, id) => {
    try { return db.deleteExpenseCategory(id, userName()); } catch (e) { console.error(e); throw e; }
  });

  // ── Dashboard ──
  ipcMain.handle('dashboard:getSummary', async (_, period) => {
    try { return db.getDashboardSummary(period || {}); } catch (e) { console.error(e); return {}; }
  });

  // ── Export ──
  ipcMain.handle('export:excel', async (_, data) => {
    try {
      const { filePath } = await dialog.showSaveDialog(mainWindow, {
        title: 'Export to Excel',
        defaultPath: `GMN_Report_${new Date().toISOString().slice(0, 10)}.xlsx`,
        filters: [{ name: 'Excel', extensions: ['xlsx'] }]
      });
      if (!filePath) return null;
      const XLSX = require('xlsx');
      const wb = XLSX.utils.book_new();
      for (const sheet of data.sheets) {
        const ws = XLSX.utils.json_to_sheet(sheet.data);
        XLSX.utils.book_append_sheet(wb, ws, sheet.name);
      }
      XLSX.writeFile(wb, filePath);
      db.addAuditLog('EXPORT', null, null, 'Exported Excel report', userName());
      return filePath;
    } catch (e) { console.error(e); throw e; }
  });

  // ── Backup ──
  ipcMain.handle('backup:create', async () => {
    try {
      const { filePath } = await dialog.showSaveDialog(mainWindow, {
        title: 'Create Backup',
        defaultPath: `GMN_Backup_${new Date().toISOString().slice(0, 10)}.db`,
        filters: [{ name: 'Database', extensions: ['db'] }]
      });
      if (!filePath) return null;
      db.addAuditLog('BACKUP', null, null, 'Created backup', userName());
      return db.createBackup(filePath);
    } catch (e) { console.error(e); throw e; }
  });

  ipcMain.handle('backup:restore', async () => {
    try {
      const { filePaths } = await dialog.showOpenDialog(mainWindow, {
        title: 'Restore Backup',
        filters: [{ name: 'Database', extensions: ['db'] }],
        properties: ['openFile']
      });
      if (!filePaths || filePaths.length === 0) return null;
      const result = await db.restoreBackup(filePaths[0]);
      db.addAuditLog('RESTORE', null, null, 'Restored backup', userName());
      mainWindow.webContents.reload();
      return result;
    } catch (e) { console.error(e); throw e; }
  });
}
