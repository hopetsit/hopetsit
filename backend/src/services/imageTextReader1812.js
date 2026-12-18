'use strict';

/**
 * 18/12/2026 (BOB) — lit le texte et le QR code d'une photo, sur notre serveur (aucune photo envoyée à un tiers).
 * Un seul lecteur à la fois, fermé après IDLE_MS sans photo : serveur Render Standard, 2 Go depuis le 18/12.
 * Au-dessus de IMAGE_READ_MAX_RSS_MB, la photo n'est pas lue (compté dans `stats`, visible dans l'admin).
 */

const path = require('path');
const logger = require('../utils/logger');

const IDLE_MS = 60 * 1000;
const READ_TIMEOUT_MS = 12 * 1000;
const maxRss = () => Number(process.env.IMAGE_READ_MAX_RSS_MB) || 1400;
const rssMb = () => Math.round(process.memoryUsage().rss / 1048576);

const stats = { read: 0, skippedMemory: 0, failed: 0, peakRssMb: 0 };
let workerPromise = null;
let idleTimer = null;
let queue = Promise.resolve();

function closeWorker() {
  const p = workerPromise;
  workerPromise = null;
  clearTimeout(idleTimer);
  return p ? p.then((w) => w.terminate()).catch(() => {}) : Promise.resolve();
}

function getWorker() {
  if (!workerPromise) {
    const { createWorker } = require('tesseract.js');
    workerPromise = createWorker('eng', 1, {
      langPath: path.join(path.dirname(require.resolve('@tesseract.js-data/eng/package.json')), '4.0.0_best_int'),
      gzip: true,
      cacheMethod: 'none',
      errorHandler: (e) => logger.warn(`[imageText1812] lecteur : ${e && e.message ? e.message : e}`),
    });
    // 18/12 (essai 668) — 3 = mise en page complète : le mode par défaut lisait un seul bloc et sautait un numéro écrit en grand.
    workerPromise = workerPromise.then(async (w) => { await w.setParameters({ tessedit_pageseg_mode: '3' }); return w; });
    workerPromise.catch(() => { workerPromise = null; });
  }
  return workerPromise;
}

async function readQr(sharp, buffer) {
  const jsQR = require('jsqr');
  for (const size of [1000, 1600]) {
    // eslint-disable-next-line no-await-in-loop
    const { data, info } = await sharp(buffer).rotate().resize(size, size, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const hit = jsQR(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), info.width, info.height);
    if (hit && hit.data) return hit.data;
  }
  return '';
}

async function readNow(buffer) {
  if (!workerPromise && rssMb() > maxRss()) {
    stats.skippedMemory += 1;
    logger.warn(`[imageText1812] photo non lue : mémoire ${rssMb()} Mo`);
    return null;
  }
  const sharp = require('sharp');
  sharp.cache(false);
  sharp.concurrency(1);
  clearTimeout(idleTimer);
  let timer;
  try {
    const qr = await readQr(sharp, buffer);
    const gray = await sharp(buffer).rotate().resize(1600, 1600, { fit: 'inside' }).grayscale().normalise().png().toBuffer();
    const worker = await getWorker();
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('lecture trop longue')), READ_TIMEOUT_MS); });
    const { data } = await Promise.race([worker.recognize(gray), timeout]);
    stats.read += 1;
    stats.peakRssMb = Math.max(stats.peakRssMb, rssMb());
    return { text: data.text || '', qr };
  } catch (e) {
    closeWorker();
    throw e;
  } finally {
    clearTimeout(timer);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(closeWorker, IDLE_MS);
    if (idleTimer.unref) idleTimer.unref();
  }
}

/** @returns {Promise<null | {text: string, qr: string}>} null si la photo n'a pas pu être lue (jamais d'erreur). */
function readImage(buffer) {
  const run = queue.then(() => readNow(buffer)).catch((e) => {
    stats.failed += 1;
    logger.warn(`[imageText1812] photo non lue : ${e.message}`);
    return null;
  });
  queue = run;
  return run;
}

module.exports = { readImage, closeWorker, stats, rssMb };
