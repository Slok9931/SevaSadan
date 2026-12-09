import { writeFileSync } from 'node:fs';
import { buildOpenApiDocument } from '../docs/registry';

writeFileSync('openapi.json', `${JSON.stringify(buildOpenApiDocument(), null, 2)}\n`);
console.log('Wrote openapi.json');
