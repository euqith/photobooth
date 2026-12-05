import sharp, { OverlayOptions } from 'sharp';
import fs from 'fs';
import path from 'path';
import { TemplateMetadata, ColorFilter } from '../../shared/types';
import { TemplateInspectorService } from './templateInspector';
import { resolveTemplateImagePath } from '../utils/appPaths';

export interface CompositeResult {
  printPath: string;            // 1333 x 1999 full 4R 2-up strip (or 1-strip 4x6)
  singleStripPath: string;      // 666 x 1999 legacy single strip (or full 4x6 for 1-strip)
  singleStripLeftPath?: string;  // 666 x 1999 left strip
  singleStripRightPath?: string; // 666 x 1999 right strip
  thumbnailPath: string;        // preview thumbnail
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

    // Step 1: Pre-process each photo (apply color filter)
    const processedPhotos = await Promise.all(
      photoPaths.map(async (p) => {
        let pipeline = sharp(p).rotate(); // auto-orient

        if (filter === 'bw') {
          pipeline = pipeline.grayscale();
        } else if (filter === 'vintage') {
          // Warm sepia/vintage matrix
          pipeline = pipeline
            .modulate({ saturation: 0.85, brightness: 1.05 })
            .tint({ r: 240, g: 220, b: 200 });
        } else if (filter === 'bright') {
          // High-key bright & crisp
          pipeline = pipeline
            .modulate({ saturation: 1.15, brightness: 1.1 })
            .sharpen();
        }

        return pipeline.toBuffer();
      })
    );

    // Step 2: Prepare composite layers for bottom layer (slots)
    const compositeOps: OverlayOptions[] = [];

    for (const slot of allSlots) {
      const photoBuffer = processedPhotos[slot.poseIndex];
      if (!photoBuffer) continue;

      // Crop photo with 'cover' into exact slot width & height
      const croppedBuffer = await sharp(photoBuffer)
        .resize(slot.width, slot.height, {
          fit: 'cover',
          position: 'center',
        })
        .toBuffer();

      compositeOps.push({
        input: croppedBuffer,
        left: slot.x,
        top: slot.y,
      });
    }

    // Step 3: Layer transparent template PNG on TOP of the cropped photos
    // Read via fs.readFileSync into a Buffer so native C++ sharp (libvips) never fails on app.asar paths
    const templateBuffer = fs.readFileSync(templateImagePath);
    compositeOps.push({
      input: templateBuffer,
      left: 0,
      top: 0,
    });

    // Step 4: Create full 1333x1999 4R print canvas
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });

    await sharp({
      create: {
        width: canvasWidth,
        height: canvasHeight,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      },
    })
      .composite(compositeOps)
      .jpeg({ quality: 96, chromaSubsampling: '4:4:4' })
      .toFile(outputPath);

    // Step 5: Generate single-strip cuts (or full 4x6 copy for 1-strip templates) for digital sharing
    const stripCount = template.stripCount === 1 ? 1 : 2;
    const singleStripPath = outputPath.replace(/\.jpe?g$/i, '_strip.jpg');
    let singleStripLeftPath: string | undefined;
    let singleStripRightPath: string | undefined;

    if (stripCount === 1) {
      // 1 Strip 4x6 full-frame: do not split in half
      fs.copyFileSync(outputPath, singleStripPath);
    } else {
      singleStripLeftPath = outputPath.replace(/\.jpe?g$/i, '_strip_left.jpg');
      singleStripRightPath = outputPath.replace(/\.jpe?g$/i, '_strip_right.jpg');
      const halfWidth = Math.floor(canvasWidth / 2);

      // Left Strip (x: 0 -> halfWidth)
      await sharp(outputPath)
        .extract({ left: 0, top: 0, width: halfWidth, height: canvasHeight })
        .jpeg({ quality: 92 })
        .toFile(singleStripLeftPath);

      // Right Strip (x: halfWidth -> canvasWidth)
      await sharp(outputPath)
        .extract({ left: halfWidth, top: 0, width: canvasWidth - halfWidth, height: canvasHeight })
        .jpeg({ quality: 92 })
        .toFile(singleStripRightPath);

      // Copy / maintain legacy _strip.jpg (default left) for backward compatibility
      try {
        fs.copyFileSync(singleStripLeftPath, singleStripPath);
      } catch {
        // fallback if direct copy fails
        await sharp(outputPath)
          .extract({ left: 0, top: 0, width: halfWidth, height: canvasHeight })
          .jpeg({ quality: 92 })
          .toFile(singleStripPath);
      }
    }

    // Step 6: Generate quick thumbnail for UI display
    const thumbnailPath = outputPath.replace(/\.jpe?g$/i, '_thumb.jpg');
    await sharp(outputPath)
      .resize(400)
      .jpeg({ quality: 80 })
      .toFile(thumbnailPath);

    return {
      printPath: outputPath,
      singleStripPath,
      singleStripLeftPath,
      singleStripRightPath,
      thumbnailPath,
    };
  }
}
