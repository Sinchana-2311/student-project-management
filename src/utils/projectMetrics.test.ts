import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateProjectProgress,
  formatBytes,
  getStatusLabel,
  isSafeExternalUrl,
  isTaskOverdue,
} from './projectMetrics';

test('calculateProjectProgress returns 0 when task list is empty', () => {
  assert.equal(calculateProjectProgress([]), 0);
});

test('calculateProjectProgress computes rounded percentage of completed tasks', () => {
  assert.equal(
    calculateProjectProgress([
      { status: 'completed' },
      { status: 'in_progress' },
      { status: 'pending' },
    ]),
    33
  );
  assert.equal(
    calculateProjectProgress([{ status: 'completed' }, { status: 'completed' }]),
    100
  );
});

test('isTaskOverdue detects past-due non-completed tasks', () => {
  assert.equal(
    isTaskOverdue({ status: 'pending', deadline: '2026-01-01' }, '2026-02-01'),
    true
  );
  assert.equal(
    isTaskOverdue({ status: 'completed', deadline: '2026-01-01' }, '2026-02-01'),
    false
  );
  assert.equal(
    isTaskOverdue({ status: 'in_progress', deadline: '2026-03-01' }, '2026-02-01'),
    false
  );
});

test('isSafeExternalUrl blocks javascript and data URIs', () => {
  assert.equal(isSafeExternalUrl('https://github.com/org/repo'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('data:text/html,test'), false);
});

test('formatBytes and getStatusLabel return expected formatting', () => {
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(getStatusLabel('changes_requested'), 'Changes Requested');
});
