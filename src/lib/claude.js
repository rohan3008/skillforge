import { GoogleGenerativeAI } from '@google/generative-ai';
import { selectExamples, formatExamplesForPrompt } from './example-selector.js';

const MOCK = process.env.MOCK_AI === 'true';

const genAI = MOCK ? null : new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const MODEL = 'gemini-2.5-flash';
const MAX_RETRIES = 3;
const BASE_DELAY = 1000;

function safeParseJSON(text) {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  try {
    return JSON.parse(jsonMatch[0]);
  } catch {
    const stripped = text.replace(/```json\s*/g, '').replace(/```\s*/g, '');
    const m2 = stripped.match(/\{[\s\S]*\}/);
    if (m2) try { return JSON.parse(m2[0]); } catch { /* fall through */ }
    return null;
  }
}

function safeParseJSONArray(text) {
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) return null;
  try {
    return JSON.parse(jsonMatch[0]);
  } catch {
    const stripped = text.replace(/```json\s*/g, '').replace(/```\s*/g, '');
    const m2 = stripped.match(/\[[\s\S]*\]/);
    if (m2) try { return JSON.parse(m2[0]); } catch { /* fall through */ }
    return null;
  }
}

async function withRetry(fn, retries = MAX_RETRIES) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === retries) throw err;

      const isRetryable =
        err.status === 429 ||
        err.status === 500 ||
        err.status === 503 ||
        err.message?.includes('RESOURCE_EXHAUSTED');

      if (!isRetryable) throw err;

      const delay = BASE_DELAY * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
}

/**
 * Call Gemini with text-only prompt.
 */
async function generateText(prompt, maxTokens = 4096) {
  const model = genAI.getGenerativeModel({ model: MODEL });
  const result = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: maxTokens },
  });
  return result.response.text();
}

/**
 * Call Gemini with text + images (vision).
 */
async function generateWithImages(prompt, base64Images, maxTokens = 4096) {
  const model = genAI.getGenerativeModel({ model: MODEL });
  const parts = [
    { text: prompt },
    ...base64Images.map((img) => ({
      inlineData: { mimeType: 'image/png', data: img },
    })),
  ];
  const result = await model.generateContent({
    contents: [{ role: 'user', parts }],
    generationConfig: { maxOutputTokens: maxTokens },
  });
  return result.response.text();
}

// ── Mock responses for testing without API credits ──
function mockDelay() {
  return new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
}

export async function analyzeFrames(frames, taskContext) {
  if (MOCK) {
    await mockDelay();
    return frames.map((_, i) => ({
      frameIndex: i,
      tool: 'VS Code',
      action: 'Editing source code',
      codeSnippets: ['function handleRequest(req, res) { ... }'],
      filePaths: ['src/index.ts'],
      commands: [],
      errors: [],
      notes: `Mock frame ${i} analysis for: ${taskContext.slice(0, 50)}`,
    }));
  }

  const prompt = `You are analyzing a screen recording of a developer solving a coding task.
Task context: ${taskContext}

For each frame, identify:
1. What application/tool is visible (VS Code, terminal, browser, etc.)
2. What the user is doing (editing code, running command, reading docs, etc.)
3. Any visible code snippets (extract key lines)
4. Any file paths or filenames visible
5. Any terminal commands visible
6. Any error messages or outputs

Return a JSON array with one object per frame, each with keys: "frameIndex", "tool", "action", "codeSnippets", "filePaths", "commands", "errors", "notes".`;

  return withRetry(async () => {
    const text = await generateWithImages(prompt, frames);
    return safeParseJSONArray(text) || [{ frameIndex: 0, notes: text }];
  });
}

export async function analyzeText(text, inputType, taskContext) {
  if (MOCK) {
    await mockDelay();
    const snippet = text.slice(0, 200).replace(/\n/g, ' ');
    return [
      {
        tool: inputType === 'code' ? 'Editor' : 'Chat',
        action: inputType === 'code' ? 'Writing code' : 'Discussing solution',
        codeSnippets: [snippet],
        filePaths: inputType === 'code' ? ['src/main.ts'] : [],
        commands: inputType === 'code' ? ['npm install', 'npm run build'] : [],
        errors: [],
        notes: `Mock ${inputType} analysis: ${taskContext.slice(0, 50)}`,
      },
      {
        tool: 'Terminal',
        action: 'Running commands',
        codeSnippets: [],
        filePaths: ['package.json'],
        commands: ['npm test'],
        errors: [],
        notes: 'Mock: verified implementation with tests',
      },
    ];
  }
  const prompts = {
    code: `You are analyzing raw source code provided by a developer.
Task context: ${taskContext}

Source code:
\`\`\`
${text.slice(0, 50000)}
\`\`\`

Analyze this code and identify:
1. What language/framework is being used
2. What the code does (purpose and functionality)
3. Key patterns, functions, or classes
4. File structure if multiple files are present
5. Any configuration or setup steps implied
6. Dependencies used

Return a JSON array of observation objects, each with keys: "tool", "action", "codeSnippets", "filePaths", "commands", "errors", "notes".`,

    chat: `You are analyzing a chat conversation where a developer discussed or solved a coding task.
Task context: ${taskContext}

Conversation:
${text.slice(0, 50000)}

Extract the problem-solving process:
1. What problem was being solved
2. What solutions were discussed
3. What code was shared or written
4. What tools or commands were mentioned
5. What decisions were made and why
6. Any errors encountered and how they were resolved

Return a JSON array of observation objects, each with keys: "tool", "action", "codeSnippets", "filePaths", "commands", "errors", "notes".`,
  };

  return withRetry(async () => {
    const responseText = await generateText(prompts[inputType]);
    return safeParseJSONArray(responseText) || [{ notes: responseText }];
  });
}

