// ===== APP STATE =====
let currentUser = null;
let pendingAnalysis = null;
let uploadedFile = null;

// ===== NORMALIZE REPORT =====
// Maps DB column names (snake_case + integers) to frontend-friendly format
function normalizeReport(r) {
  return {
    ...r,
    notify_police:  Boolean(r.notify_police),
    low_confidence: Boolean(r.low_confidence),
    icon: r.icon || ISSUE_META[r.issue_type]?.icon || '📋',
    date: r.date || (r.created_at ? r.created_at.split('T')[0] : ''),
    location: r.location || '',
    landmark: r.landmark || ''
  };
}

// ===== NAVIGATION =====
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => { p.classList.remove('active'); p.classList.add('hidden'); });
  const el = document.getElementById(id);
  el.classList.remove('hidden');
  el.classList.add('active');
}

function showLogin(type) {
  document.getElementById('modal-login').classList.remove('hidden');
  document.getElementById('login-citizen').classList.add('hidden');
  document.getElementById('login-admin').classList.add('hidden');
  document.getElementById(`login-${type}`).classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-login').classList.add('hidden');
}

function logout() {
  currentUser = null;
  pendingAnalysis = null;
  uploadedFile = null;
  showPage('page-landing');
}

// ===== LOGIN =====
async function loginCitizen() {
  const email = document.getElementById('c-email').value.trim();
  const pass  = document.getElementById('c-pass').value;
  try {
    const user = await apiLogin(email, pass);
    currentUser = { type: 'citizen', ...user };
    CITIZEN_DATA.name = user.name;
    // Load reports from API
    const reports = await apiFetchReports();
    CITIZEN_DATA.reports = reports;
    closeModal();
    showPage('page-citizen');
    citizenTab('my-reports');
    renderCitizenReports();
    showToast(`Welcome back, ${user.name.split(' ')[0]}! 👋`, 'success');
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
  }
}

async function loginAdmin() {
  const role = document.getElementById('admin-role').value;
  // Map role to demo email
  const emailMap = {
    super_admin: 'admin@city.gov',
    department_admin: 'roads@city.gov',
    police: 'police@city.gov'
  };
  try {
    const user = await apiLogin(emailMap[role], 'admin2024');
    currentUser = { type: 'admin', role: user.role, ...user };
    closeModal();
    showPage('page-admin');
    const roleLabels = { super_admin:'Super Admin', department_admin:'Dept. Admin (Roads)', police:'Police User' };
    document.getElementById('admin-name-display').textContent = roleLabels[user.role];
    document.getElementById('admin-role-display').textContent = user.role.replace('_', ' ');
    document.getElementById('admin-scope-label').textContent = {
      super_admin: 'All departments · Full access',
      department_admin: 'Roads Department · Scoped access',
      police: 'High-severity & flagged reports'
    }[user.role];
    adminTab('reports');
    renderAdminStats();
    renderAdminReports();
    showToast(`Logged in as ${roleLabels[user.role]}`, 'info');
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
  }
}

// ===== CITIZEN TABS =====
function citizenTab(name) {
  ['my-reports', 'new-report', 'chat', 'analytics'].forEach(t => {
    document.getElementById(`tab-${t}`).classList.remove('active');
    document.getElementById(`tab-${t}`).classList.add('hidden');
    document.getElementById(`nav-${t}`).classList.remove('active');
  });
  document.getElementById(`tab-${name}`).classList.remove('hidden');
  document.getElementById(`tab-${name}`).classList.add('active');
  document.getElementById(`nav-${name}`).classList.add('active');
  if (name === 'analytics') renderCitizenAnalytics();
}

