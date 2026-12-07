import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { BookChapter } from '../types/sonora';
import { makeCoverDataUrl } from './artwork';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export type { PDFDocumentProxy };

interface ZipEntry {
  name: string;
  getBytes: () => Promise<Uint8Array>;
  getText: () => Promise<string>;
}

async function unzipEntries(arrayBuffer: ArrayBuffer): Promise<Map<string, ZipEntry>> {
  const u8 = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  let eocdOffset = -1;
  const minOff = Math.max(0, u8.length - 65558);

  for (let i = u8.length - 22; i >= minOff; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Invalid ZIP/EPUB archive');

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const dec = new TextDecoder('utf-8');
  const entries = new Map<string, ZipEntry>();

  let ptr = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (ptr + 46 > u8.length || view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOff = view.getUint32(ptr + 42, true);
    const name = dec.decode(u8.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    if (localOff + 30 > u8.length || view.getUint32(localOff, true) !== 0x04034b50) continue;
    const lNameLen = view.getUint16(localOff + 26, true);
    const lExtraLen = view.getUint16(localOff + 28, true);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const slice = u8.subarray(dataStart, dataStart + compSize);

    entries.set(name, {
      name,
      async getBytes() {
        if (method === 0) return slice;
        if (method === 8) {
          if (typeof DecompressionStream === 'undefined') {
            throw new Error('Browser does not support DecompressionStream deflate-raw');
          }
          const ds = new DecompressionStream('deflate-raw');
          const copy = new Uint8Array(slice.byteLength);
          copy.set(slice);
          const out = await new Response(new Blob([copy]).stream().pipeThrough(ds)).arrayBuffer();
          return new Uint8Array(out);
        }
        throw new Error(`Unsupported ZIP compression method: ${method}`);
      },
      async getText() {
        return dec.decode(await this.getBytes());
      },
    });
  }
  return entries;
}

function resolvePath(baseDir: string, rel: string): string {
  const cleanRel = decodeURIComponent(rel.split('#')[0].split('?')[0]);
  if (!baseDir) return cleanRel.replace(/^\/+/, '');
  const parts = `${baseDir}/${cleanRel}`.split('/');
  const stack: string[] = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') stack.pop();
    else stack.push(p);
  }
  return stack.join('/');
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(typeof r.result === 'string' ? r.result : null);
    r.onerror = () => resolve(null);
    r.readAsDataURL(blob);
  });
}

function toArrayBufferSlice(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

const ALLOWED_TAGS = new Set([
  'p', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'em', 'i', 'strong', 'b', 'u', 'blockquote', 'pre', 'code',
  'ul', 'ol', 'li', 'br', 'hr', 'img', 'figure', 'figcaption', 'sup', 'sub',
]);

async function sanitizeChapterElement(
  root: Element,
  chapterDir: string,
  entries: Map<string, ZipEntry>
): Promise<string> {
  const doc = root.ownerDocument;

  // Remove dangerous or non-prose elements first
  root.querySelectorAll('script, style, link, iframe, object, embed, form, input, meta, svg').forEach((el) => el.remove());

  // Resolve embedded chapter images cleanly to data URLs
  const imgs = Array.from(root.querySelectorAll('img'));
  for (const img of imgs) {
    const rawSrc = img.getAttribute('src') || '';
    if (rawSrc && !/^https?:/i.test(rawSrc) && !rawSrc.startsWith('data:')) {
      const imgPath = resolvePath(chapterDir, rawSrc);
      const imgEntry = entries.get(imgPath);
      if (imgEntry) {
        try {
          const bytes = await imgEntry.getBytes();
          const ext = imgPath.split('.').pop()?.toLowerCase() || 'jpeg';
          const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
          const dataUrl = await blobToDataUrl(new Blob([toArrayBufferSlice(bytes)], { type: mime }));
          if (dataUrl) img.setAttribute('src', dataUrl);
          else img.remove();
        } catch {
          img.remove();
        }
      } else {
        img.remove();
      }
    } else if (!rawSrc.startsWith('data:image/')) {
      img.remove();
    }
  }

  // Strip unsafe tags & attributes
  const all = Array.from(root.querySelectorAll('*'));
  for (const el of all) {
    const tag = el.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      const span = doc.createElement('span');
      while (el.firstChild) span.appendChild(el.firstChild);
      el.replaceWith(span);
      continue;
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (tag === 'img' && (name === 'src' || name === 'alt')) continue;
      el.removeAttribute(attr.name);
    }
  }

  return root.innerHTML;
}

