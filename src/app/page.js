import Link from 'next/link';

export default function Dashboard() {
  return (
    <div>
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Your automation command center</p>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        <StatCard label="Tasks" value="0" sub="Total created" color="var(--accent-purple)" />
        <StatCard label="Recordings" value="0" sub="Sessions captured" color="var(--accent-cyan)" />
        <StatCard label="Skills Generated" value="0" sub="Automation artifacts" color="var(--accent-green)" />
        <StatCard label="Time Saved" value="0h" sub="Estimated" color="var(--accent-amber)" />
      </div>

      {/* Usage Bar */}
      <div className="usage-bar-container">
        <div className="usage-bar-label">
          <span>Recordings this month</span>
          <span>0 / 3 (Free plan)</span>
        </div>
        <div className="usage-bar-track">
          <div className="usage-bar-fill" style={{ width: '0%' }} />
        </div>
      </div>

      {/* Quick Actions */}
      <div className="dashboard-actions">
        <Link href="/tasks" className="quick-action glass-card">
          <div className="quick-action-icon" style={{ color: 'var(--accent-purple)' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v8M8 12h8" />
            </svg>
          </div>
          <div>
            <h3>New Task</h3>
            <p>Create a task and start recording</p>
          </div>
        </Link>

        <Link href="/library" className="quick-action glass-card">
          <div className="quick-action-icon" style={{ color: 'var(--accent-cyan)' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 4v16M8 4v16M12 4v16M16 4v16M20 4v16" />
            </svg>
          </div>
          <div>
            <h3>Skill Library</h3>
            <p>Browse your generated automations</p>
          </div>
        </Link>
      </div>

      {/* Recent Activity - Empty State */}
      <div className="section-header">
        <h2>Recent Activity</h2>
      </div>
      <div className="glass-card">
        <div className="empty-state">
          <div className="empty-icon">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.3">
              <rect x="6" y="10" width="36" height="28" rx="3" />
              <circle cx="24" cy="24" r="6" />
              <path d="M22 24l2 2 4-4" />
            </svg>
          </div>
          <h3>No activity yet</h3>
          <p>Create your first task and record a coding session to get started.</p>
          <Link href="/tasks" className="btn btn-primary">
            Create First Task
          </Link>
        </div>
      </div>

    </div>
  );
}

function StatCard({ label, value, sub, color }) {
  return (
    <div className="stat-card glass-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={{ color }}>{value}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  );
}
