import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateProjectProgress,
  isTaskOverdue,
  isValidEmail,
  isValidGitHubUrl,
  validatePublicRole,
  validateUploadedFile,
} from './validators.js';

test('validatePublicRole blocks admin self-assignment', () => {
  assert.equal(validatePublicRole('student'), true);
  assert.equal(validatePublicRole('faculty'), true);
  assert.equal(validatePublicRole('admin'), false);
});

test('isValidGitHubUrl accepts github.com HTTPS links and rejects others', () => {
  assert.equal(isValidGitHubUrl('https://github.com/university/project'), true);
  assert.equal(isValidGitHubUrl('https://evil.example.com/repo'), false);
  assert.equal(isValidGitHubUrl('javascript:alert(1)'), false);
});

test('validateUploadedFile enforces PDF/DOC/DOCX and 10 MB limit', () => {
  assert.equal(
    validateUploadedFile({
      originalname: 'report.pdf',
      mimetype: 'application/pdf',
      size: 1024,
    }).valid,
    true
  );
  assert.equal(
    validateUploadedFile({
      originalname: 'script.exe',
      mimetype: 'application/octet-stream',
      size: 1024,
    }).valid,
    false
  );
  assert.equal(
    validateUploadedFile({
      originalname: 'huge.pdf',
      mimetype: 'application/pdf',
      size: 15 * 1024 * 1024,
    }).valid,
    false
  );
});

test('isValidEmail and task helpers validate properly', () => {
  assert.equal(isValidEmail('student@university.edu'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(calculateProjectProgress([{ status: 'completed' }, { status: 'pending' }]), 50);
  assert.equal(isTaskOverdue({ status: 'pending', deadline: '2025-01-01' }, '2026-01-01'), true);
});
