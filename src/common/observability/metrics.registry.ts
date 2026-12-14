/**
 * @file Registro en memoria de metricas de ejecucion.
 *
 * Lo alimentan dos aspectos distintos: el interceptor de performance (capa de
 * transporte) y el aspecto `@Measure` (capa de dominio). Por eso vive como
 * singleton de modulo y no como proveedor de NestJS: los decoradores de metodo
 * se evaluan fuera del contenedor de inyeccion de dependencias.
 *
 * @module common/observability/metrics.registry
 */

/**
 * Metricas acumuladas de un punto de ejecucion.
 */
export interface HandlerMetrics {
  /** Firma del handler o metodo medido. */
  readonly signature: string;
  /** Capa a la que pertenece la medicion. */
  readonly layer: 'transport' | 'domain';
  /** Cantidad total de invocaciones. */
  readonly invocations: number;
  /** Invocaciones que terminaron en error. */
  readonly failures: number;
  /** Duracion promedio en milisegundos. */
  readonly averageDurationMs: number;
  /** Duracion maxima observada en milisegundos. */
  readonly maxDurationMs: number;
  /** Duracion de la ultima invocacion en milisegundos. */
  readonly lastDurationMs: number;
  /** Momento de la ultima invocacion en formato ISO 8601. */
  readonly lastInvokedAt: string;
}

/**
 * Estado mutable interno de una metrica.
 */
interface MutableMetrics {
  signature: string;
  layer: 'transport' | 'domain';
  invocations: number;
  failures: number;
  totalDurationMs: number;
  maxDurationMs: number;
  lastDurationMs: number;
  lastInvokedAt: string;
}

/**
 * Acumulador de metricas de ejecucion.
 */
class MetricsRegistry {
  /** Metricas indexadas por firma. */
  private readonly entries = new Map<string, MutableMetrics>();

  /**
   * Registra la ejecucion de un handler o metodo.
   *
   * @param signature - Firma del punto medido.
   * @param layer - Capa a la que pertenece la medicion.
   * @param durationMs - Duracion de la ejecucion en milisegundos.
   * @param failed - Indica si la ejecucion termino en error.
   */
  record(
    signature: string,
    layer: 'transport' | 'domain',
    durationMs: number,
    failed: boolean,
  ): void {
    const current: MutableMetrics = this.entries.get(signature) ?? {
      signature,
      layer,
      invocations: 0,
      failures: 0,
      totalDurationMs: 0,
      maxDurationMs: 0,
      lastDurationMs: 0,
      lastInvokedAt: new Date().toISOString(),
    };

    current.invocations += 1;
    current.failures += failed ? 1 : 0;
    current.totalDurationMs += durationMs;
    current.maxDurationMs = Math.max(current.maxDurationMs, durationMs);
    current.lastDurationMs = durationMs;
    current.lastInvokedAt = new Date().toISOString();

    this.entries.set(signature, current);
  }

  /**
   * Devuelve una fotografia de todas las metricas acumuladas.
   *
   * @returns Las metricas ordenadas de mayor a menor cantidad de invocaciones.
   */
  snapshot(): HandlerMetrics[] {
    return Array.from(this.entries.values())
      .map((entry) => ({
        signature: entry.signature,
        layer: entry.layer,
        invocations: entry.invocations,
        failures: entry.failures,
        averageDurationMs: Number((entry.totalDurationMs / entry.invocations).toFixed(2)),
        maxDurationMs: Number(entry.maxDurationMs.toFixed(2)),
        lastDurationMs: Number(entry.lastDurationMs.toFixed(2)),
        lastInvokedAt: entry.lastInvokedAt,
      }))
      .sort((a, b) => b.invocations - a.invocations);
  }

  /**
   * Borra todas las metricas acumuladas.
   */
  reset(): void {
    this.entries.clear();
  }
}

/**
 * Instancia compartida del registro de metricas.
 */
export const metricsRegistry = new MetricsRegistry();
