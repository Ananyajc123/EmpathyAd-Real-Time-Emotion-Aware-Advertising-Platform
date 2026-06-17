require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const rateLimit = require('express-rate-limit');

const analyzeRoute = require('./routes/analyze');
const chatRoute = require('./routes/chat');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ─────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ── Rate limiting (generous for hackathon demo) ────────
const limiter = rateLimit({
  windowMs: 60 * 1000,   // 1 minute
  max: 60,               // 60 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, slow down a bit.' }
});
app.use('/api/', limiter);

// ── API Routes ─────────────────────────────────────────
app.use('/api/analyze', analyzeRoute);
app.use('/api/chat', chatRoute);

// Health check
app.get('/api/health', (req, res) => {
  const hasKey = !!(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY !== 'sk-ant-your-key-here');
  res.json({
    status: 'ok',
    apiKeyConfigured: hasKey,
    model: 'claude-sonnet-4-6',
    timestamp: new Date().toISOString()
  });
});

// Catch-all → serve frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 EmpathyAd server running at http://localhost:${PORT}`);
  const hasKey = !!(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY !== 'sk-ant-your-key-here');
  if (hasKey) {
    console.log('✅ Anthropic API key detected — Claude AI active');
  } else {
    console.log('⚠️  No ANTHROPIC_API_KEY found in .env — using local fallback mode');
    console.log('   Copy .env.example to .env and add your key from https://console.anthropic.com');
  }
  console.log('');
});
