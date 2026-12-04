import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { TemplateMetadata, SlotBox } from '../../shared/types';
import templatesManifestRaw from '../../shared/templates.manifest.json';
import {
  getWritableManifestPath,
  getWritableTemplatesDir,
  resolveTemplateImagePath,
} from '../utils/appPaths';

const MANIFEST_PATH = getWritableManifestPath();
const PUBLIC_TEMPLATES_DIR = getWritableTemplatesDir();

function loadInitialManifest(): Record<string, TemplateMetadata> {
  const base = { ...templatesManifestRaw } as Record<string, TemplateMetadata>;
  try {
    if (fs.existsSync(MANIFEST_PATH)) {
      const saved = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf-8'));
      if (saved && typeof saved === 'object') {
        return { ...base, ...saved };
      }
    }
  } catch (err) {
    console.warn('[TemplateInspector] Failed to read writable manifest, using bundled:', err);
  }
  return base;
}

export class TemplateInspectorService {
  private static manifest: Record<string, TemplateMetadata> = loadInitialManifest();

  private static hasTemplateFile(t: TemplateMetadata): boolean {
    const filename = t.filename || `${t.id}.png`;
    if (fs.existsSync(path.join(PUBLIC_TEMPLATES_DIR, filename))) return true;
    return Boolean(resolveTemplateImagePath(t.id));
  }

  public static getManifest(): Record<string, TemplateMetadata> {
    return this.manifest;
  }

  public static getAllTemplates(): TemplateMetadata[] {
    return Object.values(this.manifest).filter((t) => this.hasTemplateFile(t));
  }

  public static getTemplatesForUser(userId?: string): TemplateMetadata[] {
    return Object.values(this.manifest).filter(
      (t) => this.hasTemplateFile(t) && (!t.ownerUserId || (Boolean(userId) && t.ownerUserId === userId))
    );
  }

  public static canManageTemplate(templateId: string, userId?: string): boolean {
    const tpl = this.manifest[templateId];
    if (!tpl) return false;
    if (!tpl.ownerUserId) return true;
    return Boolean(userId && tpl.ownerUserId === userId);
  }

