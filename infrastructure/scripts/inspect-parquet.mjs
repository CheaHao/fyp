import { parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import { createReadStream, statSync, readdirSync } from 'fs';

const dir = '/app/uploads/opendosm';
const files = readdirSync(dir)
  .map((f) => ({ name: f, size: statSync(dir + '/' + f).size }))
  .sort((a, b) => b.size - a.size);
if (!files.length) {
  console.log('No files');
  process.exit();
}
const filePath = dir + '/' + files[0].name;
console.log('Largest file:', files[0].name, '(' + files[0].size + ' bytes)');

const { size } = statSync(filePath);
const file = {
  byteLength: size,
  slice(start, end) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      const r = createReadStream(filePath, { start, end: end - 1 });
      r.on('data', (c) => chunks.push(c));
      r.on('error', reject);
      r.on('end', () => {
        const b = Buffer.concat(chunks);
        resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
      });
    });
  },
};

const rows = await parquetReadObjects({
  file,
  rowFormat: 'object',
  columns: ['item_code', 'date', 'price', 'premise_code'],
  compressors,
});
const codes = new Set(rows.map((r) => String(r.item_code)));
console.log('Total rows:', rows.length);
console.log('Unique item_codes:', codes.size);
console.log('ALL item_codes:', JSON.stringify([...codes].sort((a, b) => Number(a) - Number(b))));

// Check date format - handle BigInt
const first = rows[0];
console.log(
  'First row types:',
  Object.entries(first)
    .map(([k, v]) => `${k}:${typeof v}`)
    .join(', '),
);
console.log(
  'First row values:',
  Object.entries(first)
    .map(([k, v]) => `${k}=${v}`)
    .join(', '),
);
const mid = rows[Math.floor(rows.length / 2)];
console.log(
  'Mid row values:',
  Object.entries(mid)
    .map(([k, v]) => `${k}=${v}`)
    .join(', '),
);

// Check date format
const dates = new Set(rows.slice(0, 100).map((r) => typeof r.date + ':' + r.date));
console.log('Date samples:', [...dates].slice(0, 5).join(' | '));
