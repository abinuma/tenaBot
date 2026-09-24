import { ValidationError } from '../utils/apiError.js';

const VALID_SOURCES = new Set(['body', 'query', 'params']);

function mapIssues(error) {
  return error.issues.map(issue => ({
    field: issue.path.length > 0 ? issue.path.join('.') : '(root)',
    message: issue.message,
  }));
}

export function validate(schema, source = 'body') {
  if (!schema || typeof schema.safeParseAsync !== 'function') {
    throw new TypeError('validate() requires a Zod schema');
  }
  if (!VALID_SOURCES.has(source)) {
    throw new TypeError(`validate() source must be one of: ${[...VALID_SOURCES].join(', ')}`);
  }

  return async (req, res, next) => {
    try {
      const result = await schema.safeParseAsync(req[source]);

      if (!result.success) {
        next(new ValidationError('Validation failed', mapIssues(result.error)));
        return;
      }

      req.validated = req.validated ?? {};
      req.validated[source] = result.data;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export default validate;
