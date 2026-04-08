const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Auth
  login: (username, password) => ipcRenderer.invoke('auth:login', username, password),
  logout: () => ipcRenderer.invoke('auth:logout'),
  getUser: () => ipcRenderer.invoke('auth:getUser'),
  changePassword: (oldPw, newPw) => ipcRenderer.invoke('auth:changePassword', oldPw, newPw),

  // Audit
  getAuditLog: (limit) => ipcRenderer.invoke('audit:getLog', limit),

  // Employees
  getEmployees: () => ipcRenderer.invoke('employees:getAll'),
  addEmployee: (emp) => ipcRenderer.invoke('employees:add', emp),
  updateEmployee: (emp) => ipcRenderer.invoke('employees:update', emp),
  deleteEmployee: (id) => ipcRenderer.invoke('employees:delete', id),

  // Roles
  getRoles: () => ipcRenderer.invoke('roles:getAll'),
  addRole: (name) => ipcRenderer.invoke('roles:add', name),
  updateRole: (role) => ipcRenderer.invoke('roles:update', role),
  deleteRole: (id) => ipcRenderer.invoke('roles:delete', id),

  // Salaries
  getSalaries: (filters) => ipcRenderer.invoke('salaries:getAll', filters),
  addSalary: (sal) => ipcRenderer.invoke('salaries:add', sal),
  updateSalary: (sal) => ipcRenderer.invoke('salaries:update', sal),
  deleteSalary: (id) => ipcRenderer.invoke('salaries:delete', id),
  markSalaryPaid: (id) => ipcRenderer.invoke('salaries:markPaid', id),

  // Expenses
  getExpenses: (filters) => ipcRenderer.invoke('expenses:getAll', filters),
  addExpense: (exp) => ipcRenderer.invoke('expenses:add', exp),
  updateExpense: (exp) => ipcRenderer.invoke('expenses:update', exp),
  deleteExpense: (id) => ipcRenderer.invoke('expenses:delete', id),

  // Expense Categories
  getExpenseCategories: () => ipcRenderer.invoke('expenseCategories:getAll'),
  addExpenseCategory: (name) => ipcRenderer.invoke('expenseCategories:add', name),
  updateExpenseCategory: (cat) => ipcRenderer.invoke('expenseCategories:update', cat),
  deleteExpenseCategory: (id) => ipcRenderer.invoke('expenseCategories:delete', id),

  // Dashboard
  getDashboardSummary: (period) => ipcRenderer.invoke('dashboard:getSummary', period),

  // Export & Backup
  exportExcel: (data) => ipcRenderer.invoke('export:excel', data),
  createBackup: () => ipcRenderer.invoke('backup:create'),
  restoreBackup: () => ipcRenderer.invoke('backup:restore')
});
