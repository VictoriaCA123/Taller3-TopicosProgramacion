/**
 * @file Endpoints REST que exponen lo recolectado por los aspectos.
 * @module common/observability/observability.controller
 */

import { Controller, DefaultValuePipe, Get, ParseIntPipe, Query, UseInterceptors } from '@nestjs/common';
import { ResponseEnvelopeInterceptor } from '../interceptors/response-envelope.interceptor';
import { AuditService, type AuditEntry } from './audit.service';
import { MetricsService } from './metrics.service';
import type { HandlerMetrics } from './metrics.registry';

/**
 * Publica la bitacora de auditoria y las metricas producidas por los aspectos.
 *
 * Estos endpoints existen para que el efecto de la AOP sea observable desde la
 * interfaz web sin instrumentar manualmente el codigo de negocio.
 */
@Controller('observability')
@UseInterceptors(ResponseEnvelopeInterceptor)
export class ObservabilityController {
  /**
   * @param auditService - Bitacora de auditoria.
   * @param metricsService - Registro de metricas.
   */
  constructor(
    private readonly auditService: AuditService,
    private readonly metricsService: MetricsService,
  ) {}

  /**
   * Devuelve las operaciones auditables mas recientes.
   *
   * @param limit - Cantidad maxima de entradas a devolver.
   * @returns Las entradas de auditoria.
   */
  @Get('audit')
  findAuditTrail(
    @Query('limit', new DefaultValuePipe(25), ParseIntPipe) limit: number,
  ): AuditEntry[] {
    return this.auditService.list(limit);
  }

  /**
   * Devuelve las metricas acumuladas por los aspectos de rendimiento.
   *
   * @returns Las metricas de la capa de transporte y de la capa de dominio.
   */
  @Get('metrics')
  findMetrics(): HandlerMetrics[] {
    return this.metricsService.snapshot();
  }
}
