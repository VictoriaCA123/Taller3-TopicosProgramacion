/**
 * @file Configuracion de la aplicacion leida desde variables de entorno.
 * @module config/app.config
 */

/**
 * Niveles de log soportados por el servidor, ordenados de menor a mayor detalle.
 */
export type LogLevelName = 'error' | 'warn' | 'log' | 'debug' | 'verbose';

/**
 * Forma de la configuracion de la aplicacion.
 */
export interface AppConfig {
  /** Puerto HTTP en el que escucha el servidor. */
  readonly port: number;
  /** Entorno de ejecucion (`development` o `production`). */
  readonly nodeEnv: string;
  /** Nivel minimo que se escribe en los logs. */
  readonly logLevel: LogLevelName;
  /** Prefijo global de la API REST. */
  readonly apiPrefix: string;
  /** Milisegundos a partir de los cuales un handler se considera lento. */
  readonly slowHandlerThresholdMs: number;
  /** Probabilidad (0 a 1) de que el espectrometro simulado falle en un intento. */
  readonly scannerFailureRate: number;
  /** Intentos maximos que ejecuta el aspecto de reintentos sobre el espectrometro. */
  readonly scannerRetryAttempts: number;
}

/**
 * Lee una variable de entorno numerica con un valor por defecto.
 *
 * @param name - Nombre de la variable de entorno.
 * @param fallback - Valor usado cuando la variable no existe o no es numerica.
 * @returns El valor numerico resuelto.
 */
function readNumber(name: string, fallback: number): number {
  const raw: string | undefined = process.env[name];
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const parsed: number = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Lee una variable de entorno de texto con un valor por defecto.
 *
 * @param name - Nombre de la variable de entorno.
 * @param fallback - Valor usado cuando la variable no existe.
 * @returns El valor de texto resuelto.
 */
function readString(name: string, fallback: string): string {
  const raw: string | undefined = process.env[name];
  return raw === undefined || raw.trim() === '' ? fallback : raw.trim();
}

/**
 * Valida que el nivel de log configurado sea uno de los soportados.
 *
 * @param value - Valor leido desde el entorno.
 * @returns El nivel de log valido, o `log` si el valor no es reconocido.
 */
function readLogLevel(value: string): LogLevelName {
  const allowed: readonly LogLevelName[] = ['error', 'warn', 'log', 'debug', 'verbose'];
  return allowed.includes(value as LogLevelName) ? (value as LogLevelName) : 'log';
}

/**
 * Configuracion efectiva de la aplicacion. Se congela para evitar mutaciones
 * accidentales en tiempo de ejecucion.
 */
export const appConfig: AppConfig = Object.freeze({
  port: readNumber('PORT', 3000),
  nodeEnv: readString('NODE_ENV', 'development'),
  logLevel: readLogLevel(readString('LOG_LEVEL', 'debug')),
  apiPrefix: 'api',
  slowHandlerThresholdMs: readNumber('SLOW_HANDLER_THRESHOLD_MS', 250),
  scannerFailureRate: Math.min(Math.max(readNumber('SCANNER_FAILURE_RATE', 0.3), 0), 1),
  scannerRetryAttempts: Math.max(readNumber('SCANNER_RETRY_ATTEMPTS', 4), 1),
});
