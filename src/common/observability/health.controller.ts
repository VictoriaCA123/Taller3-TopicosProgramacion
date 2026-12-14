/**
 * @file Endpoint de salud del servidor.
 * @module common/observability/health.controller
 */

import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { appConfig } from '../../config/app.config';
import { ResponseEnvelopeInterceptor } from '../interceptors/response-envelope.interceptor';

/**
 * Estado reportado por el servidor.
 */
interface HealthStatus {
  /** Siempre `ok` cuando el servidor responde. */
  readonly status: 'ok';
  /** Entorno de ejecucion activo. */
  readonly environment: string;
  /** Segundos que lleva el proceso en ejecucion. */
  readonly uptimeSeconds: number;
  /** Momento de la respuesta en formato ISO 8601. */
  readonly timestamp: string;
}

/**
 * Permite comprobar que el servidor esta en linea.
 */
@Controller('health')
@UseInterceptors(ResponseEnvelopeInterceptor)
export class HealthController {
  /**
   * Devuelve el estado del servidor.
   *
   * @returns El estado actual del proceso.
   */
  @Get()
  check(): HealthStatus {
    return {
      status: 'ok',
      environment: appConfig.nodeEnv,
      uptimeSeconds: Number(process.uptime().toFixed(0)),
      timestamp: new Date().toISOString(),
    };
  }
}
