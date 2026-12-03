const express = require('express');
const cors = require('cors');
const { getDb } = require('./db');

const authRoutes   = require('./routes/auth');
const reportRoutes = require('./routes/reports');

const app  = express();
const PORT = process.env.PORT || 3001;

// ===== MIDDLEWARE =====
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5500')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header (for example, local CLI health checks) are allowed.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logger
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ===== ROUTES =====
app.use('/api/auth',    authRoutes);
app.use('/api/reports', reportRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), version: '1.0.0' });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error', detail: err.message });
});

// Start after DB ready
getDb().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🚀 CivicAI Backend running at http://localhost:${PORT}`);
    console.log(`   Health:  http://localhost:${PORT}/api/health`);
    console.log(`   Login:   POST http://localhost:${PORT}/api/auth/login`);
    console.log(`   Reports: GET  http://localhost:${PORT}/api/reports\n`);
  });
}).catch(err => {
  console.error('Failed to start:', err);
  process.exit(1);
});
