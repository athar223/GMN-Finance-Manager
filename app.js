// ══════════════════════════════════════════════════════
// GMN Finance Manager - Renderer
// ══════════════════════════════════════════════════════

const bootstrap = window.tabler || window.bootstrap || {};

let currentView = 'dashboard';
let currentUser = null;
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const COLORS = ['#0a6e5c','#3b82f6','#f59e0b','#ef4444','#8b5cf6','#ec4899','#14b8a6','#f97316'];

function formatCurrency(a) { return 'Rs. ' + Number(a || 0).toLocaleString('en-PK'); }
function getInitials(n) { return n ? n.split(' ').map(w => w[0]).join('').toUpperCase().slice(0,2) : '?'; }
function getAvatarColor(n) { if (!n) return COLORS[0]; let h=0; for(let i=0;i<n.length;i++) h=n.charCodeAt(i)+((h<<5)-h); return COLORS[Math.abs(h)%COLORS.length]; }
function escapeHtml(s) { return s ? String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;') : ''; }

function showToast(message, type='success') {
  const container = document.getElementById('toast-container');
  const colors = {success:'#10b981',error:'#ef4444',warning:'#f59e0b',info:'#3b82f6'};
  const icons = {
    success:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>',
    error:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
    warning:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>',
    info:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
  };
  const t = document.createElement('div');
  t.className = 'gmn-toast d-flex align-items-center gap-3 mb-2';
  t.innerHTML = `<span style="color:${colors[type]||colors.info}">${icons[type]||icons.info}</span><span style="flex:1">${message}</span><span style="cursor:pointer;opacity:0.4" onclick="this.parentElement.remove()">&times;</span>`;
  container.appendChild(t);
  setTimeout(() => { if(t.parentElement) t.remove(); }, 4000);
}

function confirmDelete(message, onConfirm) {
  document.getElementById('delete-message').textContent = message;
  const btn = document.getElementById('confirm-delete-btn');
  const modal = new bootstrap.Modal(document.getElementById('delete-modal'));
  const newBtn = btn.cloneNode(true); btn.parentNode.replaceChild(newBtn, btn); newBtn.id = 'confirm-delete-btn';
  newBtn.addEventListener('click', async () => { try { await onConfirm(); } catch(e) { showToast('Error: '+e.message,'error'); } modal.hide(); });
  modal.show();
}

function showModal(html) {
  document.getElementById('modal-content').innerHTML = html;
  const el = document.getElementById('app-modal');
  const ex = bootstrap.Modal.getInstance(el); if(ex) ex.dispose();
  const m = new bootstrap.Modal(el); m.show(); return m;
}

function closeModal() { const el=document.getElementById('app-modal'); const m=bootstrap.Modal.getInstance(el); if(m) m.hide(); }

// ══════════════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════════════
function initLogin() {
  const form = document.getElementById('login-form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errEl = document.getElementById('login-error');
    const btn = document.getElementById('login-btn');

    if (!username || !password) { errEl.textContent = 'Please enter both fields'; errEl.classList.remove('d-none'); return; }

    btn.disabled = true; btn.textContent = 'Signing in...';
    try {
      const user = await window.api.login(username, password);
      if (user) {
        currentUser = user;
        document.getElementById('login-screen').classList.add('d-none');
        document.getElementById('app-container').classList.remove('d-none');
        document.getElementById('sidebar-username').textContent = user.display_name;
        navigateTo('dashboard');
      } else {
        errEl.textContent = 'Invalid username or password';
        errEl.classList.remove('d-none');
      }
    } catch(err) {
      errEl.textContent = 'Login error: ' + err.message;
      errEl.classList.remove('d-none');
    }
    btn.disabled = false; btn.textContent = 'Sign In';
  });
}

async function handleLogout() {
  await window.api.logout();
  currentUser = null;
  document.getElementById('app-container').classList.add('d-none');
  document.getElementById('login-screen').classList.remove('d-none');
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
  document.getElementById('login-error').classList.add('d-none');
}

// ══════════════════════════════════════════════════════
// NAVIGATION
// ══════════════════════════════════════════════════════
function navigateTo(view) {
  currentView = view;
  document.querySelectorAll('.nav-item').forEach(item => { const l=item.querySelector('.nav-link'); if(l) l.classList.remove('active'); });
  const nav = document.getElementById('nav-'+view);
  if(nav) { const l=nav.querySelector('.nav-link'); if(l) l.classList.add('active'); }

  const titles = { dashboard:['Overview','Dashboard'], employees:['Human Resources','Employees'], salaries:['Payroll','Salaries'], expenses:['Finance','Expenses'], audit:['Activity','Audit Log'], settings:['Configuration','Settings'] };
  const [pre,title] = titles[view] || ['',''];
  document.getElementById('page-pretitle').textContent = pre;
  document.getElementById('page-title').textContent = title;

  const renderers = { dashboard:renderDashboard, employees:renderEmployees, salaries:renderSalaries, expenses:renderExpenses, audit:renderAuditLog, settings:renderSettings };
  if(renderers[view]) renderers[view]().catch(err => {
    document.getElementById('main-content').innerHTML = '<div class="alert alert-danger m-3">Error: '+escapeHtml(err.message)+'</div>';
  });
}