// ===== ADMIN TABS =====
function adminTab(name) {
  ['reports', 'analytics', 'chat'].forEach(t => {
    document.getElementById(`tab-admin-${t}`).classList.remove('active');
    document.getElementById(`tab-admin-${t}`).classList.add('hidden');
    document.getElementById(`nav-admin-${t}`).classList.remove('active');
  });
  document.getElementById(`tab-admin-${name}`).classList.remove('hidden');
  document.getElementById(`tab-admin-${name}`).classList.add('active');
  document.getElementById(`nav-admin-${name}`).classList.add('active');
  if (name === 'analytics') renderAdminAnalytics();
}

// ===== RENDER CITIZEN REPORTS =====
async function renderCitizenReports() {
  const container = document.getElementById('citizen-report-list');
  try {
    if (getToken()) {
      const reports = await apiFetchReports();
      CITIZEN_DATA.reports = reports;
    }
  } catch { /* use cached */ }
  const reports = CITIZEN_DATA.reports;
  container.innerHTML = reports.length
    ? reports.map(r => reportCardHTML(normalizeReport(r), false)).join('')
    : '<p style="color:var(--text2)">No reports yet. Submit your first one!</p>';
}

// ===== RENDER ADMIN REPORTS =====
async function renderAdminReports() {
  const container = document.getElementById('admin-report-list');
  const dept   = document.getElementById('filter-dept')?.value;
  const status = document.getElementById('filter-status')?.value;
  const sev    = document.getElementById('filter-sev')?.value;

  let data;
  try {
    const filters = {};
    if (dept   && dept   !== 'all') filters.dept = dept;
    if (status && status !== 'all') filters.status = status;
    if (sev    && sev    !== 'all') filters.severity = sev;
    data = await apiFetchReports(filters);
  } catch {
    // fallback to mock
    data = getAdminScopedReports(currentUser?.role || 'super_admin');
    if (dept   && dept   !== 'all') data = data.filter(r => r.department === dept);
    if (status && status !== 'all') data = data.filter(r => r.status === status);
    if (sev === 'high') data = data.filter(r => r.severity_score >= 7);
    else if (sev === 'mid') data = data.filter(r => r.severity_score >= 4 && r.severity_score <= 6);
    else if (sev === 'low') data = data.filter(r => r.severity_score <= 3);
  }
  data.sort((a, b) => b.severity_score - a.severity_score);
  container.innerHTML = data.length
    ? data.map(r => reportCardHTML(normalizeReport(r), true)).join('')
    : '<p style="color:var(--text2)">No reports match the selected filters.</p>';
}

function reportCardHTML(r, isAdmin) {
  const sev = r.severity_score;
  const sevClass = sev >= 7 ? 'sev-high' : sev >= 4 ? 'sev-mid' : 'sev-low';
  const statusClass = r.status.replace(' ', '\\ ');
  const barColor = sev >= 7 ? '#ef4444' : sev >= 4 ? '#eab308' : '#22c55e';
  const barW = (sev / 10 * 100).toFixed(0);

  return `
  <div class="report-card glass" onclick="openDrawer('${r.id}', ${isAdmin})" style="cursor:pointer">
    <div class="report-card-icon">${r.icon || ISSUE_META[r.issue_type]?.icon || '📋'}</div>
    <div class="report-card-body">
      <div class="report-card-title">${ISSUE_META[r.issue_type]?.label || r.issue_type} — ${r.landmark}</div>
      <div class="report-card-meta">
        <span>📍 ${r.location}</span>
        <span>📅 ${r.date}</span>
        ${isAdmin ? `<span>🏛 ${r.department}</span>` : ''}
        <span>ID: ${r.id}</span>
      </div>
      <div style="margin-top:10px;font-size:13px;color:var(--text2);line-height:1.5">${r.citizen_summary}</div>
      <div class="sev-bar" style="margin-top:8px">
        <div class="sev-bar-fill" style="width:${barW}%;background:${barColor}"></div>
      </div>
    </div>
    <div class="report-card-right">
      <span class="sev-badge ${sevClass}">SEV ${sev}</span>
      <span class="status-pill status-${statusClass}">${r.status}</span>
      ${r.notify_police ? '<span class="police-tag">🚔 Police Notified</span>' : ''}
      ${r.low_confidence ? '<span class="police-tag" style="color:#f97316;background:rgba(249,115,22,.15)">⚠ Low Confidence</span>' : ''}
    </div>
  </div>`;
}

