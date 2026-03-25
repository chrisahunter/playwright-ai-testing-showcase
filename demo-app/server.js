'use strict';

const express = require('express');
const cookieParser = require('cookie-parser');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ─────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ── In-memory state ────────────────────────────────────────────────────────

const USERS = {
  admin:    { id: 'u1', username: 'admin',    password: 'admin123',    role: 'admin',    name: 'Admin User',    email: 'admin@example.com' },
  user:     { id: 'u2', username: 'user',     password: 'user123',     role: 'user',     name: 'Jane Smith',    email: 'jane@example.com' },
  readonly: { id: 'u3', username: 'readonly', password: 'readonly123', role: 'readonly', name: 'Read Only',     email: 'readonly@example.com' },
};

// token → { username, role, userId }
const sessions = new Map();

let tasks = [
  { id: 't1',  title: 'Set up CI/CD pipeline',         description: 'Configure GitHub Actions for automated testing and deployment.',      status: 'done',        priority: 'high',     assignee: 'admin', createdAt: '2026-03-01T09:00:00Z' },
  { id: 't2',  title: 'Write unit tests for auth',     description: 'Cover login, logout, and token refresh flows with Jest.',             status: 'done',        priority: 'high',     assignee: 'user',  createdAt: '2026-03-03T10:30:00Z' },
  { id: 't3',  title: 'Design system tokens',          description: 'Define color, spacing, and typography tokens in a shared CSS file.', status: 'done',        priority: 'medium',   assignee: 'user',  createdAt: '2026-03-05T14:00:00Z' },
  { id: 't4',  title: 'Integrate Playwright E2E tests', description: 'Add end-to-end tests for the dashboard and task flows.',             status: 'in-progress', priority: 'critical', assignee: 'admin', createdAt: '2026-03-08T08:00:00Z' },
  { id: 't5',  title: 'API rate limiting',             description: 'Implement rate limiting middleware on all public endpoints.',         status: 'in-progress', priority: 'high',     assignee: 'admin', createdAt: '2026-03-10T11:00:00Z' },
  { id: 't6',  title: 'Accessibility audit',           description: 'Run axe-core against all pages and fix WCAG 2.1 AA violations.',     status: 'in-progress', priority: 'medium',   assignee: 'user',  createdAt: '2026-03-12T09:30:00Z' },
  { id: 't7',  title: 'Dark mode support',             description: 'Add CSS custom properties and a theme toggle to all pages.',          status: 'todo',        priority: 'medium',   assignee: 'user',  createdAt: '2026-03-14T13:00:00Z' },
  { id: 't8',  title: 'Export tasks to CSV',           description: 'Allow users to download their task list as a CSV file.',             status: 'todo',        priority: 'low',      assignee: 'user',  createdAt: '2026-03-15T10:00:00Z' },
  { id: 't9',  title: 'Performance profiling',         description: 'Profile the dashboard load time and reduce LCP to under 1 s.',       status: 'todo',        priority: 'high',     assignee: 'admin', createdAt: '2026-03-16T15:00:00Z' },
  { id: 't10', title: 'Mobile responsive fixes',       description: 'Fix layout issues on viewports narrower than 375 px.',               status: 'todo',        priority: 'medium',   assignee: 'user',  createdAt: '2026-03-18T08:45:00Z' },
];

// ── Auth helpers ───────────────────────────────────────────────────────────

function getSession(req) {
  const token = req.cookies.auth_token || req.headers['authorization']?.replace('Bearer ', '');
  if (!token) return null;
  return sessions.get(token) || null;
}

function requireAuth(req, res, next) {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  req.session = session;
  next();
}

function requireAdmin(req, res, next) {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  if (session.role !== 'admin') return res.status(403).json({ error: 'Forbidden — admin only' });
  req.session = session;
  next();
}

// ── Shared CSS ─────────────────────────────────────────────────────────────

