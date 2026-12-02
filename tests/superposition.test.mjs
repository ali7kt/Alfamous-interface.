// Tests du premier plan des bulles (superposition.js) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html><body><input id="page"><dialog id="d1"><input id="f1"></dialog><dialog id="d2"><input id="f2"></dialog></body>');
globalThis.document = dom.window.document;
const { hote, premierPlan, zActuel } = await import('../src/js/superposition.js');
const $ = (s) => document.querySelector(s);

test('hôte : la fenêtre ouverte du champ, sinon la dernière fenêtre ouverte, sinon la page', () => {
  assert.equal(hote($('#page')), document.body);
  $('#d1').setAttribute('open', '');
  assert.equal(hote($('#f1')), $('#d1'));
  assert.equal(hote(null), $('#d1'), 'bulle sans champ pendant qu\'une fenêtre est ouverte');
  $('#d2').setAttribute('open', '');
  assert.equal(hote(null), $('#d2'), 'la dernière ouverte');
  assert.equal(hote($('#f1')), $('#d1'));
  $('#d1').removeAttribute('open'); $('#d2').removeAttribute('open');
});

test('premierPlan : chaque bulle passe devant la précédente (zmax + 1), dans le bon conteneur', () => {
  const a = document.createElement('div');
  const b = document.createElement('div');
  $('#d1').setAttribute('open', '');
  premierPlan(a, $('#f1'));
  premierPlan(b, $('#page'));
  assert.equal(a.parentElement, $('#d1'));
  assert.equal(b.parentElement, $('#d1'), 'fenêtre ouverte : le reste de la page est inactif, la bulle va dans la fenêtre');
  $('#d1').removeAttribute('open');
  const c = premierPlan(document.createElement('div'), $('#page'));
  assert.equal(c.parentElement, document.body, 'aucune fenêtre ouverte : dans la page');
  $('#d1').setAttribute('open', '');
  assert.ok(Number(b.style.zIndex) === Number(a.style.zIndex) + 1);
  premierPlan(a, $('#f1'));
  assert.equal(Number(a.style.zIndex), zActuel(), 'remise au premier plan');
  assert.ok(Number(a.style.zIndex) > Number(b.style.zIndex));
});