// ===== REPORT DETAIL DRAWER =====
function openDrawer(reportId, isAdmin) {
  const r = REPORTS.find(x => x.id === reportId);
  if (!r) return;
  const sev = r.severity_score;
  const barColor = sev >= 7 ? '#ef4444' : sev >= 4 ? '#eab308' : '#22c55e';

  const statusOrder = ['Open', 'In Progress', 'Resolved'];
  const timelineHTML = statusOrder.map(s => {
    const isDone = statusOrder.indexOf(r.status) > statusOrder.indexOf(s);
    const isActive = r.status === s;
    const cls = isDone ? 'done' : isActive ? 'active' : 'pending';
    return `<div class="timeline-item">
      <div class="timeline-dot ${cls}"></div>
      <div class="timeline-text"><strong>${s}</strong><span>${isDone ? 'Completed' : isActive ? 'Current stage' : 'Pending'}</span></div>
    </div>`;
  }).join('');

  const adminControls = isAdmin ? `
    <div class="drawer-section">
      <div class="drawer-section-label">Update Status</div>
      <select class="drawer-status-select" id="drawer-status-sel">
        ${statusOrder.map(s => `<option value="${s}" ${r.status===s?'selected':''}>${s}</option>`).join('')}
      </select>
      <div style="margin-top:10px">
        <button class="btn-primary drawer-update-btn" onclick="updateReportStatus('${r.id}')">Save Status</button>
      </div>
    </div>` : '';

  document.getElementById('drawer-title').innerHTML = `${r.icon} ${ISSUE_META[r.issue_type]?.label} <span style="font-size:13px;color:var(--text2);font-weight:400">· ${r.id}</span>`;
  document.getElementById('drawer-body').innerHTML = `
    <div class="drawer-section" style="text-align:center">
      <div class="drawer-big-icon">${r.icon}</div>
      <div style="font-weight:700;font-size:16px">${ISSUE_META[r.issue_type]?.label}</div>
      <div style="color:var(--text2);font-size:13px;margin-top:4px">${r.department}</div>
    </div>
    <div class="drawer-section">
      <div class="drawer-section-label">Summary</div>
      <div class="drawer-section-value">${r.citizen_summary}</div>
    </div>
    <div class="drawer-section">
      <div class="drawer-section-label">Location</div>
      <div class="drawer-section-value">📍 ${r.landmark}<br/><span style="color:var(--text2);font-size:12px">${r.location}</span></div>
    </div>
    <div class="drawer-section" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      <div><div class="drawer-section-label">Severity</div><div style="font-size:22px;font-weight:800;color:${barColor}">${sev}<span style="font-size:14px;font-weight:400;color:var(--text2)">/10</span></div></div>
      <div><div class="drawer-section-label">Date Filed</div><div class="drawer-section-value">${r.date}</div></div>
    </div>
    <div class="drawer-section">
      <div class="drawer-section-label">Progress Timeline</div>
      <div class="timeline">${timelineHTML}</div>
    </div>
    ${r.notify_police ? '<div class="drawer-section" style="border-color:rgba(129,140,248,.4);background:rgba(129,140,248,.07)"><div class="drawer-section-label">🚔 Police Notification</div><div class="drawer-section-value">This report has been flagged for police awareness due to public safety risk.</div></div>' : ''}
    ${adminControls}
  `;

  document.getElementById('report-drawer-overlay').classList.remove('hidden');
  const drawer = document.getElementById('report-drawer');
  drawer.classList.remove('hidden');
  setTimeout(() => drawer.classList.add('open'), 10);
}

