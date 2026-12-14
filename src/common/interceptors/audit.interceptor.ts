/**
 * @file Aspecto de auditoria de operaciones sensibles.
 * @module common/interceptors/audit.interceptor
 */

import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { tap } from 'rxjs/operators';
import type { Observable } from 'rxjs';
import { AUDIT_METADATA_KEY, type AuditOptions } from '../decorators/audit.decorator';
import { describeExecutionContext } from '../execution-context.util';
import { AppLoggerService } from '../logging/app-logger.service';
import { getCorrelationId, getOperator } from '../logging/request-context';
import { AuditService } from '../observability/audit.service';

/**
 * Registra en la bitacora toda operacion marcada con `@Audit()`.
 *
 * El pointcut de este aspecto no es una ruta ni un nombre de clase, sino la
 * presencia de metadata en el handler. Asi, agregar una operacion auditable no
 * requiere tocar este archivo.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  /**
   * @param reflector - Lector de metadata de NestJS.
   * @param auditService - Bitacora de auditoria.
   * @param logger - Logger estructurado de la aplicacion.
   */
  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
    private readonly logger: AppLoggerService,
  ) {}

  /**
   * Audita la operacion cuando el handler esta marcado como auditable.
   *
   * @param context - Contexto de ejecucion de NestJS.
   * @param next - Continuacion de la cadena de interceptores.
   * @returns El flujo del handler, sin alterar su contenido.
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const options: AuditOptions | undefined = this.reflector.get<AuditOptions | undefined>(
      AUDIT_METADATA_KEY,
      context.getHandler(),
    );

    if (options === undefined) {
      return next.handle();
    }

    const descriptor = describeExecutionContext(context);

    return next.handle().pipe(
      tap((result: unknown): void => {
        const entry = this.auditService.record({
          action: options.action,
          resource: options.resource,
          resourceId: this.resolveResourceId(result, context),
          operator: getOperator(),
          transport: descriptor.transport,
          correlationId: getCorrelationId(),
        });

        this.logger.log(
          `Auditoria: ${entry.operator} ejecuto ${entry.action} sobre ${entry.resource}` +
            `${entry.resourceId !== null ? ` (${entry.resourceId})` : ''}`,
          'AuditInterceptor',
          { aspect: 'AuditInterceptor', auditId: entry.id },
        );
      }),
    );
  }

  /**
   * Intenta deducir el identificador del recurso afectado.
   *
   * Busca una propiedad `id` en el valor devuelto por el handler y, si no la
   * encuentra, recurre al parametro `id` de la ruta.
   *
   * @param result - Valor devuelto por el handler.
   * @param context - Contexto de ejecucion de NestJS.
   * @returns El identificador encontrado, o `null`.
   */
  private resolveResourceId(result: unknown, context: ExecutionContext): string | null {
    const fromResult: string | null = this.readId(result) ?? this.readId(this.unwrap(result));
    if (fromResult !== null) {
      return fromResult;
    }

    if (context.getType() === 'http') {
      const request = context.switchToHttp().getRequest<{ params?: Record<string, string> }>();
      return request?.params?.id ?? null;
    }

    return null;
  }

  /**
   * Extrae la carga util de una respuesta REST envuelta.
   *
   * Los interceptores globales se ejecutan por fuera de los de controlador, de
   * modo que aqui la respuesta REST ya viene dentro del sobre estandar.
   *
   * @param result - Valor devuelto por la cadena de interceptores.
   * @returns El contenido de `data`, o `null` si el valor no es un sobre.
   */
  private unwrap(result: unknown): unknown {
    if (typeof result === 'object' && result !== null && 'data' in result) {
      return (result as { data: unknown }).data;
    }
    return null;
  }

  /**
   * Lee la propiedad `id` de un valor, si existe y es texto.
   *
   * @param value - Valor a inspeccionar.
   * @returns El identificador encontrado, o `null`.
   */
  private readId(value: unknown): string | null {
    if (typeof value === 'object' && value !== null && 'id' in value) {
      const candidate: unknown = (value as { id: unknown }).id;
      if (typeof candidate === 'string') {
        return candidate;
      }
    }
    return null;
  }
}
