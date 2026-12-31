import Papa from 'papaparse';

/**
 * Lightweight zero-dependency reader for:
 *  - Standard .csv / .tsv / .txt (via PapaParse)
 *  - Real .xlsx AND ICICI Direct .xls-named-OpenXML ZIP spreadsheets
 *    (native browser DecompressionStream('deflate-raw') + DOMParser)
 */

const readUint16LE = (bytes, off) => bytes[off] | (bytes[off + 1] << 8);
const readUint32LE = (bytes, off) =>
  (bytes[off] | (bytes[off + 1] << 8) | (bytes[off + 2] << 16) | (bytes[off + 3] << 24)) >>> 0;

const inflateRaw = async (compressedBytes) => {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(compressedBytes);
  writer.close();
  const buf = await new Response(ds.readable).arrayBuffer();
  return new TextDecoder('utf-8').decode(buf);
};

// Minimal ZIP central-directory extractor for OpenXML entries
const unzipEntries = async (arrayBuffer, wantedNames) => {
  const bytes = new Uint8Array(arrayBuffer);
  const decoder = new TextDecoder('utf-8');
  const result = {};

  // Locate End of Central Directory (signature 0x06054b50)
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65558);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Invalid spreadsheet archive.');

  const totalEntries = readUint16LE(bytes, eocdOffset + 10);
  let cdOffset = readUint32LE(bytes, eocdOffset + 16);

  for (let i = 0; i < totalEntries; i++) {
    if (readUint32LE(bytes, cdOffset) !== 0x02014b50) break;
    const method = readUint16LE(bytes, cdOffset + 10);
    const compSize = readUint32LE(bytes, cdOffset + 20);
    const nameLen = readUint16LE(bytes, cdOffset + 28);
    const extraLen = readUint16LE(bytes, cdOffset + 30);
    const commentLen = readUint16LE(bytes, cdOffset + 32);
    const localOffset = readUint32LE(bytes, cdOffset + 42);
    const name = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));

    if (wantedNames.some((w) => (typeof w === 'string' ? name === w : w.test(name)))) {
      const localNameLen = readUint16LE(bytes, localOffset + 26);
      const localExtraLen = readUint16LE(bytes, localOffset + 28);
      const dataStart = localOffset + 30 + localNameLen + localExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + compSize);
      if (method === 0) result[name] = decoder.decode(slice);
      else if (method === 8) result[name] = await inflateRaw(slice);
    }

    cdOffset += 46 + nameLen + extraLen + commentLen;
  }

  return result;
};

const colRefToIndex = (ref) => {
  const letters = String(ref || '').replace(/\d+/g, '').toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
};

const parseXlsxMatrix = async (arrayBuffer) => {
  const entries = await unzipEntries(arrayBuffer, [
    'xl/sharedStrings.xml',
    'xl/worksheets/sheet1.xml',
  ]);
  const sheetXmlStr = entries['xl/worksheets/sheet1.xml'];
  if (!sheetXmlStr) throw new Error('No worksheet found inside Excel file.');

  const parser = new DOMParser();
  const strings = [];
  if (entries['xl/sharedStrings.xml']) {
    const ssDoc = parser.parseFromString(entries['xl/sharedStrings.xml'], 'application/xml');
    ssDoc.querySelectorAll('si').forEach((si) => {
      let text = '';
      si.querySelectorAll('t').forEach((t) => { text += t.textContent || ''; });
      strings.push(text);
    });
  }

  const shDoc = parser.parseFromString(sheetXmlStr, 'application/xml');
  const matrix = [];
  shDoc.querySelectorAll('sheetData > row').forEach((rowEl) => {
    const rowArr = [];
    rowEl.querySelectorAll('c').forEach((cEl) => {
      const ref = cEl.getAttribute('r');
      const idx = ref ? colRefToIndex(ref) : rowArr.length;
      const type = cEl.getAttribute('t');
      const vEl = cEl.querySelector('v');
      const isEl = cEl.querySelector('is > t');
      let val = '';
      if (type === 's' && vEl) val = strings[Number(vEl.textContent)] ?? '';
      else if (type === 'inlineStr' && isEl) val = isEl.textContent || '';
      else if (vEl) val = vEl.textContent || '';
      while (rowArr.length < idx) rowArr.push('');
      rowArr[idx] = val;
    });
    if (rowArr.some((c) => String(c || '').trim() !== '')) {
      matrix.push(rowArr);
    }
  });

  return matrix;
};

export const readSpreadsheetFile = async (file) => {
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 4));
  const isZipXlsx = head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;

  if (isZipXlsx) {
    return parseXlsxMatrix(buf);
  }

  const text = new TextDecoder('utf-8').decode(buf);
  const parsed = Papa.parse(text.trim(), { skipEmptyLines: true });
  return Array.isArray(parsed.data) ? parsed.data : [];
};

export const readSpreadsheetText = (text) => {
  const parsed = Papa.parse(String(text || '').trim(), { skipEmptyLines: true });
  return Array.isArray(parsed.data) ? parsed.data : [];
};