// ══════════════════════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════════════════════
async function renderDashboard() {
  document.getElementById('page-actions').innerHTML = `<button class="btn btn-primary" onclick="exportDashboard()"><svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Export</button>`;

  const data = await window.api.getDashboardSummary();
  if(!data||!data.currentMonth) return;
  const totalOut = (data.yearlySalaries||0) + (data.yearlyExpenses||0);

  document.getElementById('main-content').innerHTML = `<div class="fade-in">
    <div class="row row-deck row-cards mb-4">
      ${[
        {label:'Total Employees',value:data.totalEmployees||0,cls:'primary',icon:'<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4-4v2"/><circle cx="9" cy="7" r="4"/>'},
        {label:'Monthly Salaries',value:formatCurrency(data.monthlySalaries),cls:'success',icon:'<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>'},
        {label:'Monthly Expenses',value:formatCurrency(data.monthlyExpenses),cls:'warning',icon:'<rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>'},
        {label:'Yearly Outflow',value:formatCurrency(totalOut),cls:'info',icon:'<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>'}
      ].map(s => `<div class="col-sm-6 col-lg-3"><div class="card stat-card stat-${s.cls}"><div class="card-body"><div class="d-flex align-items-center"><div class="stat-icon bg-${s.cls}-lt"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${s.icon}</svg></div><div class="ms-3"><div class="stat-label">${s.label}</div><div class="stat-value">${s.value}</div></div></div></div></div></div>`).join('')}
    </div>
    <div class="row row-deck row-cards mb-4">
      <div class="col-sm-6"><div class="card stat-card stat-success"><div class="card-body"><div class="d-flex align-items-center justify-content-between"><div><div class="stat-label">Paid Salaries (This Month)</div><div class="stat-value text-success">${formatCurrency(data.paidSalaries)}</div></div><span class="badge-paid" style="font-size:0.8rem">PAID</span></div></div></div></div>
      <div class="col-sm-6"><div class="card stat-card stat-danger"><div class="card-body"><div class="d-flex align-items-center justify-content-between"><div><div class="stat-label">Unpaid Salaries (This Month)</div><div class="stat-value text-danger">${formatCurrency(data.unpaidSalaries)}</div></div><span class="badge-unpaid" style="font-size:0.8rem">UNPAID</span></div></div></div></div>
    </div>
    <div class="row row-deck row-cards mb-4">
      <div class="col-lg-8"><div class="card"><div class="card-header"><h3 class="card-title">Financial Trend</h3></div><div class="card-body"><div class="chart-container" id="trend-chart"></div></div></div></div>
      <div class="col-lg-4"><div class="card"><div class="card-header"><h3 class="card-title">Expenses by Category</h3></div><div class="card-body"><div id="expense-category-chart"></div></div></div></div>
    </div>
    <div class="row row-deck row-cards">
      <div class="col-lg-6"><div class="card"><div class="card-header"><h3 class="card-title">Salary by Role</h3></div><div class="card-body p-0"><div class="table-responsive"><table class="table table-vcenter card-table"><thead><tr><th>Role</th><th>Count</th><th>Total</th></tr></thead><tbody>${(!data.salaryByRole||data.salaryByRole.length===0)?'<tr><td colspan="3" class="text-center text-secondary py-4">No data</td></tr>':data.salaryByRole.map(r=>`<tr><td><span class="badge bg-primary-lt">${escapeHtml(r.name)}</span></td><td>${r.emp_count}</td><td class="fw-bold">${formatCurrency(r.total_salary)}</td></tr>`).join('')}</tbody></table></div></div></div></div>
      <div class="col-lg-6"><div class="card"><div class="card-header"><h3 class="card-title">Recent Expenses</h3></div><div class="card-body p-0"><div class="table-responsive"><table class="table table-vcenter card-table"><thead><tr><th>Title</th><th>Category</th><th>Amount</th><th>Date</th></tr></thead><tbody>${(!data.recentExpenses||data.recentExpenses.length===0)?'<tr><td colspan="4" class="text-center text-secondary py-4">No expenses</td></tr>':data.recentExpenses.map(e=>`<tr><td>${escapeHtml(e.title)}</td><td><span class="badge bg-warning-lt">${escapeHtml(e.category_name)||'N/A'}</span></td><td class="fw-bold">${formatCurrency(e.amount)}</td><td class="text-secondary">${e.date}</td></tr>`).join('')}</tbody></table></div></div></div></div>
    </div>
  </div>`;

  renderTrendChart(data.monthlyTrend||[]);
  renderCategoryChart(data.expenseByCategory||[]);
}

function renderTrendChart(trend) {
  const c=document.getElementById('trend-chart'); if(!c||!trend.length) { if(c) c.innerHTML='<div class="text-center text-secondary py-4">No data</div>'; return; }
  const max=Math.max(...trend.map(t=>Math.max(t.salaries||0,t.expenses||0)),1), h=200;
  c.innerHTML=`<div style="display:flex;align-items:flex-end;gap:12px;height:${h}px;padding:0 8px">${trend.map(t=>{const sH=((t.salaries||0)/max)*(h-40),eH=((t.expenses||0)/max)*(h-40);return`<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px"><div style="display:flex;gap:3px;align-items:flex-end;width:100%;justify-content:center;height:${h-40}px"><div class="chart-bar" style="width:40%;background:var(--gmn-primary);height:${Math.max(sH,2)}px" title="Salaries: ${formatCurrency(t.salaries)}"></div><div class="chart-bar" style="width:40%;background:var(--gmn-warning);height:${Math.max(eH,2)}px" title="Expenses: ${formatCurrency(t.expenses)}"></div></div><div style="font-size:11px;color:var(--gmn-text-muted);white-space:nowrap">${t.label}</div></div>`;}).join('')}</div><div class="d-flex gap-4 justify-content-center mt-3"><div class="d-flex align-items-center gap-2"><div style="width:12px;height:12px;border-radius:3px;background:var(--gmn-primary)"></div><small class="text-secondary">Salaries</small></div><div class="d-flex align-items-center gap-2"><div style="width:12px;height:12px;border-radius:3px;background:var(--gmn-warning)"></div><small class="text-secondary">Expenses</small></div></div>`;
}