const SHARED_CSS = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --primary:       #1e40af;
    --primary-light: #3b82f6;
    --primary-dark:  #1e3a8a;
    --accent:        #6366f1;
    --bg:            #f8faff;
    --bg-card:       #ffffff;
    --bg-sidebar:    #1e2d5a;
    --surface:       #eef2ff;
    --border:        #c7d2fe;
    --text:          #1e293b;
    --text-muted:    #64748b;
    --text-light:    #94a3b8;
    --success:       #16a34a;
    --warning:       #d97706;
    --danger:        #dc2626;
    --danger-light:  #fef2f2;
    --font:          system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    --radius:        8px;
    --radius-lg:     12px;
    --shadow:        0 1px 3px rgba(0,0,0,.08), 0 1px 2px rgba(0,0,0,.05);
    --shadow-md:     0 4px 6px -1px rgba(0,0,0,.08), 0 2px 4px -2px rgba(0,0,0,.05);
    --shadow-lg:     0 10px 15px -3px rgba(0,0,0,.08), 0 4px 6px -4px rgba(0,0,0,.05);
    --transition:    150ms ease;
  }

  body.dark {
    --bg:         #0f172a;
    --bg-card:    #1e293b;
    --bg-sidebar: #0f172a;
    --surface:    #1e293b;
    --border:     #334155;
    --text:       #f1f5f9;
    --text-muted: #94a3b8;
    --text-light: #64748b;
  }

  body {
    font-family: var(--font);
    background: var(--bg);
    color: var(--text);
    min-height: 100vh;
    font-size: 15px;
    line-height: 1.6;
  }

  a { color: var(--primary-light); text-decoration: none; }
  a:hover { text-decoration: underline; }

  /* ── Buttons ── */
  .btn {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 8px 16px; border-radius: var(--radius); border: none;
    font-size: 14px; font-weight: 500; cursor: pointer;
    transition: background var(--transition), transform var(--transition), box-shadow var(--transition);
    white-space: nowrap;
  }
  .btn:focus-visible { outline: 2px solid var(--primary-light); outline-offset: 2px; }
  .btn:active { transform: translateY(1px); }
  .btn-primary   { background: var(--primary);       color: #fff; box-shadow: var(--shadow); }
  .btn-primary:hover { background: var(--primary-dark); box-shadow: var(--shadow-md); }
  .btn-secondary { background: var(--surface);       color: var(--primary); border: 1px solid var(--border); }
  .btn-secondary:hover { background: var(--border); }
  .btn-danger    { background: var(--danger);         color: #fff; }
  .btn-danger:hover { background: #b91c1c; }
  .btn-ghost     { background: transparent;           color: var(--text-muted); }
  .btn-ghost:hover { background: var(--surface); color: var(--text); }
  .btn-sm        { padding: 5px 10px; font-size: 13px; }
  .btn-icon      { padding: 7px; border-radius: 6px; }
  .btn[disabled], .btn:disabled { opacity: .5; cursor: not-allowed; }

  /* ── Form controls ── */
  .form-group { display: flex; flex-direction: column; gap: 5px; }
  label { font-size: 13px; font-weight: 500; color: var(--text-muted); }
  input[type="text"], input[type="password"], input[type="email"],
  input[type="search"], textarea, select {
    width: 100%; padding: 9px 12px; border-radius: var(--radius);
    border: 1.5px solid var(--border); background: var(--bg-card);
    color: var(--text); font-size: 14px; font-family: var(--font);
    transition: border-color var(--transition), box-shadow var(--transition);
  }
  input:focus, textarea:focus, select:focus {
    outline: none; border-color: var(--primary-light);
    box-shadow: 0 0 0 3px rgba(59,130,246,.15);
  }
  input.error, select.error { border-color: var(--danger); }
  .field-error { font-size: 12px; color: var(--danger); margin-top: 2px; }
  textarea { resize: vertical; min-height: 80px; }
  select { appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 10px center; padding-right: 36px; }
  .checkbox-row { display: flex; align-items: center; gap: 8px; }
  .checkbox-row input[type="checkbox"] { width: 16px; height: 16px; accent-color: var(--primary); cursor: pointer; }
  .checkbox-row label { font-size: 14px; font-weight: 400; color: var(--text); margin: 0; cursor: pointer; }
  .toggle { position: relative; display: inline-block; width: 44px; height: 24px; }
  .toggle input { opacity: 0; width: 0; height: 0; }
  .toggle-slider { position: absolute; inset: 0; background: var(--border); border-radius: 24px; cursor: pointer; transition: background var(--transition); }
  .toggle-slider::before { content: ''; position: absolute; height: 18px; width: 18px; left: 3px; top: 3px; background: #fff; border-radius: 50%; transition: transform var(--transition); }
  .toggle input:checked ~ .toggle-slider { background: var(--primary-light); }
  .toggle input:checked ~ .toggle-slider::before { transform: translateX(20px); }

  /* ── Cards ── */
  .card {
    background: var(--bg-card); border: 1px solid var(--border);
    border-radius: var(--radius-lg); padding: 20px; box-shadow: var(--shadow);
  }
  .card-title { font-size: 16px; font-weight: 600; margin-bottom: 12px; }

  /* ── Badges ── */
  .badge {
    display: inline-flex; align-items: center; padding: 2px 8px;
    border-radius: 20px; font-size: 12px; font-weight: 500;
  }
  .badge-todo        { background: #f1f5f9; color: #475569; }
  .badge-in-progress { background: #dbeafe; color: #1d4ed8; }
  .badge-done        { background: #dcfce7; color: #15803d; }
  .badge-low         { background: #f0fdf4; color: #166534; }
  .badge-medium      { background: #fef9c3; color: #854d0e; }
  .badge-high        { background: #ffedd5; color: #9a3412; }
  .badge-critical    { background: #fee2e2; color: #991b1b; }
  body.dark .badge-todo        { background: #1e293b; color: #94a3b8; }
  body.dark .badge-in-progress { background: #1e3a5f; color: #60a5fa; }
  body.dark .badge-done        { background: #14532d; color: #4ade80; }

  /* ── Layout shell ── */
  .shell { display: flex; min-height: 100vh; }
  .sidebar {
    width: 240px; min-height: 100vh; background: var(--bg-sidebar);
    display: flex; flex-direction: column; padding: 0; flex-shrink: 0;
    position: sticky; top: 0; height: 100vh; overflow-y: auto;
  }
  .sidebar-logo {
    display: flex; align-items: center; gap: 10px; padding: 20px 20px 16px;
    border-bottom: 1px solid rgba(255,255,255,.1);
  }
  .sidebar-logo svg { flex-shrink: 0; }
  .sidebar-logo-text { font-size: 15px; font-weight: 700; color: #e2e8f0; line-height: 1.2; }
  .sidebar-logo-text span { display: block; font-size: 11px; font-weight: 400; color: #94a3b8; }
  .sidebar-nav { padding: 12px 8px; flex: 1; }
  .sidebar-section { font-size: 11px; font-weight: 600; color: #475569; text-transform: uppercase; letter-spacing: .06em; padding: 12px 12px 4px; }
  .nav-item {
    display: flex; align-items: center; gap: 10px; padding: 9px 12px;
    border-radius: var(--radius); color: #94a3b8; font-size: 14px; font-weight: 500;
    transition: background var(--transition), color var(--transition);
    cursor: pointer; text-decoration: none; white-space: nowrap;
  }
  .nav-item:hover { background: rgba(255,255,255,.07); color: #e2e8f0; text-decoration: none; }
  .nav-item.active { background: rgba(99,102,241,.25); color: #a5b4fc; }
  .nav-item svg { flex-shrink: 0; opacity: .8; }
  .main-content { flex: 1; display: flex; flex-direction: column; overflow-x: hidden; }
  .topbar {
    height: 60px; background: var(--bg-card); border-bottom: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 24px; gap: 12px; position: sticky; top: 0; z-index: 10;
    box-shadow: var(--shadow);
  }
  .topbar-left  { display: flex; align-items: center; gap: 12px; }
  .topbar-right { display: flex; align-items: center; gap: 8px; }
  .page-title   { font-size: 18px; font-weight: 600; }
  .avatar {
    width: 34px; height: 34px; border-radius: 50%;
    background: linear-gradient(135deg, var(--primary), var(--accent));
    display: flex; align-items: center; justify-content: center;
    color: #fff; font-size: 13px; font-weight: 600; cursor: pointer; flex-shrink: 0;
  }
  .content { padding: 28px 24px; flex: 1; }
  .content-header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 24px; }
  .content-title  { font-size: 22px; font-weight: 700; }
  .content-sub    { font-size: 14px; color: var(--text-muted); margin-top: 2px; }

  /* ── Spinner ── */
  @keyframes spin { to { transform: rotate(360deg); } }
  .spinner {
    width: 32px; height: 32px; border: 3px solid var(--border);
    border-top-color: var(--primary-light); border-radius: 50%;
    animation: spin .7s linear infinite; margin: auto;
  }
  .loading-overlay {
    display: flex; align-items: center; justify-content: center;
    padding: 40px; gap: 12px; color: var(--text-muted); font-size: 14px;
  }
  #loading-tasks { transition: opacity .3s; }

  /* ── Toast ── */
  #toast-container {
    position: fixed; bottom: 24px; right: 24px; z-index: 1000;
    display: flex; flex-direction: column; gap: 8px; pointer-events: none;
  }
  .toast {
    display: flex; align-items: center; gap: 10px;
    padding: 12px 16px; border-radius: var(--radius-lg);
    background: var(--bg-card); border: 1px solid var(--border);
    box-shadow: var(--shadow-lg); font-size: 14px; font-weight: 500;
    pointer-events: all; min-width: 260px; max-width: 380px;
    animation: slideIn .25s ease; transition: opacity .3s ease;
  }
  .toast.success { border-left: 4px solid var(--success); }
  .toast.error   { border-left: 4px solid var(--danger); }
  .toast.info    { border-left: 4px solid var(--primary-light); }
  .toast.warning { border-left: 4px solid var(--warning); }
  .toast.fade-out { opacity: 0; }
  @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }

  /* ── Modal ── */
  .modal-backdrop {
    position: fixed; inset: 0; background: rgba(0,0,0,.45);
    z-index: 100; display: flex; align-items: center; justify-content: center;
    padding: 16px; opacity: 0; pointer-events: none;
    transition: opacity .2s;
  }
  .modal-backdrop.open { opacity: 1; pointer-events: all; }
  .modal {
    background: var(--bg-card); border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg); width: 100%; max-width: 520px;
    max-height: 90vh; overflow-y: auto;
    transform: translateY(20px); transition: transform .2s;
  }
  .modal-backdrop.open .modal { transform: translateY(0); }
  .modal-header { padding: 20px 24px 16px; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; }
  .modal-title  { font-size: 17px; font-weight: 600; }
  .modal-body   { padding: 20px 24px; display: flex; flex-direction: column; gap: 16px; }
  .modal-footer { padding: 16px 24px; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 8px; }

  /* ── Tables ── */
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  thead th { padding: 10px 14px; text-align: left; font-size: 12px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: .04em; border-bottom: 1px solid var(--border); white-space: nowrap; }
  tbody tr { border-bottom: 1px solid var(--border); transition: background var(--transition); }
  tbody tr:hover { background: var(--surface); }
  tbody td { padding: 12px 14px; vertical-align: middle; }
  tbody tr:last-child { border-bottom: none; }

  /* ── Tabs ── */
  .tabs { display: flex; gap: 2px; border-bottom: 2px solid var(--border); margin-bottom: 20px; }
  .tab-btn {
    padding: 9px 16px; font-size: 14px; font-weight: 500; background: none;
    border: none; cursor: pointer; color: var(--text-muted); border-bottom: 2px solid transparent;
    margin-bottom: -2px; transition: color var(--transition), border-color var(--transition);
  }
  .tab-btn:hover { color: var(--text); }
  .tab-btn.active { color: var(--primary-light); border-bottom-color: var(--primary-light); }
  .tab-pane { display: none; }
  .tab-pane.active { display: block; }

  /* ── Stats grid ── */
  .stats-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 16px; margin-bottom: 24px; }
  .stat-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 18px 20px; box-shadow: var(--shadow); }
  .stat-label { font-size: 12px; font-weight: 500; color: var(--text-muted); text-transform: uppercase; letter-spacing: .05em; margin-bottom: 6px; }
  .stat-value { font-size: 28px; font-weight: 700; color: var(--primary); }
  .stat-delta { font-size: 12px; color: var(--success); margin-top: 2px; }

  /* ── Toolbar / filters ── */
  .toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 18px; }
  .toolbar input[type="search"] { max-width: 240px; }
  .toolbar select               { max-width: 160px; }

  /* ── Task item ── */
  .task-item {
    background: var(--bg-card); border: 1px solid var(--border);
    border-radius: var(--radius-lg); padding: 16px 18px;
    display: flex; align-items: flex-start; gap: 14px;
    transition: box-shadow var(--transition), border-color var(--transition);
    margin-bottom: 10px;
  }
  .task-item:hover { box-shadow: var(--shadow-md); border-color: var(--primary-light); }
  .task-body { flex: 1; min-width: 0; }
  .task-title { font-size: 15px; font-weight: 600; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .task-desc  { font-size: 13px; color: var(--text-muted); margin-bottom: 8px; }
  .task-meta  { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .task-actions { display: flex; gap: 6px; flex-shrink: 0; }

  /* ── iframe ── */
  .help-widget-wrap { border: 1px solid var(--border); border-radius: var(--radius-lg); overflow: hidden; }

  /* ── Profile ── */
  .avatar-upload { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 24px; background: var(--surface); border-radius: var(--radius-lg); border: 2px dashed var(--border); cursor: pointer; transition: border-color var(--transition); text-align: center; }
  .avatar-upload:hover { border-color: var(--primary-light); }
  .avatar-large { width: 80px; height: 80px; border-radius: 50%; background: linear-gradient(135deg, var(--primary), var(--accent)); display: flex; align-items: center; justify-content: center; color: #fff; font-size: 28px; font-weight: 700; }
  .avatar-upload-text { font-size: 13px; color: var(--text-muted); }

  /* ── Section heading ── */
  .section-heading { font-size: 13px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: .05em; margin-bottom: 14px; padding-bottom: 6px; border-bottom: 1px solid var(--border); }

  /* ── Empty state ── */
  .empty-state { text-align: center; padding: 48px 24px; color: var(--text-muted); }
  .empty-state svg { margin-bottom: 12px; opacity: .35; }
  .empty-state p { font-size: 14px; }

  /* ── Responsive ── */
  @media (max-width: 768px) {
    .sidebar { display: none; }
    .sidebar.open { display: flex; position: fixed; z-index: 50; width: 240px; }
    .topbar { padding: 0 16px; }
    .content { padding: 20px 16px; }
    .stats-grid { grid-template-columns: repeat(2, 1fr); }
    .toolbar { flex-direction: column; align-items: stretch; }
    .toolbar input[type="search"], .toolbar select { max-width: 100%; }
    table { min-width: 560px; }
  }
`;

// ── Shared JS (toast, modal, theme, tabs) ─────────────────────────────────

const SHARED_JS = `
  // ── Toast ──────────────────────────────────────────────────────────────
  function showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };
    toast.innerHTML = '<span style="font-size:16px">' + (icons[type]||'') + '</span><span>' + message + '</span>';
    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  // ── Modal ──────────────────────────────────────────────────────────────
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) { el.classList.add('open'); document.body.style.overflow = 'hidden'; }
  }
  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) { el.classList.remove('open'); document.body.style.overflow = ''; }
  }
  document.addEventListener('click', e => {
    if (e.target.classList.contains('modal-backdrop')) {
      e.target.classList.remove('open');
      document.body.style.overflow = '';
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.open').forEach(el => {
        el.classList.remove('open'); document.body.style.overflow = '';
      });
    }
  });

  // ── Theme ──────────────────────────────────────────────────────────────
  function initTheme() {
    const saved = localStorage.getItem('theme') || 'light';
    if (saved === 'dark') document.body.classList.add('dark');
    const toggle = document.getElementById('theme-toggle');
    if (toggle) {
      toggle.checked = saved === 'dark';
      toggle.addEventListener('change', () => {
        const isDark = toggle.checked;
        document.body.classList.toggle('dark', isDark);
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        showToast(isDark ? 'Dark mode enabled' : 'Light mode enabled', 'info', 2000);
      });
    }
  }

  // ── Tabs ───────────────────────────────────────────────────────────────
  function initTabs() {
    document.querySelectorAll('.tabs').forEach(tabs => {
      tabs.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const group = btn.closest('[data-tab-group]') || btn.closest('.tab-section');
          const target = btn.dataset.tab;
          tabs.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          if (group) {
            group.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
            const pane = group.querySelector('[data-tab-pane="' + target + '"]');
            if (pane) pane.classList.add('active');
          }
        });
      });
    });
  }

  // ── Sidebar mobile toggle ─────────────────────────────────────────────
  function initMobileMenu() {
    const btn = document.getElementById('menu-toggle');
    const sidebar = document.querySelector('.sidebar');
    if (btn && sidebar) {
      btn.addEventListener('click', () => sidebar.classList.toggle('open'));
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTheme(); initTabs(); initMobileMenu();
  });
`;

// ── Shell helper ───────────────────────────────────────────────────────────

function shellHTML({ title, activePage, username, role, content }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${title} — TaskFlow</title>
  <style>${SHARED_CSS}</style>
</head>
<body>
<div id="toast-container" aria-live="polite" aria-atomic="true"></div>

<div class="shell">
  <!-- Sidebar -->
  <aside class="sidebar" role="navigation" aria-label="Main navigation">
    <div class="sidebar-logo">
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-label="TaskFlow logo">
        <rect width="32" height="32" rx="8" fill="#3b82f6"/>
        <rect x="8" y="10" width="10" height="3" rx="1.5" fill="white"/>
        <rect x="8" y="15" width="16" height="3" rx="1.5" fill="white" opacity=".7"/>
        <rect x="8" y="20" width="13" height="3" rx="1.5" fill="white" opacity=".5"/>
        <circle cx="24" cy="11.5" r="3.5" fill="#a5b4fc"/>
        <path d="M22.5 11.5l1 1 2-2" stroke="white" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div class="sidebar-logo-text">TaskFlow<span>Testing Showcase</span></div>
    </div>
    <nav class="sidebar-nav">
      <div class="sidebar-section">Workspace</div>
      <a href="/dashboard" class="nav-item ${activePage === 'dashboard' ? 'active' : ''}" data-testid="nav-dashboard" aria-current="${activePage === 'dashboard' ? 'page' : 'false'}">
        <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
        Dashboard
      </a>
      <a href="/profile" class="nav-item ${activePage === 'profile' ? 'active' : ''}" data-testid="nav-profile" aria-current="${activePage === 'profile' ? 'page' : 'false'}">
        <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
        Profile
      </a>
      <a href="/settings" class="nav-item ${activePage === 'settings' ? 'active' : ''}" data-testid="nav-settings" aria-current="${activePage === 'settings' ? 'page' : 'false'}">
        <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
        Settings
      </a>
      ${role === 'admin' ? `
      <div class="sidebar-section" style="margin-top:8px">Admin</div>
      <a href="/admin" class="nav-item ${activePage === 'admin' ? 'active' : ''}" data-testid="nav-admin" aria-current="${activePage === 'admin' ? 'page' : 'false'}">
        <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>
        User Management
      </a>` : ''}
    </nav>
    <div style="padding:16px;border-top:1px solid rgba(255,255,255,.1)">
      <div style="display:flex;align-items:center;gap:10px">
        <div class="avatar" style="width:32px;height:32px;font-size:12px">${(username || 'U')[0].toUpperCase()}</div>
        <div style="min-width:0">
          <div style="font-size:13px;font-weight:600;color:#e2e8f0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${username}</div>
          <div style="font-size:11px;color:#64748b;text-transform:capitalize">${role}</div>
        </div>
        <button class="btn btn-ghost btn-icon" data-testid="logout-button" onclick="handleLogout()" title="Sign out" aria-label="Sign out" style="margin-left:auto;color:#64748b">
          <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
        </button>
      </div>
    </div>
  </aside>

  <!-- Main content -->
  <div class="main-content">
    <header class="topbar" role="banner">
      <div class="topbar-left">
        <button class="btn btn-ghost btn-icon" id="menu-toggle" aria-label="Toggle menu" data-testid="menu-toggle" style="display:none">
          <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </button>
        <span class="page-title" data-testid="page-title">${title}</span>
      </div>
      <div class="topbar-right">
        <label class="toggle" title="Toggle dark mode" aria-label="Toggle dark mode">
          <input type="checkbox" id="theme-toggle" data-testid="theme-toggle" role="switch" aria-label="Dark mode"/>
          <span class="toggle-slider"></span>
        </label>
        <div class="avatar" title="${username}" aria-label="User avatar">${(username || 'U')[0].toUpperCase()}</div>
      </div>
    </header>
    <main class="content" id="main-content" role="main">
      ${content}
    </main>
    <footer style="padding:16px 24px;border-top:1px solid var(--border);font-size:12px;color:var(--text-muted);text-align:center" role="contentinfo">
      TaskFlow Demo &mdash; Playwright AI Testing Showcase &bull;
      <a href="https://www.perplexity.ai/computer" target="_blank" rel="noopener noreferrer">Created with Perplexity Computer</a>
    </footer>
  </div>
</div>

<script>
${SHARED_JS}

async function handleLogout() {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = '/';
}

// Show menu toggle on mobile
if (window.innerWidth <= 768) {
  const mt = document.getElementById('menu-toggle');
  if (mt) mt.style.display = '';
}
window.addEventListener('resize', () => {
  const mt = document.getElementById('menu-toggle');
  if (mt) mt.style.display = window.innerWidth <= 768 ? '' : 'none';
});
</script>
</body>
</html>`;
}

// ── Auth middleware for pages ──────────────────────────────────────────────

function requirePageAuth(req, res, next) {
  const session = getSession(req);
  if (!session) return res.redirect('/?redirect=' + encodeURIComponent(req.path));
  req.session = session;
  next();
}

// ── Pages ──────────────────────────────────────────────────────────────────

// GET / — Login page
app.get('/', (req, res) => {
  const session = getSession(req);
  if (session) return res.redirect('/dashboard');

  const redirect = req.query.redirect || '/dashboard';
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Sign In — TaskFlow</title>
  <style>
    ${SHARED_CSS}
    .login-page {
      min-height: 100vh; display: flex; align-items: center; justify-content: center;
      background: linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%);
      padding: 20px;
    }
    body.dark .login-page { background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%); }
    .login-card {
      background: var(--bg-card); border-radius: 16px; box-shadow: var(--shadow-lg);
      padding: 40px; width: 100%; max-width: 400px;
      border: 1px solid var(--border);
    }
    .login-logo { display:flex; align-items:center; gap:10px; margin-bottom:28px; }
    .login-title { font-size:22px; font-weight:700; color:var(--text); }
    .login-sub   { font-size:13px; color:var(--text-muted); margin-top:2px; }
    .login-form  { display:flex; flex-direction:column; gap:16px; }
    .demo-creds  { background:var(--surface); border-radius:var(--radius); padding:12px 14px; font-size:13px; color:var(--text-muted); }
    .demo-creds strong { color:var(--text); }
    .demo-creds code   { font-family:monospace; font-size:12px; background:var(--border); padding:1px 5px; border-radius:4px; }
  </style>
</head>
<body>
<div id="toast-container"></div>
<main class="login-page" role="main">
  <div class="login-card" role="region" aria-label="Sign in form">
    <div class="login-logo">
      <svg width="36" height="36" viewBox="0 0 32 32" fill="none" aria-label="TaskFlow logo">
        <rect width="32" height="32" rx="8" fill="#3b82f6"/>
        <rect x="8" y="10" width="10" height="3" rx="1.5" fill="white"/>
        <rect x="8" y="15" width="16" height="3" rx="1.5" fill="white" opacity=".7"/>
        <rect x="8" y="20" width="13" height="3" rx="1.5" fill="white" opacity=".5"/>
        <circle cx="24" cy="11.5" r="3.5" fill="#a5b4fc"/>
        <path d="M22.5 11.5l1 1 2-2" stroke="white" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div>
        <div class="login-title">TaskFlow</div>
        <div class="login-sub">Sign in to your workspace</div>
      </div>
    </div>

    <form class="login-form" id="login-form" novalidate aria-label="Login form">
      <div class="form-group">
        <label for="username">Username</label>
        <input type="text" id="username" name="username" data-testid="username-input"
               placeholder="Enter username" required autocomplete="username"
               aria-required="true" aria-label="Username"/>
        <span class="field-error" id="username-error" role="alert" aria-live="polite"></span>
      </div>
      <div class="form-group">
        <label for="password">Password</label>
        <input type="password" id="password" name="password" data-testid="password-input"
               placeholder="Enter password" required autocomplete="current-password"
               aria-required="true" aria-label="Password"/>
        <span class="field-error" id="password-error" role="alert" aria-live="polite"></span>
      </div>
      <div class="checkbox-row">
        <input type="checkbox" id="remember-me" name="remember-me" data-testid="remember-me-checkbox" aria-label="Remember me"/>
        <label for="remember-me">Remember me for 30 days</label>
      </div>
      <span class="field-error" id="login-error" role="alert" aria-live="assertive"></span>
      <button type="submit" class="btn btn-primary" data-testid="login-button" aria-label="Sign in">
        Sign In
      </button>
    </form>

    <div class="demo-creds" style="margin-top:20px">
      <strong>Demo credentials</strong><br/>
      Admin: <code>admin</code> / <code>admin123</code><br/>
      User: <code>user</code> / <code>user123</code><br/>
      Read-only: <code>readonly</code> / <code>readonly123</code>
    </div>
  </div>
</main>

<script>
${SHARED_JS}
document.addEventListener('DOMContentLoaded', () => { initTheme(); });

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  const btn = document.querySelector('[data-testid="login-button"]');

  // Clear errors
  ['username-error','password-error','login-error'].forEach(id => {
    document.getElementById(id).textContent = '';
  });
  document.getElementById('username').classList.remove('error');
  document.getElementById('password').classList.remove('error');

  // Validate
  let valid = true;
  if (!username) {
    document.getElementById('username-error').textContent = 'Username is required';
    document.getElementById('username').classList.add('error');
    valid = false;
  }
  if (!password) {
    document.getElementById('password-error').textContent = 'Password is required';
    document.getElementById('password').classList.add('error');
    valid = false;
  }
  if (!valid) return;

  btn.disabled = true;
  btn.textContent = 'Signing in…';

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) {
      document.getElementById('login-error').textContent = data.error || 'Login failed';
      showToast(data.error || 'Login failed', 'error');
    } else {
      showToast('Welcome back, ' + data.user.name + '!', 'success', 2000);
      setTimeout(() => { window.location.href = '${redirect}'; }, 600);
    }
  } catch (err) {
    document.getElementById('login-error').textContent = 'Network error — please try again';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Sign In';
  }
});
</script>
</body>
</html>`;
  res.send(html);
});

// GET /dashboard
app.get('/dashboard', requirePageAuth, (req, res) => {
  const { username, role } = req.session;
  const content = `
