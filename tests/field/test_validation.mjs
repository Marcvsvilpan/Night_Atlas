import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compare, parseValidation } from '../../scripts/checks/validation-csv.mjs';
const header = readFileSync(new URL('../../docs/field/validation.csv', import.meta.url), 'utf8');
const csv = header + [
  'C,park,calibration,lx,1,1000,1,,,,',
  'A,urban,validation,lx,4,8,7,0.2,"brick, stone",,',
  'B,urban,validation,lx,10,2,5,,,,',
  'D,park,validation,lx,8,1,3,,,,',
  'D,park,validation,mag/arcsec²,8,20,19.5,,,,'
].join('\n');
const rows = parseValidation(csv);
const [urban, park] = compare(rows, 'lx');
assert.equal(urban.sample[0].buildings, 'brick, stone');
assert.deepEqual(urban.scores, [2, Math.sqrt(5), -1, -2, -1, 0]);
assert.deepEqual(park.scores, [2, 2, -2, -2, -2, -2]);
const sky = compare(rows, 'mag/arcsec²');
assert.equal(sky[0].scores, null);
assert.equal(sky[1].scores[2], .5);
for (const invalid of [header, csv.replace('B,urban,validation,lx,10','A,urban,validation,lx,4'),
  csv.replace('8,7,0.2','8,,0.2'), csv.replace('0.2','-0.2'), csv.replace('mag/arcsec²','W'),
  csv.replace('4,8','-4,8'), csv.replace('urban','field'), csv.replace('brick, stone"', 'brick')]) {
  assert.throws(() => parseValidation(invalid));
}

const multi = parseValidation(csv.replace('B,urban','A,urban'));
assert.equal(compare(multi,'lx')[0].n,1);
const repeated = header.trim()+',position_id,repeat\n'+[
  'A,urban,validation,lx,4,8,7,,,,,A04,1',
  'A,urban,validation,lx,4,8,5,,,,,A04,2',
  'A,urban,validation,lx,4,5,5,,,,,B04,1',
  'A,urban,calibration,lx,5,9,8,,,,,A05,1',
  'B,urban,validation,lx,8,4,7,,,,,A08,1'
].join('\n');
const group=compare(parseValidation(repeated),'lx')[0];
assert.equal(group.n,2);
assert.deepEqual(group.scores.slice(0,3),[2,Math.sqrt(5.5),-1]);
assert.throws(()=>parseValidation(repeated.replace('A04,2','A04,1')),/Duplicate/);
assert.throws(()=>parseValidation(repeated.replace('8,5,,,,,A04','9,5,,,,,A04')),/frozen/);