export async function parseEpubFile(file: File): Promise<{
  title: string;
  author: string;
  coverDataUrl: string;
  chapters: BookChapter[];
}> {
  const buf = await file.arrayBuffer();
  const entries = await unzipEntries(buf);
  const parser = new DOMParser();

  const containerEntry = entries.get('META-INF/container.xml');
  if (!containerEntry) throw new Error('Missing container.xml in EPUB');
  const containerXml = parser.parseFromString(await containerEntry.getText(), 'application/xml');
  const opfPath = containerXml.querySelector('rootfile')?.getAttribute('full-path');
  if (!opfPath || !entries.has(opfPath)) throw new Error('Missing OPF package in EPUB');

  const opfXml = parser.parseFromString(await entries.get(opfPath)!.getText(), 'application/xml');
  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';

  const title =
    opfXml.querySelector('metadata > title, title')?.textContent?.trim() ||
    file.name.replace(/\.epub$/i, '');
  const author =
    opfXml.querySelector('metadata > creator, creator')?.textContent?.trim() ||
    'Unknown Author';

  const manifest = new Map<string, { href: string; mediaType: string; properties: string }>();
  opfXml.querySelectorAll('manifest > item').forEach((item) => {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (!id || !href) return;
    manifest.set(id, {
      href,
      mediaType: item.getAttribute('media-type') || '',
      properties: item.getAttribute('properties') || '',
    });
  });

  let coverDataUrl: string | null = null;
  const coverId = opfXml.querySelector('metadata meta[name="cover"]')?.getAttribute('content');
  let coverItem = coverId ? manifest.get(coverId) : undefined;
  if (!coverItem) {
    for (const m of manifest.values()) {
      if (m.properties.includes('cover-image') || (/cover/i.test(m.href) && m.mediaType.startsWith('image/'))) {
        coverItem = m;
        break;
      }
    }
  }
  if (coverItem) {
    const cPath = resolvePath(opfDir, coverItem.href);
    const cEntry = entries.get(cPath);
    if (cEntry) {
      const bytes = await cEntry.getBytes();
      coverDataUrl = await blobToDataUrl(
        new Blob([toArrayBufferSlice(bytes)], { type: coverItem.mediaType || 'image/jpeg' })
      );
    }
  }
  if (!coverDataUrl) {
    coverDataUrl = makeCoverDataUrl(title, author, '#1c2230', '#8f7ec2');
  }

  const chapters: BookChapter[] = [];
  const spineRefs = Array.from(opfXml.querySelectorAll('spine > itemref'));
  for (const ref of spineRefs) {
    const idref = ref.getAttribute('idref');
    if (!idref) continue;
    const m = manifest.get(idref);
    if (!m) continue;
    const chPath = resolvePath(opfDir, m.href);
    const entry = entries.get(chPath);
    if (!entry) continue;
    const chDir = chPath.includes('/') ? chPath.slice(0, chPath.lastIndexOf('/')) : '';
    const rawHtml = await entry.getText();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const body = doc.body || doc.documentElement;
    if (!body) continue;

    const chTitle = doc.querySelector('h1, h2, h3, title')?.textContent?.trim() || `Section ${chapters.length + 1}`;
    const cleanHtml = await sanitizeChapterElement(body, chDir, entries);
    const hasText = body.textContent?.replace(/\s+/g, '').length;
    if (!hasText && !cleanHtml.includes('<img')) continue;

    chapters.push({ title: chTitle, html: cleanHtml });
  }

  if (chapters.length === 0) {
    chapters.push({
      title,
      html: '<p>No readable text sections were found in this EPUB file.</p>',
    });
  }

  return { title, author, coverDataUrl, chapters };
}