<div class="content-header">
  <div>
    <h1 class="content-title" data-testid="dashboard-title">Dashboard</h1>
    <p class="content-sub">Manage and track your tasks</p>
  </div>
  <button class="btn btn-primary" data-testid="create-task-button" onclick="openModal('create-task-modal')" aria-label="Create new task" aria-haspopup="dialog">
    <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
    New Task
  </button>
</div>

<!-- Stats -->
<div class="stats-grid" data-testid="stats-grid">
  <div class="stat-card" data-testid="stat-total">
    <div class="stat-label">Total Tasks</div>
    <div class="stat-value" id="stat-total">—</div>
    <div class="stat-delta">All time</div>
  </div>
  <div class="stat-card" data-testid="stat-inprogress">
    <div class="stat-label">In Progress</div>
    <div class="stat-value" id="stat-inprogress" style="color:var(--primary-light)">—</div>
    <div class="stat-delta">Active now</div>
  </div>
  <div class="stat-card" data-testid="stat-done">
    <div class="stat-label">Completed</div>
    <div class="stat-value" id="stat-done" style="color:var(--success)">—</div>
    <div class="stat-delta">All time</div>
  </div>
  <div class="stat-card" data-testid="stat-critical">
    <div class="stat-label">Critical</div>
    <div class="stat-value" id="stat-critical" style="color:var(--danger)">—</div>
    <div class="stat-delta">Need attention</div>
  </div>