function renderCategoryChart(cats) {
  const c=document.getElementById('expense-category-chart'); if(!c) return;
  if(!cats||!cats.length) { c.innerHTML='<div class="text-center text-secondary py-4">No categories</div>'; return; }
  const total=cats.reduce((s,x)=>s+(x.total||0),0);
  c.innerHTML=cats.map((x,i)=>{const pct=total?((x.total/total)*100).toFixed(1):'0';return`<div class="mb-3"><div class="d-flex justify-content-between mb-1"><span class="fw-medium" style="font-size:0.85rem">${escapeHtml(x.name)}</span><span class="text-secondary" style="font-size:0.85rem">${formatCurrency(x.total)} (${pct}%)</span></div><div class="progress" style="height:5px;border-radius:3px"><div class="progress-bar" style="width:${pct}%;background:${COLORS[i%COLORS.length]};border-radius:3px"></div></div></div>`;}).join('');
}

async function exportDashboard() {
  try {
    const [employees,salaries,expenses] = await Promise.all([window.api.getEmployees(),window.api.getSalaries(),window.api.getExpenses()]);
    const result = await window.api.exportExcel({sheets:[
      {name:'Employees',data:(employees||[]).map(e=>({Name:e.full_name,Role:e.role_name,Contact:e.contact,'Monthly Salary':e.monthly_salary}))},
      {name:'Salaries',data:(salaries||[]).map(s=>({Employee:s.full_name,Amount:s.amount,Month:s.month,Year:s.year,Status:s.status,'Paid Date':s.paid_date||'','Paid By':s.paid_by||''}))},
      {name:'Expenses',data:(expenses||[]).map(e=>({Title:e.title,Category:e.category_name,Amount:e.amount,Date:e.date,Notes:e.notes}))}
    ]});
    if(result) showToast('Report exported!');
  } catch(e) { showToast('Export failed: '+e.message,'error'); }
}

// ══════════════════════════════════════════════════════
// EMPLOYEES
// ══════════════════════════════════════════════════════
async function renderEmployees() {
  document.getElementById('page-actions').innerHTML=`<button class="btn btn-primary" onclick="showEmployeeForm()"><svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Add Employee</button>`;
  const employees=await window.api.getEmployees()||[], roles=await window.api.getRoles()||[];
  document.getElementById('main-content').innerHTML=`<div class="fade-in"><div class="filter-bar"><div class="row g-3 align-items-center"><div class="col-md-6"><div class="search-wrapper"><svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input type="text" class="form-control search-input" placeholder="Search employees..." id="emp-search" oninput="filterEmployees()"></div></div><div class="col-md-3"><select class="form-select" id="emp-role-filter" onchange="filterEmployees()"><option value="">All Roles</option>${roles.map(r=>'<option value="'+r.id+'">'+escapeHtml(r.name)+'</option>').join('')}</select></div><div class="col-md-3 text-end"><span class="text-secondary">${employees.length} employee${employees.length!==1?'s':''}</span></div></div></div><div class="card"><div class="table-responsive"><table class="table table-vcenter card-table"><thead><tr><th>Employee</th><th>Role</th><th>Contact</th><th>Monthly Salary</th><th class="w-1">Actions</th></tr></thead><tbody id="employees-tbody">${employees.length===0?'<tr><td colspan="5"><div class="empty-state"><div class="empty-state-icon"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4-4v2"/><circle cx="9" cy="7" r="4"/></svg></div><h3>No employees yet</h3><p>Add your first employee to get started.</p><button class="btn btn-primary mt-3" onclick="showEmployeeForm()">Add Employee</button></div></td></tr>':employees.map(emp=>`<tr data-name="${escapeHtml(emp.full_name).toLowerCase()}" data-role="${emp.role_id||''}"><td><div class="d-flex align-items-center"><div class="avatar-initials me-3" style="background:${getAvatarColor(emp.full_name)}">${getInitials(emp.full_name)}</div><div class="fw-bold">${escapeHtml(emp.full_name)}</div></div></td><td><span class="badge bg-primary-lt">${escapeHtml(emp.role_name)||'Unassigned'}</span></td><td class="text-secondary">${escapeHtml(emp.contact)||'-'}</td><td class="fw-bold">${formatCurrency(emp.monthly_salary)}</td><td><div class="d-flex gap-1"><button class="action-btn" onclick="showEmployeeForm(${emp.id})" title="Edit"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button><button class="action-btn danger" onclick="handleDeleteEmployee(${emp.id},'${escapeHtml(emp.full_name)}')" title="Delete"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg></button></div></td></tr>`).join('')}</tbody></table></div></div></div>`;
}
function filterEmployees(){const s=(document.getElementById('emp-search')?.value||'').toLowerCase(),r=document.getElementById('emp-role-filter')?.value||'';document.querySelectorAll('#employees-tbody tr[data-name]').forEach(row=>{row.style.display=(row.dataset.name.includes(s)&&(!r||String(row.dataset.role)===String(r)))?'':'none';});}

