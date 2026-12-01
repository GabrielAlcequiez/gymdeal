import { Router } from 'express';
import { getSession } from '../../shared/auth/index.ts';
import type { Auth } from '../../shared/auth/index.ts';
import { idParam } from '../../shared/http/params.ts';
import { parse } from '../../shared/http/validate.ts';
import type { MembersService } from './service.ts';
import { listQuerySchema, memberSchema } from './schemas.ts';

/** Dueño y recepción pueden registrar y consultar socios. */
export function createMembersRouter(svc: MembersService, auth: Auth): Router {
  const router = Router();

  router.post('/members', auth.requireAuth, (req, res) => {
    res.status(201).json(svc.create(getSession(res), parse(memberSchema, req.body)));
  });

  router.get('/members', auth.requireAuth, (req, res) => {
    const { q, status } = parse(listQuerySchema, req.query);
    res.json({ members: svc.search(getSession(res).gymId, q, status) });
  });

  router.get('/members/:id', auth.requireAuth, (req, res) => {
    res.json(svc.get(getSession(res).gymId, idParam(req.params.id)));
  });

  return router;
}
