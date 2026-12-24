import { login, registerPatient } from '../services/authService.js';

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

export async function registerPatientUser(request, response, next) {
  try {
    response.status(201).json(await registerPatient(request.body ?? {}));
  } catch (error) {
    if (error.status) {
      return response.status(error.status).json({ error: error.message });
    }
    return next(error);
  }
}
