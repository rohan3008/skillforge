import { GoogleGenerativeAI } from '@google/generative-ai';
import { prisma } from './db';
import { selectExamples } from './example-selector.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const MODEL = 'gemini-2.5-flash';

/**
 * Find skills similar to a task description using Gemini for semantic comparison.
 * Returns ranked matches with similarity scores.
 */
export async function findSimilarSkills(taskDescription, userId) {
  const skills = await prisma.skill.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      description: true,
      artifactType: true,
      complexityScore: true,
      content: true,
      timesUsed: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  if (skills.length === 0) {
    // Return curated examples so new users still get useful suggestions
    const examples = selectExamples(null, taskDescription, 5);
    return examples.map((ex) => ({
      id: ex.id,
      name: ex.name,
      description: ex.description,
      artifactType: ex.artifactType,
      complexityScore: ex.complexityScore,
      content: ex.content,
      timesUsed: 0,
      similarityScore: ex.relevance > 0 ? Math.min(ex.relevance * 20 + 40, 85) : 35,
      isExample: true,
      source: ex.source,
      sourceUrl: ex.sourceUrl,
    }));
  }

  // If user has few skills, supplement with examples
  let exampleSuggestions = [];
  if (skills.length < 5) {
    const examples = selectExamples(null, taskDescription, 3);
    exampleSuggestions = examples.map((ex) => ({
      id: ex.id,
      name: ex.name,
      description: ex.description,
      artifactType: ex.artifactType,
      complexityScore: ex.complexityScore,
      content: ex.content,
      timesUsed: 0,
      similarityScore: ex.relevance > 0 ? Math.min(ex.relevance * 15 + 30, 70) : 25,
      isExample: true,
      source: ex.source,
      sourceUrl: ex.sourceUrl,
    }));
  }

  const skillSummaries = skills.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description || '',
    type: s.artifactType,
    contentPreview: (s.content || '').slice(0, 200),
  }));

  const model = genAI.getGenerativeModel({ model: MODEL });
  const result = await model.generateContent({
    contents: [{
      role: 'user',
      parts: [{
        text: `Compare this new task description against existing skills and return similarity scores.

New task: "${taskDescription}"

Existing skills:
${JSON.stringify(skillSummaries, null, 2)}

For each skill, calculate a similarity score from 0 to 100 based on:
- How closely the task matches the skill's purpose
- Overlap in tools, techniques, or domain
- Whether the skill could be directly reused or adapted

Return ONLY a JSON array of objects with "id" and "score" (0-100), sorted by score descending. Only include skills with score >= 30.`,
      }],
    }],
    generationConfig: { maxOutputTokens: 2048 },
  });

  const text = result.response.text();
  const jsonMatch = text.match(/\[[\s\S]*\]/);

  if (!jsonMatch) return [];

  try {
    const matches = JSON.parse(jsonMatch[0]);
    const userResults = matches
      .filter((m) => m.score >= 30)
      .map((m) => {
        const skill = skills.find((s) => s.id === m.id);
        return skill ? { ...skill, similarityScore: m.score } : null;
      })
      .filter(Boolean)
      .slice(0, 10);

    // Append example suggestions for users with few skills
    if (exampleSuggestions.length > 0) {
      const userResultIds = new Set(userResults.map((r) => r.id));
      const uniqueExamples = exampleSuggestions.filter((ex) => !userResultIds.has(ex.id));
      return [...userResults, ...uniqueExamples].slice(0, 10);
    }

    return userResults;
  } catch {
    return exampleSuggestions.length > 0 ? exampleSuggestions : [];
  }
}

/**
 * Adapt an existing skill for a new task context using Gemini.
 */
export async function adaptSkill(skillId, newTaskDescription, userId) {
  const skill = await prisma.skill.findFirst({
    where: { id: skillId, userId },
  });

  if (!skill) throw new Error('Skill not found');

  const model = genAI.getGenerativeModel({ model: MODEL });
  const result = await model.generateContent({
    contents: [{
      role: 'user',
      parts: [{
        text: `Adapt the following existing skill/automation for a new task context.

Existing skill (${skill.artifactType}):
Name: ${skill.name}
Description: ${skill.description}

Content:
${skill.content}

New task: "${newTaskDescription}"

Modify the skill's steps, commands, and configurations to fit the new task. Keep the same structure and artifact type, but update specifics.

Return a JSON object with:
{
  "name": "updated name",
  "description": "updated description",
  "content": "the full adapted content",
  "changes": ["list of what was changed"]
}`,
      }],
    }],
    generationConfig: { maxOutputTokens: 4096 },
  });

  const text = result.response.text();
  let adapted;
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    adapted = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
  } catch {
    adapted = null;
  }

  if (!adapted) {
    return { name: skill.name, description: skill.description, content: text, changes: [] };
  }

  const newSkill = await prisma.skill.create({
    data: {
      userId,
      name: adapted.name || skill.name,
      description: adapted.description || skill.description,
      artifactType: skill.artifactType,
      content: adapted.content || skill.content,
      fileManifest: skill.fileManifest,
      tags: skill.tags,
      complexityScore: skill.complexityScore,
    },
  });

  await prisma.skill.update({
    where: { id: skillId },
    data: { timesUsed: { increment: 1 }, lastUsedAt: new Date() },
  });

  return { skill: newSkill, changes: adapted.changes || [] };
}
