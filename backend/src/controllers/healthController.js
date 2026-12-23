import { getHealthStatus } from '../services/healthService.js';

export async function getHealth(_request, response, next) {
  try {
    response.json(await getHealthStatus());
  } catch (error) {
    next(error);
  }
}
