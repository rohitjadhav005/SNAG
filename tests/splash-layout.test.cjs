const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'App.js'), 'utf8');
const ast = parser.parse(source, {sourceType: 'module', plugins: ['jsx']});

test('the splash overlay explicitly fills its parent on React Native', () => {
  let overlay;
  traverse(ast, {
    ObjectProperty(path) {
      if (path.node.key.name === 'splashOverlay' && path.node.value.type === 'ObjectExpression') {
        overlay = Object.fromEntries(path.node.value.properties
          .filter(prop => prop.type === 'ObjectProperty')
          .map(prop => [prop.key.name, prop.value.value]));
      }
    },
  });
  assert.ok(overlay, 'splashOverlay style must exist');
  assert.equal(overlay.position, 'absolute');
  for (const edge of ['top', 'right', 'bottom', 'left']) assert.equal(overlay[edge], 0, edge);
  assert.doesNotMatch(source, /StyleSheet\.absoluteFillObject/);
});
