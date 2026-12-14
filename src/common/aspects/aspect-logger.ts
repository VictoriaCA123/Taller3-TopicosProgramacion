/**
 * @file Logger compartido por los aspectos de metodo.
 *
 * Los decoradores de metodo se evaluan cuando se carga la clase, antes de que
 * exista el contenedor de inyeccion de dependencias de NestJS. Por eso los
 * aspectos no pueden recibir el logger inyectado y usan esta instancia
 * compartida, que lee la misma configuracion que el resto del servidor.
 *
 * @module common/aspects/aspect-logger
 */

import { AppLoggerService } from '../logging/app-logger.service';

/**
 * Contexto con el que se identifican en los logs las lineas emitidas por los
 * aspectos.
 */
export const ASPECT_LOG_CONTEXT = 'AOP';

/**
 * Logger usado por todos los aspectos de metodo.
 */
export const aspectLogger: AppLoggerService = new AppLoggerService();

/**
 * Normaliza un error desconocido a un mensaje legible.
 *
 * @param error - Error capturado por un advice.
 * @returns El mensaje del error.
 */
export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
