/**
 * @file Puerto de persistencia del catalogo de muestras.
 * @module samples/domain/sample.repository
 */

import type { Sample } from './sample.entity';
import type { ExplorationSector, SampleProperty, SampleStatus } from './sample.enums';

/**
 * Token de inyeccion del repositorio.
 *
 * Permite que el servicio dependa de la abstraccion y no de la implementacion:
 * cambiar el almacenamiento en memoria por una base de datos real solo exige
 * registrar otra clase contra este token.
 */
export const SAMPLE_REPOSITORY = Symbol('SAMPLE_REPOSITORY');

/**
 * Criterios de busqueda sobre el catalogo.
 */
export interface SampleFilter {
  /** Filtra por estado exacto. */
  readonly status?: SampleStatus;
  /** Filtra por sector de exploracion. */
  readonly sector?: ExplorationSector;
  /** Exige que la muestra tenga la propiedad indicada. */
  readonly property?: SampleProperty;
  /** Busca el texto en el titulo o en la descripcion. */
  readonly search?: string;
}

/**
 * Operaciones de persistencia disponibles sobre las muestras.
 */
export interface SampleRepository {
  /**
   * Lista las muestras que cumplen un criterio.
   *
   * @param filter - Criterios de busqueda.
   * @returns Las muestras encontradas.
   */
  findAll(filter: SampleFilter): Promise<Sample[]>;

  /**
   * Busca una muestra por su identificador.
   *
   * @param id - Identificador de la muestra.
   * @returns La muestra, o `null` si no existe.
   */
  findById(id: string): Promise<Sample | null>;

  /**
   * Inserta o actualiza una muestra.
   *
   * @param sample - Muestra a persistir.
   * @returns La muestra almacenada.
   */
  save(sample: Sample): Promise<Sample>;

  /**
   * Elimina una muestra del catalogo.
   *
   * @param id - Identificador de la muestra.
   * @returns `true` si la muestra existia y fue eliminada.
   */
  delete(id: string): Promise<boolean>;
}
