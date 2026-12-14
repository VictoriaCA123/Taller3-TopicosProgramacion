/**
 * @file Aspecto de medicion de rendimiento de metodos.
 * @module common/aspects/measure.aspect
 */

import { appConfig } from '../../config/app.config';
import { metricsRegistry } from '../observability/metrics.registry';
import { ASPECT_LOG_CONTEXT, aspectLogger } from './aspect-logger';
import { weaveAspect } from './aspect.weaver';
import type { JoinPoint } from './aspect.types';

/**
 * Opciones del aspecto {@link Measure}.
 */
export interface MeasureOptions {
  /**
   * Milisegundos a partir de los cuales se emite una advertencia.
   * Por defecto toma el valor de `SLOW_HANDLER_THRESHOLD_MS`.
   */
  readonly warnAboveMs?: number;
}

/**
 * Estado compartido entre los advices del aspecto.
 */
interface MeasureState {
  /** Marca de tiempo de alta resolucion del inicio de la ejecucion. */
  readonly startedAt: number;
}

/**
 * Aspecto que mide cuanto tarda un metodo, acumula el resultado en el registro
 * de metricas y advierte cuando la ejecucion supera un umbral.
 *
 * Las metricas quedan disponibles en `GET /api/observability/metrics` y en el
 * panel de observabilidad de la interfaz web.
 *
 * @param options - Configuracion opcional del aspecto.
 * @returns Un decorador de metodo.
 *
 * @example
 * ```ts
 * class InMemorySampleRepository {
 *   @Measure({ warnAboveMs: 50 })
 *   async findAll(): Promise<Sample[]> {
 *     // ...
 *   }
 * }
 * ```
 */
export function Measure(options: MeasureOptions = {}): MethodDecorator {
  const warnAboveMs: number = options.warnAboveMs ?? appConfig.slowHandlerThresholdMs;

  /**
   * Registra la medicion y advierte si la ejecucion fue lenta.
   *
   * @param joinPoint - Punto de ejecucion interceptado.
   * @param state - Estado producido por `before`.
   * @param failed - Indica si la ejecucion termino en error.
   */
  const publish = (joinPoint: JoinPoint, state: MeasureState | undefined, failed: boolean): void => {
    const durationMs: number = Number((performance.now() - (state?.startedAt ?? 0)).toFixed(2));
    metricsRegistry.record(joinPoint.signature, 'domain', durationMs, failed);

    if (durationMs > warnAboveMs) {
      aspectLogger.warn(
        `${joinPoint.signature}() tardo ${durationMs} ms (umbral ${warnAboveMs} ms)`,
        ASPECT_LOG_CONTEXT,
        { aspect: 'Measure', durationMs, warnAboveMs },
      );
    }
  };

  return weaveAspect<MeasureState>({
    name: 'Measure',

    /**
     * Arranca el cronometro de la medicion.
     *
     * @returns El instante de inicio.
     */
    before(): MeasureState {
      return { startedAt: performance.now() };
    },

    /**
     * Publica la medicion de una ejecucion exitosa.
     *
     * @param joinPoint - Punto de ejecucion interceptado.
     * @param _result - Valor devuelto por el metodo; no se usa.
     * @param state - Instante de inicio producido por `before`.
     */
    afterReturning(joinPoint: JoinPoint, _result: unknown, state?: MeasureState): void {
      publish(joinPoint, state, false);
    },

    /**
     * Publica la medicion de una ejecucion fallida.
     *
     * @param joinPoint - Punto de ejecucion interceptado.
     * @param _error - Error lanzado por el metodo; no se usa.
     * @param state - Instante de inicio producido por `before`.
     */
    afterThrowing(joinPoint: JoinPoint, _error: unknown, state?: MeasureState): void {
      publish(joinPoint, state, true);
    },
  });
}
