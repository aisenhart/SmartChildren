import { Router } from 'express';
import * as auth from './services/authService.js';

const router = Router();
const handle = (fn) => (req, res, next) =>
  Promise.resolve(fn(req)).then((data) => res.json(data)).catch(next);

router.post('/auth/login', handle((req) => auth.login(req.body?.username, req.body?.password)));

export default router;
