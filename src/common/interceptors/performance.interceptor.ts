/**
 * @file Aspecto de medicion de rendimiento de la capa de transporte.
 * @module common/interceptors/performance.interceptor
 */

import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { tap } from 'rxjs/operators';
import type { Observable } from 'rxjs';
import { appConfig } from '../../config/app.config';
import { describeExecutionContext, type ExecutionDescriptor } from '../execution-context.util';
import { AppLoggerService } from '../logging/app-logger.service';
import { MetricsService } from '../observability/metrics.service';

/**
 * Mide cuanto tarda cada handler, alimenta el registro de metricas y advierte
 * cuando una peticion supera el umbral configurado.
 */
@Injectable()
export class PerformanceInterceptor implements NestInterceptor {
  /**
   * @param metrics - Registro de metricas de la aplicacion.
   * @param logger - Logger estructurado de la aplicacion.
   */
  constructor(
    private readonly metrics: MetricsService,
    private readonly logger: AppLoggerService,
  ) {}

  /**
   * Mide la ejecucion del handler y publica el resultado.
   *
   * @param context - Contexto de ejecucion de NestJS.
   * @param next - Continuacion de la cadena de interceptores.
   * @returns El flujo del handler, sin alterar su contenido.
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const descriptor: ExecutionDescriptor = describeExecutionContext(context);
    const startedAt: number = performance.now();

    /**
     * Publica la medicion y advierte si la peticion fue lenta.
     *
     * @param failed - Indica si el handler termino en error.
     */
    const publish = (failed: boolean): void => {
      const durationMs: number = Number((performance.now() - startedAt).toFixed(2));
      this.metrics.recordTransport(descriptor.signature, durationMs, failed);

      if (durationMs > appConfig.slowHandlerThresholdMs) {
        this.logger.warn(
          `${descriptor.label} tardo ${durationMs} ms ` +
            `(umbral ${appConfig.slowHandlerThresholdMs} ms)`,
          descriptor.controller,
          { aspect: 'PerformanceInterceptor', durationMs },
        );
      }
    };

    return next.handle().pipe(
      tap({
        next: (): void => publish(false),
        error: (): void => publish(true),
      }),
    );
  }
}
