import PdfWorker from './pdf.worker.js?worker';

const MAX_SOURCE_CHARS = 180_000;
const MAX_EXPANDED_BYTES = 80 * 1024 * 1024;
const MAX_ENTRY_BYTES = 24 * 1024 * 1024;
function normalizedText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function requireFile(file, extensions, label) {
  const name = file?.name?.toLowerCase() || '';
  if (!file || !extensions.some(extension => name.endsWith(extension))) {
    throw new Error(`اختر ملف ${label} صحيحاً.`);
  }
  if (file.size < 1 || file.size > 25 * 1024 * 1024) {
    throw new Error('يجب أن يكون حجم الملف بين 1 بايت و25 ميغابايت.');
  }
}

async function loadSafeOfficeZip(file) {
  const { default: JSZip } = await import('jszip');
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  let expandedBytes = 0;
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    const size = entry._data?.uncompressedSize;
    if (!Number.isSafeInteger(size) || size < 0 || size > MAX_ENTRY_BYTES) {
      throw new Error('يحتوي الملف على عنصر مضغوط أكبر من الحد الآمن.');
    }
    expandedBytes += size;
    if (expandedBytes > MAX_EXPANDED_BYTES) throw new Error('الحجم بعد فك ضغط الملف يتجاوز الحد الآمن.');
  }
  return { zip, arrayBuffer };
}

async function extractPdfText(file) {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerPort ||= new PdfWorker();
  const document = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = [];
  let totalChars = 0;
  for (let pageNumber = 1; pageNumber <= document.numPages && totalChars < MAX_SOURCE_CHARS; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = normalizedText(content.items.map(item => ('str' in item ? item.str : '')).join(' '));
    if (!text) continue;
    const remaining = MAX_SOURCE_CHARS - totalChars;
    const excerpt = text.slice(0, remaining);
    pages.push(`صفحة ${pageNumber}: ${excerpt}`);
    totalChars += excerpt.length;
  }
  const text = pages.join('\n\n').trim();
  if (!text) throw new Error('لم أجد نصاً قابلاً للاستخراج. قد يكون PDF ممسوحاً ضوئياً أو فارغاً.');
  return { text, pages: document.numPages, truncated: totalChars >= MAX_SOURCE_CHARS };
}

async function extractWordText(file) {
  const { arrayBuffer } = await loadSafeOfficeZip(file);
  const mammoth = await import('mammoth/mammoth.browser');
  const result = await mammoth.extractRawText({ arrayBuffer });
  const text = normalizedText(result.value).slice(0, MAX_SOURCE_CHARS);
  if (!text) throw new Error('لم أجد نصاً قابلاً للاستخراج من ملف Word.');
  return { text, pages: 1, truncated: normalizedText(result.value).length > MAX_SOURCE_CHARS };
}

async function extractPowerPointText(file) {
  const { zip } = await loadSafeOfficeZip(file);
  const slideNames = Object.keys(zip.files)
    .filter(name => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => Number(a.match(/slide(\d+)/i)?.[1] || 0) - Number(b.match(/slide(\d+)/i)?.[1] || 0))
    .slice(0, 500);
  const slides = [];
  let totalChars = 0;
  for (let index = 0; index < slideNames.length && totalChars < MAX_SOURCE_CHARS; index += 1) {
    const xml = await zip.files[slideNames[index]].async('string');
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    if (parsed.querySelector('parsererror')) continue;
    const text = normalizedText(Array.from(parsed.getElementsByTagNameNS('*', 't')).map(node => node.textContent || '').join(' '));
    if (!text) continue;
    const excerpt = text.slice(0, MAX_SOURCE_CHARS - totalChars);
    slides.push(`شريحة ${index + 1}: ${excerpt}`);
    totalChars += excerpt.length;
  }
  const text = slides.join('\n\n').trim();
  if (!text) throw new Error('لم أجد نصاً قابلاً للاستخراج من ملف PowerPoint.');
  return { text, pages: slideNames.length, truncated: totalChars >= MAX_SOURCE_CHARS };
}

export async function extractDocumentText(file) {
  const name = file?.name?.toLowerCase() || '';
  if (name.endsWith('.pdf')) {
    requireFile(file, ['.pdf'], 'PDF');
    return extractPdfText(file);
  }
  if (name.endsWith('.docx')) {
    requireFile(file, ['.docx'], 'Word DOCX');
    return extractWordText(file);
  }
  if (name.endsWith('.pptx')) {
    requireFile(file, ['.pptx'], 'PowerPoint PPTX');
    return extractPowerPointText(file);
  }
  throw new Error('الصيغ المدعومة للتوليد هي PDF وDOCX وPPTX.');
}