</div>

<!-- Filters & search toolbar -->
<div class="toolbar" data-testid="task-toolbar" role="search" aria-label="Filter tasks">
  <input type="search" id="search-input" data-testid="search-input" placeholder="Search tasks…"
         aria-label="Search tasks" oninput="debouncedFetch()"/>
  <select id="filter-status" data-testid="filter-status" aria-label="Filter by status" onchange="fetchTasks()">
    <option value="">All statuses</option>
    <option value="todo">To Do</option>
    <option value="in-progress">In Progress</option>
    <option value="done">Done</option>
  </select>
  <select id="filter-priority" data-testid="filter-priority" aria-label="Filter by priority" onchange="fetchTasks()">
    <option value="">All priorities</option>
    <option value="low">Low</option>
    <option value="medium">Medium</option>
    <option value="high">High</option>
    <option value="critical">Critical</option>
  </select>
  <button class="btn btn-secondary btn-sm" data-testid="clear-filters-button" onclick="clearFilters()" aria-label="Clear all filters">
    Clear filters
  </button>
</div>

<!-- Tabs -->
<div class="tab-section" data-tab-group="tasks">
  <div class="tabs" role="tablist" aria-label="Task views">
    <button class="tab-btn active" data-tab="all" data-testid="tab-all" role="tab" aria-selected="true" aria-controls="pane-all">All Tasks</button>
    <button class="tab-btn" data-tab="mine" data-testid="tab-mine" role="tab" aria-selected="false" aria-controls="pane-mine">My Tasks</button>
    <button class="tab-btn" data-tab="completed" data-testid="tab-completed" role="tab" aria-selected="false" aria-controls="pane-completed">Completed</button>
  </div>

  <!-- Loading spinner -->
  <div id="loading-tasks" class="loading-overlay" data-testid="loading-spinner" aria-label="Loading tasks" role="status" style="display:none">
    <div class="spinner"></div>
    <span>Loading tasks…</span>
  </div>

  <div id="pane-all"       class="tab-pane active" data-tab-pane="all"       role="tabpanel" aria-labelledby="tab-all">
    <div id="tasks-list" data-testid="tasks-list" aria-label="Task list"></div>
  </div>
  <div id="pane-mine"      class="tab-pane"        data-tab-pane="mine"      role="tabpanel" aria-labelledby="tab-mine">
    <div id="my-tasks-list" data-testid="my-tasks-list" aria-label="My tasks"></div>
  </div>
  <div id="pane-completed" class="tab-pane"        data-tab-pane="completed" role="tabpanel" aria-labelledby="tab-completed">
    <div id="completed-tasks-list" data-testid="completed-tasks-list" aria-label="Completed tasks"></div>
  </div>
