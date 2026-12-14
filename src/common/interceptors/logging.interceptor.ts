/**
 * @file Aspecto de trazabilidad de peticiones.
 * @module common/interceptors/logging.interceptor
 */

import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { tap } from 'rxjs/operators';
import type { Observable } from 'rxjs';
import { describeExecutionContext, type ExecutionDescriptor } from '../execution-context.util';
import { AppLoggerService } from '../logging/app-logger.service';
import { getCorrelationId, getOperator } from '../logging/request-context';

/**
 * Registra el inicio y el desenlace de toda peticion atendida por el servidor.
 *
 * Es un aspecto global: se aplica tanto a los controladores REST como a los
 * resolvers de GraphQL sin que ninguno de ellos lo declare.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  /**
   * @param logger - Logger estructurado de la aplicacion.
   */
  constructor(private readonly logger: AppLoggerService) {}

  /**
   * Envuelve la ejecucion del handler con trazas de entrada y salida.
   *
   * @param context - Contexto de ejecucion de NestJS.
   * @param next - Continuacion de la cadena de interceptores.
   * @returns El flujo del handler, sin alterar su contenido.
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const descriptor: ExecutionDescriptor = describeExecutionContext(context);
    const startedAt: number = performance.now();

    this.logger.log(`>> ${descriptor.label}`, descriptor.controller, {
      aspect: 'LoggingInterceptor',
      transport: descriptor.transport,
      handler: descriptor.handler,
      operator: getOperator(),
    });

    return next.handle().pipe(
      tap({
        next: (): void => {
          this.logger.log(
            `<< ${descriptor.label} completado en ${this.elapsed(startedAt)} ms`,
            descriptor.controller,
            {
              aspect: 'LoggingInterceptor',
              outcome: 'success',
              durationMs: this.elapsed(startedAt),
            },
          );
        },
        error: (error: unknown): void => {
          this.logger.warn(
            `<< ${descriptor.label} fallo en ${this.elapsed(startedAt)} ms`,
            descriptor.controller,
            {
              aspect: 'LoggingInterceptor',
              outcome: 'error',
              durationMs: this.elapsed(startedAt),
              correlationId: getCorrelationId(),
              reason: error instanceof Error ? error.message : String(error),
            },
          );
        },
      }),
    );
  }

  /**
   * Calcula los milisegundos transcurridos desde una marca de tiempo.
   *
   * @param startedAt - Marca de tiempo de alta resolucion inicial.
   * @returns La duracion redondeada a dos decimales.
   */
  private elapsed(startedAt: number): number {
    return Number((performance.now() - startedAt).toFixed(2));
  }
}
