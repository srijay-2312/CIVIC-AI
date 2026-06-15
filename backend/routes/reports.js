const express = require('express');
const { getDb, get, all, run, saveDb } = require('../db');
const { authenticate } = require('./auth');

const router = express.Router();
router.use(authenticate);

// ===== SCOPE HELPER =====
function scopedReports(user) {
  if (user.role === 'police')
    return all("SELECT * FROM reports WHERE notify_police=1 OR severity_score>=7 ORDER BY severity_score DESC");
  if (user.role === 'department_admin')
    return all("SELECT * FROM reports WHERE department=? ORDER BY severity_score DESC", [user.dept]);
  if (user.role === 'citizen')
    return all("SELECT * FROM reports WHERE citizen_id=? ORDER BY created_at DESC", [user.id]);
  return all("SELECT * FROM reports ORDER BY severity_score DESC, created_at DESC");
}

// GET /api/reports
router.get('/', async (req, res) => {
  await getDb();
  let data = scopedReports(req.user);
  const { dept, status, severity, search } = req.query;
  if (dept   && dept   !== 'all') data = data.filter(r => r.department === dept);
  if (status && status !== 'all') data = data.filter(r => r.status === status);
  if (severity === 'high')        data = data.filter(r => r.severity_score >= 7);
  else if (severity === 'mid')    data = data.filter(r => r.severity_score >= 4 && r.severity_score <= 6);
  else if (severity === 'low')    data = data.filter(r => r.severity_score <= 3);
  if (search) {
    const q = search.toLowerCase();
    data = data.filter(r => r.landmark?.toLowerCase().includes(q) || r.issue_type?.toLowerCase().includes(q) || r.id?.toLowerCase().includes(q));
  }
  res.json(data);
});

// GET /api/reports/stats
router.get('/stats', async (req, res) => {
  if (req.user.role === 'citizen') return res.status(403).json({ error: 'Forbidden' });
  await getDb();
  const data = scopedReports(req.user);
  res.json({
    total:          data.length,
    open:           data.filter(r => r.status === 'Open').length,
    in_progress:    data.filter(r => r.status === 'In Progress').length,
    resolved:       data.filter(r => r.status === 'Resolved').length,
    high_sev:       data.filter(r => r.severity_score >= 7).length,
    police_flagged: data.filter(r => r.notify_police).length,
    avg_severity:   data.length ? (data.reduce((s,r) => s + r.severity_score, 0) / data.length).toFixed(1) : 0,
  });
});

// GET /api/reports/:id
router.get('/:id', async (req, res) => {
  await getDb();
  const report = get('SELECT * FROM reports WHERE id=?', [req.params.id]);
  if (!report) return res.status(404).json({ error: 'Not found' });
  if (req.user.role === 'citizen' && report.citizen_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  if (req.user.role === 'department_admin' && report.department !== req.user.dept) return res.status(403).json({ error: 'Outside your department scope' });
  const history = all('SELECT * FROM status_history WHERE report_id=? ORDER BY changed_at ASC', [req.params.id]);
  res.json({ ...report, history });
});

// POST /api/reports
router.post('/', async (req, res) => {
  if (req.user.role !== 'citizen') return res.status(403).json({ error: 'Only citizens can submit reports' });
  await getDb();
  const { issue_type, severity_score, department, notify_police, low_confidence, location, landmark, citizen_summary, reasoning, citizen_note, duplicate_count } = req.body;
  if (!issue_type || !severity_score || !department) return res.status(400).json({ error: 'issue_type, severity_score and department required' });

  const countRow = get('SELECT COUNT(*) as c FROM reports');
  const newId = `RPT-${String((countRow?.c || 0) + 1).padStart(3, '0')}`;

  run(`INSERT INTO reports (id,citizen_id,issue_type,severity_score,department,notify_police,low_confidence,status,location,landmark,citizen_summary,reasoning,citizen_note,duplicate_count) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [newId, req.user.id, issue_type, severity_score, department, notify_police?1:0, low_confidence?1:0, 'Open', location||'', landmark||'', citizen_summary||'', reasoning||'', citizen_note||'', duplicate_count||0]);

  res.status(201).json(get('SELECT * FROM reports WHERE id=?', [newId]));
});

// PATCH /api/reports/:id/status
router.patch('/:id/status', async (req, res) => {
  if (req.user.role === 'citizen') return res.status(403).json({ error: 'Citizens cannot update status' });
  await getDb();
  const { status } = req.body;
  const allowed = ['Open', 'In Progress', 'Resolved'];
  if (!allowed.includes(status)) return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });

  const report = get('SELECT * FROM reports WHERE id=?', [req.params.id]);
  if (!report) return res.status(404).json({ error: 'Not found' });
  if (req.user.role === 'department_admin' && report.department !== req.user.dept) return res.status(403).json({ error: 'Outside your scope' });

  run('INSERT INTO status_history (report_id,old_status,new_status,changed_by) VALUES (?,?,?,?)',
    [req.params.id, report.status, status, req.user.id]);
  run("UPDATE reports SET status=?, updated_at=datetime('now') WHERE id=?", [status, req.params.id]);

  res.json({ id: req.params.id, status });
});

// DELETE /api/reports/:id
router.delete('/:id', async (req, res) => {
  if (req.user.role !== 'super_admin') return res.status(403).json({ error: 'Only super admins can delete' });
  await getDb();
  const report = get('SELECT * FROM reports WHERE id=?', [req.params.id]);
  if (!report) return res.status(404).json({ error: 'Not found' });
  run('DELETE FROM status_history WHERE report_id=?', [req.params.id]);
  run('DELETE FROM reports WHERE id=?', [req.params.id]);
  res.json({ message: `${req.params.id} deleted` });
});

module.exports = router;
