import examples from '../data/example-skills.json' with { type: 'json' };

/**
 * Select relevant example skills for prompt injection.
 * Matches by artifactType first, then by category overlap with task keywords.
 *
 * @param {string|null} artifactType - Filter to this type, or null for all types
 * @param {string} taskContext - Task description to match categories against
 * @param {number} maxExamples - Maximum examples to return (default 3)
 * @returns {Array} Selected examples sorted by relevance
 */
export function selectExamples(artifactType, taskContext, maxExamples = 3) {
  const candidates = artifactType
    ? examples.filter((e) => e.artifactType === artifactType)
    : examples;

  if (candidates.length === 0) return [];

  // Tokenize task context into meaningful words (3+ chars, lowercase)
  const taskWords = taskContext
    .toLowerCase()
    .split(/[\s,.\-_/()]+/)
    .filter((w) => w.length >= 3);

  // Score each example by category overlap with task words
  const scored = candidates.map((example) => {
    let relevance = 0;

    for (const category of example.categories) {
      for (const word of taskWords) {
        if (word.includes(category) || category.includes(word)) {
          relevance++;
        }
      }
    }

    // Bonus for higher-starred sources
    if (example.sourceStars > 10000) relevance += 0.5;

    return { ...example, relevance };
  });

  // Sort by relevance descending, then by complexity score for tie-breaking
  scored.sort((a, b) => b.relevance - a.relevance || a.complexityScore - b.complexityScore);

  return scored.slice(0, maxExamples);
}

/**
 * Format selected examples into a prompt block for injection into generateArtifact.
 *
 * @param {Array} selected - Examples from selectExamples()
 * @param {string} artifactType - The type being generated
 * @returns {string} Formatted prompt block, or empty string if no examples
 */
export function formatExamplesForPrompt(selected, artifactType) {
  if (!selected || selected.length === 0) return '';

  const exampleLines = selected
    .map(
      (ex, i) =>
        `Example ${i + 1} — "${ex.name}" (${ex.artifactType}, complexity ${ex.complexityScore}, from ${ex.source}):\n${ex.contentSummary}`
    )
    .join('\n\n');

  return `\n\nHere are examples of high-quality ${artifactType} artifacts from popular open-source projects for reference:\n\n${exampleLines}\n\nUse these as reference for structure, depth, and quality — but generate original content tailored to the current task.`;
}