function closeDrawer(e) {
  if (e && e.target !== document.getElementById('report-drawer-overlay')) return;
  const drawer = document.getElementById('report-drawer');
  drawer.classList.remove('open');
  setTimeout(() => {
    drawer.classList.add('hidden');
    document.getElementById('report-drawer-overlay').classList.add('hidden');
  }, 300);
}

async function updateReportStatus(reportId) {
  const newStatus = document.getElementById('drawer-status-sel').value;
  try {
    await apiUpdateStatus(reportId, newStatus);
  } catch { /* offline */ }
  // Update local data
  const r = REPORTS.find(x => x.id === reportId);
  if (r) r.status = newStatus;
  const cr = CITIZEN_DATA.reports.find(x => x.id === reportId);
  if (cr) cr.status = newStatus;
  closeDrawer();
  renderAdminReports();
  renderAdminStats();
  renderCitizenReports();
  showToast(`✅ ${reportId} updated to "${newStatus}"`, 'success');
}

// ===== ADMIN STATS =====
async function renderAdminStats() {
  const container = document.getElementById('admin-stats-bar');
  let stats;
  try {
    stats = await apiFetchStats();
  } catch {
    const data = getAdminScopedReports(currentUser?.role || 'super_admin');
    stats = {
      total: data.length,
      open: data.filter(r=>r.status==='Open').length,
      in_progress: data.filter(r=>r.status==='In Progress').length,
      resolved: data.filter(r=>r.status==='Resolved').length,
      high_sev: data.filter(r=>r.severity_score>=7).length,
      police_flagged: data.filter(r=>r.notify_police).length
    };
  }
  const items = [
    { val: stats.total,          lbl: 'Total Reports',   color: '#2563eb' },
    { val: stats.open,           lbl: 'Open',            color: '#dc2626' },
    { val: stats.in_progress,    lbl: 'In Progress',     color: '#ca8a04' },
    { val: stats.resolved,       lbl: 'Resolved',        color: '#16a34a' },
    { val: stats.high_sev,       lbl: 'High Severity',   color: '#f97316' },
    { val: stats.police_flagged, lbl: 'Police Notified', color: '#7c3aed' },
  ];
  container.innerHTML = items.map(s =>
    `<div class="stat-card">
      <div class="stat-val" style="color:${s.color}">${s.val}</div>
      <div class="stat-lbl2">${s.lbl}</div>
    </div>`).join('');
}

// ===== FILE UPLOAD =====
function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  uploadedFile = file;
  const reader = new FileReader();
  reader.onload = (e) => {
    document.getElementById('preview-img').src = e.target.result;
    document.getElementById('upload-zone').classList.add('hidden');
    document.getElementById('image-preview-box').classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

function removeImage() {
  uploadedFile = null;
  document.getElementById('file-input').value = '';
  document.getElementById('upload-zone').classList.remove('hidden');
  document.getElementById('image-preview-box').classList.add('hidden');
}

// Drag & drop
document.addEventListener('DOMContentLoaded', () => {
  const zone = document.getElementById('upload-zone');
  if (zone) {
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.style.borderColor = 'var(--accent)'; });
    zone.addEventListener('dragleave', () => { zone.style.borderColor = ''; });
    zone.addEventListener('drop', e => {
      e.preventDefault();
      zone.style.borderColor = '';
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) {
        uploadedFile = file;
        const reader = new FileReader();
        reader.onload = (ev) => {
          document.getElementById('preview-img').src = ev.target.result;
          zone.classList.add('hidden');
          document.getElementById('image-preview-box').classList.remove('hidden');
        };
        reader.readAsDataURL(file);
      }
    });
  }
});

// ===== ANALYZE REPORT (Mode 1) =====
function analyzeReport() {
  const location = document.getElementById('report-lat').value.trim();
  const landmark = document.getElementById('report-landmark').value.trim();
  const note = document.getElementById('report-note').value.trim();
  const dupes = document.getElementById('report-dupes').value;

  showAILoading(true);
  animateLoadingSteps();

  setTimeout(() => {
    const result = analyzeReportAI({
      imageFile: uploadedFile,
      location, landmark,
      citizenNote: note,
      duplicateReports: dupes
    });
    pendingAnalysis = { ...result, location, landmark, date: new Date().toISOString().split('T')[0] };
    showAILoading(false);
    renderAIResult(result);
  }, 2200);
}

