const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../model.js');

const image = 'data:image/png;base64,aaaa';

function project(overrides = {}) {
  return {
    format: 'osint-visualization',
    version: 2,
    title: 'Схема',
    scene: {
      nodes: [{ id: 'a', type: 'text', text: 'Альфа', x: 10, y: 20 }],
      edges: []
    },
    images: {},
    ...overrides
  };
}

test('sanitizeScene drops dangling edges and clamps a bad node', () => {
  const store = new Map();
  let seq = 0;
  const scene = model.sanitizeScene({
    nodes: [{ id: 'a', x: -40, y: 999999, color: 'red', text: '  узел' }, { type: 'image' }],
    edges: [
      { id: 'ok', from: 'a', to: 'a' },
      { from: 'a', to: 'missing', style: 'nope', color: '#ABCDEF' },
      { from: 'a', to: 'n1', fromSide: 'top', toSide: 'bottom', style: 'square' }
    ]
  }, store, () => 'n' + (++seq));

  assert.equal(scene.nodes.length, 2);
  assert.equal(scene.nodes[0].x, 0);
  assert.equal(scene.nodes[0].y, 100000);
  assert.equal(scene.nodes[0].color, '#111111');
  assert.equal(scene.nodes[1].id, 'n1');
  assert.equal(scene.nodes[1].imageKey, '');
  assert.equal(scene.edges.length, 1);
  assert.equal(scene.edges[0].from, 'a');
  assert.equal(scene.edges[0].to, 'n1');
  assert.equal(scene.edges[0].style, 'square');
  assert.equal(scene.edges[0].fromSide, 'top');
  assert.equal(store.size, 0);
});

test('sanitizeScene keeps at most 500 nodes and 2000 edges', () => {
  const nodes = Array.from({ length: 520 }, (_, index) => ({ id: 'n' + index, text: String(index) }));
  const edges = Array.from({ length: 2100 }, (_, index) => ({
    id: 'e' + index,
    from: 'n0',
    to: 'n' + ((index % 400) + 1)
  }));
  const scene = model.sanitizeScene({ nodes, edges }, new Map(), () => 'extra');
  assert.equal(scene.nodes.length, 500);
  assert.equal(scene.edges.length, 2000);
});

test('sanitizeNode gives a conflicting image payload its own key', () => {
  const store = new Map([['shot', image]]);
  const node = model.sanitizeNode({
    id: 'pic',
    type: 'image',
    imageKey: 'shot',
    image: 'data:image/jpeg;base64,bbbb',
    width: 200,
    height: 100
  }, store, () => 'fresh');

  assert.equal(node.imageKey, 'image:pic:fresh');
  assert.equal(store.get('shot'), image);
  assert.equal(store.get('image:pic:fresh'), 'data:image/jpeg;base64,bbbb');
  assert.equal(node.aspectRatio, 2);
});

test('validation rejects a duplicate node, a bad image and an oversized checklist', () => {
  assert.throws(
    () => model.validateProjectDataStructure(project({
      scene: {
        nodes: [{ id: 'a', text: 'один' }, { id: 'a', text: 'два' }],
        edges: []
      }
    })),
    /Duplicate node id/
  );

  assert.throws(
    () => model.validateProjectDataStructure(project({
      images: { shot: 'not-an-image' }
    })),
    /Invalid project image asset/
  );

  const hostileImages = Object.create(null);
  hostileImages.__proto__ = image;
  assert.throws(() => model.normalizeProjectImageAssets(hostileImages), /Invalid project image asset/);

  assert.throws(
    () => model.validateProjectDataStructure(project({
      checklist: Array.from({ length: 301 }, () => ({ text: 'задача' }))
    })),
    /Invalid project checklist/
  );
});

test('checklist keeps done items, drops blanks and caps the list', () => {
  let seq = 0;
  const items = model.sanitizeProjectChecklist([
    { text: '  проверить  ', done: true },
    { text: '   ' },
    { id: 'keep', text: 'x'.repeat(300), done: false },
    ...Array.from({ length: 320 }, (_, index) => ({ id: 'i' + index, text: 'ещё' }))
  ], () => 'gen' + (++seq));

  // The cap is applied before empty lines are removed, so one blank in the first 300 leaves 299 items.
  assert.equal(items.length, 299);
  assert.deepEqual(items[0], { id: 'gen1', text: 'проверить', done: true });
  assert.equal(items[1].id, 'keep');
  assert.equal(items[1].text.length, 240);
  assert.equal(items[1].done, false);
});

test('an Erin Weinberg standalone report becomes the project envelope', () => {
  const imported = model.normalizeImportedProjectObject({
    format: model.STANDALONE_FORMAT,
    title: 'Отчёт',
    nodes: [{ id: 'a', text: 'узел', rawColor: '#BF2929', color: '#f2f2f2', rawBorderColor: '#185ABC' }],
    edges: [],
    images: {}
  });
  assert.equal(imported.format, 'osint-visualization');
  assert.equal(imported.title, 'Отчёт');
  assert.equal(imported.scene.nodes[0].color, '#bf2929');
  assert.equal(imported.scene.nodes[0].borderColor, '#185abc');
  assert.equal(imported.scene.nodes[0].rawColor, undefined);
});

test('import rejects a payload that is not a project', () => {
  assert.throws(() => model.normalizeImportedProjectObject(null), /Invalid imported project object/);
  assert.throws(() => model.normalizeImportedProjectObject({ title: 'пусто' }), /Invalid scene/);
});

test('find matches node text ignoring case and phone spacing', () => {
  const nodes = [
    { id: 'a', text: 'Иван Петров' },
    { id: 'b', text: '+7 (999) 123-45-67' },
    { id: 'c', type: 'image', text: '' },
    { id: 'd', text: 'кошелёк bc1qexample' }
  ];
  assert.deepEqual(model.findNodeIds(nodes, '  иван '), ['a']);
  assert.deepEqual(model.findNodeIds(nodes, '9991234567'), ['b']);
  assert.deepEqual(model.findNodeIds(nodes, 'bc1q'), ['d']);
  assert.deepEqual(model.findNodeIds(nodes, '   '), []);
  assert.deepEqual(model.findNodeIds(nodes, 'нет такого'), []);
});

test('text defaults ignore an invalid border color', () => {
  assert.deepEqual(model.normalizeTextNodeDefaults({ hasBorder: true, borderColor: 'blue' }), {
    hasBorder: true,
    borderColor: '#111111'
  });
});
