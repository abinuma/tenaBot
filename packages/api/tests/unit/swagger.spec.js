import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import yaml from 'js-yaml';
import collectRoutes from '../helpers/collectRoutes.js';
import stubEnvironment from '../helpers/stubEnvironment.js';

stubEnvironment();

const DOCS_PREFIX = '/api-docs';
const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'];
const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const API_ROOT = path.resolve(TESTS_DIR, '..', '..');
const REPO_ROOT = path.resolve(API_ROOT, '..', '..');
const CONFIG_DIR = path.join(API_ROOT, 'src', 'config');
const LOADER = 'swagger.js';

let spec;
let specFile;
let app;
let documented;

beforeAll(async () => {
  ({ default: spec, SPEC_FILE: specFile } = await import('../../src/config/swagger.js'));
  ({ default: app } = await import('../../src/app.js'));
  documented = new Set(operationKeys());
});

function jsFilesIn(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return jsFilesIn(full);
    return entry.isFile() && entry.name.endsWith('.js') ? [full] : [];
  });
}

function operationKeys() {
  return Object.entries(spec.paths).flatMap(([path, pathItem]) =>
    HTTP_METHODS.filter(method => pathItem[method]).map(method => `${method.toUpperCase()} ${path}`)
  );
}

function operations() {
  return operationKeys().map(key => {
    const [method, path] = key.split(' ');
    return { key, path, operation: spec.paths[path][method.toLowerCase()] };
  });
}

function servedRouteKeys() {
  return collectRoutes(app)
    .filter(route => !route.path.startsWith(DOCS_PREFIX))
    .map(route => `${route.method} ${route.path}`);
}

function resolveParameter(parameter) {
  return parameter.$ref ? spec.components.parameters[parameter.$ref.split('/').pop()] : parameter;
}

function collectRefs(node, refs = []) {
  if (Array.isArray(node)) {
    node.forEach(item => collectRefs(item, refs));
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === '$ref' && typeof value === 'string') refs.push(value);
      else collectRefs(value, refs);
    }
  }
  return refs;
}

const templateParams = path => [...path.matchAll(/\{([^}]+)\}/g)].map(match => match[1]);

const isProbe = path => path === '/health' || path === '/ready';

/**
 * Operations that deliberately carry `security: []`: the two probes, and the
 * auth endpoints, which authenticate with credentials in the body or OAuth state rather
 * than a bearer token. A new public endpoint has to be listed here on purpose.
 */
const PUBLIC_OPERATIONS = new Set([
  'GET /health',
  'GET /ready',
  'POST /api/v1/auth/login',
  'POST /api/v1/auth/refresh',
  'POST /api/v1/auth/logout',
  'POST /api/v1/auth/login/start',
  'POST /api/v1/auth/account-setup/complete',
  'GET /api/v1/auth/google',
  'GET /api/v1/auth/google/callback',
]);

