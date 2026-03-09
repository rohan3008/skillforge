'use client';

import { useState, useEffect, useCallback } from 'react';
import SkillCard from '@/components/SkillCard';

const TYPE_FILTERS = [
  { value: '', label: 'All Types' },
  { value: 'workflow', label: 'Workflows' },
  { value: 'skill', label: 'Skills' },
  { value: 'agent', label: 'Agents' },
  { value: 'subagent', label: 'Subagents' },
];

const SORT_OPTIONS = [
  { value: 'createdAt', label: 'Newest' },
  { value: 'used', label: 'Most Used' },
  { value: 'complexity', label: 'Complexity' },
];

export default function LibraryPage() {
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [search, setSearch] = useState('');

  const fetchSkills = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter) params.set('type', typeFilter);
      if (search) params.set('search', search);
      params.set('sort', sortBy);

      const res = await fetch(`/api/skills?${params}`);
      if (res.ok) {
        const json = await res.json();
        setSkills(json.data || json);
      }
    } finally {
      setLoading(false);
    }
  }, [typeFilter, sortBy, search]);

  useEffect(() => {
    fetchSkills();
  }, [fetchSkills]);

  // Debounced search
  const [searchInput, setSearchInput] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  return (
    <div>
      <div className="page-header">
        <h1>Skill Library</h1>
        <p>Your generated automation artifacts</p>
      </div>

      {/* Filters */}
      <div className="library-filters">
        <input
          type="text"
          className="input library-search"
          placeholder="Search skills..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />

        <div className="library-filter-group">
          <div className="filter-pills">
            {TYPE_FILTERS.map((f) => (
              <button
                key={f.value}
                className={`filter-pill ${typeFilter === f.value ? 'active' : ''}`}
                onClick={() => setTypeFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <select
            className="input library-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="skill-grid">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="skeleton skill-skeleton" />
          ))}
        </div>
      ) : skills.length === 0 ? (
        <div className="glass-card">
          <div className="empty-state">
            <div className="empty-icon">
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.3">
                <path d="M8 8v32M16 8v32M24 8v32M32 8v32M40 8v32" />
              </svg>
            </div>
            <h3>{search || typeFilter ? 'No matching skills' : 'No skills yet'}</h3>
            <p>
              {search || typeFilter
                ? 'Try adjusting your filters or search query.'
                : 'Record and analyze a coding session to generate your first skill.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="skill-grid">
          {skills.map((skill) => (
            <SkillCard key={skill.id} skill={skill} />
          ))}
        </div>
      )}
    </div>
  );
}
