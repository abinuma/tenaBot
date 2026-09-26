import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import swaggerJSDoc from 'swagger-jsdoc';

const CONFIG_DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(CONFIG_DIR, '..');
// <repo>/packages/api/src -> <repo>
const REPO_ROOT = path.resolve(SRC_DIR, '..', '..', '..');

/** The hand-maintained definition: info, servers, tags and all components. */
const SPEC_FILE = path.join(REPO_ROOT, 'docs', 'api', 'openapi.yaml');

// swagger-jsdoc globs require posix separators, so resolve against the source
// directory instead of the current working directory and normalise the path.
function srcGlob(pattern) {
  return path.resolve(SRC_DIR, pattern).split(path.sep).join('/');
}

/**
 * The OpenAPI document served at `/api-docs`.
 *
 * `docs/api/openapi.yaml` is the single source of truth for everything that is
 * not tied to a single handler. The operation entries themselves are merged in
 * from the `@openapi` JSDoc blocks that live next to each route, so the paths
 * stay in step with the Express router.
 */
const swaggerSpec = swaggerJSDoc({
  definition: yaml.load(readFileSync(SPEC_FILE, 'utf8')),
  apis: [
    srcGlob('health.js'),
    srcGlob('routes.js'),
    srcGlob('modules/**/*.routes.js'),
    srcGlob('modules/**/*.route.js'),
  ],
});

export { SPEC_FILE };
export default swaggerSpec;
