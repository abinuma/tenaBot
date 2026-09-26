const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);

/**
 * Prefix a layer was mounted on, rebuilt from its matching regexp.
 *
 * `app.use('/api/v1', router)` compiles to `^\/api\/v1\/?(?=\/|$)`, so everything
 * from the first group on is the trailing optional-slash lookahead and can go.
 * Layers mounted without a path compile to `^\/(?=\/|$)` and add no prefix.
 */
function layerPrefix(layer) {
  const source = layer.regexp?.source;
  if (!source) return '';

  // Express compiles '/api/v1' to `^\/api\/v1\/?(?=\/|$)`: drop the anchor,
  // cut the trailing lookahead, then unescape the optional-slash marker `\/?`
  // and the remaining escaped slashes.
  const raw = source
    .replace(/^\^/, '')
    .split('(')[0]
    .replace(/\\\/\?/g, '/')
    .replace(/\\\//g, '/');

  return raw === '/' ? '' : raw.replace(/\/$/, '');
}

function toOpenApiPath(expressPath) {
  const cleaned = expressPath.replace(/\/{2,}/g, '/').replace(/\/$/, '');
  return (cleaned || '/').replace(/:([A-Za-z0-9_]+)/g, '{$1}');
}

/** Express 4 exposes the stack as `_router`; the `router` getter throws. */
function routerStack(app) {
  if (app._router?.stack) return app._router.stack;

  try {
    return app.router?.stack ?? [];
  } catch {
    return [];
  }
}

/** Every `METHOD /path` the Express app actually serves, as OpenAPI templates. */
export function collectRoutes(app) {
  const routes = [];

  const walk = (layers, prefix) => {
    for (const layer of layers) {
      if (layer.route) {
        const paths = Array.isArray(layer.route.path) ? layer.route.path : [layer.route.path];
        const methods = Object.keys(layer.route.methods ?? {}).filter(method =>
          HTTP_METHODS.has(method)
        );

        for (const method of methods) {
          for (const routePath of paths) {
            routes.push({
              method: method.toUpperCase(),
              path: toOpenApiPath(prefix + routePath),
            });
          }
        }
        continue;
      }

      if (layer.handle?.stack) {
        walk(layer.handle.stack, prefix + layerPrefix(layer));
      }
    }
  };

  walk(routerStack(app), '');

  return routes;
}

export default collectRoutes;
