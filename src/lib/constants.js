export const PLANS = {
  free: {
    name: 'Free',
    price: 0,
    maxRecordingsPerMonth: 3,
    maxRecordingMinutes: 5,
    features: ['3 recordings/month', '5 min max', 'Basic exports'],
  },
  pro: {
    name: 'Pro',
    price: 19,
    maxRecordingsPerMonth: 30,
    maxRecordingMinutes: 15,
    features: ['30 recordings/month', '15 min max', 'All export formats', 'Priority analysis'],
  },
  team: {
    name: 'Team',
    price: 49,
    maxRecordingsPerMonth: Infinity,
    maxRecordingMinutes: 30,
    features: ['Unlimited recordings', '30 min max', 'Shared skill library', 'Team collaboration'],
  },
};

export const ANALYSIS_STATUS = {
  PENDING: 'pending',
  EXTRACTING: 'extracting',
  ANALYZING: 'analyzing',
  SYNTHESIZING: 'synthesizing',
  COMPLETE: 'complete',
  PARTIAL: 'partial',
  FAILED: 'failed',
};

export const ARTIFACT_TYPES = {
  WORKFLOW: 'workflow',
  SKILL: 'skill',
  AGENT: 'agent',
  SUBAGENT: 'subagent',
};

export const COMPLEXITY_RANGES = {
  [ARTIFACT_TYPES.WORKFLOW]: { min: 1, max: 3 },
  [ARTIFACT_TYPES.SKILL]: { min: 4, max: 6 },
  [ARTIFACT_TYPES.AGENT]: { min: 7, max: 8 },
  [ARTIFACT_TYPES.SUBAGENT]: { min: 9, max: 10 },
};

export const SKILL_CATEGORIES = [
  'testing',
  'security',
  'devops',
  'frontend',
  'backend',
  'data',
  'debugging',
  'git',
  'deployment',
  'refactoring',
  'documentation',
  'api',
  'ci-cd',
  'monitoring',
  'authentication',
  'database',
  'infrastructure',
  'performance',
  'automation',
];

export const ARTIFACT_COLORS = {
  [ARTIFACT_TYPES.WORKFLOW]: '#10b981',
  [ARTIFACT_TYPES.SKILL]: '#06b6d4',
  [ARTIFACT_TYPES.AGENT]: '#7c3aed',
  [ARTIFACT_TYPES.SUBAGENT]: '#f59e0b',
};
