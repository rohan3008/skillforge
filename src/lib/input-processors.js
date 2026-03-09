import { getRecordingBuffer } from './storage';
import { analyzeFrames, analyzeText } from './claude';

export async function processImages(storageKey, taskContext, onProgress) {
  onProgress({ stage: 'analyzing', progress: 0, message: 'Loading image...' });
  const buffer = await getRecordingBuffer(storageKey);

  const base64 = buffer.toString('base64');
  onProgress({ stage: 'analyzing', progress: 50, message: 'Analyzing image...' });
  const observations = await analyzeFrames([base64], taskContext);
  onProgress({ stage: 'analyzing', progress: 100, message: 'Image analyzed' });
  return observations;
}

export async function processPdf(storageKey, taskContext, onProgress) {
  onProgress({ stage: 'extracting', progress: 0, message: 'Loading PDF...' });
  const buffer = await getRecordingBuffer(storageKey);

  onProgress({ stage: 'extracting', progress: 50, message: 'Extracting text from PDF...' });

  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pageCount = Math.min(doc.numPages, 30);
  const pageTexts = [];

  for (let i = 1; i <= pageCount; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items.map((item) => item.str).join(' ');
    if (text.trim()) {
      pageTexts.push(`--- Page ${i} ---\n${text}`);
    }
    onProgress({
      stage: 'extracting',
      progress: 50 + Math.round((i / pageCount) * 50),
      message: `Extracted page ${i}/${pageCount}`,
    });
  }

  onProgress({ stage: 'extracting', progress: 100, message: `Extracted ${pageTexts.length} pages of text` });

  const fullText = pageTexts.join('\n\n');
  onProgress({ stage: 'analyzing', progress: 0, message: 'Analyzing PDF content...' });
  const observations = await analyzeText(fullText, 'code', taskContext);
  onProgress({ stage: 'analyzing', progress: 100, message: 'PDF analyzed' });
  return observations;
}

export async function processCode(storageKey, taskContext, onProgress) {
  onProgress({ stage: 'analyzing', progress: 0, message: 'Loading code...' });
  const buffer = await getRecordingBuffer(storageKey);
  const text = buffer.toString('utf-8');

  onProgress({ stage: 'analyzing', progress: 50, message: 'Analyzing code...' });
  const observations = await analyzeText(text, 'code', taskContext);
  onProgress({ stage: 'analyzing', progress: 100, message: 'Code analyzed' });
  return observations;
}

export async function processChat(storageKey, taskContext, onProgress) {
  onProgress({ stage: 'analyzing', progress: 0, message: 'Loading conversation...' });
  const buffer = await getRecordingBuffer(storageKey);
  const text = buffer.toString('utf-8');

  onProgress({ stage: 'analyzing', progress: 50, message: 'Analyzing conversation...' });
  const observations = await analyzeText(text, 'chat', taskContext);
  onProgress({ stage: 'analyzing', progress: 100, message: 'Conversation analyzed' });
  return observations;
}