function renderAIResult(r) {
  const box = document.getElementById('ai-result-box');
  const content = document.getElementById('ai-result-content');
  const sev = r.severity_score;
  const barColor = sev >= 7 ? '#ef4444' : sev >= 4 ? '#eab308' : '#22c55e';

  content.innerHTML = `
    <div class="result-summary">${r.citizen_summary}</div>
    <div class="result-grid">
      <div class="result-item">
        <div class="result-label">Issue Type</div>
        <div class="result-value">${ISSUE_META[r.issue_type]?.icon} ${ISSUE_META[r.issue_type]?.label}</div>
      </div>
      <div class="result-item">
        <div class="result-label">Severity Score</div>
        <div class="result-value" style="color:${barColor}">${sev} / 10</div>
        <div class="sev-bar"><div class="sev-bar-fill" style="width:${sev*10}%;background:${barColor}"></div></div>
      </div>
      <div class="result-item">
        <div class="result-label">Assigned Department</div>
        <div class="result-value">🏛 ${r.department}</div>
      </div>
      <div class="result-item">
        <div class="result-label">Police Notification</div>
        <div class="result-value">${r.notify_police ? '🚔 Yes — flagged' : '✅ Not required'}</div>
      </div>
    </div>
    ${r.low_confidence ? '<div style="background:rgba(249,115,22,.1);border:1px solid rgba(249,115,22,.3);border-radius:8px;padding:10px 14px;font-size:13px;margin-bottom:16px">⚠ <strong>Low confidence:</strong> Issue type unclear. Forwarded to General Grievance Cell for manual review.</div>' : ''}
    <div style="font-size:12px;color:var(--text2);margin-bottom:16px"><strong>Internal note:</strong> ${r.reasoning}</div>
  `;
  box.classList.remove('hidden');
  box.scrollIntoView({ behavior: 'smooth' });
}

async function submitReport() {
  if (!pendingAnalysis) return;
  try {
    const newReport = await apiCreateReport(pendingAnalysis);
    CITIZEN_DATA.reports.unshift(newReport);
    REPORTS.push(newReport);
    showToast(`✅ ${newReport.id} submitted — assigned to ${newReport.department}`, 'success');
  } catch {
    // Fallback: create locally
    const newReport = {
      id: `RPT-${String(REPORTS.length + 1).padStart(3, '0')}`,
      citizen_id: currentUser?.id || 1,
      ...pendingAnalysis,
      status: 'Open',
      icon: ISSUE_META[pendingAnalysis.issue_type]?.icon || '📋'
    };
    REPORTS.push(newReport);
    CITIZEN_DATA.reports.unshift(newReport);
    showToast(`✅ ${newReport.id} submitted (offline mode)`, 'success');
  }
  pendingAnalysis = null;
  uploadedFile = null;
  document.getElementById('ai-result-box').classList.add('hidden');
  document.getElementById('file-input').value = '';
  document.getElementById('upload-zone').classList.remove('hidden');
  document.getElementById('image-preview-box').classList.add('hidden');
  document.getElementById('report-note').value = '';
  citizenTab('my-reports');
  renderCitizenReports();
}

// ===== QUICK REPLY =====
function quickReply(mode, text) {
  const inputId = mode === 'citizen' ? 'citizen-chat-input' : 'admin-chat-input';
  document.getElementById(inputId).value = text;
  mode === 'citizen' ? sendCitizenChat() : sendAdminChat();
}

