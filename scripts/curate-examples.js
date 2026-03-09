#!/usr/bin/env node

/**
 * Curate example skills from popular GitHub repositories.
 *
 * Usage:
 *   node scripts/curate-examples.js                    # Fetch all sources
 *   node scripts/curate-examples.js --repo superpowers  # Fetch one source
 *   node scripts/curate-examples.js --dry-run           # Preview without writing
 *
 * Requires:
 *   GITHUB_TOKEN env var for GitHub API access
 *   GEMINI_API_KEY env var for AI classification (optional, skips if missing)
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const OUTPUT_PATH = join(__dirname, '..', 'src', 'data', 'example-skills.json');

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// ── Source manifest ──
// Each source defines a repo and the skill files to fetch.
const SOURCES = {
  superpowers: {
    owner: 'obra',
    repo: 'superpowers',
    stars: 73800,
    skills: [
      { path: 'skills/test-driven-development/SKILL.md', artifactType: 'workflow', defaultCategories: ['testing', 'development'] },
      { path: 'skills/systematic-debugging/SKILL.md', artifactType: 'skill', defaultCategories: ['debugging', 'development'] },
      { path: 'skills/brainstorming/SKILL.md', artifactType: 'skill', defaultCategories: ['development', 'documentation'] },
      { path: 'skills/dispatching-parallel-agents/SKILL.md', artifactType: 'agent', defaultCategories: ['debugging', 'testing'] },
      { path: 'skills/verification-before-completion/SKILL.md', artifactType: 'workflow', defaultCategories: ['testing', 'development'] },
      { path: 'skills/subagent-driven-development/SKILL.md', artifactType: 'subagent', defaultCategories: ['development', 'testing', 'automation'] },
      { path: 'skills/writing-plans/SKILL.md', artifactType: 'skill', defaultCategories: ['development', 'documentation'] },
      { path: 'skills/executing-plans/SKILL.md', artifactType: 'agent', defaultCategories: ['development', 'automation'] },
      { path: 'skills/using-git-worktrees/SKILL.md', artifactType: 'skill', defaultCategories: ['git', 'development'] },
      { path: 'skills/finishing-a-development-branch/SKILL.md', artifactType: 'workflow', defaultCategories: ['git', 'development'] },
    ],
  },
  'wshobson-commands': {
    owner: 'wshobson',
    repo: 'commands',
    stars: 2100,
    skills: [
      { path: 'tools/security-scan.md', artifactType: 'skill', defaultCategories: ['security', 'devops'] },
      { path: 'tools/db-migrate.md', artifactType: 'skill', defaultCategories: ['database', 'deployment', 'backend'] },
      { path: 'tools/api-scaffold.md', artifactType: 'skill', defaultCategories: ['api', 'backend', 'development'] },
      { path: 'tools/docker-optimize.md', artifactType: 'skill', defaultCategories: ['devops', 'infrastructure', 'deployment'] },
      { path: 'tools/test-harness.md', artifactType: 'skill', defaultCategories: ['testing', 'development'] },
      { path: 'tools/refactor-clean.md', artifactType: 'skill', defaultCategories: ['refactoring', 'development'] },
      { path: 'tools/monitor-setup.md', artifactType: 'skill', defaultCategories: ['monitoring', 'devops', 'infrastructure'] },
      { path: 'tools/deploy-checklist.md', artifactType: 'workflow', defaultCategories: ['deployment', 'devops'] },
      { path: 'tools/deps-audit.md', artifactType: 'workflow', defaultCategories: ['devops', 'security'] },
      { path: 'workflows/feature-development.md', artifactType: 'agent', defaultCategories: ['development', 'backend', 'frontend', 'testing'] },
      { path: 'workflows/incident-response.md', artifactType: 'agent', defaultCategories: ['devops', 'monitoring', 'debugging', 'deployment'] },
      { path: 'workflows/security-hardening.md', artifactType: 'agent', defaultCategories: ['security', 'devops', 'infrastructure'] },
      { path: 'workflows/full-stack-feature.md', artifactType: 'agent', defaultCategories: ['development', 'backend', 'frontend', 'ci-cd'] },
      { path: 'workflows/legacy-modernize.md', artifactType: 'subagent', defaultCategories: ['refactoring', 'development', 'testing'] },
      { path: 'workflows/ml-pipeline.md', artifactType: 'subagent', defaultCategories: ['data', 'automation', 'infrastructure'] },
    ],
  },
};

async function fetchGitHubFile(owner, repo, path) {
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  const headers = {
    Accept: 'application/vnd.github.raw+json',
    'User-Agent': 'skillforge-curator',
  };
  if (GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  }

  const res = await fetch(url, { headers });
  if (!res.ok) {
    console.error(`  Failed to fetch ${owner}/${repo}/${path}: ${res.status}`);
    return null;
  }
  return res.text();
}

function extractFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: content };

  const meta = {};
  for (const line of match[1].split('\n')) {
    const [key, ...rest] = line.split(':');
    if (key && rest.length) {
      meta[key.trim()] = rest.join(':').trim().replace(/^["']|["']$/g, '');
    }
  }
  return { meta, body: match[2] };
}

function generateId(source, name) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
  return `ex-${source}-${slug}`;
}

function truncateContent(body, maxChars = 2000) {
  if (body.length <= maxChars) return body;
  return body.slice(0, maxChars) + '\n\n[... truncated for brevity]';
}

function generateSummary(body, maxChars = 400) {
  // Extract key steps or sections
  const lines = body.split('\n').filter((l) => l.trim());
  const steps = [];
  for (const line of lines) {
    if (/^#{1,3}\s/.test(line) || /^\d+\.\s/.test(line) || /^-\s\*\*/.test(line)) {
      const clean = line.replace(/^#+\s*/, '').replace(/^\d+\.\s*/, '').replace(/^-\s*/, '').replace(/\*\*/g, '').trim();
      if (clean.length > 5) steps.push(clean);
    }
  }
  const summary = steps.slice(0, 8).join('. ') + '.';
  return summary.slice(0, maxChars);
}

