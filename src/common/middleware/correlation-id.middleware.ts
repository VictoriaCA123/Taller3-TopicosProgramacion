/**
 * @file Middleware que abre el contexto de la peticion.
 *
 * En terminos de AOP este middleware es un **advice de tipo "before"** aplicado
 * a un pointcut amplisimo: toda peticion HTTP que entra al servidor, sin
 * importar si viaja hacia la API REST o hacia la API GraphQL.
 *
 * @module common/middleware/correlation-id.middleware
 */

import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  runWithRequestContext,
  type RequestContextStore,
  type TransportKind,
} from '../logging/request-context';

/** Encabezado por el que un cliente puede imponer su propio identificador. */
export const CORRELATION_ID_HEADER = 'x-correlation-id';

/** Encabezado opcional con el nombre del operador que ejecuta la accion. */
export const OPERATOR_HEADER = 'x-operator';

/**
 * Deduce el transporte a partir de la ruta solicitada.
 *
 * @param path - Ruta de la peticion.
 * @returns `GraphQL` para la ruta del endpoint GraphQL, `REST` en otro caso.
 */
function resolveTransport(path: string): TransportKind {
  return path.startsWith('/graphql') ? 'GraphQL' : 'REST';
}

/**
 * Lee un encabezado de texto, tolerando arreglos y valores vacios.
 *
 * @param value - Valor crudo del encabezado.
 * @returns El texto limpio, o `undefined` si no hay valor util.
 */
function readHeader(value: string | string[] | undefined): string | undefined {
  const raw: string | undefined = Array.isArray(value) ? value[0] : value;
  return raw !== undefined && raw.trim() !== '' ? raw.trim() : undefined;
}

/**
 * Asigna un identificador de correlacion a la peticion y ejecuta el resto de la
 * cadena dentro de ese contexto.
 *
 * El identificador se devuelve al cliente en el encabezado `X-Correlation-Id`,
 * de modo que un error reportado desde la interfaz web puede rastrearse en los
 * logs del servidor.
 *
 * @param request - Peticion HTTP entrante.
 * @param response - Respuesta HTTP asociada.
 * @param next - Continuacion de la cadena de middlewares.
 */
export function correlationIdMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const correlationId: string = readHeader(request.headers[CORRELATION_ID_HEADER]) ?? randomUUID();
  const operator: string = readHeader(request.headers[OPERATOR_HEADER]) ?? 'anonimo';

  const store: RequestContextStore = {
    correlationId,
    operator,
    transport: resolveTransport(request.path),
    startedAt: Date.now(),
    method: request.method,
    path: request.originalUrl,
  };

  response.setHeader('X-Correlation-Id', correlationId);
  runWithRequestContext(store, () => next());
}
