import Fastify from 'fastify';
import swagger from '@fastify/swagger';
import scalar from '@scalar/fastify-api-reference';
import { z } from 'zod';
import {
  jsonSchemaTransform, serializerCompiler, validatorCompiler, type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { authenticate } from './auth.js';
import { Problem } from './lib/problem.js';
import { positionRoutes } from './modules/positions/routes.js';
import { peopleRoutes } from './modules/people/routes.js';
import { agentOps, callOp, collectAgentOps, pending, runAssistant } from './ai/agent.js';

export async function buildApp() {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Contrat OpenAPI 3.1 généré depuis les schémas zod : une seule source de vérité
  // pour la validation, la doc publique, les SDK clients et les outils de l'assistant.
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: { title: 'Vela HRIS API', version: '1.0.0',
              description: 'API publique de Vela. Toutes les lectures acceptent asOf (date d\'effet).' },
      components: { securitySchemes: {
        oidc: { type: 'openIdConnect', openIdConnectUrl: 'https://auth.vela.example/.well-known/openid-configuration' },
        clientCredentials: { type: 'oauth2', flows: { clientCredentials: {
          tokenUrl: 'https://auth.vela.example/oauth/token',
          scopes: { 'people:read': 'Lire les personnes', 'positions:write': 'Créer et modifier les positions' } } } },
      } },
    },
    transform: jsonSchemaTransform,
  });
  await app.register(scalar, { routePrefix: '/docs' });
  app.get('/openapi.json', { schema: { hide: true } }, async () => app.swagger());
  app.get('/healthz', { schema: { hide: true } }, async () => ({ ok: true }));

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof Problem) return reply.code(err.status).type('application/problem+json').send(err.toJSON());
    const e = err as { validation?: unknown; message?: string; code?: string };
    if (e.validation) return reply.code(400).type('application/problem+json')
      .send({ type: 'https://docs.vela.example/errors/validation', title: 'Requête invalide', status: 400, detail: e.message });
    if (e.code === '23P01') return reply.code(409).type('application/problem+json')
      .send({ type: 'https://docs.vela.example/errors/overlap', title: 'Périodes qui se chevauchent', status: 409 });
    reply.log.error(err);
    return reply.code(500).type('application/problem+json').send({ title: 'Erreur interne', status: 500 });
  });

  collectAgentOps(app);
  await app.register(async (scope) => {
    const api = scope.withTypeProvider<ZodTypeProvider>();
    api.addHook('onRequest', authenticate);
    await api.register(positionRoutes);
    await api.register(peopleRoutes);

    api.post('/v1/assistant/messages', {
      schema: { operationId: 'assistantMessage', tags: ['Assistant'], summary: 'Envoyer un message à Vela',
                body: z.object({ conversationId: z.guid(), text: z.string().min(1) }) },
    }, async (req) => {
      req.ctx.conversationId = req.body.conversationId;
      return runAssistant(app, req.ctx, [{ role: 'user', content: req.body.text }]);
    });

    api.post('/v1/assistant/actions/:id/confirm', {
      schema: { operationId: 'confirmAssistantAction', tags: ['Assistant'],
                summary: 'Confirmer une action proposée par Vela (carte de confirmation)',
                params: z.object({ id: z.guid() }) },
    }, async (req) => {
      const p = pending.get(req.params.id);
      if (!p || p.ctx.personId !== req.ctx.personId) throw new Problem(404, 'not-found', 'Action introuvable ou expirée');
      pending.delete(p.id);
      return callOp(app, p.ctx, p.op, p.args, false);
    });
  });

  await app.ready();
  app.log.info({ agentTools: [...agentOps.keys()] }, 'outils exposés à l\'assistant');
  return app;
}

if (process.argv[1]?.endsWith('server.ts') || process.argv[1]?.endsWith('server.js')) {
  const app = await buildApp();
  await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
}
