import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidEmail,
  isValidPhone,
  normalizeDocument,
  normalizeEmail,
  normalizeName,
  normalizeSearch,
  passwordIssues,
} from './index.ts';

test('normaliza correo, documento, nombre y búsqueda', () => {
  assert.equal(normalizeEmail('  Juan@Gym.COM '), 'juan@gym.com');
  assert.equal(normalizeDocument(' 001-0000000-0 '), '00100000000');
  assert.equal(normalizeName('  Mensualidad   GENERAL '), 'mensualidad general');
  assert.equal(normalizeSearch('  JOSÉ   Pérez '), 'jose perez');
});

test('valida formato de correo y teléfono', () => {
  assert.equal(isValidEmail('juan@gym.com'), true);
  assert.equal(isValidEmail('juan@'), false);
  assert.equal(isValidEmail('Juan.com'), false);
  assert.equal(isValidPhone('809-555-1234'), true);
  assert.equal(isValidPhone('+1 (809) 555-1234'), true);
  assert.equal(isValidPhone('abc12345'), false);
  assert.equal(isValidPhone('123'), false);
});

test('política de contraseña', () => {
  assert.deepEqual(passwordIssues('Segura123'), []);
  assert.equal(passwordIssues('corta1A').length, 1);
  assert.equal(passwordIssues('sinmayuscula1').length, 1);
  assert.equal(passwordIssues('SinNumeroAqui').length, 1);
});