async function classifyWithGemini(name, body, defaultCategories, artifactType) {
  if (!GEMINI_API_KEY) {
    return {
      categories: defaultCategories,
      complexityScore: artifactType === 'workflow' ? 2 : artifactType === 'skill' ? 5 : artifactType === 'agent' ? 7 : 9,
      contentSummary: generateSummary(body),
    };
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Classify this developer skill/automation:

Name: ${name}
Type: ${artifactType}
Content (first 3000 chars):
${body.slice(0, 3000)}

Return JSON:
{
  "categories": ["category1", "category2"],
  "complexityScore": 1-10,
  "contentSummary": "150-300 char summary of the key steps"
}

Valid categories: testing, security, devops, frontend, backend, data, debugging, git, deployment, refactoring, documentation, api, ci-cd, monitoring, authentication, database, infrastructure, performance, automation`,
                },
              ],
            },
          ],
          generationConfig: { maxOutputTokens: 1024 },
        }),
      }
    );

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) return JSON.parse(jsonMatch[0]);
  } catch (err) {
    console.error(`  Gemini classification failed for ${name}: ${err.message}`);
  }

  return {
    categories: defaultCategories,
    complexityScore: artifactType === 'workflow' ? 2 : artifactType === 'skill' ? 5 : artifactType === 'agent' ? 7 : 9,
    contentSummary: generateSummary(body),
  };
}

async function curateSource(sourceName, sourceConfig) {
  console.log(`\nFetching from ${sourceName} (${sourceConfig.owner}/${sourceConfig.repo})...`);
  const results = [];

  for (const skill of sourceConfig.skills) {
    process.stdout.write(`  ${skill.path}... `);
    const content = await fetchGitHubFile(sourceConfig.owner, sourceConfig.repo, skill.path);
    if (!content) continue;

    const { meta, body } = extractFrontmatter(content);
    const name = meta.name || skill.path.split('/').slice(-2, -1)[0] || skill.path.replace('.md', '');

    const classification = await classifyWithGemini(name, body, skill.defaultCategories, skill.artifactType);

    results.push({
      id: generateId(sourceName, name),
      name: meta.description
        ? `${name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}`
        : name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      artifactType: skill.artifactType,
      complexityScore: classification.complexityScore,
      categories: classification.categories,
      source: sourceName,
      sourceUrl: `https://github.com/${sourceConfig.owner}/${sourceConfig.repo}`,
      sourceStars: sourceConfig.stars,
      description: meta.description || `${name} automation skill from ${sourceName}`,
      contentSummary: classification.contentSummary,
      content: truncateContent(body),
    });

    console.log('OK');

    // Rate limit: 100ms between requests
    await new Promise((r) => setTimeout(r, 100));
  }

  return results;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const repoFlag = args.find((a) => a.startsWith('--repo='))?.split('=')[1] || args[args.indexOf('--repo') + 1];

  if (!GITHUB_TOKEN) {
    console.warn('Warning: No GITHUB_TOKEN set. API rate limits will be strict (60 req/hr).');
  }

  const sourcesToProcess = repoFlag ? { [repoFlag]: SOURCES[repoFlag] } : SOURCES;

  if (repoFlag && !SOURCES[repoFlag]) {
    console.error(`Unknown source: ${repoFlag}. Available: ${Object.keys(SOURCES).join(', ')}`);
    process.exit(1);
  }

  let allExamples = [];

  // Load existing examples if merging with a specific repo
  if (repoFlag && existsSync(OUTPUT_PATH)) {
    const existing = JSON.parse(readFileSync(OUTPUT_PATH, 'utf-8'));
    allExamples = existing.filter((e) => e.source !== repoFlag);
    console.log(`Loaded ${allExamples.length} existing examples (excluding ${repoFlag})`);
  }

  for (const [name, config] of Object.entries(sourcesToProcess)) {
    const results = await curateSource(name, config);
    allExamples.push(...results);
  }

  console.log(`\nTotal examples: ${allExamples.length}`);
  console.log(`  Workflows: ${allExamples.filter((e) => e.artifactType === 'workflow').length}`);
  console.log(`  Skills: ${allExamples.filter((e) => e.artifactType === 'skill').length}`);
  console.log(`  Agents: ${allExamples.filter((e) => e.artifactType === 'agent').length}`);
  console.log(`  Subagents: ${allExamples.filter((e) => e.artifactType === 'subagent').length}`);

  if (dryRun) {
    console.log('\n[DRY RUN] Would write to:', OUTPUT_PATH);
    console.log('\nExamples:');
    for (const ex of allExamples) {
      console.log(`  ${ex.id} (${ex.artifactType}, complexity ${ex.complexityScore}): ${ex.name}`);
    }
  } else {
    writeFileSync(OUTPUT_PATH, JSON.stringify(allExamples, null, 2));
    console.log(`\nWritten to ${OUTPUT_PATH}`);
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
