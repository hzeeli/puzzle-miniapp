const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {photoPath} = require('../game/src/photo-path');
const {storySession} = require('../shared/journey');
const {photos} = require('../game/src/theme');
const {subpackages} = require('../game/game.json');

test('首页及首关照片全部来自主包', () => {
  for (const id of ['photo-01', 'photo-02', 'photo-05', ...storySession(1).photoIds]) {
    assert.equal(photoPath(id).pack, null, id);
  }
});

test('每包十二张照片，文件与图库编号及运行时路径一一对应', () => {
  const expected = photos.map(({id}) => photoPath(id).src);
  const actual = [];
  for (const root of ['assets/photos/', ...subpackages.map(pack => pack.root)]) {
    const files = fs.readdirSync(path.join(__dirname, '../game', root)).filter(file => file.endsWith('.jpg'));
    assert.equal(files.length, 12, root);
    actual.push(...files.map(file => root + file));
  }
  assert.deepEqual(actual.sort(), expected.sort());
});
