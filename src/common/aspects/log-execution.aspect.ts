/**
 * @file Aspecto de trazabilidad de metodos.
 * @module common/aspects/log-execution.aspect
 */

import type { LogLevelName } from '../../config/app.config';
import { ASPECT_LOG_CONTEXT, aspectLogger, describeError } from './aspect-logger';
import { weaveAspect } from './aspect.weaver';
import type { JoinPoint } from './aspect.types';

/**
 * Opciones del aspecto {@link LogExecution}.
 */
export interface LogExecutionOptions {
  /** Nivel con el que se emiten las trazas de entrada y salida. */
  readonly level?: Extract<LogLevelName, 'log' | 'debug' | 'verbose'>;
  /** Incluir en la traza un resumen de los argumentos recibidos. */
  readonly includeArgs?: boolean;
  /** Incluir en la traza un resumen del valor devuelto. */
  readonly includeResult?: boolean;
}

/**
 * Estado que `before` comparte con los advices posteriores.
 */
interface ExecutionState {
  /** Marca de tiempo de alta resolucion del inicio de la ejecucion. */
  readonly startedAt: number;
}

/** Cantidad maxima de caracteres que se imprime de un valor resumido. */
const MAX_PREVIEW_LENGTH = 160;

/**
 * Resume un valor para mostrarlo en el log sin saturar la salida.
 *
 * @param value - Valor a resumir.
 * @returns Una representacion corta del valor.
 */
function preview(value: unknown): string {
  if (value === undefined) {
    return 'undefined';
  }
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return `Array(${value.length})`;
  }

  let text: string;
  try {
    text = typeof value === 'string' ? value : JSON.stringify(value);
  } catch {
    text = String(value);
  }

  if (text === undefined) {
    return String(value);
  }
  return text.length > MAX_PREVIEW_LENGTH ? `${text.slice(0, MAX_PREVIEW_LENGTH)}...` : text;
}

/**
 * Resume la lista de argumentos de un join point.
 *
 * @param joinPoint - Punto de ejecucion interceptado.
 * @returns Un texto con los argumentos resumidos.
 */
function previewArgs(joinPoint: JoinPoint): string {
  return joinPoint.args.map(preview).join(', ');
}

/**
 * Aspecto que registra la entrada, la salida y la duracion de un metodo.
 *
 * Implementa los advices `before`, `afterReturning` y `afterThrowing`. Elimina
 * de los servicios de dominio la necesidad de escribir logs manuales en cada
 * metodo, que es el ejemplo canonico de preocupacion transversal.
 *
 * @param options - Configuracion opcional del aspecto.
 * @returns Un decorador de metodo.
 *
 * @example
 * ```ts
 * class SamplesService {
 *   @LogExecution({ includeArgs: true })
 *   async findById(id: string): Promise<Sample> {
 *     // El metodo solo contiene logica de negocio.
 *   }
 * }
 * ```
 */
export function LogExecution(options: LogExecutionOptions = {}): MethodDecorator {
  const level: Extract<LogLevelName, 'log' | 'debug' | 'verbose'> = options.level ?? 'debug';
  const includeArgs: boolean = options.includeArgs ?? false;
  const includeResult: boolean = options.includeResult ?? false;

  return weaveAspect<ExecutionState>({
    name: 'LogExecution',

    /**
     * Registra la entrada al metodo y arranca el cronometro.
     *
     * @param joinPoint - Punto de ejecucion interceptado.
     * @returns El instante de inicio, para medir la duracion al salir.
     */
    before(joinPoint: JoinPoint): ExecutionState {
      const suffix: string = includeArgs ? ` args=[${previewArgs(joinPoint)}]` : '';
      aspectLogger[level](`-> ${joinPoint.signature}()${suffix}`, ASPECT_LOG_CONTEXT, {
        aspect: 'LogExecution',
        phase: 'before',
      });
      return { startedAt: performance.now() };
    },

    /**
     * Registra la salida exitosa del metodo y su duracion.
     *
     * @param joinPoint - Punto de ejecucion interceptado.
     * @param result - Valor devuelto por el metodo.
     * @param state - Instante de inicio producido por `before`.
     */
    afterReturning(joinPoint: JoinPoint, result: unknown, state?: ExecutionState): void {
      const durationMs: number = Number((performance.now() - (state?.startedAt ?? 0)).toFixed(2));
      const suffix: string = includeResult ? ` result=${preview(result)}` : '';
      aspectLogger[level](
        `<- ${joinPoint.signature}() ok en ${durationMs} ms${suffix}`,
        ASPECT_LOG_CONTEXT,
        { aspect: 'LogExecution', phase: 'afterReturning', durationMs },
      );
    },

    /**
     * Registra el fallo del metodo sin interferir con la excepcion.
     *
     * @param joinPoint - Punto de ejecucion interceptado.
     * @param error - Error lanzado por el metodo.
     * @param state - Instante de inicio producido por `before`.
     */
    afterThrowing(joinPoint: JoinPoint, error: unknown, state?: ExecutionState): void {
      const durationMs: number = Number((performance.now() - (state?.startedAt ?? 0)).toFixed(2));
      aspectLogger.warn(
        `<- ${joinPoint.signature}() fallo en ${durationMs} ms: ${describeError(error)}`,
        ASPECT_LOG_CONTEXT,
        { aspect: 'LogExecution', phase: 'afterThrowing', durationMs },
      );
    },
  });
}
