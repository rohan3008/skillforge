import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import { Readable } from 'stream';
import { tmpdir } from 'os';
import { join } from 'path';
import { writeFile, readFile, unlink, readdir, mkdir } from 'fs/promises';

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

export async function extractFrames(videoBuffer, { fps = 1 / 3, width = 960, height = 540 } = {}) {
  const tempDir = join(tmpdir(), `skillforge-frames-${Date.now()}`);
  const inputPath = join(tmpdir(), `skillforge-input-${Date.now()}.webm`);

  await mkdir(tempDir, { recursive: true });
  await writeFile(inputPath, videoBuffer);

  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .outputOptions([
        `-vf`, `fps=${fps},scale=${width}:${height}`,
        `-f`, `image2`,
      ])
      .output(join(tempDir, 'frame-%04d.png'))
      .on('end', async () => {
        try {
          const files = await readdir(tempDir);
          const frameFiles = files
            .filter((f) => f.startsWith('frame-') && f.endsWith('.png'))
            .sort();

          const frames = [];
          for (const file of frameFiles) {
            const buffer = await readFile(join(tempDir, file));
            frames.push(buffer.toString('base64'));
            await unlink(join(tempDir, file));
          }

          await unlink(inputPath).catch(() => {});

          resolve(frames);
        } catch (err) {
          reject(err);
        }
      })
      .on('error', async (err) => {
        await unlink(inputPath).catch(() => {});
        reject(err);
      })
      .run();
  });
}
