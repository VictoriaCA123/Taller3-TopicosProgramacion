/**
 * @file Modulo transversal con los aspectos y servicios compartidos.
 * @module common/common.module
 */

import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditInterceptor } from './interceptors/audit.interceptor';
import { LoggingInterceptor } from './interceptors/logging.interceptor';
import { PerformanceInterceptor } from './interceptors/performance.interceptor';
import { AppLoggerService } from './logging/app-logger.service';
import { AuditService } from './observability/audit.service';
import { HealthController } from './observability/health.controller';
import { MetricsService } from './observability/metrics.service';
import { ObservabilityController } from './observability/observability.controller';

/**
 * Registra los aspectos globales del servidor.
 *
 * Se declaran mediante el token `APP_INTERCEPTOR`, lo que permite que los
 * interceptores reciban dependencias inyectadas y se apliquen a todos los
 * handlers (REST y GraphQL) sin modificarlos.
 *
 * El modulo es global para que cualquier otro modulo pueda inyectar el logger,
 * la bitacora de auditoria o las metricas sin importarlo explicitamente.
 */
@Global()
@Module({
  controllers: [HealthController, ObservabilityController],
  providers: [
    AppLoggerService,
    AuditService,
    MetricsService,
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: PerformanceInterceptor },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
  exports: [AppLoggerService, AuditService, MetricsService],
})
export class CommonModule {}