async function showEmployeeForm(id) {
  const roles=await window.api.getRoles()||[];
  let emp={full_name:'',role_id:'',contact:'',monthly_salary:''};
  if(id){const emps=await window.api.getEmployees()||[];const f=emps.find(e=>e.id===id);if(f)emp=f;}
  showModal(`<div class="modal-header"><h5 class="modal-title">${id?'Edit':'Add'} Employee</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"><form id="employee-form"><div class="row g-3"><div class="col-md-6"><label class="form-label">Full Name *</label><input type="text" class="form-control" name="full_name" value="${escapeHtml(emp.full_name)}" required></div><div class="col-md-6"><label class="form-label">Role</label><select class="form-select" name="role_id"><option value="">Select Role</option>${roles.map(r=>'<option value="'+r.id+'" '+(emp.role_id==r.id?'selected':'')+'>'+escapeHtml(r.name)+'</option>').join('')}</select></div><div class="col-md-6"><label class="form-label">Contact</label><input type="text" class="form-control" name="contact" value="${escapeHtml(emp.contact||'')}"></div><div class="col-md-6"><label class="form-label">Monthly Salary (Rs.)</label><input type="number" class="form-control" name="monthly_salary" value="${emp.monthly_salary||''}" min="0" step="100"></div></div></form></div><div class="modal-footer"><button class="btn" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" id="save-employee-btn">${id?'Update':'Add'} Employee</button></div>`);
  document.getElementById('save-employee-btn').addEventListener('click',()=>saveEmployee(id));
  document.getElementById('employee-form').addEventListener('submit',e=>{e.preventDefault();saveEmployee(id);});
}
async function saveEmployee(id){const form=document.getElementById('employee-form');if(!form)return;const fd=new FormData(form);const name=(fd.get('full_name')||'').trim();if(!name){showToast('Please enter name','error');return;}const data={full_name:name,role_id:fd.get('role_id')?parseInt(fd.get('role_id')):null,contact:(fd.get('contact')||'').trim(),monthly_salary:parseFloat(fd.get('monthly_salary'))||0};try{if(id){data.id=id;await window.api.updateEmployee(data);showToast('Employee updated');}else{await window.api.addEmployee(data);showToast('Employee added');}closeModal();await renderEmployees();}catch(e){showToast('Error: '+e.message,'error');}}
function handleDeleteEmployee(id,name){confirmDelete('Remove "'+name+'"?',async()=>{await window.api.deleteEmployee(id);showToast('Employee removed');await renderEmployees();});}

// ══════════════════════════════════════════════════════
// SALARIES
// ══════════════════════════════════════════════════════
async function renderSalaries() {
  const now=new Date(),cM=String(now.getMonth()+1).padStart(2,'0'),cY=now.getFullYear();
  document.getElementById('page-actions').innerHTML=`<div class="d-flex gap-2"><button class="btn btn-outline-primary" onclick="generateMonthlySalaries()"><svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4"/></svg> Generate Monthly</button><button class="btn btn-primary" onclick="showSalaryForm()"><svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Add Record</button></div>`;
  const salaries=await window.api.getSalaries()||[];
  document.getElementById('main-content').innerHTML=`<div class="fade-in"><div class="filter-bar"><div class="row g-3 align-items-center"><div class="col-md-3"><div class="search-wrapper"><svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input type="text" class="form-control search-input" placeholder="Search..." id="sal-search" oninput="filterSalaries()"></div></div><div class="col-md-2"><select class="form-select" id="sal-month-filter" onchange="filterSalaries()"><option value="">All Months</option>${MONTHS.map((m,i)=>'<option value="'+String(i+1).padStart(2,'0')+'">'+m+'</option>').join('')}</select></div><div class="col-md-2"><select class="form-select" id="sal-year-filter" onchange="filterSalaries()"><option value="">All Years</option>${[cY-1,cY,cY+1].map(y=>'<option value="'+y+'" '+(y===cY?'selected':'')+'>'+y+'</option>').join('')}</select></div><div class="col-md-2"><select class="form-select" id="sal-status-filter" onchange="filterSalaries()"><option value="">All Status</option><option value="paid">Paid</option><option value="unpaid">Unpaid</option></select></div><div class="col-md-3 text-end"><span class="text-secondary">${salaries.length} records</span></div></div></div><div class="card"><div class="table-responsive"><table class="table table-vcenter card-table"><thead><tr><th>Employee</th><th>Amount</th><th>Period</th><th>Status</th><th>Paid Info</th><th class="w-1">Actions</th></tr></thead><tbody id="salaries-tbody">${salaries.length===0?'<tr><td colspan="6"><div class="empty-state"><div class="empty-state-icon"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg></div><h3>No salary records</h3><p>Generate monthly records or add individually.</p><button class="btn btn-primary mt-3" onclick="generateMonthlySalaries()">Generate Monthly</button></div></td></tr>':salaries.map(s=>`<tr data-name="${escapeHtml(s.full_name).toLowerCase()}" data-month="${s.month}" data-year="${s.year}" data-status="${s.status}"><td><div class="d-flex align-items-center"><div class="avatar-initials me-3" style="background:${getAvatarColor(s.full_name)}">${getInitials(s.full_name)}</div><div><div class="fw-bold">${escapeHtml(s.full_name)}</div><div class="text-secondary" style="font-size:0.75rem">${escapeHtml(s.role_name)||''}</div></div></div></td><td class="fw-bold">${formatCurrency(s.amount)}</td><td>${MONTHS[parseInt(s.month)-1]||s.month} ${s.year}</td><td><span class="${s.status==='paid'?'badge-paid':'badge-unpaid'}">${(s.status||'unpaid').toUpperCase()}</span></td><td class="text-secondary" style="font-size:0.8rem">${s.status==='paid'?(s.paid_date?'<div>'+s.paid_date.replace('T',' ').slice(0,16)+'</div>':'')+(s.paid_by?'<div>by <strong>'+escapeHtml(s.paid_by)+'</strong></div>':''):'-'}</td><td><div class="d-flex gap-1">${s.status==='unpaid'?'<button class="action-btn" onclick="markPaid('+s.id+')" title="Mark Paid" style="color:var(--gmn-success)"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg></button>':''}<button class="action-btn" onclick="showSalaryForm(${s.id})" title="Edit"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button><button class="action-btn danger" onclick="handleDeleteSalary(${s.id})" title="Delete"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg></button></div></td></tr>`).join('')}</tbody></table></div></div></div>`;
  filterSalaries();
}
function filterSalaries(){const s=(document.getElementById('sal-search')?.value||'').toLowerCase(),mo=document.getElementById('sal-month-filter')?.value||'',yr=document.getElementById('sal-year-filter')?.value||'',st=document.getElementById('sal-status-filter')?.value||'';document.querySelectorAll('#salaries-tbody tr[data-name]').forEach(row=>{row.style.display=(row.dataset.name.includes(s)&&(!mo||row.dataset.month===mo)&&(!yr||String(row.dataset.year)===String(yr))&&(!st||row.dataset.status===st))?'':'none';});}

