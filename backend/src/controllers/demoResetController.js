import { resetDemoFixture } from '../services/demoResetService.js';

export async function resetDemo(request, response, next) {
  try {
    await resetDemoFixture(request.user);
    response.json({ ok: true });
  } catch (error) {
    next(error);
  }
}
