import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function read(relativePath: string) {
  const filePath = join(process.cwd(), relativePath);
  return readFileSync(filePath, 'utf8');
}

function assertContains(content: string, needle: string, message: string) {
  assert.ok(content.includes(needle), message);
}

function assertNotContains(content: string, needle: string, message: string) {
  assert.ok(!content.includes(needle), message);
}

function run() {
  const workflow = read('src/lib/rwa-workflow-state.ts');
  const issuerDetail = read('src/app/issuer/assets/[id]/page.tsx');
  const adminAssets = read('src/app/admin/assets/page.tsx');

  assertContains(
    workflow,
    "if (state.collaborationStatus === 'broker_review_pending') return '待持牌券商复核';",
    'workflow badge label must map broker_review_pending -> 待持牌券商复核',
  );

  assertContains(
    workflow,
    'function normalizeCollaborationStatus(status: unknown): CollaborationStatus',
    'workflow state should include a normalization function for legacy collaboration statuses',
  );

  assertContains(
    workflow,
    "if (status === 'issuer_reviewing') return 'broker_review_pending';",
    'legacy state issuer_reviewing must be normalized to broker_review_pending',
  );

  assertContains(
    issuerDetail,
    "issuerSubmissionStage: 'submitted_to_broker',",
    'issuer detail must still auto-enter submitted_to_broker stage',
  );

  assertContains(
    issuerDetail,
    '系统已自动流转至持牌券商复核',
    'issuer detail should explicitly communicate automatic broker routing',
  );

  assertNotContains(
    issuerDetail,
    'handleSubmitBrokerReview',
    'issuer detail should not expose manual submit-to-broker action handler',
  );

  assertContains(
    adminAssets,
    "workflow.collaborationStatus === 'broker_review_pending'",
    'admin asset filters should use broker_review_pending state key',
  );

  const productUtils = read('src/lib/product-utils.ts');
  assertContains(
    productUtils,
    'function sanitizeStoredJson(raw: string)',
    'product storage parsing should sanitize malformed localStorage payloads',
  );

  console.log('workflow-guard checks passed');
}

run();