export async function analyzeDocumentImages(images, inputType, taskContext) {
  if (MOCK) {
    await mockDelay();
    return images.map((_, i) => ({
      tool: 'Document',
      action: `Reviewing ${inputType} page ${i + 1}`,
      codeSnippets: [],
      filePaths: [],
      commands: [],
      errors: [],
      notes: `Mock document image ${i + 1} analysis`,
    }));
  }

  const prompt = `You are analyzing ${inputType === 'pdf' ? 'pages from a PDF document' : 'screenshots'} related to a coding task.
Task context: ${taskContext}

For each image, identify:
1. What application/tool is visible
2. What code, text, or diagrams are shown
3. Any file paths, filenames, or URLs visible
4. Any terminal commands or outputs
5. Any error messages
6. Key information relevant to the task

Return a JSON array with one object per image, each with keys: "tool", "action", "codeSnippets", "filePaths", "commands", "errors", "notes".`;

  return withRetry(async () => {
    const responseText = await generateWithImages(prompt, images);
    return safeParseJSONArray(responseText) || [{ notes: responseText }];
  });
}

export async function synthesizeSteps(observations, taskContext) {
  if (MOCK) {
    await mockDelay();
    return {
      steps: [
        { stepNumber: 1, title: 'Set up project structure', description: 'Initialize the project with required dependencies and configuration.', toolsUsed: ['Terminal', 'VS Code'], filesModified: ['package.json', 'tsconfig.json'], commands: ['npm init', 'npm install'], reasoning: 'Starting with a clean project setup.' },
        { stepNumber: 2, title: 'Implement core logic', description: 'Write the main implementation based on requirements.', toolsUsed: ['VS Code'], filesModified: ['src/index.ts', 'src/utils.ts'], commands: [], reasoning: 'Building the core functionality first.' },
        { stepNumber: 3, title: 'Test and verify', description: 'Run tests and verify the implementation works correctly.', toolsUsed: ['Terminal'], filesModified: ['src/index.test.ts'], commands: ['npm test', 'npm run build'], reasoning: 'Ensuring correctness before finalizing.' },
      ],
      summary: `Mock synthesis for: ${taskContext}`,
      toolsUsed: ['VS Code', 'Terminal'],
      filesModified: ['package.json', 'src/index.ts', 'src/utils.ts'],
      commandsRun: ['npm init', 'npm install', 'npm test', 'npm run build'],
      keyDecisions: ['Used TypeScript for type safety', 'Chose modular architecture'],
      complexityIndicators: {
        numSteps: 3, numFiles: 4, numTools: 2,
        hasDebugging: false, hasMultipleIterations: false, hasExternalResearch: false,
        requiresConfiguration: true, involvesMultipleServices: false,
      },
    };
  }
  return withRetry(async () => {
    const text = await generateText(`You are reconstructing a developer's problem-solving process from frame-by-frame observations of a screen recording.

Task context: ${taskContext}

Frame observations:
${JSON.stringify(observations, null, 2)}

Synthesize a complete, ordered list of steps the developer took to solve the task. Merge related observations into coherent steps. Identify the key decisions and reasoning behind them.

Return a JSON object with:
{
  "steps": [{ "stepNumber": 1, "title": "...", "description": "...", "toolsUsed": [], "filesModified": [], "commands": [], "reasoning": "..." }],
  "summary": "...",
  "toolsUsed": [],
  "filesModified": [],
  "commandsRun": [],
  "keyDecisions": [],
  "complexityIndicators": {
    "numSteps": 0,
    "numFiles": 0,
    "numTools": 0,
    "hasDebugging": false,
    "hasMultipleIterations": false,
    "hasExternalResearch": false,
    "requiresConfiguration": false,
    "involvesMultipleServices": false
  }
}`);

    return safeParseJSON(text) || { steps: [], summary: text, complexityIndicators: {} };
  });
}

