import * as auth from '../services/authService.js';

export async function login(req, res) {
  const user = await auth.login(req.body?.username, req.body?.password);
  res.json(user);
}