  /**
   * Process an uploaded 1333x1999 PNG image:
   * 1. Detect green Chroma-Key pixels (#00FF00) and convert to alpha = 0 (or keep transparent if already alpha)
   * 2. Detect bounding box slots via connected components scanning
   * 3. Save processed transparent PNG to public/templates/<id>.png
   * 4. Update manifest and write to disk
   */
  public static async processAndSaveTemplate(
    templateId: string,
    title: string,
    tempFilePath: string,
    preferredPoseCount?: number,
    preferredStripCount?: 1 | 2,
    ownerUserId?: string
  ): Promise<TemplateMetadata> {
    fs.mkdirSync(PUBLIC_TEMPLATES_DIR, { recursive: true });
    const targetPngPath = path.join(PUBLIC_TEMPLATES_DIR, `${templateId}.png`);

    const image = sharp(tempFilePath);
    const meta = await image.metadata();
    const width = meta.width || 1333;
    const height = meta.height || 1999;

    // Convert raw input into RGBA raw buffer
    const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });

    const totalPixels = info.width * info.height;
    const mask = new Uint8Array(totalPixels); // 1 = transparent slot, 0 = frame

    // Chroma-Key green detection: G > 120 and G - R > 40 and G - B > 40 OR already alpha == 0
    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];

      if (a < 50 || (g > 120 && g - r > 40 && g - b > 40)) {
        mask[i] = 1;
        // Make pixel completely transparent
        data[idx + 3] = 0;
      }
    }

    // Save alpha transparent template PNG
    await sharp(data, {
      raw: {
        width: info.width,
        height: info.height,
        channels: 4,
      },
    })
      .png({ compressionLevel: 8 })
      .toFile(targetPngPath);

    // Detect slot bounding boxes
    const detectedSlots = this.detectSlotBoxes(
      mask,
      info.width,
      info.height,
      preferredPoseCount,
      preferredStripCount
    );

    const templateMeta: TemplateMetadata = {
      id: templateId,
      filename: `${templateId}.png`,
      title: title || `Template ${templateId}`,
      canvasWidth: width,
      canvasHeight: height,
      poseCount: detectedSlots.effectivePoseCount,
      stripCount: detectedSlots.resolvedStripCount,
      leftSlots: detectedSlots.leftSlots,
      rightSlots: detectedSlots.rightSlots,
      allSlots: detectedSlots.allSlots,
      processedImagePath: `/templates/${templateId}.png`,
      isActive: true,
      ...(ownerUserId ? { ownerUserId } : {}),
    };

    this.manifest[templateId] = templateMeta;
    this.persistManifest();

    return templateMeta;
  }

  private static detectSlotBoxes(
    mask: Uint8Array,
    width: number,
    height: number,
    preferredPoseCount?: number,
    preferredStripCount?: 1 | 2
  ): {
    leftSlots: SlotBox[];
    rightSlots: SlotBox[];
    allSlots: SlotBox[];
    effectivePoseCount: number;
    resolvedStripCount: 1 | 2;
  } {
    const visited = new Uint8Array(mask.length);
    const minBlobPixels = (width * height) * 0.015; // at least 1.5% of canvas area
    const rawBoxes: { minX: number; maxX: number; minY: number; maxY: number }[] = [];

    // Simple Connected-Component Bounding-Box Scan
    for (let y = 0; y < height; y += 4) {
      for (let x = 0; x < width; x += 4) {
        const idx = y * width + x;
        if (mask[idx] === 1 && visited[idx] === 0) {
          // BFS explore blob
          let count = 0;
          let minX = x;
          let maxX = x;
          let minY = y;
          let maxY = y;

          const queue: number[] = [idx];
          visited[idx] = 1;

          while (queue.length > 0) {
            const curr = queue.pop()!;
            count++;
            const cy = Math.floor(curr / width);
            const cx = curr % width;

            if (cx < minX) minX = cx;
            if (cx > maxX) maxX = cx;
            if (cy < minY) minY = cy;
            if (cy > maxY) maxY = cy;

            // Check 4-connected neighbors with step of 4 for speed
            const neighbors = [
              cy > 3 ? (cy - 4) * width + cx : -1,
              cy < height - 4 ? (cy + 4) * width + cx : -1,
              cx > 3 ? cy * width + (cx - 4) : -1,
              cx < width - 4 ? cy * width + (cx + 4) : -1,
            ];

            for (const n of neighbors) {
              if (n !== -1 && mask[n] === 1 && visited[n] === 0) {
                visited[n] = 1;
                queue.push(n);
              }
            }
          }

          if (count > minBlobPixels / 16) {
            rawBoxes.push({ minX, maxX, minY, maxY });
          }
        }
      }
    }

    // Determine whether this template is 1-strip (4x6 full frame) or 2-strip (2x6 x 2)
    const midX = width / 2;
    const leftBoxes = rawBoxes
      .filter((b) => (b.minX + b.maxX) / 2 < midX)
      .sort((a, b) => a.minY - b.minY);

    const rightBoxes = rawBoxes
      .filter((b) => (b.minX + b.maxX) / 2 >= midX)
      .sort((a, b) => a.minY - b.minY);

    const hasCenterCrossingBox = rawBoxes.some(
      (b) => b.minX < midX - width * 0.04 && b.maxX > midX + width * 0.04
    );

    const resolvedStripCount: 1 | 2 =
      preferredStripCount === 1 || preferredStripCount === 2
        ? preferredStripCount
        : hasCenterCrossingBox
          ? 1
          : leftBoxes.length >= 1 && rightBoxes.length === leftBoxes.length
            ? 2
            : rawBoxes.length >= 1 && rightBoxes.length !== leftBoxes.length
              ? 1
              : 2;

    const leftSlots: SlotBox[] = [];
    const rightSlots: SlotBox[] = [];
    let effectivePoseCount = preferredPoseCount && preferredPoseCount > 0 ? preferredPoseCount : 3;

    if (resolvedStripCount === 1) {
      // 1 Strip 4x6: every detected box is a unique pose, sorted top-to-bottom then left-to-right
      const sortedBoxes = [...rawBoxes].sort((a, b) => {
        if (Math.abs(a.minY - b.minY) > height * 0.05) {
          return a.minY - b.minY;
        }
        return a.minX - b.minX;
      });

      const detectedCount = sortedBoxes.length || 3;
      effectivePoseCount =
        preferredPoseCount && preferredPoseCount > 0 ? preferredPoseCount : detectedCount;

      if (sortedBoxes.length >= 1) {
        sortedBoxes.forEach((b, i) => {
          leftSlots.push({
            x: b.minX,
            y: b.minY,
            width: b.maxX - b.minX,
            height: b.maxY - b.minY,
            columnIndex: 0,
            poseIndex: i % effectivePoseCount,
          });
        });
      } else {
        // Fallback 1-strip 4x6 layout when no transparent/green holes were detected
        if (effectivePoseCount === 4) {
          const marginX = Math.round(width * 0.06);
          const marginTop = Math.round(height * 0.1);
          const gap = Math.round(width * 0.03);
          const cellW = Math.round((width - marginX * 2 - gap) / 2);
          const cellH = Math.round((height - marginTop * 2 - gap) / 2);
          for (let i = 0; i < 4; i++) {
            const col = i % 2;
            const row = Math.floor(i / 2);
            leftSlots.push({
              x: marginX + col * (cellW + gap),
              y: marginTop + row * (cellH + gap),
              width: cellW,
              height: cellH,
              columnIndex: 0,
              poseIndex: i,
            });
          }
        } else {
          const marginX = Math.round(width * 0.07);
          const marginY = Math.round(height * 0.08);
          const gap = Math.round(height * 0.025);
          const slotW = width - marginX * 2;
          const slotH = Math.round((height - marginY * 2 - gap * (effectivePoseCount - 1)) / effectivePoseCount);
          for (let i = 0; i < effectivePoseCount; i++) {
            leftSlots.push({
              x: marginX,
              y: marginY + i * (slotH + gap),
              width: slotW,
              height: slotH,
              columnIndex: 0,
              poseIndex: i,
            });
          }
        }
      }
    } else {
      // 2 Strip 2x6 (2-Up): left column and right column mirror the same poses
      const detectedPerStrip = Math.max(leftBoxes.length, rightBoxes.length);
      effectivePoseCount =
        preferredPoseCount && preferredPoseCount > 0
          ? preferredPoseCount
          : detectedPerStrip >= 1
            ? detectedPerStrip
            : 3;

      if (leftBoxes.length >= 1 || rightBoxes.length >= 1) {
        leftBoxes.forEach((b, i) => {
          leftSlots.push({
            x: b.minX,
            y: b.minY,
            width: b.maxX - b.minX,
            height: b.maxY - b.minY,
            columnIndex: 0,
            poseIndex: i % effectivePoseCount,
          });
        });
        rightBoxes.forEach((b, i) => {
          rightSlots.push({
            x: b.minX,
            y: b.minY,
            width: b.maxX - b.minX,
            height: b.maxY - b.minY,
            columnIndex: 1,
            poseIndex: i % effectivePoseCount,
          });
        });
      } else {
        // Fallback slots: generate 4 slots or 3 slots depending on effectivePoseCount
        if (effectivePoseCount === 4) {
          const slotH = 320;
          const slotW = 576;
          for (let i = 0; i < 4; i++) {
            const yPos = 260 + i * 335;
            leftSlots.push({ x: 22, y: yPos, width: slotW, height: slotH, columnIndex: 0, poseIndex: i });
            rightSlots.push({ x: 730, y: yPos, width: slotW, height: slotH, columnIndex: 1, poseIndex: i });
          }
        } else {
          const slotH = 430;
          const slotW = 576;
          for (let i = 0; i < effectivePoseCount; i++) {
            const yPos = 370 + i * 440;
            leftSlots.push({ x: 22, y: yPos, width: slotW, height: slotH, columnIndex: 0, poseIndex: i });
            rightSlots.push({ x: 730, y: yPos, width: slotW, height: slotH, columnIndex: 1, poseIndex: i });
          }
        }
      }
    }

    return {
      leftSlots,
      rightSlots,
      allSlots: [...leftSlots, ...rightSlots],
      effectivePoseCount,
      resolvedStripCount,
    };
  }

  /**
   * Update template configuration (title, poseCount, stripCount) and re-index slots cleanly.
   */
  public static async updateTemplateConfig(
    templateId: string,
    updates: { title?: string; poseCount?: number; stripCount?: 1 | 2 }
  ): Promise<TemplateMetadata | null> {
    const existing = this.manifest[templateId];
    if (!existing) return null;

    const targetStripCount: 1 | 2 =
      updates.stripCount === 1 || updates.stripCount === 2
        ? updates.stripCount
        : existing.stripCount === 1
          ? 1
          : 2;

    const preferredPoseCount =
      typeof updates.poseCount === 'number' && updates.poseCount > 0
        ? updates.poseCount
        : undefined;

    const pngPath = path.join(PUBLIC_TEMPLATES_DIR, existing.filename || `${templateId}.png`);
    let newSlots: {
      leftSlots: SlotBox[];
      rightSlots: SlotBox[];
      allSlots: SlotBox[];
      effectivePoseCount: number;
      resolvedStripCount: 1 | 2;
    } | null = null;

    if (fs.existsSync(pngPath)) {
      try {
        const { data, info } = await sharp(pngPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const totalPixels = info.width * info.height;
        const mask = new Uint8Array(totalPixels);
        for (let i = 0; i < totalPixels; i++) {
          if (data[i * 4 + 3] < 50) {
            mask[i] = 1;
          }
        }
        newSlots = this.detectSlotBoxes(mask, info.width, info.height, preferredPoseCount, targetStripCount);
      } catch (err) {
        console.warn('[TemplateInspector] Failed to re-scan PNG during config update:', err);
      }
    }

    if (newSlots) {
      existing.leftSlots = newSlots.leftSlots;
      existing.rightSlots = newSlots.rightSlots;
      existing.allSlots = newSlots.allSlots;
      existing.poseCount = newSlots.effectivePoseCount;
      existing.stripCount = newSlots.resolvedStripCount;
    } else {
      // Fallback: re-index existing slots without re-scanning PNG
      const poseCount = preferredPoseCount || existing.poseCount || 3;
      existing.poseCount = poseCount;
      existing.stripCount = targetStripCount;

      if (targetStripCount === 1) {
        const sorted = [...existing.allSlots].sort((a, b) => {
          if (Math.abs(a.y - b.y) > existing.canvasHeight * 0.05) return a.y - b.y;
          return a.x - b.x;
        });
        const reindexed = sorted.map((s, i) => ({
          ...s,
          columnIndex: 0 as const,
          poseIndex: i % poseCount,
        }));
        existing.leftSlots = reindexed;
        existing.rightSlots = [];
        existing.allSlots = reindexed;
      } else {
        const midX = (existing.canvasWidth || 1333) / 2;
        const left = existing.allSlots
          .filter((s) => s.x + s.width / 2 < midX)
          .sort((a, b) => a.y - b.y)
          .map((s, i) => ({ ...s, columnIndex: 0 as const, poseIndex: i % poseCount }));
        const right = existing.allSlots
          .filter((s) => s.x + s.width / 2 >= midX)
          .sort((a, b) => a.y - b.y)
          .map((s, i) => ({ ...s, columnIndex: 1 as const, poseIndex: i % poseCount }));
        existing.leftSlots = left;
        existing.rightSlots = right;
        existing.allSlots = [...left, ...right];
      }
    }

    if (typeof updates.title === 'string' && updates.title.trim()) {
      existing.title = updates.title.trim();
    }

    this.manifest[templateId] = existing;
    this.persistManifest();
    return existing;
  }

  public static toggleTemplateActive(templateId: string, isActive: boolean): boolean {
    if (this.manifest[templateId]) {
      this.manifest[templateId].isActive = isActive;
      this.persistManifest();
      return true;
    }
    return false;
  }

  public static deleteTemplate(templateId: string): boolean {
    if (this.manifest[templateId]) {
      delete this.manifest[templateId];
      const imgPath = path.join(PUBLIC_TEMPLATES_DIR, `${templateId}.png`);
      if (fs.existsSync(imgPath)) {
        try { fs.unlinkSync(imgPath); } catch {}
      }
      this.persistManifest();
      return true;
    }
    return false;
  }

  private static persistManifest(): void {
    try {
      fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
      fs.writeFileSync(MANIFEST_PATH, JSON.stringify(this.manifest, null, 2), 'utf-8');
    } catch (err) {
      console.error('[TemplateInspector] Failed to write manifest:', err);
    }
  }
}