async function showSalaryForm(id){const employees=await window.api.getEmployees()||[];let sal={employee_id:'',amount:'',month:'',year:new Date().getFullYear(),status:'unpaid',notes:''};if(id){const sals=await window.api.getSalaries()||[];const f=sals.find(s=>s.id===id);if(f)sal=f;}const now=new Date(),cM=String(now.getMonth()+1).padStart(2,'0');showModal(`<div class="modal-header"><h5 class="modal-title">${id?'Edit':'Add'} Salary Record</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"><form id="salary-form"><div class="row g-3"><div class="col-md-6"><label class="form-label">Employee *</label><select class="form-select" name="employee_id" id="sal-emp-sel" required><option value="">Select</option>${employees.map(e=>'<option value="'+e.id+'" data-salary="'+(e.monthly_salary||0)+'" '+(sal.employee_id==e.id?'selected':'')+'>'+escapeHtml(e.full_name)+'</option>').join('')}</select></div><div class="col-md-6"><label class="form-label">Amount (Rs.) *</label><input type="number" class="form-control" name="amount" value="${sal.amount||''}" min="0" step="100" required></div><div class="col-md-4"><label class="form-label">Month *</label><select class="form-select" name="month" required>${MONTHS.map((m,i)=>'<option value="'+String(i+1).padStart(2,'0')+'" '+((sal.month||cM)==String(i+1).padStart(2,'0')?'selected':'')+'>'+m+'</option>').join('')}</select></div><div class="col-md-4"><label class="form-label">Year *</label><input type="number" class="form-control" name="year" value="${sal.year||now.getFullYear()}" min="2020" max="2030" required></div><div class="col-md-4"><label class="form-label">Status</label><select class="form-select" name="status"><option value="unpaid" ${sal.status==='unpaid'?'selected':''}>Unpaid</option><option value="paid" ${sal.status==='paid'?'selected':''}>Paid</option></select></div><div class="col-12"><label class="form-label">Notes</label><textarea class="form-control" name="notes" rows="2">${escapeHtml(sal.notes||'')}</textarea></div></div></form></div><div class="modal-footer"><button class="btn" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" id="save-salary-btn">${id?'Update':'Add'} Record</button></div>`);
  document.getElementById('sal-emp-sel').addEventListener('change',function(){const o=this.options[this.selectedIndex];const a=document.querySelector('#salary-form [name="amount"]');if(o&&o.dataset.salary&&!a.value)a.value=o.dataset.salary;});
  document.getElementById('save-salary-btn').addEventListener('click',()=>saveSalary(id));document.getElementById('salary-form').addEventListener('submit',e=>{e.preventDefault();saveSalary(id);});}
