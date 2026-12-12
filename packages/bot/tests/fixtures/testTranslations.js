import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const testTranslations = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'testTranslations.json'), 'utf-8')
);
export default testTranslations;
