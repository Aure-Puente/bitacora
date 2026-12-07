import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contactIcon, prettyPhone } from '../src/utils/contacts.js';

test('contactos: ícono según el nombre', () => {
  assert.equal(contactIcon('Hospital Central'), 'hospital-box-outline');
  assert.equal(contactIcon('Clínica del Sol'), 'hospital-box-outline');
  assert.equal(contactIcon('Cabaña Los Pinos'), 'bed-outline');
  assert.equal(contactIcon('Remis Mendoza'), 'car-outline');
  assert.equal(contactIcon('Policía'), 'police-badge-outline');
  assert.equal(contactIcon('Seguro Assist Card'), 'shield-plus-outline');
  assert.equal(contactIcon('Jorge'), 'account-outline');
  assert.equal(contactIcon(''), 'account-outline');
  assert.equal(contactIcon('Bárbara'), 'account-outline'); // palabra entera: no es un bar
  assert.equal(contactIcon('Bar La Esquina'), 'silverware-fork-knife');
  assert.equal(prettyPhone('  +54  261   555 1234 '), '+54 261 555 1234');
});
