import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {versioned} from '../tools/revision.mjs';

test('HTML loads the checked versions of every module and the stylesheet',()=>{
  const html=readFileSync(new URL('../docs/index.html',import.meta.url),'utf8');
  assert.equal(versioned(html),html,'Run npm run revision after changing CSS or JS.');
  const {imports}=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
  assert.match(imports['./js/history.js'],/history\.js\?v=[a-f0-9]{12}$/);
  assert.match(html,/src="js\/app\.js\?v=[a-f0-9]{12}"/);
  assert.match(html,/href="style\.css\?v=[a-f0-9]{12}"/);
  assert.equal((html.match(/<script type="importmap">/g)||[]).length,1);
});
