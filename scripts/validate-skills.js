/**
 * Skill Validation Script
 *
 * Compares generated skills against their original source files
 * to check for completeness, accuracy, and quality.
 *
 * Usage: node scripts/validate-skills.js
 */

import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/index.js';
import { promises as fs } from 'fs';
import path from 'path';

const STORAGE_DIR = path.join(process.cwd(), '.storage');

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// ── Validation checks ──

function checkCoverage(source, skill) {
  const issues = [];
  const sourceLines = source.split('\n').filter(l => l.trim());
  const skillContent = (skill.content || '').toLowerCase();

  // Extract key terms from source
  const codeBlocks = source.match(/```[\s\S]*?```/g) || [];
  const commands = source.match(/(?:npm|npx|docker|git|curl|pip)\s+\S+/gi) || [];
  const filePaths = source.match(/[\w-]+\.(?:js|ts|jsx|tsx|py|go|rs|yaml|yml|json|toml|md|sh|dockerfile|env)/gi) || [];
  const imports = source.match(/(?:import|require|from)\s+['"]([^'"]+)['"]/g) || [];
  const functions = source.match(/(?:function|const|let|var|def|fn)\s+(\w+)/g) || [];

  // Check code block coverage
  const totalCodeBlocks = codeBlocks.length;
  const mentionedCodeBlocks = codeBlocks.filter(block => {
    const blockContent = block.replace(/```\w*\n?/g, '').trim();
    const keywords = blockContent.split(/\s+/).filter(w => w.length > 4).slice(0, 5);
    return keywords.some(kw => skillContent.includes(kw.toLowerCase()));
  }).length;

  if (totalCodeBlocks > 0) {
    const pct = Math.round((mentionedCodeBlocks / totalCodeBlocks) * 100);
    if (pct < 50) issues.push(`Low code coverage: only ${pct}% of code blocks referenced`);
  }

  // Check command coverage
  const uniqueCommands = [...new Set(commands.map(c => c.toLowerCase()))];
  const coveredCommands = uniqueCommands.filter(c => skillContent.includes(c));
  if (uniqueCommands.length > 0 && coveredCommands.length < uniqueCommands.length) {
    const missing = uniqueCommands.filter(c => !skillContent.includes(c));
    issues.push(`Missing commands: ${missing.join(', ')}`);
  }

  // Check file path coverage
  const uniqueFiles = [...new Set(filePaths.map(f => f.toLowerCase()))];
  const coveredFiles = uniqueFiles.filter(f => skillContent.includes(f));
  if (uniqueFiles.length > 0 && coveredFiles.length < uniqueFiles.length * 0.5) {
    const missing = uniqueFiles.filter(f => !skillContent.includes(f));
    issues.push(`Missing file references: ${missing.join(', ')}`);
  }

  return {
    codeBlocks: { total: totalCodeBlocks, covered: mentionedCodeBlocks },
    commands: { total: uniqueCommands.length, covered: coveredCommands.length },
    files: { total: uniqueFiles.length, covered: coveredFiles.length },
    functions: functions.length,
    imports: imports.length,
    issues,
  };
}

function checkStructure(skill) {
  const issues = [];
  const content = skill.content || '';

  // Check for headings
  const headings = content.match(/^#{1,3}\s+.+/gm) || [];
  if (headings.length === 0) issues.push('No headings found — poor structure');
  if (headings.length < 2) issues.push('Very few headings — may lack detail');

  // Check for steps or numbered items
  const steps = content.match(/^\d+\.\s+/gm) || [];
  const bullets = content.match(/^[-*]\s+/gm) || [];
  if (steps.length === 0 && bullets.length < 3) {
    issues.push('No step-by-step instructions found');
  }

  // Check content length
  const wordCount = content.split(/\s+/).length;
  if (wordCount < 50) issues.push(`Very short content (${wordCount} words)`);
  if (wordCount < 20) issues.push('Content appears empty or minimal');

  // Check for code snippets in skill
  const codeInSkill = content.match(/```[\s\S]*?```/g) || [];

  // Check file manifest
  const files = skill.fileManifest || [];
  const hasFiles = Array.isArray(files) && files.length > 0;

  return {
    headings: headings.length,
    steps: steps.length,
    bullets: bullets.length,
    wordCount,
    codeSnippets: codeInSkill.length,
    hasFileManifest: hasFiles,
    fileCount: hasFiles ? files.length : 0,
    issues,
  };
}

function calculateScore(coverage, structure) {
  let score = 100;
  const deductions = [];

  // Coverage deductions
  if (coverage.codeBlocks.total > 0) {
    const pct = coverage.codeBlocks.covered / coverage.codeBlocks.total;
    if (pct < 0.5) { score -= 20; deductions.push('-20: low code coverage'); }
    else if (pct < 0.8) { score -= 10; deductions.push('-10: moderate code coverage'); }
  }

  if (coverage.commands.total > 0) {
    const pct = coverage.commands.covered / coverage.commands.total;
    if (pct < 0.5) { score -= 15; deductions.push('-15: missing many commands'); }
    else if (pct < 0.8) { score -= 5; deductions.push('-5: some commands missing'); }
  }

  // Structure deductions
  if (structure.headings < 2) { score -= 10; deductions.push('-10: poor structure'); }
  if (structure.wordCount < 50) { score -= 15; deductions.push('-15: very short'); }
  if (structure.steps === 0 && structure.bullets < 3) { score -= 10; deductions.push('-10: no clear steps'); }

  // Coverage issue count
  score -= Math.min(coverage.issues.length * 5, 20);
  if (coverage.issues.length > 0) deductions.push(`-${Math.min(coverage.issues.length * 5, 20)}: coverage issues`);

  return { score: Math.max(0, score), deductions };
}

// ── Main ──

async function main() {
  console.log('=== SkillForge Skill Validator ===\n');

  const skills = await prisma.skill.findMany({
    include: { recording: true, task: true },
    orderBy: { createdAt: 'desc' },
  });

  if (skills.length === 0) {
    console.log('No skills found in database.');
    return;
  }

  console.log(`Found ${skills.length} skill(s) to validate.\n`);

  const results = [];

  for (const skill of skills) {
    console.log(`─── ${skill.name} (${skill.artifactType}) ───`);
    console.log(`  Task: ${skill.task?.title || 'N/A'}`);
    console.log(`  Source: ${skill.recording?.filename || 'N/A'} (${skill.recording?.inputType || 'N/A'})`);

    // Load source file
    let sourceContent = null;
    if (skill.recording?.storageKey) {
      try {
        const filePath = path.join(STORAGE_DIR, skill.recording.storageKey);
        sourceContent = await fs.readFile(filePath, 'utf-8');
        console.log(`  Source loaded: ${sourceContent.length} chars`);
      } catch {
        console.log('  Source file not found on disk');
      }
    }

    // Run checks
    const structure = checkStructure(skill);
    const coverage = sourceContent ? checkCoverage(sourceContent, skill) : null;
    const scoring = calculateScore(coverage || { codeBlocks: { total: 0, covered: 0 }, commands: { total: 0, covered: 0 }, issues: [] }, structure);

    // Print results
    console.log(`\n  Structure:`);
    console.log(`    Headings: ${structure.headings} | Steps: ${structure.steps} | Bullets: ${structure.bullets}`);
    console.log(`    Word count: ${structure.wordCount} | Code snippets: ${structure.codeSnippets}`);
    console.log(`    File manifest: ${structure.hasFileManifest ? `${structure.fileCount} file(s)` : 'none'}`);

    if (coverage) {
      console.log(`\n  Coverage (source → skill):`);
      console.log(`    Code blocks: ${coverage.codeBlocks.covered}/${coverage.codeBlocks.total}`);
      console.log(`    Commands: ${coverage.commands.covered}/${coverage.commands.total}`);
      console.log(`    File refs: ${coverage.files.covered}/${coverage.files.total}`);
    }

    if (structure.issues.length > 0 || (coverage?.issues.length || 0) > 0) {
      console.log(`\n  Issues:`);
      for (const issue of [...structure.issues, ...(coverage?.issues || [])]) {
        console.log(`    - ${issue}`);
      }
    }

    console.log(`\n  Score: ${scoring.score}/100`);
    if (scoring.deductions.length > 0) {
      for (const d of scoring.deductions) console.log(`    ${d}`);
    }

    const verdict = scoring.score >= 80 ? 'PASS' : scoring.score >= 50 ? 'NEEDS IMPROVEMENT' : 'FAIL';
    console.log(`  Verdict: ${verdict}`);
    console.log();

    results.push({ name: skill.name, type: skill.artifactType, score: scoring.score, verdict });
  }

  // Summary
  console.log('=== SUMMARY ===');
  console.log(`Total: ${results.length} | Pass: ${results.filter(r => r.verdict === 'PASS').length} | Needs Work: ${results.filter(r => r.verdict === 'NEEDS IMPROVEMENT').length} | Fail: ${results.filter(r => r.verdict === 'FAIL').length}`);
  console.log();
  for (const r of results) {
    const icon = r.verdict === 'PASS' ? '[OK]' : r.verdict === 'NEEDS IMPROVEMENT' ? '[!!]' : '[XX]';
    console.log(`  ${icon} ${r.name} (${r.type}) — ${r.score}/100`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
