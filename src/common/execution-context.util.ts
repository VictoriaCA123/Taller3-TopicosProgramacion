/**
 * @file Utilidades para describir el punto de ejecucion de un interceptor.
 *
 * Los aspectos registrados en NestJS (interceptores y filtros) se aplican por
 * igual a la API REST y a la API GraphQL. Este modulo normaliza la informacion
 * de ambos transportes para que los aspectos no tengan que repetir la logica.
 *
 * @module common/execution-context.util
 */

import type { ArgumentsHost, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext, type GqlContextType } from '@nestjs/graphql';
import type { TransportKind } from './logging/request-context';

/**
 * Descripcion normalizada de un punto de ejecucion.
 */
export interface ExecutionDescriptor {
  /** Transporte por el que llego la peticion. */
  readonly transport: TransportKind;
  /** Clase que atiende la peticion (controlador o resolver). */
  readonly controller: string;
  /** Metodo que atiende la peticion. */
  readonly handler: string;
  /** Etiqueta legible para los logs. */
  readonly label: string;
  /** Firma estable usada como clave de metricas. */
  readonly signature: string;
}

/**
 * Indica si el contexto corresponde a una operacion GraphQL.
 *
 * @param host - Contexto de ejecucion o de argumentos.
 * @returns `true` cuando la peticion viaja por GraphQL.
 */
export function isGraphQlContext(host: ArgumentsHost): boolean {
  return host.getType<GqlContextType>() === 'graphql';
}

/**
 * Construye la descripcion normalizada de un contexto de ejecucion.
 *
 * @param context - Contexto entregado por NestJS al interceptor.
 * @returns La descripcion del punto de ejecucion.
 */
export function describeExecutionContext(context: ExecutionContext): ExecutionDescriptor {
  const controller: string = context.getClass().name;
  const handler: string = context.getHandler().name;
  const signature = `${controller}.${handler}`;

  if (isGraphQlContext(context)) {
    const gqlContext = GqlExecutionContext.create(context);
    const info = gqlContext.getInfo<{
      fieldName?: string;
      operation?: { operation?: string };
    }>();
    const operation: string = info?.operation?.operation ?? 'operation';
    const fieldName: string = info?.fieldName ?? handler;

    return {
      transport: 'GraphQL',
      controller,
      handler,
      label: `GraphQL ${operation} ${fieldName}`,
      signature,
    };
  }

  const request = context.switchToHttp().getRequest<{ method?: string; originalUrl?: string }>();
  const method: string = request?.method ?? 'GET';
  const url: string = request?.originalUrl ?? '/';

  return {
    transport: 'REST',
    controller,
    handler,
    label: `${method} ${url}`,
    signature,
  };
}