export async function generateArtifact(synthesis, artifactType, taskContext) {
  if (MOCK) {
    await mockDelay();
    const name = taskContext.split(' — ')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    return {
      name: name || 'mock-skill',
      description: `Auto-generated ${artifactType} for: ${taskContext.slice(0, 80)}`,
      content: `# ${name || 'Mock Skill'}\n\n## Overview\nThis ${artifactType} was generated from an analyzed coding session.\n\n## Steps\n${(synthesis.steps || []).map((s) => `### ${s.stepNumber}. ${s.title}\n${s.description}\n`).join('\n')}\n\n## Tools Used\n${(synthesis.toolsUsed || []).map((t) => `- ${t}`).join('\n')}\n\n## Files\n${(synthesis.filesModified || []).map((f) => `- \`${f}\``).join('\n')}`,
      files: [{ filename: 'setup.sh', content: '#!/bin/bash\nnpm install\nnpm run build' }],
      tags: ['mock', artifactType, 'auto-generated'],
    };
  }
  const templates = {
    workflow: `Generate a simple workflow document in markdown format with YAML frontmatter. Include clear numbered steps based on the synthesis.`,
    skill: `Generate a detailed SKILL.md with YAML frontmatter, step-by-step instructions, any helper scripts needed, and usage examples. Format as a complete skill definition.`,
    agent: `Generate an agent.md with behavior instructions, tool definitions (as JSON), and a config.json with parameters. The agent should be able to autonomously perform this task.`,
    subagent: `Generate a subagent.md with autonomous task definition, required context files, and a return_spec.md defining expected output format. This should be fully self-contained.`,
  };

  const selected = selectExamples(artifactType, taskContext);
  const examplesBlock = formatExamplesForPrompt(selected, artifactType);

  return withRetry(async () => {
    const text = await generateText(`You are generating a reusable automation artifact from an analyzed coding session.

Task context: ${taskContext}
Artifact type: ${artifactType}

Analysis synthesis:
${JSON.stringify(synthesis, null, 2)}

${templates[artifactType]}${examplesBlock}

Return a JSON object with:
{
  "name": "descriptive-name",
  "description": "one-line description",
  "content": "the main markdown content of the artifact",
  "files": [{ "filename": "...", "content": "..." }],
  "tags": ["tag1", "tag2"]
}`, 8192);

    const parsed = safeParseJSON(text);
    if (parsed) return parsed;
    return { name: 'untitled', description: '', content: text, files: [], tags: [] };
  });
}

export async function refineArtifact(currentArtifact, validationResult, synthesis, artifactType, taskContext) {
  if (MOCK) {
    await mockDelay();
    const improved = { ...currentArtifact };
    const missingCommands = validationResult.details?.coverage?.commands
      ? `\n\n## Commands\n${Array(validationResult.details.coverage.commands.total - validationResult.details.coverage.commands.covered).fill(0).map((_, i) => `${i + 1}. Run the required command`).join('\n')}`
      : '';
    improved.content = currentArtifact.content
      + '\n\n## Additional Details\n\n1. Review the source material thoroughly\n2. Ensure all code blocks are covered\n3. Verify all commands are documented\n4. Check file references are complete'
      + missingCommands;
    return improved;
  }

  const feedbackSections = [];
  if (validationResult.reasoning) {
    feedbackSections.push(`Validation feedback:\n${validationResult.reasoning}`);
  }
  if (validationResult.details?.coverage) {
    const cov = validationResult.details.coverage;
    feedbackSections.push(`Coverage gaps:
- Code blocks: ${cov.codeBlocks.covered}/${cov.codeBlocks.total} covered
- Commands: ${cov.commands.covered}/${cov.commands.total} covered
- File references: ${cov.files.covered}/${cov.files.total} covered`);
  }
  if (validationResult.details?.deductions?.length > 0) {
    feedbackSections.push(`Score deductions:\n${validationResult.details.deductions.map(d => `- ${d}`).join('\n')}`);
  }

  return withRetry(async () => {
    const text = await generateText(`You previously generated a ${artifactType} artifact, but it scored ${validationResult.score}/100 on validation. Please improve it to cover ALL of the source material.

Task context: ${taskContext}

Current artifact content:
${currentArtifact.content}

${feedbackSections.join('\n\n')}

Analysis synthesis (the full source data to cover):
${JSON.stringify(synthesis, null, 2)}

IMPORTANT: Your improved version must:
- Include ALL commands mentioned in the source
- Reference ALL files from the source
- Cover ALL code blocks and patterns
- Have clear numbered steps with headings
- Be comprehensive and detailed

Return a JSON object with:
{
  "name": "${currentArtifact.name}",
  "description": "one-line description",
  "content": "the improved markdown content",
  "files": [{ "filename": "...", "content": "..." }],
  "tags": ["tag1", "tag2"]
}`, 8192);

    const parsed = safeParseJSON(text);
    if (parsed) return parsed;
    return { ...currentArtifact, content: text };
  });
}