async function saveSalary(id){const form=document.getElementById('salary-form');if(!form)return;const fd=new FormData(form);if(!fd.get('employee_id')||!fd.get('amount')){showToast('Fill required fields','error');return;}const data={employee_id:parseInt(fd.get('employee_id')),amount:parseFloat(fd.get('amount')),month:fd.get('month'),year:parseInt(fd.get('year')),status:fd.get('status')||'unpaid',notes:(fd.get('notes')||'').trim()};try{if(id){data.id=id;await window.api.updateSalary(data);showToast('Record updated');}else{await window.api.addSalary(data);showToast('Record added');}closeModal();await renderSalaries();}catch(e){showToast('Error: '+e.message,'error');}}
async function markPaid(id){try{await window.api.markSalaryPaid(id);showToast('Marked as paid');await renderSalaries();}catch(e){showToast('Error: '+e.message,'error');}}
function handleDeleteSalary(id){confirmDelete('Delete this salary record?',async()=>{await window.api.deleteSalary(id);showToast('Deleted');await renderSalaries();});}
async function generateMonthlySalaries(){try{const employees=await window.api.getEmployees()||[];if(!employees.length){showToast('Add employees first','warning');return;}const now=new Date(),month=String(now.getMonth()+1).padStart(2,'0'),year=now.getFullYear();const existing=await window.api.getSalaries({month,year})||[];const ids=new Set(existing.map(s=>s.employee_id));let added=0;for(const emp of employees){if(!ids.has(emp.id)&&emp.monthly_salary>0){await window.api.addSalary({employee_id:emp.id,amount:emp.monthly_salary,month,year,status:'unpaid',notes:'Auto-generated'});added++;}}showToast(added>0?`Generated ${added} records for ${MONTHS[parseInt(month)-1]} ${year}`:'All records exist for this month','info');await renderSalaries();}catch(e){showToast('Error: '+e.message,'error');}}

// ══════════════════════════════════════════════════════
// EXPENSES
// ══════════════════════════════════════════════════════
async function renderExpenses() {
  document.getElementById('page-actions').innerHTML=`<button class="btn btn-primary" onclick="showExpenseForm()"><svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Add Expense</button>`;
  const expenses=await window.api.getExpenses()||[],categories=await window.api.getExpenseCategories()||[];
  const total=expenses.reduce((s,e)=>s+(e.amount||0),0);
  document.getElementById('main-content').innerHTML=`<div class="fade-in"><div class="filter-bar"><div class="row g-3 align-items-center"><div class="col-md-3"><div class="search-wrapper"><svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input type="text" class="form-control search-input" placeholder="Search..." id="exp-search" oninput="filterExpensesView()"></div></div><div class="col-md-2"><select class="form-select" id="exp-cat-filter" onchange="filterExpensesView()"><option value="">All Categories</option>${categories.map(c=>'<option value="'+c.id+'">'+escapeHtml(c.name)+'</option>').join('')}</select></div><div class="col-md-2"><input type="date" class="form-control" id="exp-from" onchange="filterExpensesView()"></div><div class="col-md-2"><input type="date" class="form-control" id="exp-to" onchange="filterExpensesView()"></div><div class="col-md-3 text-end"><span class="text-secondary">${expenses.length} expenses &bull; <strong>${formatCurrency(total)}</strong></span></div></div></div><div class="card"><div class="table-responsive"><table class="table table-vcenter card-table"><thead><tr><th>Title</th><th>Category</th><th>Amount</th><th>Date</th><th>Notes</th><th class="w-1">Actions</th></tr></thead><tbody id="expenses-tbody">${expenses.length===0?'<tr><td colspan="6"><div class="empty-state"><div class="empty-state-icon"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg></div><h3>No expenses</h3><p>Start tracking expenses here.</p><button class="btn btn-primary mt-3" onclick="showExpenseForm()">Add Expense</button></div></td></tr>':expenses.map(ex=>`<tr data-title="${escapeHtml(ex.title).toLowerCase()}" data-cat="${ex.category_id||''}" data-date="${ex.date}"><td class="fw-bold">${escapeHtml(ex.title)}</td><td><span class="badge bg-warning-lt">${escapeHtml(ex.category_name)||'Uncategorized'}</span></td><td class="fw-bold">${formatCurrency(ex.amount)}</td><td class="text-secondary">${ex.date}</td><td class="text-secondary">${ex.notes?(ex.notes.length>30?escapeHtml(ex.notes.slice(0,30))+'...':escapeHtml(ex.notes)):'-'}</td><td><div class="d-flex gap-1"><button class="action-btn" onclick="showExpenseForm(${ex.id})" title="Edit"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button><button class="action-btn danger" onclick="handleDeleteExpense(${ex.id})" title="Delete"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg></button></div></td></tr>`).join('')}</tbody></table></div></div></div>`;
}
function filterExpensesView(){const s=(document.getElementById('exp-search')?.value||'').toLowerCase(),cat=document.getElementById('exp-cat-filter')?.value||'',from=document.getElementById('exp-from')?.value||'',to=document.getElementById('exp-to')?.value||'';document.querySelectorAll('#expenses-tbody tr[data-title]').forEach(row=>{row.style.display=(row.dataset.title.includes(s)&&(!cat||String(row.dataset.cat)===String(cat))&&(!from||row.dataset.date>=from)&&(!to||row.dataset.date<=to))?'':'none';});}

