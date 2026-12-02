import test from 'node:test';import assert from 'node:assert/strict';import {createBattle,act,forms} from '../powerforge/model.js';
test('battle resolves deterministically',()=>{const b=createBattle('created','revenant');assert.equal(forms.length,8);assert.deepEqual(act(b,'fuse'),act(b,'fuse'));assert.ok(act(b,'fuse').enemyHp<b.enemyHp);});
