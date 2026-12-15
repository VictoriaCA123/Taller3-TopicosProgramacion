/**
 * @file Contratos de entrada del servicio de muestras.
 *
 * El servicio no depende de los DTO de REST ni de los input de GraphQL: ambos
 * encajan estructuralmente en estos comandos. Asi una sola implementacion de
 * negocio sirve a las dos APIs.
 *
 * @module samples/application/sample.commands
 */

import type { ExplorationSector, SampleProperty, SampleStatus } from '../domain/sample.enums';

/**
 * Datos necesarios para registrar una muestra.
 */
export interface CreateSampleCommand {
  /** Titulo corto de la muestra. */
  readonly title: string;
  /** Descripcion detallada del hallazgo. */
  readonly description: string;
  /** Estado inicial. Si se omite, la muestra entra en cuarentena. */
  readonly status?: SampleStatus;
  /** Propiedades detectadas en laboratorio. */
  readonly properties: readonly SampleProperty[];
  /** Fecha de recoleccion, en formato ISO 8601 o como `Date`. */
  readonly collectedAt: string | Date;
  /** Sector o bioma donde fue recolectada. */
  readonly sector: ExplorationSector;
}

/**
 * Datos modificables de una muestra existente. Todos son opcionales.
 */
export interface UpdateSampleCommand {
  /** Nuevo titulo. */
  readonly title?: string;
  /** Nueva descripcion. */
  readonly description?: string;
  /** Nuevo estado. Debe respetar las reglas de transicion. */
  readonly status?: SampleStatus;
  /** Nuevas propiedades detectadas. */
  readonly properties?: readonly SampleProperty[];
  /** Nueva fecha de recoleccion. */
  readonly collectedAt?: string | Date;
  /** Nuevo sector de exploracion. */
  readonly sector?: ExplorationSector;
}