</div>

<!-- Help widget (iframe) -->
<div style="margin-top:32px">
  <div class="section-heading">Help &amp; Resources</div>
  <div class="help-widget-wrap" data-testid="help-widget">
    <iframe src="/help" title="Help widget" data-testid="help-iframe"
            width="100%" height="200" frameborder="0"
            aria-label="Embedded help widget"
            style="display:block;background:var(--surface)"></iframe>
  </div>
</div>

<!-- Create Task Modal -->
<div id="create-task-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-testid="create-task-modal">
  <div class="modal">
    <div class="modal-header">
      <h2 class="modal-title" id="modal-title">Create New Task</h2>
      <button class="btn btn-ghost btn-icon" onclick="closeModal('create-task-modal')" aria-label="Close dialog" data-testid="close-modal-button">
        <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
    <form id="create-task-form" class="modal-body" novalidate aria-label="Create task form">
      <div class="form-group">
        <label for="task-title">Title <span aria-hidden="true" style="color:var(--danger)">*</span></label>
        <input type="text" id="task-title" name="title" data-testid="task-title-input"
               placeholder="Enter task title" required aria-required="true" aria-label="Task title"/>
        <span class="field-error" id="task-title-error" role="alert"></span>
      </div>
      <div class="form-group">
        <label for="task-description">Description</label>
        <textarea id="task-description" name="description" data-testid="task-description-input"
                  placeholder="Describe the task…" aria-label="Task description"></textarea>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div class="form-group">
          <label for="task-priority">Priority</label>
          <select id="task-priority" name="priority" data-testid="task-priority-select" aria-label="Task priority">
            <option value="low">Low</option>
            <option value="medium" selected>Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div class="form-group">
          <label for="task-status">Status</label>
          <select id="task-status" name="status" data-testid="task-status-select" aria-label="Task status">
            <option value="todo" selected>To Do</option>
            <option value="in-progress">In Progress</option>
            <option value="done">Done</option>
          </select>
        </div>
      </div>
    </form>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal('create-task-modal')" data-testid="cancel-task-button" aria-label="Cancel">Cancel</button>
      <button class="btn btn-primary" onclick="submitCreateTask()" data-testid="submit-task-button" aria-label="Create task">Create Task</button>
    </div>
  </div>
</div>

<script>
const CURRENT_USER = '${username}';
const CURRENT_ROLE = '${role}';
let allTasks = [];
let debounceTimer = null;

function debouncedFetch() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(fetchTasks, 280);
}

async function fetchTasks() {
  const search   = document.getElementById('search-input').value.trim();
  const status   = document.getElementById('filter-status').value;
  const priority = document.getElementById('filter-priority').value;

  const params = new URLSearchParams();
  if (search)   params.set('search', search);
  if (status)   params.set('status', status);
  if (priority) params.set('priority', priority);

  const loadingEl = document.getElementById('loading-tasks');
  loadingEl.style.display = 'flex';
  document.getElementById('tasks-list').style.opacity = '.4';

  try {
    const res = await fetch('/api/tasks?' + params.toString());
    allTasks = await res.json();
  } catch (e) {
    showToast('Failed to load tasks', 'error');
    allTasks = [];
  } finally {
    // Artificial brief delay so spinner is testable
    await new Promise(r => setTimeout(r, 350));
    loadingEl.style.display = 'none';
    document.getElementById('tasks-list').style.opacity = '1';
    renderTasks();
    updateStats();
  }
}

function renderTasks() {
  const myTasks        = allTasks.filter(t => t.assignee === CURRENT_USER || CURRENT_ROLE === 'admin');
  const completedTasks = allTasks.filter(t => t.status === 'done');

  document.getElementById('tasks-list').innerHTML        = buildTaskHTML(allTasks);
  document.getElementById('my-tasks-list').innerHTML     = buildTaskHTML(myTasks);
  document.getElementById('completed-tasks-list').innerHTML = buildTaskHTML(completedTasks);
}

