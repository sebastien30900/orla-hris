// Exports the OpenAPI contract without a database (for CI, the public docs and SDK generation).
import { buildApp } from '../src/server.js';
const app = await buildApp();
process.stdout.write(JSON.stringify(app.swagger(), null, 2));
await app.close();
process.exit(0);
