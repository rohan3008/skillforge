import { prisma } from './db';
import { getRecordingBuffer } from './storage';
import { extractFrames } from './frame-extractor';
import { filterSceneChanges } from './scene-detector';
import { analyzeFrames, synthesizeSteps, generateArtifact, refineArtifact } from './claude';
import { classifyComplexity } from './classifier';
import { ANALYSIS_STATUS } from './constants';
import { processImages, processPdf, processCode, processChat } from './input-processors';
import { validateSkill } from './validator';
import { log } from './logger';

const BATCH_SIZE = 4;
const BATCH_FAILURE_THRESHOLD = 0.5; // Abort if >50% of batches fail

/**
 * Full analysis pipeline. Accepts a progress callback for SSE streaming.
 * onProgress({ stage, progress, message, detail })
 */
export async function runAnalysisPipeline(recordingId, onProgress = () => {}) {
  const recording = await prisma.recording.findUnique({
    where: { id: recordingId },
    include: { task: true },
  });

  if (!recording) throw new Error('Recording not found');

  const taskContext = `${recording.task.title}${recording.task.description ? ' — ' + recording.task.description : ''}`;
  const inputType = recording.inputType || 'video';

  log.info('Pipeline started', { recordingId, inputType, taskContext: taskContext.slice(0, 100) });

  try {
    // ── Stage 1-3: Extract observations ──
    const observations = await extractObservations(recording, recordingId, inputType, taskContext, onProgress);

    // ── Stage 4: Synthesize steps ──
    const synthesis = await runSynthesis(recordingId, observations, taskContext, onProgress);

    // ── Stage 5: Classify + Generate ──
    const { artifact, score, artifactType } = await classifyAndGenerate(synthesis, taskContext, onProgress);

    // ── Stage 6: Validate + Refine ──
    const { bestArtifact, bestValidation, refinementHistory } = await validateAndRefine(
      artifact, synthesis, artifactType, taskContext, recording.storageKey, onProgress
    );

    // ── Stage 7: Persist results ──
    const skill = await persistResults(
      recording, recordingId, bestArtifact, bestValidation, refinementHistory,
      score, artifactType, synthesis, observations
    );

    onProgress({
      stage: 'complete',
      progress: 100,
      message: `Generated ${artifactType}: "${skill.name}"`,
      detail: { skillId: skill.id, artifactType, score },
    });

    log.info('Pipeline complete', { recordingId, skillId: skill.id, artifactType, score });
    return { skill, synthesis, score, artifactType };
  } catch (err) {
    log.error('Pipeline failed', { recordingId, error: err.message });

    await prisma.recording.update({
      where: { id: recordingId },
      data: {
        analysisStatus: ANALYSIS_STATUS.FAILED,
        analysisError: err.message,
        retryCount: { increment: 1 },
      },
    });

    onProgress({
      stage: 'error',
      progress: 0,
      message: `Analysis failed: ${err.message}`,
    });

    throw err;
  }
}

// ── Pipeline stages ──

async function extractObservations(recording, recordingId, inputType, taskContext, onProgress) {
  if (inputType === 'video') {
    const result = await runVideoAnalysis(recording, recordingId, taskContext, onProgress);
    return result.allObservations;
  }

  const processors = { image: processImages, pdf: processPdf, code: processCode, chat: processChat };
  const processor = processors[inputType];
  if (!processor) throw new Error(`Unknown input type: ${inputType}`);

  await updateStatus(recordingId, ANALYSIS_STATUS.ANALYZING);
  const observations = await processor(recording.storageKey, taskContext, onProgress);

  if (observations.length === 0) {
    throw new Error('Analysis produced no observations');
  }

  return observations;
}

async function runSynthesis(recordingId, observations, taskContext, onProgress) {
  await updateStatus(recordingId, ANALYSIS_STATUS.SYNTHESIZING);
  onProgress({ stage: 'synthesizing', progress: 0, message: 'Synthesizing steps...' });

  const synthesis = await synthesizeSteps(observations, taskContext);

  onProgress({ stage: 'synthesizing', progress: 100, message: `Synthesized ${synthesis.steps?.length || 0} steps` });
  return synthesis;
}

async function classifyAndGenerate(synthesis, taskContext, onProgress) {
  onProgress({ stage: 'generating', progress: 0, message: 'Classifying complexity...' });

  const { score, artifactType } = classifyComplexity(synthesis);

  onProgress({
    stage: 'generating',
    progress: 30,
    message: `Complexity: ${score}/10 → generating ${artifactType}...`,
  });

  const artifact = await generateArtifact(synthesis, artifactType, taskContext);
  onProgress({ stage: 'generating', progress: 80, message: 'Validating skill...' });

  return { artifact, score, artifactType };
}