function buildTaskHTML(tasks) {
  if (!tasks.length) return '<div class="empty-state" data-testid="empty-state"><svg width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/></svg><p>No tasks found</p></div>';

  return tasks.map(task => \`
    <article class="task-item" data-testid="task-item" data-task-id="\${task.id}" aria-label="Task: \${task.title}">
      <div class="task-body">
        <div class="task-title" data-testid="task-title-text">\${escHtml(task.title)}</div>
        <div class="task-desc"  data-testid="task-desc-text">\${escHtml(task.description || '')}</div>
        <div class="task-meta">
          <span class="badge badge-\${task.status}" data-testid="task-status-badge">\${statusLabel(task.status)}</span>
          <span class="badge badge-\${task.priority}" data-testid="task-priority-badge">\${cap(task.priority)}</span>
          <span style="font-size:12px;color:var(--text-muted)" data-testid="task-assignee">@\${task.assignee}</span>
        </div>
      </div>
      <div class="task-actions">
        <button class="btn btn-secondary btn-sm" data-testid="edit-task-button" onclick="editTask('\${task.id}')" aria-label="Edit task \${escHtml(task.title)}">Edit</button>
        \${CURRENT_ROLE === 'admin' ? \`<button class="btn btn-danger btn-sm" data-testid="delete-task-button" onclick="deleteTask('\${task.id}', this)" aria-label="Delete task \${escHtml(task.title)}">Delete</button>\` : ''}
      </div>
    </article>
  \`).join('');
}

function updateStats() {
  document.getElementById('stat-total').textContent     = allTasks.length;
  document.getElementById('stat-inprogress').textContent = allTasks.filter(t => t.status === 'in-progress').length;
  document.getElementById('stat-done').textContent      = allTasks.filter(t => t.status === 'done').length;
  document.getElementById('stat-critical').textContent  = allTasks.filter(t => t.priority === 'critical').length;
}

function clearFilters() {
  document.getElementById('search-input').value   = '';
  document.getElementById('filter-status').value  = '';
  document.getElementById('filter-priority').value= '';
  fetchTasks();
}

async function submitCreateTask() {
  const title       = document.getElementById('task-title').value.trim();
  const description = document.getElementById('task-description').value.trim();
  const priority    = document.getElementById('task-priority').value;
  const status      = document.getElementById('task-status').value;

  document.getElementById('task-title-error').textContent = '';
  document.getElementById('task-title').classList.remove('error');
  if (!title) {
    document.getElementById('task-title-error').textContent = 'Title is required';
    document.getElementById('task-title').classList.add('error');
    return;
  }

  const btn = document.querySelector('[data-testid="submit-task-button"]');
  btn.disabled = true; btn.textContent = 'Creating…';

  const res = await fetch('/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, description, priority, status })
  });

  btn.disabled = false; btn.textContent = 'Create Task';

  if (res.ok) {
    closeModal('create-task-modal');
    document.getElementById('create-task-form').reset();
    showToast('Task created successfully!', 'success');
    await fetchTasks();
  } else {
    const data = await res.json();
    showToast(data.error || 'Failed to create task', 'error');
  }
}

async function editTask(id) {
  const task = allTasks.find(t => t.id === id);
  if (!task) return;
  // Inline quick-edit: cycle status
  const statuses = ['todo', 'in-progress', 'done'];
  const nextStatus = statuses[(statuses.indexOf(task.status) + 1) % statuses.length];
  const res = await fetch('/api/tasks/' + id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: nextStatus })
  });
  if (res.ok) {
    showToast('Status updated to ' + statusLabel(nextStatus), 'info');
    await fetchTasks();
  }
}

async function deleteTask(id, btn) {
  if (!confirm('Delete this task?')) return;
  btn.disabled = true;
  const res = await fetch('/api/tasks/' + id, { method: 'DELETE' });
  if (res.ok) {
    showToast('Task deleted', 'warning');
    await fetchTasks();
  } else {
    const data = await res.json();
    showToast(data.error || 'Delete failed', 'error');
    btn.disabled = false;
  }
}

function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function statusLabel(s) { return s === 'in-progress' ? 'In Progress' : s === 'todo' ? 'To Do' : 'Done'; }
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

// Initial load
fetchTasks();
</script>`;

  res.send(shellHTML({ title: 'Dashboard', activePage: 'dashboard', username, role, content }));
});