async function showExpenseForm(id){const categories=await window.api.getExpenseCategories()||[];let exp={title:'',category_id:'',amount:'',date:new Date().toISOString().slice(0,10),notes:''};if(id){const exps=await window.api.getExpenses()||[];const f=exps.find(e=>e.id===id);if(f)exp=f;}showModal(`<div class="modal-header"><h5 class="modal-title">${id?'Edit':'Add'} Expense</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"><form id="expense-form"><div class="row g-3"><div class="col-md-6"><label class="form-label">Title *</label><input type="text" class="form-control" name="title" value="${escapeHtml(exp.title)}" required></div><div class="col-md-6"><label class="form-label">Category</label><select class="form-select" name="category_id"><option value="">Select</option>${categories.map(c=>'<option value="'+c.id+'" '+(exp.category_id==c.id?'selected':'')+'>'+escapeHtml(c.name)+'</option>').join('')}</select></div><div class="col-md-6"><label class="form-label">Amount (Rs.) *</label><input type="number" class="form-control" name="amount" value="${exp.amount||''}" min="0" required></div><div class="col-md-6"><label class="form-label">Date *</label><input type="date" class="form-control" name="date" value="${exp.date}" required></div><div class="col-12"><label class="form-label">Notes</label><textarea class="form-control" name="notes" rows="2">${escapeHtml(exp.notes||'')}</textarea></div></div></form></div><div class="modal-footer"><button class="btn" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" id="save-expense-btn">${id?'Update':'Add'} Expense</button></div>`);
  document.getElementById('save-expense-btn').addEventListener('click',()=>saveExpense(id));document.getElementById('expense-form').addEventListener('submit',e=>{e.preventDefault();saveExpense(id);});}
async function saveExpense(id){const form=document.getElementById('expense-form');if(!form)return;const fd=new FormData(form);if(!(fd.get('title')||'').trim()||!fd.get('amount')){showToast('Fill required fields','error');return;}const data={title:fd.get('title').trim(),category_id:fd.get('category_id')?parseInt(fd.get('category_id')):null,amount:parseFloat(fd.get('amount')),date:fd.get('date'),notes:(fd.get('notes')||'').trim()};try{if(id){data.id=id;await window.api.updateExpense(data);showToast('Expense updated');}else{await window.api.addExpense(data);showToast('Expense added');}closeModal();await renderExpenses();}catch(e){showToast('Error: '+e.message,'error');}}
function handleDeleteExpense(id){confirmDelete('Delete this expense?',async()=>{await window.api.deleteExpense(id);showToast('Deleted');await renderExpenses();});}

// ══════════════════════════════════════════════════════
// AUDIT LOG
// ══════════════════════════════════════════════════════
async function renderAuditLog() {
  document.getElementById('page-actions').innerHTML='';
  const logs=await window.api.getAuditLog(100)||[];
  document.getElementById('main-content').innerHTML=`<div class="fade-in"><div class="card"><div class="card-header"><h3 class="card-title">Activity History</h3><div class="card-actions"><span class="text-secondary">${logs.length} entries</span></div></div><div class="table-responsive"><table class="table table-vcenter card-table"><thead><tr><th>Action</th><th>Details</th><th>Performed By</th><th>Date & Time</th></tr></thead><tbody>${logs.length===0?'<tr><td colspan="4" class="text-center text-secondary py-4">No activity recorded</td></tr>':logs.map(l=>{let cls='';const a=(l.action||'').toLowerCase();if(a.includes('login')||a.includes('logout'))cls='login';else if(a.includes('add')||a.includes('generate'))cls='add';else if(a.includes('update')||a.includes('change'))cls='update';else if(a.includes('delete'))cls='delete';else if(a.includes('paid'))cls='paid';return`<tr class="audit-row"><td><span class="audit-action ${cls}">${escapeHtml(l.action)}</span></td><td>${escapeHtml(l.details)}</td><td class="fw-medium">${escapeHtml(l.performed_by)}</td><td class="text-secondary">${(l.performed_at||'').replace('T',' ').slice(0,19)}</td></tr>`;}).join('')}</tbody></table></div></div></div>`;
}

// ══════════════════════════════════════════════════════
// SETTINGS
// ══════════════════════════════════════════════════════
async function renderSettings() {
  document.getElementById('page-actions').innerHTML='';
  const roles=await window.api.getRoles()||[],categories=await window.api.getExpenseCategories()||[];
  const isDark=document.documentElement.getAttribute('data-bs-theme')==='dark';
  document.getElementById('main-content').innerHTML=`<div class="fade-in"><div class="row row-deck row-cards">
    <div class="col-lg-6"><div class="card"><div class="card-header"><h3 class="card-title">Appearance</h3></div><div class="card-body"><div class="d-flex align-items-center justify-content-between"><div><h4 class="mb-1">Dark Mode</h4><p class="text-secondary mb-0">Switch theme</p></div><label class="form-check form-switch"><input class="form-check-input" type="checkbox" id="theme-toggle" ${isDark?'checked':''}></label></div></div></div></div>
    <div class="col-lg-6"><div class="card"><div class="card-header"><h3 class="card-title">Security</h3></div><div class="card-body"><div class="d-flex gap-2 flex-wrap"><button class="btn btn-outline-primary" onclick="showChangePassword()"><svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg> Change Password</button><button class="btn btn-outline-primary" onclick="createBackup()"><svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Backup</button><button class="btn btn-outline-warning" onclick="restoreBackup()"><svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> Restore</button></div></div></div></div>
    <div class="col-lg-6"><div class="card"><div class="card-header"><h3 class="card-title">Employee Roles</h3><div class="card-actions"><button class="btn btn-primary btn-sm" onclick="showRoleModal()">+ Add Role</button></div></div><div class="card-body"><div class="d-flex flex-wrap gap-2" id="roles-container">${roles.map(r=>`<div class="tag-item"><span>${escapeHtml(r.name)}</span><span class="tag-remove" onclick="showRoleModal(${r.id},'${escapeHtml(r.name)}')" title="Edit"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></span><span class="tag-remove" onclick="removeRole(${r.id},'${escapeHtml(r.name)}')" title="Delete"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></span></div>`).join('')}</div>${roles.length===0?'<p class="text-secondary mt-2">No roles defined.</p>':''}</div></div></div>
    <div class="col-lg-6"><div class="card"><div class="card-header"><h3 class="card-title">Expense Categories</h3><div class="card-actions"><button class="btn btn-primary btn-sm" onclick="showCategoryModal()">+ Add Category</button></div></div><div class="card-body"><div class="d-flex flex-wrap gap-2">${categories.map(c=>`<div class="tag-item"><span>${escapeHtml(c.name)}</span><span class="tag-remove" onclick="showCategoryModal(${c.id},'${escapeHtml(c.name)}')" title="Edit"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></span><span class="tag-remove" onclick="removeCategory(${c.id},'${escapeHtml(c.name)}')" title="Delete"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></span></div>`).join('')}</div>${categories.length===0?'<p class="text-secondary mt-2">No categories defined.</p>':''}</div></div></div>
  </div></div>`;
  document.getElementById('theme-toggle').addEventListener('change',function(){toggleTheme(this.checked);});
}