async function validateAndRefine(artifact, synthesis, artifactType, taskContext, storageKey, onProgress) {
  // Load source content for validation
  let sourceContent = null;
  try {
    const sourceBuffer = await getRecordingBuffer(storageKey);
    sourceContent = sourceBuffer.toString('utf-8');
  } catch {
    // Source may not be text-readable (e.g. video)
  }

  const REFINEMENT_THRESHOLD = 90;
  const MAX_REFINEMENT_ITERATIONS = 3;
  const refinementHistory = [];

  let currentArtifact = artifact;
  let validation = validateSkill(sourceContent, {
    content: currentArtifact.content || '',
    fileManifest: currentArtifact.files || [],
  });

  refinementHistory.push({ iteration: 0, score: validation.score, reasoning: validation.reasoning });

  let bestArtifact = currentArtifact;
  let bestValidation = validation;

  let iteration = 0;
  while (validation.score < REFINEMENT_THRESHOLD && iteration < MAX_REFINEMENT_ITERATIONS) {
    iteration++;
    onProgress({
      stage: 'refining',
      progress: Math.round((iteration / MAX_REFINEMENT_ITERATIONS) * 100),
      message: `Refining skill (round ${iteration}/${MAX_REFINEMENT_ITERATIONS}, score: ${validation.score}/100)...`,
    });

    currentArtifact = await refineArtifact(currentArtifact, validation, synthesis, artifactType, taskContext);

    validation = validateSkill(sourceContent, {
      content: currentArtifact.content || '',
      fileManifest: currentArtifact.files || [],
    });

    refinementHistory.push({ iteration, score: validation.score, reasoning: validation.reasoning });

    if (validation.score > bestValidation.score) {
      bestArtifact = currentArtifact;
      bestValidation = validation;
    }
  }

  if (refinementHistory.length > 1) {
    const first = refinementHistory[0].score;
    const last = bestValidation.score;
    onProgress({
      stage: 'refining',
      progress: 100,
      message: `Refinement complete: ${first} → ${last}/100 (${refinementHistory.length - 1} round${refinementHistory.length > 2 ? 's' : ''})`,
    });
  }

  return { bestArtifact, bestValidation, refinementHistory };
}

async function persistResults(recording, recordingId, bestArtifact, bestValidation, refinementHistory, score, artifactType, synthesis, observations) {
  const finalDetails = { ...bestValidation.details, refinementHistory };

  const skill = await prisma.skill.create({
    data: {
      userId: recording.userId,
      taskId: recording.taskId,
      recordingId: recording.id,
      name: bestArtifact.name || 'Untitled Skill',
      description: bestArtifact.description || '',
      artifactType,
      content: bestArtifact.content || '',
      fileManifest: bestArtifact.files || [],
      tags: bestArtifact.tags || [],
      complexityScore: score,
      validationScore: bestValidation.score,
      validationReasoning: bestValidation.reasoning,
      validationDetails: finalDetails,
    },
  });

  const analysisResult = {
    synthesis,
    complexity: { score, artifactType },
    skillId: skill.id,
  };

  const finalStatus = ANALYSIS_STATUS.COMPLETE;

  await prisma.recording.update({
    where: { id: recordingId },
    data: { analysisStatus: finalStatus, analysisResult },
  });

  await prisma.task.update({
    where: { id: recording.taskId },
    data: { status: 'complete', complexityScore: score, artifactType },
  });

  return skill;
}

// ── Video-specific pipeline ──

async function runVideoAnalysis(recording, recordingId, taskContext, onProgress) {
  await updateStatus(recordingId, ANALYSIS_STATUS.EXTRACTING);
  onProgress({ stage: 'extracting', progress: 0, message: 'Downloading recording...' });

  const videoBuffer = await getRecordingBuffer(recording.storageKey);

  onProgress({ stage: 'extracting', progress: 30, message: 'Extracting frames...' });

  const allFrames = await extractFrames(videoBuffer);
  onProgress({ stage: 'extracting', progress: 100, message: `Extracted ${allFrames.length} frames` });

  // Scene filtering
  onProgress({ stage: 'filtering', progress: 0, message: 'Filtering scene changes...' });

  const significantFrames = filterSceneChanges(allFrames);
  const reductionPct = Math.round((1 - significantFrames.length / allFrames.length) * 100);

  onProgress({
    stage: 'filtering',
    progress: 100,
    message: `Kept ${significantFrames.length}/${allFrames.length} frames (${reductionPct}% filtered)`,
  });

  await prisma.recording.update({
    where: { id: recordingId },
    data: { frameCount: significantFrames.length },
  });

  // Vision analysis (batched)
  await updateStatus(recordingId, ANALYSIS_STATUS.ANALYZING);
  const frameData = significantFrames.map((f) => f.frame);
  const batches = [];
  for (let i = 0; i < frameData.length; i += BATCH_SIZE) {
    batches.push(frameData.slice(i, i + BATCH_SIZE));
  }

  const allObservations = [];
  const failedBatches = [];

  for (let i = 0; i < batches.length; i++) {
    onProgress({
      stage: 'analyzing',
      progress: Math.round((i / batches.length) * 100),
      message: `Analyzing batch ${i + 1}/${batches.length}...`,
    });

    try {
      const observations = await analyzeFrames(batches[i], taskContext);
      allObservations.push(...observations);
    } catch (err) {
      failedBatches.push(i);
      log.warn(`Batch ${i + 1}/${batches.length} failed`, { error: err.message, recordingId });
    }

    // Abort early if too many batches are failing
    if (failedBatches.length > batches.length * BATCH_FAILURE_THRESHOLD) {
      throw new Error(`Analysis aborted: ${failedBatches.length}/${batches.length} batches failed (>${Math.round(BATCH_FAILURE_THRESHOLD * 100)}% threshold)`);
    }
  }

  onProgress({
    stage: 'analyzing',
    progress: 100,
    message: `Analyzed ${batches.length - failedBatches.length}/${batches.length} batches${failedBatches.length ? ` (${failedBatches.length} failed)` : ''}`,
  });

  if (allObservations.length === 0) {
    throw new Error('All vision analysis batches failed');
  }

  return {
    allObservations,
    failedBatches,
    totalBatches: batches.length,
    framesExtracted: allFrames.length,
    framesAnalyzed: significantFrames.length,
  };
}

async function updateStatus(recordingId, status) {
  await prisma.recording.update({
    where: { id: recordingId },
    data: { analysisStatus: status },
  });
}
