/**
 * @file Aspecto de reintentos para operaciones inestables.
 * @module common/aspects/retry.aspect
 */

import { ASPECT_LOG_CONTEXT, aspectLogger, describeError } from './aspect-logger';
import { weaveAspect } from './aspect.weaver';
import type { JoinPoint, ProceedFunction } from './aspect.types';

/**
 * Opciones del aspecto {@link Retry}.
 */
export interface RetryOptions {
  /** Cantidad maxima de intentos, incluyendo el primero. */
  readonly attempts: number;
  /** Espera entre intentos, en milisegundos. */
  readonly delayMs?: number;
}

/**
 * Pausa la ejecucion durante un intervalo.
 *
 * @param milliseconds - Duracion de la pausa.
 * @returns Una promesa que se resuelve al cumplirse el intervalo.
 */
function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/**
 * Aspecto que reintenta la ejecucion de un metodo asincronico cuando falla.
 *
 * Usa el advice `around`, el unico que puede decidir cuantas veces se invoca al
 * metodo original. La politica de reintentos queda fuera del codigo de negocio:
 * el metodo decorado se escribe como si nunca fallara.
 *
 * @param options - Politica de reintentos.
 * @returns Un decorador de metodo.
 * @throws El ultimo error recibido cuando se agotan todos los intentos.
 *
 * @remarks
 * Solo debe aplicarse sobre metodos asincronicos: el valor devuelto por el
 * metodo decorado siempre sera una promesa.
 *
 * @example
 * ```ts
 * class SpectrometerService {
 *   @Retry({ attempts: 4, delayMs: 120 })
 *   async scan(sampleId: string): Promise<ScanReport> {
 *     // ...
 *   }
 * }
 * ```
 */
export function Retry(options: RetryOptions): MethodDecorator {
  const attempts: number = Math.max(options.attempts, 1);
  const delayMs: number = Math.max(options.delayMs ?? 0, 0);

  return weaveAspect({
    name: 'Retry',

    /**
     * Envuelve al metodo y lo reintenta hasta agotar los intentos.
     *
     * @param joinPoint - Punto de ejecucion interceptado.
     * @param proceed - Funcion que ejecuta el metodo original.
     * @returns El primer resultado exitoso.
     */
    around(joinPoint: JoinPoint, proceed: ProceedFunction): Promise<unknown> {
      /**
       * Ejecuta el metodo original reintentando ante fallos.
       *
       * @returns El primer resultado exitoso.
       */
      const execute = async (): Promise<unknown> => {
        let lastError: unknown;

        for (let attempt = 1; attempt <= attempts; attempt += 1) {
          try {
            const result: unknown = await proceed();

            if (attempt > 1) {
              aspectLogger.log(
                `${joinPoint.signature}() tuvo exito en el intento ${attempt}/${attempts}`,
                ASPECT_LOG_CONTEXT,
                { aspect: 'Retry', attempt, attempts },
              );
            }
            return result;
          } catch (error) {
            lastError = error;
            aspectLogger.warn(
              `${joinPoint.signature}() fallo en el intento ${attempt}/${attempts}: ${describeError(error)}`,
              ASPECT_LOG_CONTEXT,
              { aspect: 'Retry', attempt, attempts },
            );

            if (attempt < attempts && delayMs > 0) {
              await sleep(delayMs);
            }
          }
        }

        aspectLogger.error(
          `${joinPoint.signature}() agoto los ${attempts} intentos`,
          undefined,
          ASPECT_LOG_CONTEXT,
          { aspect: 'Retry', attempts },
        );
        throw lastError;
      };

      return execute();
    },
  });
}
