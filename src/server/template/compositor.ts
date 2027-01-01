import sharp, { OverlayOptions } from 'sharp';
import fs from 'fs';
import path from 'path';
import { TemplateMetadata, ColorFilter } from '../../shared/types';
import { TemplateInspectorService } from './templateInspector';
import { resolveTemplateImagePath } from '../utils/appPaths';

// Disable libvips file-descriptor cache so Windows never locks or serves stale overwritten JPEGs
sharp.cache(false);

export interface CompositeResult {
  printPath: string;            // 1333 x 1999 full 4R 2-up strip (or 1-strip 4x6)
  singleStripPath: string;      // 666 x 1999 legacy single strip (or full 4x6 for 1-strip)
  singleStripLeftPath?: string;  // 666 x 1999 left strip
  singleStripRightPath?: string; // 666 x 1999 right strip
  thumbnailPath: string;        // preview thumbnail
}

function applyColorFilter(pipeline: sharp.Sharp, filter: ColorFilter): sharp.Sharp {
  if (filter === 'bw') {
    // Rich high-contrast monochrome converted back to 3-channel sRGB for consistent compositing
    return pipeline
      .grayscale()
      .linear(1.12, -10)
      .toColourspace('srgb');
  }

  if (filter === 'vintage') {
    // Warm retro film color matrix (preserves natural color warmth instead of flat monochrome tint)
    return pipeline
      .modulate({ saturation: 0.78, brightness: 1.04 })
      .recomb([
        [1.08, 0.08, 0.02],
        [0.02, 1.0, 0.02],
        [0.0, 0.04, 0.82],
      ])
      .linear(1.04, 4);
  }

  if (filter === 'bright') {
    // Airy, bright, punchy skin-friendly look
    return pipeline
      .modulate({ brightness: 1.18, saturation: 1.14 })
      .linear(1.06, 8)
      .sharpen({ sigma: 0.8 });
  }

  return pipeline;
}

export class TemplateCompositor {
  private static templatesDir = path.resolve(__dirname, '../../../public/templates');

  public static getTemplate(templateId: string): TemplateMetadata | null {
    return TemplateInspectorService.getManifest()[templateId] || null;
  }

  public static getAllTemplates(): TemplateMetadata[] {
    return TemplateInspectorService.getAllTemplates();
  }

  public static async compositePhotos(
    templateId: string,
    photoPaths: string[],
    outputPath: string,
    filter: ColorFilter = 'original'
  ): Promise<CompositeResult> {
    const template = TemplateInspectorService.getManifest()[templateId];
    if (!template) {
      throw new Error(`Template with id '${templateId}' not found in manifest.`);
    }

    const templateImagePath = resolveTemplateImagePath(templateId);
    if (!templateImagePath || !fs.existsSync(templateImagePath)) {
      throw new Error(`Pre-processed template image for '${templateId}' does not exist.`);
    }

    const { canvasWidth, canvasHeight, allSlots } = template;

    // Step 1: Read raw photo files into Buffers once (prevents Windows OS file locks in libvips)
    const rawPhotoBuffers = await Promise.all(
      photoPaths.map(async (p) => {
        if (!p || !fs.existsSync(p)) return null;
        return fs.promises.readFile(p);
      })
    );

    // Step 2: Resize FIRST (leverages fast libjpeg shrink-on-load) and deduplicate identical
    // (poseIndex + width + height) across 2-up left/right strips, THEN apply color filter
    // on the small cropped slot pixels (~0.25 MP instead of 20 MP = ~8-10x faster!).
    const slotBufferCache = new Map<string, Promise<Buffer>>();

    const getProcessedSlotBuffer = (poseIndex: number, width: number, height: number): Promise<Buffer> | null => {
      const srcBuf = rawPhotoBuffers[poseIndex];
      if (!srcBuf) return null;

      const cacheKey = `${poseIndex}:${width}x${height}`;
      let cached = slotBufferCache.get(cacheKey);
      if (!cached) {
        const resized = sharp(srcBuf, { failOn: 'none' })
          .rotate()
          .resize(width, height, {
            fit: 'cover',
            position: 'center',
          });
        cached = applyColorFilter(resized, filter).toBuffer();
        slotBufferCache.set(cacheKey, cached);
      }
      return cached;
    };

    const slotPromises = allSlots.map(async (slot) => {
      const bufPromise = getProcessedSlotBuffer(slot.poseIndex, slot.width, slot.height);
      if (!bufPromise) return null;
      const croppedBuffer = await bufPromise;
      return {
        input: croppedBuffer,
        left: slot.x,
        top: slot.y,
      } as OverlayOptions;
    });

    const compositeOps = (await Promise.all(slotPromises)).filter(
      (op): op is OverlayOptions => op !== null
    );

    // Step 3: Layer transparent template PNG on TOP of the cropped photos
    const templateBuffer = await fs.promises.readFile(templateImagePath);
    compositeOps.push({
      input: templateBuffer,
      left: 0,
      top: 0,
    });

    // Step 4: Composite full 4R print canvas into an in-memory Buffer first
    await fs.promises.mkdir(path.dirname(outputPath), { recursive: true });

    const finalPrintBuffer = await sharp({
      create: {
        width: canvasWidth,
        height: canvasHeight,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      },
    })
      .composite(compositeOps)
      .jpeg({ quality: 96, chromaSubsampling: '4:4:4' })
      .toBuffer();

    // Write full 4R file cleanly without libvips holding file handles open
    await fs.promises.writeFile(outputPath, finalPrintBuffer);

    // Step 5 & 6: Derive strips and thumbnail in parallel directly from the in-memory Buffer
    const stripCount = template.stripCount === 1 ? 1 : 2;
    const singleStripPath = outputPath.replace(/\.jpe?g$/i, '_strip.jpg');
    const thumbnailPath = outputPath.replace(/\.jpe?g$/i, '_thumb.jpg');
    let singleStripLeftPath: string | undefined;
    let singleStripRightPath: string | undefined;

    const thumbPromise = sharp(finalPrintBuffer)
      .resize(400)
      .jpeg({ quality: 80 })
      .toBuffer()
      .then((buf) => fs.promises.writeFile(thumbnailPath, buf));

    if (stripCount === 1) {
      await Promise.all([
        fs.promises.writeFile(singleStripPath, finalPrintBuffer),
        thumbPromise,
      ]);
    } else {
      singleStripLeftPath = outputPath.replace(/\.jpe?g$/i, '_strip_left.jpg');
      singleStripRightPath = outputPath.replace(/\.jpe?g$/i, '_strip_right.jpg');
      const halfWidth = Math.floor(canvasWidth / 2);

      const leftPromise = sharp(finalPrintBuffer)
        .extract({ left: 0, top: 0, width: halfWidth, height: canvasHeight })
        .jpeg({ quality: 92 })
        .toBuffer()
        .then(async (buf) => {
          await Promise.all([
            fs.promises.writeFile(singleStripLeftPath!, buf),
            fs.promises.writeFile(singleStripPath, buf),
          ]);
        });

      const rightPromise = sharp(finalPrintBuffer)
        .extract({ left: halfWidth, top: 0, width: canvasWidth - halfWidth, height: canvasHeight })
        .jpeg({ quality: 92 })
        .toBuffer()
        .then((buf) => fs.promises.writeFile(singleStripRightPath!, buf));

      await Promise.all([leftPromise, rightPromise, thumbPromise]);
    }

    return {
      printPath: outputPath,
      singleStripPath,
      singleStripLeftPath,
      singleStripRightPath,
      thumbnailPath,
    };
  }
}
