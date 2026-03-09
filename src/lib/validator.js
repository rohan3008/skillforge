/**
 * Skill Validation Library
 *
 * Compares generated skills against their original source content
 * to check for completeness, accuracy, and quality.
 * Returns a score (0-100) and reasoning for each check.
 */

export function checkCoverage(source, skill) {
  const issues = [];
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

export function checkStructure(skill) {
  const issues = [];
  const content = skill.content || '';

  const headings = content.match(/^#{1,3}\s+.+/gm) || [];
  if (headings.length === 0) issues.push('No headings found — poor structure');
  if (headings.length < 2) issues.push('Very few headings — may lack detail');

  const steps = content.match(/^\d+\.\s+/gm) || [];
  const bullets = content.match(/^[-*]\s+/gm) || [];
  if (steps.length === 0 && bullets.length < 3) {
    issues.push('No step-by-step instructions found');
  }

  const wordCount = content.split(/\s+/).length;
  if (wordCount < 50) issues.push(`Very short content (${wordCount} words)`);
  if (wordCount < 20) issues.push('Content appears empty or minimal');

  const codeInSkill = content.match(/```[\s\S]*?```/g) || [];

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

export function calculateScore(coverage, structure) {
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
  const issuePenalty = Math.min(coverage.issues.length * 5, 20);
  score -= issuePenalty;
  if (issuePenalty > 0) deductions.push(`-${issuePenalty}: coverage issues`);

  return { score: Math.max(0, score), deductions };
}

/**
 * Validate a skill against its source content.
 * Returns { score, reasoning, details }.
 */
export function validateSkill(sourceContent, skill) {
  const structure = checkStructure(skill);
  const coverage = sourceContent
    ? checkCoverage(sourceContent, skill)
    : { codeBlocks: { total: 0, covered: 0 }, commands: { total: 0, covered: 0 }, files: { total: 0, covered: 0 }, functions: 0, imports: 0, issues: [] };

  const { score, deductions } = calculateScore(coverage, structure);

  // Build human-readable reasoning
  const reasoning = [];

  if (score === 100) {
    reasoning.push('All checks passed — skill fully covers the source material.');
  } else {
    if (deductions.length > 0) {
      reasoning.push(`Score deductions: ${deductions.join('; ')}`);
    }
    if (coverage.issues.length > 0) {
      reasoning.push(`Coverage gaps: ${coverage.issues.join('; ')}`);
    }
    if (structure.issues.length > 0) {
      reasoning.push(`Structure issues: ${structure.issues.join('; ')}`);
    }
  }

  return {
    score,
    reasoning: reasoning.join('\n'),
    details: {
      coverage: sourceContent ? {
        codeBlocks: coverage.codeBlocks,
        commands: coverage.commands,
        files: coverage.files,
      } : null,
      structure: {
        headings: structure.headings,
        steps: structure.steps,
        bullets: structure.bullets,
        wordCount: structure.wordCount,
        codeSnippets: structure.codeSnippets,
        fileCount: structure.fileCount,
      },
      deductions,
    },
  };
}
