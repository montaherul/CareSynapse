import { getPool } from '../config/db.js';
import { auditServiceAction } from '../middleware/audit.js';
import { resetDemoFixture as resetFixtureRepository } from '../repositories/demoFixtureRepository.js';

export async function resetDemoFixture(actor) {
  await resetFixtureRepository(getPool());
  await auditServiceAction({
    actor,
    action: 'demo_reset',
    entityType: 'demo_fixture',
    details: { simulated: true }
  });
}
