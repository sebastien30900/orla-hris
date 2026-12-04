// Exporte le contrat OpenAPI sans base de données (pour la CI, la doc publique et la génération des SDK).
import { buildApp } from '../src/server.js';
const app = await buildApp();
process.stdout.write(JSON.stringify(app.swagger(), null, 2));
await app.close();
process.exit(0);
