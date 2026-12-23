import { login } from '../services/authService.js';

export async function loginUser(request, response, next) {
  try {
    response.json(await login(request.body ?? {}));
  } catch (error) {
    if (error.status) {
      return response.status(error.status).json({ error: error.message });
    }
    return next(error);
  }
}
