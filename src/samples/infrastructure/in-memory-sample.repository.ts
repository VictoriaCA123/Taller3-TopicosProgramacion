/**
 * @file Implementacion del repositorio de muestras en memoria.
 * @module samples/infrastructure/in-memory-sample.repository
 */

import { Injectable, type OnModuleInit } from '@nestjs/common';
import { LogExecution, Measure } from '../../common/aspects';
import { AppLoggerService } from '../../common/logging/app-logger.service';
import { Sample } from '../domain/sample.entity';
import type { SampleFilter, SampleRepository } from '../domain/sample.repository';
import { buildSeedSamples } from './sample.seed';

/**
 * Repositorio de muestras respaldado por un `Map` en memoria.
 *
 * Mantiene el taller ejecutable sin instalar ni configurar una base de datos.
 * Al implementar {@link SampleRepository}, sustituirlo por una implementacion
 * sobre PostgreSQL o MongoDB no obliga a tocar el servicio ni las APIs.
 *
 * @remarks
 * Los datos se pierden al reiniciar el proceso.
 */
@Injectable()
export class InMemorySampleRepository implements SampleRepository, OnModuleInit {
  /** Muestras almacenadas, indexadas por identificador. */
  private readonly samples = new Map<string, Sample>();

  /**
   * @param logger - Logger estructurado de la aplicacion.
   */
  constructor(private readonly logger: AppLoggerService) {}

  /**
   * Carga las muestras iniciales al levantar el modulo.
   */
  onModuleInit(): void {
    for (const sample of buildSeedSamples()) {
      this.samples.set(sample.id, sample);
    }

    this.logger.log(
      `Catalogo inicializado con ${this.samples.size} muestras`,
      InMemorySampleRepository.name,
    );
  }

  /**
   * Lista las muestras que cumplen un criterio.
   *
   * @param filter - Criterios de busqueda.
   * @returns Las muestras encontradas, de la mas reciente a la mas antigua.
   */
  @LogExecution({ includeArgs: true })
  @Measure({ warnAboveMs: 50 })
  async findAll(filter: SampleFilter): Promise<Sample[]> {
    const normalizedSearch: string | undefined = filter.search?.trim().toLowerCase();

    return Array.from(this.samples.values())
      .filter((sample) => filter.status === undefined || sample.status === filter.status)
      .filter((sample) => filter.sector === undefined || sample.sector === filter.sector)
      .filter(
        (sample) => filter.property === undefined || sample.properties.includes(filter.property),
      )
      .filter((sample) => this.matchesSearch(sample, normalizedSearch))
      .sort((a, b) => b.collectedAt.getTime() - a.collectedAt.getTime())
      .map((sample) => sample.clone());
  }

  /**
   * Busca una muestra por su identificador.
   *
   * @param id - Identificador de la muestra.
   * @returns La muestra, o `null` si no existe.
   */
  @LogExecution({ includeArgs: true })
  async findById(id: string): Promise<Sample | null> {
    return this.samples.get(id)?.clone() ?? null;
  }

  /**
   * Inserta o actualiza una muestra.
   *
   * @param sample - Muestra a persistir.
   * @returns La muestra almacenada.
   */
  @LogExecution()
  async save(sample: Sample): Promise<Sample> {
    this.samples.set(sample.id, sample.clone());
    return sample.clone();
  }

  /**
   * Elimina una muestra del catalogo.
   *
   * @param id - Identificador de la muestra.
   * @returns `true` si la muestra existia y fue eliminada.
   */
  @LogExecution({ includeArgs: true })
  async delete(id: string): Promise<boolean> {
    return this.samples.delete(id);
  }

  /**
   * Evalua si una muestra coincide con la busqueda textual.
   *
   * @param sample - Muestra evaluada.
   * @param search - Texto buscado, ya normalizado a minusculas.
   * @returns `true` cuando no hay busqueda o cuando la muestra coincide.
   */
  private matchesSearch(sample: Sample, search?: string): boolean {
    if (search === undefined || search === '') {
      return true;
    }

    return (
      sample.title.toLowerCase().includes(search) ||
      sample.description.toLowerCase().includes(search)
    );
  }
}
