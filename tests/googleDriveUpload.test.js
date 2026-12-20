import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FILE_BYTES, officeZipHasRequiredEntries, validateUploadMetadata } from '../api/_googleDrive.js';

function makeZip(entryNames) {
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;
  for (const name of entryNames) {
    const nameBytes = Buffer.from(name);
    const local = Buffer.alloc(30 + nameBytes.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(nameBytes.length, 26);
    nameBytes.copy(local, 30);
    localParts.push(local);
    const central = Buffer.alloc(46 + nameBytes.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(localOffset, 42);
    nameBytes.copy(central, 46);
    centralParts.push(central);
    localOffset += local.length;
  }
  const centralData = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entryNames.length, 8);
  eocd.writeUInt16LE(entryNames.length, 10);
  eocd.writeUInt32LE(centralData.length, 12);
  eocd.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localParts, centralData, eocd]);
}

test('accepts supported documents and uses the canonical MIME type', () => {
  const metadata = validateUploadMetadata({ fileName: 'lecture.PDF', mimeType: 'application/pdf', size: 1024 });
  assert.deepEqual(metadata, { fileName: 'lecture.PDF', mimeType: 'application/pdf', size: 1024 });
});

test('sanitizes path separators in a user-supplied filename', () => {
  const metadata = validateUploadMetadata({ fileName: '../lesson.docx', size: 2048 });
  assert.equal(metadata.fileName, '.._lesson.docx');
  assert.equal(metadata.mimeType, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
});

test('rejects unsupported extensions and mismatched MIME types', () => {
  assert.equal(validateUploadMetadata({ fileName: 'program.exe', size: 100 }), null);
  assert.equal(validateUploadMetadata({ fileName: 'lesson.pdf', mimeType: 'text/html', size: 100 }), null);
});

test('rejects empty, fractional, non-finite, and oversized file lengths', () => {
  for (const size of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, MAX_FILE_BYTES + 1]) {
    assert.equal(validateUploadMetadata({ fileName: 'lesson.pdf', size }), null, `rejected size ${size}`);
  }
});

test('accepts the exact configured maximum file size', () => {
  assert.equal(validateUploadMetadata({ fileName: 'lesson.pptx', size: MAX_FILE_BYTES }).size, MAX_FILE_BYTES);
});

test('validates Office ZIP structure and required package entries instead of accepting a PK prefix', () => {
  const docx = makeZip(['[Content_Types].xml', '_rels/.rels', 'word/document.xml']);
  const pptx = makeZip(['[Content_Types].xml', '_rels/.rels', 'ppt/presentation.xml', 'ppt/slides/slide1.xml']);
  assert.equal(officeZipHasRequiredEntries(docx, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), true);
  assert.equal(officeZipHasRequiredEntries(pptx, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'), true);
  assert.equal(officeZipHasRequiredEntries(Buffer.from('PK\u0003\u0004'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), false);
  assert.equal(officeZipHasRequiredEntries(makeZip(['[Content_Types].xml', 'word/styles.xml']), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), false);
  assert.equal(officeZipHasRequiredEntries(docx, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'), false);
});
