# GMN - Salary & Expense Management System

A professional desktop application for **Gilgit Media Network (GMN)** to manage employee salaries, organizational expenses, and role-based employee structure.

## Quick Start

### Prerequisites
- Node.js (v18 or higher)

### Installation
```bash
npm install
```

### Seed Sample Data (Optional)
```bash
node seed.js
```

### Launch Application
**Windows (recommended):**
Double-click `start.bat` or run:
```cmd
start.bat
```

**From terminal (if ELECTRON_RUN_AS_NODE is set):**
```bash
# Linux/macOS
unset ELECTRON_RUN_AS_NODE && npx electron .

# Windows CMD
set ELECTRON_RUN_AS_NODE= && npx electron .
```

## Features

- **Dashboard** - Financial overview with charts, trends, and key metrics
- **Employee Management** - Add, edit, delete employees with roles and salaries
- **Salary Management** - Track paid/unpaid salaries, generate monthly records
- **Expense Tracking** - Categorized expense management with date filtering
- **Settings** - Manage roles, expense categories, theme, backup/restore
- **Export** - Export reports to Excel (.xlsx)
- **Dark/Light Mode** - Toggle between themes
- **Data Backup** - Create and restore database backups

## Tech Stack

- **Electron.js** - Desktop application framework
- **Tabler UI** - Professional dashboard template (included)
- **sql.js** - SQLite database (pure JavaScript, no native dependencies)
- **SheetJS (xlsx)** - Excel file export

## Data Storage

Database is stored at:
- **Windows:** `%APPDATA%/gmn-salary-expense-manager/gmn_data.db`
