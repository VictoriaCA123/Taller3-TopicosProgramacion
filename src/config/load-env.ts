/**
 * @file Carga del archivo `.env` hacia `process.env`.
 *
 * Este modulo tiene un efecto de borde deliberado: al ser importado carga las
 * variables de entorno. Debe ser **el primer import de `main.ts`** para que el
 * resto de los modulos (que leen `process.env` al ser evaluados) encuentren los
 * valores ya disponibles.
 *
 * Se usa `process.loadEnvFile()` (disponible desde Node 20.12) para evitar una
 * dependencia externa como `dotenv`.
 *
 * @module config/load-env
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Ruta absoluta esperada del archivo `.env`, relativa al directorio desde donde
 * se ejecuta el proceso.
 */
const ENV_FILE_PATH: string = resolve(process.cwd(), '.env');

if (existsSync(ENV_FILE_PATH) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(ENV_FILE_PATH);
}