function toggleTheme(dark){document.documentElement.setAttribute('data-bs-theme',dark?'dark':'light');localStorage.setItem('gmn-theme',dark?'dark':'light');}
(function(){const s=localStorage.getItem('gmn-theme');if(s)document.documentElement.setAttribute('data-bs-theme',s);})();

// Role modal (proper modal instead of prompt)
function showRoleModal(id, currentName) {
  showModal(`<div class="modal-header"><h5 class="modal-title">${id?'Edit':'Add'} Role</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"><form id="role-form"><label class="form-label">Role Name *</label><input type="text" class="form-control" name="role_name" value="${escapeHtml(currentName||'')}" required placeholder="e.g. Video Editor"></form></div><div class="modal-footer"><button class="btn" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" id="save-role-btn">${id?'Update':'Add'} Role</button></div>`);
  document.getElementById('save-role-btn').addEventListener('click', async () => {
    const name = document.querySelector('#role-form [name="role_name"]').value.trim();
    if(!name){showToast('Enter role name','error');return;}
    try{if(id){await window.api.updateRole({id,name});}else{await window.api.addRole(name);}showToast(id?'Role updated':'Role added');closeModal();await renderSettings();}catch(e){showToast('Error: '+e.message,'error');}
  });
  document.getElementById('role-form').addEventListener('submit',e=>{e.preventDefault();document.getElementById('save-role-btn').click();});
}
function removeRole(id,name){confirmDelete('Delete role "'+name+'"?',async()=>{await window.api.deleteRole(id);showToast('Role deleted');await renderSettings();});}

// Category modal
function showCategoryModal(id, currentName) {
  showModal(`<div class="modal-header"><h5 class="modal-title">${id?'Edit':'Add'} Category</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"><form id="cat-form"><label class="form-label">Category Name *</label><input type="text" class="form-control" name="cat_name" value="${escapeHtml(currentName||'')}" required placeholder="e.g. Equipment"></form></div><div class="modal-footer"><button class="btn" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" id="save-cat-btn">${id?'Update':'Add'} Category</button></div>`);
  document.getElementById('save-cat-btn').addEventListener('click', async () => {
    const name = document.querySelector('#cat-form [name="cat_name"]').value.trim();
    if(!name){showToast('Enter category name','error');return;}
    try{if(id){await window.api.updateExpenseCategory({id,name});}else{await window.api.addExpenseCategory(name);}showToast(id?'Category updated':'Category added');closeModal();await renderSettings();}catch(e){showToast('Error: '+e.message,'error');}
  });
  document.getElementById('cat-form').addEventListener('submit',e=>{e.preventDefault();document.getElementById('save-cat-btn').click();});
}
function removeCategory(id,name){confirmDelete('Delete category "'+name+'"?',async()=>{await window.api.deleteExpenseCategory(id);showToast('Category deleted');await renderSettings();});}

// Change password modal
function showChangePassword() {
  showModal(`<div class="modal-header"><h5 class="modal-title">Change Password</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"><form id="pw-form"><div class="mb-3"><label class="form-label">Current Password *</label><input type="password" class="form-control" name="old_pw" required></div><div class="mb-3"><label class="form-label">New Password *</label><input type="password" class="form-control" name="new_pw" required minlength="4"></div><div class="mb-3"><label class="form-label">Confirm New Password *</label><input type="password" class="form-control" name="confirm_pw" required></div></form></div><div class="modal-footer"><button class="btn" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" id="save-pw-btn">Update Password</button></div>`);
  document.getElementById('save-pw-btn').addEventListener('click', async () => {
    const form=document.getElementById('pw-form');const fd=new FormData(form);
    if(fd.get('new_pw')!==fd.get('confirm_pw')){showToast('Passwords do not match','error');return;}
    try{await window.api.changePassword(fd.get('old_pw'),fd.get('new_pw'));showToast('Password updated');closeModal();}catch(e){showToast(e.message||'Error changing password','error');}
  });
}

async function createBackup(){try{const r=await window.api.createBackup();if(r)showToast('Backup created!');}catch(e){showToast('Failed: '+e.message,'error');}}
async function restoreBackup(){try{const r=await window.api.restoreBackup();if(r)showToast('Backup restored!');}catch(e){showToast('Failed: '+e.message,'error');}}

// ── Initialize ──
document.addEventListener('DOMContentLoaded', () => {
  initLogin();
});
