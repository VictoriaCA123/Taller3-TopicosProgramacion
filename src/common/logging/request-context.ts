/**
 * @file Contexto de peticion propagado de forma implicita con `AsyncLocalStorage`.
 *
 * Permite que cualquier capa del servidor (servicios, repositorios, aspectos)
 * acceda al identificador de correlacion de la peticion en curso sin tener que
 * recibirlo como parametro. Esta es la pieza que hace que el aspecto de logging
 * sea realmente transversal: no contamina las firmas del codigo de negocio.
 *
 * @module common/logging/request-context
 */

import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Transporte por el que ingreso la peticion que se esta atendiendo.
 */
export type TransportKind = 'REST' | 'GraphQL' | 'SYSTEM';

/**
 * Datos asociados a una peticion en curso.
 */
export interface RequestContextStore {
  /** Identificador unico de la peticion, usado para correlacionar logs. */
  readonly correlationId: string;
  /** Transporte por el que llego la peticion. */
  readonly transport: TransportKind;
  /** Marca de tiempo de alta resolucion en la que inicio la peticion. */
  readonly startedAt: number;
  /** Metodo HTTP, cuando aplica. */
  readonly method?: string;
  /** Ruta solicitada, cuando aplica. */
  readonly path?: string;
  /** Operador que ejecuta la accion, tomado del encabezado `x-operator`. */
  readonly operator: string;
}

/**
 * Almacen asincronico que mantiene el contexto durante todo el ciclo de vida de
 * la peticion, incluyendo las continuaciones de promesas.
 */
const storage = new AsyncLocalStorage<RequestContextStore>();

/**
 * Ejecuta una funcion dentro de un contexto de peticion.
 *
 * @typeParam T - Tipo retornado por la funcion ejecutada.
 * @param store - Contexto que estara disponible durante la ejecucion.
 * @param callback - Funcion a ejecutar dentro del contexto.
 * @returns El valor retornado por `callback`.
 */
export function runWithRequestContext<T>(store: RequestContextStore, callback: () => T): T {
  return storage.run(store, callback);
}

/**
 * Obtiene el contexto de la peticion en curso.
 *
 * @returns El contexto activo, o `undefined` si el codigo no se ejecuta dentro
 * de una peticion (por ejemplo, durante el arranque del servidor).
 */
export function getRequestContext(): RequestContextStore | undefined {
  return storage.getStore();
}

/**
 * Obtiene el identificador de correlacion de la peticion en curso.
 *
 * @returns El identificador activo, o `'system'` fuera de una peticion.
 */
export function getCorrelationId(): string {
  return storage.getStore()?.correlationId ?? 'system';
}

/**
 * Obtiene el operador responsable de la peticion en curso.
 *
 * @returns El operador activo, o `'sistema'` fuera de una peticion.
 */
export function getOperator(): string {
  return storage.getStore()?.operator ?? 'sistema';
}
