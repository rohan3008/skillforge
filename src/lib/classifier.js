import { ARTIFACT_TYPES } from './constants';

/**
 * Scores complexity 1-10 based on synthesis indicators and returns artifact type.
 */
export function classifyComplexity(synthesis) {
  const indicators = synthesis.complexityIndicators || {};
  let score = 0;

  // Base score from step count
  const numSteps = indicators.numSteps || synthesis.steps?.length || 0;
  if (numSteps <= 3) score += 1;
  else if (numSteps <= 6) score += 2;
  else if (numSteps <= 10) score += 3;
  else score += 4;

  // File count
  const numFiles = indicators.numFiles || synthesis.filesModified?.length || 0;
  if (numFiles > 5) score += 2;
  else if (numFiles > 2) score += 1;

  // Tool diversity
  const numTools = indicators.numTools || synthesis.toolsUsed?.length || 0;
  if (numTools > 3) score += 1;

  // Complexity flags
  if (indicators.hasDebugging) score += 1;
  if (indicators.hasMultipleIterations) score += 1;
  if (indicators.hasExternalResearch) score += 1;
  if (indicators.requiresConfiguration) score += 1;
  if (indicators.involvesMultipleServices) score += 2;

  // Clamp to 1-10
  score = Math.max(1, Math.min(10, score));

  // Map to artifact type
  let artifactType;
  if (score <= 3) artifactType = ARTIFACT_TYPES.WORKFLOW;
  else if (score <= 6) artifactType = ARTIFACT_TYPES.SKILL;
  else if (score <= 8) artifactType = ARTIFACT_TYPES.AGENT;
  else artifactType = ARTIFACT_TYPES.SUBAGENT;

  return { score, artifactType };
}
