/**
 * @file Aspecto que uniforma el cuerpo de las respuestas REST.
 * @module common/interceptors/response-envelope.interceptor
 */

import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { map } from 'rxjs/operators';
import type { Observable } from 'rxjs';
import { isGraphQlContext } from '../execution-context.util';
import { getCorrelationId, getRequestContext } from '../logging/request-context';

/**
 * Sobre estandar de las respuestas REST exitosas.
 *
 * @typeParam T - Tipo del dato transportado.
 */
export interface ResponseEnvelope<T> {
  /** Siempre `true` en respuestas exitosas. */
  readonly success: true;
  /** Carga util devuelta por el handler. */
  readonly data: T;
  /** Informacion de trazabilidad de la peticion. */
  readonly meta: {
    /** Identificador de correlacion de la peticion. */
    readonly correlationId: string;
    /** Milisegundos transcurridos desde que entro la peticion. */
    readonly durationMs: number;
    /** Momento de la respuesta en formato ISO 8601. */
    readonly timestamp: string;
  };
}

/**
 * Envuelve las respuestas REST en una estructura uniforme.
 *
 * No se aplica a GraphQL, cuyo contrato de respuesta lo define el propio
 * protocolo.
 */
@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  /**
   * Transforma la salida del handler en un sobre estandar.
   *
   * @param context - Contexto de ejecucion de NestJS.
   * @param next - Continuacion de la cadena de interceptores.
   * @returns El flujo con la respuesta envuelta.
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (isGraphQlContext(context)) {
      return next.handle();
    }

    const startedAt: number = getRequestContext()?.startedAt ?? Date.now();

    return next.handle().pipe(
      map(
        (data: unknown): ResponseEnvelope<unknown> => ({
          success: true,
          data,
          meta: {
            correlationId: getCorrelationId(),
            durationMs: Date.now() - startedAt,
            timestamp: new Date().toISOString(),
          },
        }),
      ),
    );
  }
}