describe('OpenAPI document', () => {
  it('declares OpenAPI 3.0.3 with info, servers and tags', () => {
    expect(spec.openapi).toBe('3.0.3');
    expect(spec.info.title).toBe('TenaLink API');
    expect(spec.info.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(spec.servers.length).toBeGreaterThan(0);
    expect(spec.tags.length).toBeGreaterThan(0);
  });

  it('declares every tag it uses and uses every tag it declares', () => {
    const declared = new Set(spec.tags.map(tag => tag.name));
    const used = new Set(operations().flatMap(({ operation }) => operation.tags));

    expect([...used].filter(tag => !declared.has(tag))).toEqual([]);
    expect([...declared].filter(tag => !used.has(tag))).toEqual([]);
  });
});

describe('single source of truth', () => {
  const definition = () => yaml.load(readFileSync(specFile, 'utf8'));

  it('reads the definition from docs/api/openapi.yaml', () => {
    expect(path.relative(REPO_ROOT, specFile).split(path.sep).join('/')).toBe(
      'docs/api/openapi.yaml'
    );
    expect(statSync(specFile).isFile()).toBe(true);
  });

  it('takes info, servers, tags and components verbatim from that file', () => {
    const source = definition();

    expect(spec.openapi).toBe(source.openapi);
    expect(spec.info).toEqual(source.info);
    expect(spec.servers).toEqual(source.servers);
    expect(spec.tags).toEqual(source.tags);
    expect(spec.components).toEqual(source.components);
  });

  it('keeps every component key declared in the YAML file', () => {
    const source = definition();

    for (const group of Object.keys(source.components)) {
      expect(Object.keys(spec.components[group]).sort()).toEqual(
        Object.keys(source.components[group]).sort()
      );
    }
  });

  it('declares no OpenAPI components outside the loader', () => {
    const offenders = jsFilesIn(CONFIG_DIR)
      .filter(file => path.basename(file) !== LOADER)
      .filter(file =>
        /^\s*(components|securitySchemes|definitions)\s*:/m.test(readFileSync(file, 'utf8'))
      )
      .map(file => path.relative(API_ROOT, file).split(path.sep).join('/'));

    expect(offenders).toEqual([]);
  });
});

describe('route coverage', () => {
  it('documents every route the app serves', () => {
    expect(servedRouteKeys().filter(route => !documented.has(route))).toEqual([]);
  });

  it('documents nothing the app does not serve', () => {
    const served = new Set(servedRouteKeys());
    expect([...documented].filter(route => !served.has(route))).toEqual([]);
  });
});

describe('operation quality', () => {
  it('gives every operation a summary, description and a success response', () => {
    const incomplete = operations()
      .filter(({ operation }) => {
        const codes = Object.keys(operation.responses ?? {});
        return (
          !operation.summary || !operation.description || !codes.some(code => code.startsWith('2') || code.startsWith('3'))
        );
      })
      .map(({ key }) => key);

    expect(incomplete).toEqual([]);
  });

  it('describes every documented response', () => {
    const undescribed = operations().flatMap(({ key, operation }) =>
      Object.entries(operation.responses)
        .filter(([, response]) => {
          const resolved = response.$ref
            ? spec.components.responses[response.$ref.split('/').pop()]
            : response;
          return !resolved?.description;
        })
        .map(([code]) => `${key} -> ${code}`)
    );

    expect(undescribed).toEqual([]);
  });

  it('declares every path parameter and no phantom ones', () => {
    const problems = operations().flatMap(({ key, path, operation }) => {
      const declared = (operation.parameters ?? [])
        .map(resolveParameter)
        .filter(parameter => parameter.in === 'path')
        .map(parameter => parameter.name);
      const actual = templateParams(path);

      return [
        ...actual.filter(name => !declared.includes(name)).map(n => `${key} missing ${n}`),
        ...declared.filter(name => !actual.includes(name)).map(n => `${key} phantom ${n}`),
      ];
    });

    expect(problems).toEqual([]);
  });

  it('secures every operation except the explicitly public ones', () => {
    const schemes = new Set(Object.keys(spec.components.securitySchemes));
    const problems = [];

    for (const { key, operation } of operations()) {
      const declared = (operation.security ?? []).flatMap(Object.keys);
      const isPublic = PUBLIC_OPERATIONS.has(key);

      if (!isPublic && declared.length === 0) problems.push(`${key} has no security`);
      if (isPublic && declared.length > 0) problems.push(`${key} should be public`);
      problems.push(
        ...declared
          .filter(scheme => !schemes.has(scheme))
          .map(scheme => `${key} uses unknown ${scheme}`)
      );
    }

    const forgotten = [...PUBLIC_OPERATIONS].filter(key => !documented.has(key));
    expect({ problems, forgotten }).toEqual({ problems: [], forgotten: [] });
  });

  it('makes every request body mandatory', () => {
    const optional = operations()
      .filter(({ operation }) => operation.requestBody?.required === false)
      .map(({ key }) => key);

    expect(optional).toEqual([]);
  });
});

describe('component integrity', () => {
  it('resolves every $ref', () => {
    const groups = {
      '#/components/schemas/': spec.components.schemas,
      '#/components/parameters/': spec.components.parameters,
      '#/components/responses/': spec.components.responses,
      '#/components/securitySchemes/': spec.components.securitySchemes,
    };

    const dangling = [...new Set(collectRefs(spec))].filter(ref => {
      const prefix = Object.keys(groups).find(candidate => ref.startsWith(candidate));
      return !prefix || !groups[prefix][ref.slice(prefix.length)];
    });

    expect(dangling).toEqual([]);
  });

  it('leaves no unused component behind', () => {
    const used = new Set(collectRefs(spec).map(ref => ref.split('/').pop()));
    const unused = ['schemas', 'parameters', 'responses'].flatMap(group =>
      Object.keys(spec.components[group])
        .filter(name => !used.has(name))
        .map(name => `${group}/${name}`)
    );

    expect(unused).toEqual([]);
  });
});

describe('response envelopes', () => {
  const requiredOf = name => spec.components.schemas[name].required ?? [];

  it('omits meta from non-paginated listings', () => {
    const names = ['LanguageListEnvelope', 'CategoryListEnvelope', 'LocalizedCategoryListEnvelope'];

    for (const name of names) expect(requiredOf(name)).not.toContain('meta');
  });

  it('includes meta in paginated listings', () => {
    const names = [
      'StaffListEnvelope',
      'ContentListEnvelope',
      'PublishedContentListEnvelope',
      'ContentTranslationListEnvelope',
      'QuestionListEnvelope',
      'AuditLogListEnvelope',
    ];

    for (const name of names) expect(requiredOf(name)).toContain('meta');
  });

  it('keeps the probes free of the success envelope', () => {
    for (const { key, operation } of operations().filter(({ path }) => isProbe(path))) {
      const schema = operation.responses['200'].content['application/json'].schema;
      const resolved = spec.components.schemas[schema.$ref.split('/').pop()];

      expect(schema.$ref, key).not.toMatch(/Envelope$/);
      expect(Object.keys(resolved.properties), key).toContain('status');
    }
  });
});