function decodeId3Text(bytes: Uint8Array): string {
  if (!bytes || bytes.length === 0) return '';
  const enc = bytes[0];
  const data = bytes.subarray(1);
  try {
    if (enc === 0) return new TextDecoder('iso-8859-1').decode(data).replace(/\0/g, '').trim();
    if (enc === 1) return new TextDecoder('utf-16').decode(data).replace(/\0/g, '').trim();
    if (enc === 2) return new TextDecoder('utf-16be').decode(data).replace(/\0/g, '').trim();
    if (enc === 3) return new TextDecoder('utf-8').decode(data).replace(/\0/g, '').trim();
  } catch {
    // fallback below
  }
  return new TextDecoder('utf-8').decode(data).replace(/\0/g, '').trim();
}

export function probeAudioDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const a = document.createElement('audio');
    const url = URL.createObjectURL(blob);
    const done = (dur: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(dur) ? dur : 0);
    };
    a.preload = 'metadata';
    a.onloadedmetadata = () => done(a.duration);
    a.onerror = () => done(0);
    a.src = url;
  });
}

export async function extractAudioMetadata(file: File): Promise<{
  title: string;
  artist: string;
  album: string;
  duration: number;
  coverDataUrl: string | null;
}> {
  const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  let title = cleanName;
  let artist = 'Unknown Artist';
  let album = 'Imported Audio';
  let coverDataUrl: string | null = null;

  try {
    const headSlice = await file.slice(0, Math.min(file.size, 1500000)).arrayBuffer();
    const u8 = new Uint8Array(headSlice);
    const decAscii = new TextDecoder('iso-8859-1');

    // ID3v2 (MP3, WAV/AIFF with ID3)
    if (u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) {
      const ver = u8[3];
      const tagSize =
        ((u8[6] & 0x7f) << 21) | ((u8[7] & 0x7f) << 14) | ((u8[8] & 0x7f) << 7) | (u8[9] & 0x7f);
      let pos = 10;
      if (u8[5] & 0x40) {
        const extSize = (u8[10] << 24) | (u8[11] << 16) | (u8[12] << 8) | u8[13];
        pos += extSize;
      }
      const limit = Math.min(u8.length, 10 + tagSize);

      while (pos + 10 < limit) {
        const frameId = decAscii.decode(u8.subarray(pos, pos + 4));
        if (!/^[A-Z0-9]{4}$/.test(frameId)) break;
        const frameSize =
          ver === 4
            ? ((u8[pos + 4] & 0x7f) << 21) |
              ((u8[pos + 5] & 0x7f) << 14) |
              ((u8[pos + 6] & 0x7f) << 7) |
              (u8[pos + 7] & 0x7f)
            : (u8[pos + 4] << 24) | (u8[pos + 5] << 16) | (u8[pos + 6] << 8) | u8[pos + 7];
        if (frameSize <= 0 || pos + 10 + frameSize > limit) break;
        const payload = u8.subarray(pos + 10, pos + 10 + frameSize);

        if (frameId === 'TIT2') title = decodeId3Text(payload) || title;
        else if (frameId === 'TPE1') artist = decodeId3Text(payload) || artist;
        else if (frameId === 'TALB') album = decodeId3Text(payload) || album;
        else if (frameId === 'APIC' && !coverDataUrl) {
          const enc = payload[0];
          let p = 1;
          while (p < payload.length && payload[p] !== 0) p++;
          const mime = decAscii.decode(payload.subarray(1, p)) || 'image/jpeg';
          p += 2;
          if (enc === 1 || enc === 2) {
            while (p + 1 < payload.length && !(payload[p] === 0 && payload[p + 1] === 0)) p += 2;
            p += 2;
          } else {
            while (p < payload.length && payload[p] !== 0) p++;
            p += 1;
          }
          if (p < payload.length) {
            coverDataUrl = await blobToDataUrl(
              new Blob([toArrayBufferSlice(payload.subarray(p))], { type: mime })
            );
          }
        }
        pos += 10 + frameSize;
      }
    } else if (u8[0] === 0x66 && u8[1] === 0x4c && u8[2] === 0x61 && u8[3] === 0x43) {
      // FLAC metadata blocks (VORBIS_COMMENT = 4, PICTURE = 6)
      let pos = 4;
      let isLast = false;
      while (!isLast && pos + 4 < u8.length) {
        const header = u8[pos];
        isLast = (header & 0x80) !== 0;
        const blockType = header & 0x7f;
        const blockLen = (u8[pos + 1] << 16) | (u8[pos + 2] << 8) | u8[pos + 3];
        pos += 4;
        if (pos + blockLen > u8.length) break;
        const block = u8.subarray(pos, pos + blockLen);

        if (blockType === 4) {
          const dv = new DataView(block.buffer, block.byteOffset, block.byteLength);
          let vp = 0;
          if (vp + 4 <= block.length) {
            const vendorLen = dv.getUint32(vp, true);
            vp += 4 + vendorLen;
            if (vp + 4 <= block.length) {
              const count = dv.getUint32(vp, true);
              vp += 4;
              const decUtf8 = new TextDecoder('utf-8');
              for (let c = 0; c < count && vp + 4 <= block.length; c++) {
                const len = dv.getUint32(vp, true);
                vp += 4;
                if (vp + len > block.length) break;
                const entry = decUtf8.decode(block.subarray(vp, vp + len));
                vp += len;
                const eq = entry.indexOf('=');
                if (eq > 0) {
                  const k = entry.slice(0, eq).toUpperCase();
                  const v = entry.slice(eq + 1).trim();
                  if (k === 'TITLE' && v) title = v;
                  else if (k === 'ARTIST' && v) artist = v;
                  else if (k === 'ALBUM' && v) album = v;
                }
              }
            }
          }
        } else if (blockType === 6 && !coverDataUrl) {
          const dv = new DataView(block.buffer, block.byteOffset, block.byteLength);
          let pp = 4; // skip picture type
          const mimeLen = dv.getUint32(pp, true);
          pp += 4;
          const mime = decAscii.decode(block.subarray(pp, pp + mimeLen)) || 'image/jpeg';
          pp += mimeLen;
          const descLen = dv.getUint32(pp, true);
          pp += 4 + descLen + 16; // skip width/height/depth/colors
          if (pp + 4 <= block.length) {
            const dataLen = dv.getUint32(pp, true);
            pp += 4;
            if (pp + dataLen <= block.length) {
              coverDataUrl = await blobToDataUrl(
                new Blob([toArrayBufferSlice(block.subarray(pp, pp + dataLen))], { type: mime })
              );
            }
          }
        }
        pos += blockLen;
      }
    }
  } catch {
    // non-fatal metadata read failure
  }

  const duration = await probeAudioDuration(file);
  return { title, artist, album, duration, coverDataUrl };
}

export async function renderPdfCoverThumbnail(
  file: Blob
): Promise<{ coverDataUrl: string; numPages: number } | null> {
  try {
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    const page = await pdf.getPage(1);
    const vp = page.getViewport({ scale: 0.45 });
    const canvas = document.createElement('canvas');
    canvas.width = vp.width;
    canvas.height = vp.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    return { coverDataUrl: canvas.toDataURL('image/jpeg', 0.8), numPages: pdf.numPages };
  } catch {
    return null;
  }
}

export async function loadPdfDocument(blob: Blob): Promise<PDFDocumentProxy> {
  const buf = await blob.arrayBuffer();
  return pdfjsLib.getDocument({ data: buf }).promise;
}
