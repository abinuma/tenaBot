import { stubEnvironment } from './helpers/stubEnvironment.js';

// Config is evaluated during module imports, so establish safe placeholders
// before Vitest loads any test modules. Existing process values take precedence.
stubEnvironment();