// GET /help — embedded as iframe source
app.get('/help', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; padding: 16px 20px; background: #eef2ff; color: #1e293b; font-size: 13px; }
  h3 { font-size: 14px; font-weight: 600; margin: 0 0 8px; color: #1e40af; }
  ul { margin: 0; padding-left: 18px; }
  li { margin-bottom: 4px; line-height: 1.5; }
  kbd { background: #e0e7ff; border: 1px solid #c7d2fe; border-radius: 4px; padding: 1px 5px; font-size: 11px; }
</style>
</head>
<body>
  <h3>Quick Help</h3>
  <ul>
    <li>Use <kbd>New Task</kbd> to create tasks from the dashboard.</li>
    <li>Filter tasks by status or priority using the dropdowns.</li>
    <li>Admin users can delete tasks and manage users.</li>
    <li>Toggle dark mode with the switch in the top-right corner.</li>
  </ul>
</body>
</html>`);
});

// GET /profile
app.get('/profile', requirePageAuth, (req, res) => {
  const { username, role } = req.session;
  const user = USERS[username];
  const content = `
<div class="content-header">
  <div>
    <h1 class="content-title" data-testid="profile-title">Profile</h1>
    <p class="content-sub">Manage your personal information</p>
  </div>
  <button class="btn btn-primary" data-testid="save-profile-button" onclick="saveProfile()" aria-label="Save profile changes">Save Changes</button>
</div>

<div style="display:grid;grid-template-columns:280px 1fr;gap:24px;align-items:start">
  <!-- Avatar upload -->
  <div class="card">
    <div class="card-title">Photo</div>
    <div class="avatar-upload" data-testid="avatar-upload" onclick="document.getElementById('avatar-file').click()" role="button" tabindex="0" aria-label="Upload profile photo" onkeydown="if(event.key==='Enter')this.click()">
      <div class="avatar-large" id="avatar-preview" data-testid="avatar-preview" aria-label="Avatar preview">${(user?.name || username)[0].toUpperCase()}</div>
      <div class="avatar-upload-text">
        <strong>Click to upload</strong><br/>
        PNG, JPG, GIF up to 5MB
      </div>
    </div>
    <input type="file" id="avatar-file" data-testid="avatar-file-input" accept="image/*" style="display:none" aria-label="Choose profile photo file"/>
  </div>

  <!-- Profile form -->
  <div style="display:flex;flex-direction:column;gap:20px">
    <div class="card">
      <div class="card-title">Personal Information</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
        <div class="form-group">
          <label for="profile-name">Full Name</label>
          <input type="text" id="profile-name" data-testid="profile-name-input" value="${user?.name || username}" aria-label="Full name"/>
        </div>
        <div class="form-group">
          <label for="profile-username">Username</label>
          <input type="text" id="profile-username" data-testid="profile-username-input" value="${username}" disabled aria-label="Username (read-only)" aria-readonly="true"/>
        </div>
        <div class="form-group">
          <label for="profile-email">Email Address</label>
          <input type="email" id="profile-email" data-testid="profile-email-input" value="${user?.email || ''}" aria-label="Email address" aria-required="true" required/>
          <span class="field-error" id="profile-email-error" role="alert" aria-live="polite"></span>
        </div>
        <div class="form-group">
          <label for="profile-role">Role</label>
          <input type="text" id="profile-role" data-testid="profile-role-input" value="${role}" disabled aria-label="Role (read-only)" aria-readonly="true" style="text-transform:capitalize"/>
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label for="profile-bio">Bio</label>
          <textarea id="profile-bio" data-testid="profile-bio-input" placeholder="Tell your team about yourself…" aria-label="Bio"></textarea>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Notification Preferences</div>
      <div style="display:flex;flex-direction:column;gap:14px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div>
            <div style="font-size:14px;font-weight:500">Email notifications</div>
            <div style="font-size:13px;color:var(--text-muted)">Receive task updates via email</div>
          </div>
          <label class="toggle" aria-label="Toggle email notifications">
            <input type="checkbox" id="notif-email" data-testid="notif-email-toggle" checked/>
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div>
            <div style="font-size:14px;font-weight:500">Browser notifications</div>
            <div style="font-size:13px;color:var(--text-muted)">Desktop push notifications</div>
          </div>
          <label class="toggle" aria-label="Toggle browser notifications">
            <input type="checkbox" id="notif-browser" data-testid="notif-browser-toggle"/>
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div>
            <div style="font-size:14px;font-weight:500">Weekly digest</div>
            <div style="font-size:13px;color:var(--text-muted)">Summary of activity every Monday</div>
          </div>
          <label class="toggle" aria-label="Toggle weekly digest">
            <input type="checkbox" id="notif-digest" data-testid="notif-digest-toggle" checked/>
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
    </div>
  </div>
</div>

<script>
function saveProfile() {
  const email = document.getElementById('profile-email').value.trim();
  document.getElementById('profile-email-error').textContent = '';
  document.getElementById('profile-email').classList.remove('error');

  if (!email) {
    document.getElementById('profile-email-error').textContent = 'Email is required';
    document.getElementById('profile-email').classList.add('error');
    return;
  }
  const emailRe = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
  if (!emailRe.test(email)) {
    document.getElementById('profile-email-error').textContent = 'Enter a valid email address';
    document.getElementById('profile-email').classList.add('error');
    return;
  }
  showToast('Profile saved successfully!', 'success');
}

document.getElementById('avatar-file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast('File too large (max 5 MB)', 'error'); return; }
  const reader = new FileReader();
  reader.onload = (ev) => {
    const preview = document.getElementById('avatar-preview');
    preview.style.background = 'none';
    preview.innerHTML = '<img src="' + ev.target.result + '" style="width:80px;height:80px;border-radius:50%;object-fit:cover" alt="Avatar"/>';
    showToast('Photo selected — save to apply', 'info');
  };
  reader.readAsDataURL(file);
});
</script>`;

  res.send(shellHTML({ title: 'Profile', activePage: 'profile', username, role, content }));
});

// GET /settings
app.get('/settings', requirePageAuth, (req, res) => {
  const { username, role } = req.session;
  const content = `
<div class="content-header">
  <div>
    <h1 class="content-title" data-testid="settings-title">Settings</h1>
    <p class="content-sub">Customize your TaskFlow experience</p>
  </div>
  <button class="btn btn-primary" data-testid="save-settings-button" onclick="saveSettings()" aria-label="Save settings">Save Settings</button>
</div>

<div style="display:flex;flex-direction:column;gap:20px;max-width:680px">

  <!-- Appearance -->
  <div class="card">
    <div class="card-title">Appearance</div>
    <div style="display:flex;flex-direction:column;gap:18px">
      <div class="form-group">
        <label for="theme-select">Color Theme</label>
        <select id="theme-select" data-testid="theme-select" aria-label="Color theme">
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="system">System</option>
        </select>
      </div>
      <div class="form-group">
        <label for="density-select">UI Density</label>
        <select id="density-select" data-testid="density-select" aria-label="UI density">
          <option value="comfortable">Comfortable</option>
          <option value="compact">Compact</option>
          <option value="spacious">Spacious</option>
        </select>
      </div>
      <div class="form-group">
        <label for="language-select">Language</label>
        <select id="language-select" data-testid="language-select" aria-label="Language">
          <option value="en-US">English (US)</option>
          <option value="en-GB">English (UK)</option>
          <option value="es">Español</option>
          <option value="fr">Français</option>
          <option value="de">Deutsch</option>
          <option value="ja">日本語</option>
        </select>
      </div>
    </div>
  </div>

  <!-- Privacy & Security -->
  <div class="card">
    <div class="card-title">Privacy &amp; Security</div>
    <div style="display:flex;flex-direction:column;gap:14px">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <div>
          <div style="font-size:14px;font-weight:500">Two-factor authentication</div>
          <div style="font-size:13px;color:var(--text-muted)">Add an extra layer of security</div>
        </div>
        <label class="toggle" aria-label="Toggle two-factor authentication">
          <input type="checkbox" id="toggle-2fa" data-testid="toggle-2fa"/>
          <span class="toggle-slider"></span>
        </label>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between">
        <div>
          <div style="font-size:14px;font-weight:500">Activity log</div>
          <div style="font-size:13px;color:var(--text-muted)">Record sign-in events and API usage</div>
        </div>
        <label class="toggle" aria-label="Toggle activity logging">
          <input type="checkbox" id="toggle-activity-log" data-testid="toggle-activity-log" checked/>
          <span class="toggle-slider"></span>
        </label>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between">
        <div>
          <div style="font-size:14px;font-weight:500">Public profile</div>
          <div style="font-size:13px;color:var(--text-muted)">Let others see your name and avatar</div>
        </div>
        <label class="toggle" aria-label="Toggle public profile">
          <input type="checkbox" id="toggle-public-profile" data-testid="toggle-public-profile" checked/>
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>
  </div>

  <!-- Data -->
  <div class="card">
    <div class="card-title">Data &amp; Integrations</div>
    <div style="display:flex;flex-direction:column;gap:12px">
      <div class="form-group">
        <label for="export-format">Default export format</label>
        <select id="export-format" data-testid="export-format-select" aria-label="Default export format">
          <option value="csv">CSV</option>
          <option value="json">JSON</option>
          <option value="xlsx">Excel (.xlsx)</option>
        </select>
      </div>
      <div class="form-group">
        <label for="timezone-select">Timezone</label>
        <select id="timezone-select" data-testid="timezone-select" aria-label="Timezone">
          <option value="America/New_York" selected>Eastern Time (UTC-5)</option>
          <option value="America/Chicago">Central Time (UTC-6)</option>
          <option value="America/Denver">Mountain Time (UTC-7)</option>
          <option value="America/Los_Angeles">Pacific Time (UTC-8)</option>
          <option value="UTC">UTC</option>
          <option value="Europe/London">London (UTC+0)</option>
          <option value="Europe/Paris">Paris (UTC+1)</option>
          <option value="Asia/Tokyo">Tokyo (UTC+9)</option>
        </select>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <button class="btn btn-secondary btn-sm" data-testid="export-data-button" onclick="showToast('Export started — check your email shortly', 'info')" aria-label="Export all data">Export all data</button>
        <button class="btn btn-danger btn-sm"  data-testid="delete-account-button" onclick="confirmDelete()" aria-label="Delete account">Delete account</button>
      </div>
    </div>
  </div>

</div>

<script>
function saveSettings() {
  const theme = document.getElementById('theme-select').value;
  if (theme !== 'system') {
    const isDark = theme === 'dark';
    document.body.classList.toggle('dark', isDark);
    document.getElementById('theme-toggle').checked = isDark;
    localStorage.setItem('theme', theme);
  }
  showToast('Settings saved', 'success');
}
function confirmDelete() {
  if (confirm('Are you sure you want to permanently delete your account? This cannot be undone.')) {
    showToast('Account deletion requested — you will receive a confirmation email.', 'warning', 5000);
  }
}
// Sync theme select with current theme
document.addEventListener('DOMContentLoaded', () => {
  const saved = localStorage.getItem('theme') || 'light';
  const sel = document.getElementById('theme-select');
  if (sel) sel.value = saved;
});
</script>`;

  res.send(shellHTML({ title: 'Settings', activePage: 'settings', username, role, content }));
});

// GET /admin
app.get('/admin', requirePageAuth, (req, res) => {
  const { username, role } = req.session;
  if (role !== 'admin') {
    return res.status(403).send(shellHTML({
      title: 'Access Denied', activePage: '', username, role,
      content: `<div class="empty-state" data-testid="access-denied">
        <svg width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24" style="color:var(--danger)"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
        <h2 style="font-size:20px;font-weight:700;margin-top:12px;color:var(--danger)">Access Denied</h2>
        <p>You need admin privileges to view this page.</p>
        <a href="/dashboard" class="btn btn-primary" style="margin-top:16px" data-testid="back-to-dashboard-link">Back to Dashboard</a>
      </div>`
    }));
  }

  const userRows = Object.values(USERS).map(u => `
    <tr data-testid="user-row" data-user-id="${u.id}">
      <td><div style="display:flex;align-items:center;gap:10px">
        <div class="avatar" style="width:30px;height:30px;font-size:12px">${u.name[0]}</div>
        <span data-testid="user-name" style="font-weight:500">${u.name}</span>
      </div></td>
      <td data-testid="user-username"><code style="font-size:13px">${u.username}</code></td>
      <td data-testid="user-email">${u.email}</td>
      <td><span class="badge ${u.role === 'admin' ? 'badge-critical' : u.role === 'readonly' ? 'badge-todo' : 'badge-in-progress'}" data-testid="user-role" style="text-transform:capitalize">${u.role}</span></td>
      <td>
        <span class="badge badge-done" data-testid="user-status">Active</span>
      </td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn btn-secondary btn-sm" data-testid="edit-user-button" onclick="showToast('User editing coming soon', 'info')" aria-label="Edit user ${u.name}">Edit</button>
          ${u.username !== 'admin' ? `<button class="btn btn-danger btn-sm" data-testid="disable-user-button" onclick="showToast('User ${u.name} disabled', 'warning')" aria-label="Disable user ${u.name}">Disable</button>` : ''}
        </div>
      </td>
    </tr>
  `).join('');

  const content = `
<div class="content-header">
  <div>
    <h1 class="content-title" data-testid="admin-title">User Management</h1>
    <p class="content-sub">Manage all workspace members</p>
  </div>
  <button class="btn btn-primary" data-testid="invite-user-button" onclick="openModal('invite-modal')" aria-label="Invite new user" aria-haspopup="dialog">
    <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
    Invite User
  </button>
</div>

<!-- Summary stats -->
<div class="stats-grid" style="max-width:600px;margin-bottom:24px">
  <div class="stat-card"><div class="stat-label">Total Users</div><div class="stat-value" data-testid="total-users-stat">${Object.keys(USERS).length}</div></div>
  <div class="stat-card"><div class="stat-label">Active</div><div class="stat-value" style="color:var(--success)" data-testid="active-users-stat">${Object.keys(USERS).length}</div></div>
  <div class="stat-card"><div class="stat-label">Admins</div><div class="stat-value" style="color:var(--danger)" data-testid="admin-users-stat">${Object.values(USERS).filter(u=>u.role==='admin').length}</div></div>
</div>

<!-- Search bar -->
<div class="toolbar" style="margin-bottom:16px">
  <input type="search" data-testid="user-search-input" placeholder="Search users…" oninput="filterUsers(this.value)" aria-label="Search users" style="max-width:280px"/>
</div>

<div class="card" style="padding:0">
  <div class="table-wrap">
    <table aria-label="Users table" data-testid="users-table">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Username</th>
          <th scope="col">Email</th>
          <th scope="col">Role</th>
          <th scope="col">Status</th>
          <th scope="col">Actions</th>
        </tr>
      </thead>
      <tbody id="users-tbody" data-testid="users-tbody">${userRows}</tbody>
    </table>
  </div>
</div>

<!-- Invite modal -->
<div id="invite-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="invite-modal-title" data-testid="invite-modal">
  <div class="modal">
    <div class="modal-header">
      <h2 class="modal-title" id="invite-modal-title">Invite New User</h2>
      <button class="btn btn-ghost btn-icon" onclick="closeModal('invite-modal')" aria-label="Close dialog" data-testid="close-invite-modal-button">
        <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label for="invite-email">Email Address</label>
        <input type="email" id="invite-email" data-testid="invite-email-input" placeholder="colleague@example.com" aria-label="Invite email address"/>
      </div>
      <div class="form-group">
        <label for="invite-role">Role</label>
        <select id="invite-role" data-testid="invite-role-select" aria-label="Invite role">
          <option value="user">User</option>
          <option value="admin">Admin</option>
          <option value="readonly">Read-only</option>
        </select>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal('invite-modal')" aria-label="Cancel">Cancel</button>
      <button class="btn btn-primary" data-testid="send-invite-button" onclick="sendInvite()" aria-label="Send invitation">Send Invite</button>
    </div>
  </div>
</div>

<script>
function filterUsers(query) {
  const rows = document.querySelectorAll('[data-testid="user-row"]');
  const q = query.toLowerCase();
  rows.forEach(row => {
    const text = row.textContent.toLowerCase();
    row.style.display = text.includes(q) ? '' : 'none';
  });
}
function sendInvite() {
  const email = document.getElementById('invite-email').value.trim();
  if (!email) { showToast('Please enter an email address', 'error'); return; }
  closeModal('invite-modal');
  showToast('Invitation sent to ' + email, 'success');
  document.getElementById('invite-email').value = '';
}
</script>`;

  res.send(shellHTML({ title: 'Admin — User Management', activePage: 'admin', username, role, content }));
});

// ── API endpoints ──────────────────────────────────────────────────────────

// POST /api/login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = USERS[username];
  if (!user || user.password !== password) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  const token = uuidv4();
  sessions.set(token, { username: user.username, role: user.role, userId: user.id, name: user.name });
  res.cookie('auth_token', token, {
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 h
    sameSite: 'lax',
  });
  res.json({ token, user: { id: user.id, username: user.username, name: user.name, role: user.role, email: user.email } });
});

// POST /api/logout
app.post('/api/logout', (req, res) => {
  const token = req.cookies.auth_token || req.headers['authorization']?.replace('Bearer ', '');
  if (token) sessions.delete(token);
  res.clearCookie('auth_token');
  res.json({ ok: true });
});

// GET /api/tasks
app.get('/api/tasks', requireAuth, (req, res) => {
  let result = [...tasks];
  const { status, priority, search } = req.query;
  if (status)   result = result.filter(t => t.status === status);
  if (priority) result = result.filter(t => t.priority === priority);
  if (search) {
    const q = search.toLowerCase();
    result = result.filter(t =>
      t.title.toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q)
    );
  }
  // Simulate brief async latency (helps test wait-for patterns)
  setTimeout(() => res.json(result), 100);
});

// POST /api/tasks
app.post('/api/tasks', requireAuth, (req, res) => {
  const { title, description, priority = 'medium', status = 'todo' } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required' });
  const task = {
    id: 't' + Date.now(),
    title: title.trim(),
    description: (description || '').trim(),
    priority,
    status,
    assignee: req.session.username,
    createdAt: new Date().toISOString(),
  };
  tasks.push(task);
  res.status(201).json(task);
});

// PUT /api/tasks/:id
app.put('/api/tasks/:id', requireAuth, (req, res) => {
  const task = tasks.find(t => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  const allowed = ['title', 'description', 'priority', 'status', 'assignee'];
  allowed.forEach(k => { if (req.body[k] !== undefined) task[k] = req.body[k]; });
  task.updatedAt = new Date().toISOString();
  res.json(task);
});

// DELETE /api/tasks/:id
app.delete('/api/tasks/:id', requireAdmin, (req, res) => {
  const idx = tasks.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Task not found' });
  tasks.splice(idx, 1);
  res.json({ ok: true, deleted: req.params.id });
});

// GET /api/users
app.get('/api/users', requireAdmin, (req, res) => {
  const safeUsers = Object.values(USERS).map(({ password: _pw, ...u }) => u);
  res.json(safeUsers);
});

// GET /api/health
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    tasks: tasks.length,
    sessions: sessions.size,
  });
});

// ── 404 handler ────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).send(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/><title>404 Not Found</title>
<style>body{font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#eef2ff;margin:0}
.box{text-align:center;padding:40px}h1{font-size:64px;font-weight:800;color:#1e40af;margin:0}p{color:#64748b;font-size:16px}a{color:#3b82f6}</style>
</head><body>
<div class="box"><h1>404</h1><p>Page not found</p><a href="/">Back to login</a></div>
</body></html>`);
});

// ── Start ──────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`TaskFlow demo app running at http://localhost:${PORT}`);
  console.log(`  Health check: http://localhost:${PORT}/api/health`);
});