// ===== CITIZEN CHAT (Mode 2) =====
function sendCitizenChat() {
  const input = document.getElementById('citizen-chat-input');
  const msg = input.value.trim();
  if (!msg) return;
  appendChatMsg('citizen-chat-messages', msg, 'user');
  input.value = '';
  const tid = appendTyping('citizen-chat-messages');
  setTimeout(() => {
    removeTyping(tid);
    const reply = citizenAssistantAI(msg, CITIZEN_DATA);
    appendChatMsg('citizen-chat-messages', reply, 'ai');
  }, 800);
}

// ===== ADMIN CHAT (Mode 3) =====
function sendAdminChat() {
  const input = document.getElementById('admin-chat-input');
  const msg = input.value.trim();
  if (!msg) return;
  appendChatMsg('admin-chat-messages', msg, 'user');
  input.value = '';
  const tid = appendTyping('admin-chat-messages');
  setTimeout(() => {
    removeTyping(tid);
    const reply = adminAssistantAI(msg, currentUser?.role || 'super_admin');
    appendChatMsg('admin-chat-messages', reply, 'ai');
  }, 800);
}

function appendChatMsg(containerId, text, type) {
  const container = document.getElementById(containerId);
  const div = document.createElement('div');
  div.className = `chat-msg ${type === 'user' ? 'user-msg' : 'ai-msg'}`;
  div.innerHTML = `
    <div class="msg-avatar">${type === 'user' ? '👤' : '🤖'}</div>
    <div class="msg-bubble">${renderMarkdown(text)}</div>
  `;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function appendTyping(containerId) {
  const container = document.getElementById(containerId);
  const id = 'typing-' + Date.now();
  const div = document.createElement('div');
  div.id = id;
  div.className = 'chat-msg ai-msg';
  div.innerHTML = `<div class="msg-avatar">🤖</div><div class="msg-bubble"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>`;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return id;
}

function removeTyping(id) {
  document.getElementById(id)?.remove();
}

// ===== TOAST =====
function showToast(msg, type = 'info') {
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type]}</span><span>${msg}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.animation = 'toastOut .3s ease forwards';
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

// ===== AI LOADING STEPS =====
function animateLoadingSteps() {
  const steps = [
    { icon: '📸', text: 'Processing image...' },
    { icon: '🔍', text: 'Detecting issue type...' },
    { icon: '📊', text: 'Calculating severity...' },
    { icon: '🏛', text: 'Routing to department...' },
  ];
  const container = document.getElementById('ai-loading-steps');
  container.innerHTML = '';
  steps.forEach((s, i) => {
    setTimeout(() => {
      const el = document.createElement('div');
      el.className = 'loading-step';
      el.style.animationDelay = '0s';
      el.innerHTML = `<span class="step-icon">${s.icon}</span><span>${s.text}</span>`;
      container.appendChild(el);
      if (i > 0) container.children[i-1]?.classList.add('done');
    }, i * 450);
  });
}

// ===== LOADING =====
function showAILoading(show) {
  document.getElementById('ai-loading').classList.toggle('hidden', !show);
  if (!show) document.getElementById('ai-loading-steps').innerHTML = '';
}

