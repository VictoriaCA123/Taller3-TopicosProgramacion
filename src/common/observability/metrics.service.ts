/**
 * @file Fachada inyectable sobre el registro de metricas.
 * @module common/observability/metrics.service
 */

import { Injectable } from '@nestjs/common';
import { metricsRegistry, type HandlerMetrics } from './metrics.registry';

/**
 * Expone las metricas acumuladas al resto de la aplicacion.
 */
@Injectable()
export class MetricsService {
  /**
   * Registra una medicion de la capa de transporte.
   *
   * @param signature - Firma del handler medido.
   * @param durationMs - Duracion de la ejecucion en milisegundos.
   * @param failed - Indica si la ejecucion termino en error.
   */
  recordTransport(signature: string, durationMs: number, failed: boolean): void {
    metricsRegistry.record(signature, 'transport', durationMs, failed);
  }

  /**
   * Devuelve una fotografia de las metricas acumuladas.
   *
   * @returns Las metricas de todas las capas.
   */
  snapshot(): HandlerMetrics[] {
    return metricsRegistry.snapshot();
  }

  /**
   * Reinicia los contadores.
   */
  reset(): void {
    metricsRegistry.reset();
  }
}