// ===== CITIZEN ANALYTICS =====
function renderCitizenAnalytics() {
  const reports = CITIZEN_DATA.reports;
  const open = reports.filter(r => r.status === 'Open').length;
  const inProg = reports.filter(r => r.status === 'In Progress').length;
  const res = reports.filter(r => r.status === 'Resolved').length;
  const byType = {};
  reports.forEach(r => { byType[r.issue_type] = (byType[r.issue_type] || 0) + 1; });
  const typeColors = { pothole:'#ef4444', garbage_overflow:'#f97316', streetlight:'#eab308', water_leak:'#38bdf8', road_sign:'#818cf8', other:'#94a3b8' };

  document.getElementById('citizen-analytics').innerHTML = `
    <div class="analytics-grid">
      <div class="analytics-card"><h4>Total Filed</h4><div class="analytics-big-num" style="color:#38bdf8">${reports.length}</div><div class="analytics-sub">All time</div></div>
      <div class="analytics-card"><h4>Open</h4><div class="analytics-big-num" style="color:#ef4444">${open}</div><div class="analytics-sub">Awaiting action</div></div>
      <div class="analytics-card"><h4>In Progress</h4><div class="analytics-big-num" style="color:#eab308">${inProg}</div><div class="analytics-sub">Being handled</div></div>
      <div class="analytics-card"><h4>Resolved</h4><div class="analytics-big-num" style="color:#22c55e">${res}</div><div class="analytics-sub">Completed</div></div>
    </div>
    <div class="analytics-card" style="margin-bottom:16px">
      <h4>Issues by Type</h4>
      ${Object.entries(byType).map(([type, count]) => `
        <div class="dept-bar-row">
          <div class="dept-bar-label">${ISSUE_META[type]?.icon} ${ISSUE_META[type]?.label}</div>
          <div class="dept-bar-track"><div class="dept-bar-fill" style="width:${(count/reports.length*100).toFixed(0)}%;background:${typeColors[type]||'#94a3b8'}"></div></div>
          <div class="dept-bar-count" style="color:${typeColors[type]||'#94a3b8'}">${count}</div>
        </div>`).join('')}
    </div>`;
}

// ===== ADMIN ANALYTICS =====
function renderAdminAnalytics() {
  const data = getAdminScopedReports(currentUser?.role || 'super_admin');
  const depts = ['Roads Department','Sanitation Department','Electrical Department','Water Department','General Grievance Cell'];
  const deptColors = { 'Roads Department':'#f97316','Sanitation Department':'#22c55e','Electrical Department':'#eab308','Water Department':'#38bdf8','General Grievance Cell':'#94a3b8' };
  const maxCount = Math.max(...depts.map(d => data.filter(r=>r.department===d).length), 1);

  document.getElementById('admin-analytics-content').innerHTML = `
    <div class="analytics-grid" style="margin-bottom:24px">
      <div class="analytics-card"><h4>Total</h4><div class="analytics-big-num" style="color:#38bdf8">${data.length}</div></div>
      <div class="analytics-card"><h4>High Severity</h4><div class="analytics-big-num" style="color:#ef4444">${data.filter(r=>r.severity_score>=7).length}</div></div>
      <div class="analytics-card"><h4>Police Flagged</h4><div class="analytics-big-num" style="color:#818cf8">${data.filter(r=>r.notify_police).length}</div></div>
      <div class="analytics-card"><h4>Avg Severity</h4><div class="analytics-big-num" style="color:#f97316">${data.length ? (data.reduce((s,r)=>s+r.severity_score,0)/data.length).toFixed(1) : '—'}</div></div>
    </div>
    <div class="analytics-card" style="margin-bottom:16px">
      <h4>Reports by Department</h4>
      ${depts.map(d => { const c = data.filter(r=>r.department===d).length; return `
        <div class="dept-bar-row">
          <div class="dept-bar-label">${d.replace(' Department','').replace(' Cell','')}</div>
          <div class="dept-bar-track"><div class="dept-bar-fill" style="width:${(c/maxCount*100).toFixed(0)}%;background:${deptColors[d]}"></div></div>
          <div class="dept-bar-count" style="color:${deptColors[d]}">${c}</div>
        </div>`;}).join('')}
    </div>
    <div class="analytics-card">
      <h4>Status Breakdown</h4>
      ${['Open','In Progress','Resolved'].map(s => { const c = data.filter(r=>r.status===s).length; const col = s==='Open'?'#ef4444':s==='In Progress'?'#eab308':'#22c55e'; return `
        <div class="dept-bar-row">
          <div class="dept-bar-label">${s}</div>
          <div class="dept-bar-track"><div class="dept-bar-fill" style="width:${data.length?(c/data.length*100).toFixed(0):0}%;background:${col}"></div></div>
          <div class="dept-bar-count" style="color:${col}">${c}</div>
        </div>`;}).join('')}
    </div>`;
}
