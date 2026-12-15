/**
 * @file Entidad de dominio que representa una muestra del catalogo.
 * @module samples/domain/sample.entity
 */

import { randomUUID } from 'node:crypto';
import { ExplorationSector, SampleProperty, SampleStatus } from './sample.enums';

/**
 * Reporte producido por el espectrometro al analizar una muestra.
 */
export interface ScanReport {
  /** Integridad estructural detectada, de 0 a 100. */
  readonly integrity: number;
  /** Momento en que se realizo el analisis. */
  readonly performedAt: Date;
}

/**
 * Datos necesarios para construir una muestra.
 */
export interface SampleProperties {
  /** Identificador unico. Se genera cuando no se indica. */
  readonly id?: string;
  /** Titulo corto de la muestra. */
  readonly title: string;
  /** Descripcion detallada del hallazgo. */
  readonly description: string;
  /** Estado actual dentro del catalogo. */
  readonly status: SampleStatus;
  /** Propiedades detectadas en laboratorio. */
  readonly properties: readonly SampleProperty[];
  /** Fecha de recoleccion en campo. */
  readonly collectedAt: Date;
  /** Sector o bioma donde fue recolectada. */
  readonly sector: ExplorationSector;
  /** Ultimo analisis del espectrometro, si existe. */
  readonly scan?: ScanReport | null;
  /** Momento de alta en el catalogo. */
  readonly createdAt?: Date;
  /** Momento de la ultima modificacion. */
  readonly updatedAt?: Date;
}

/**
 * Muestra geologica o anomalia biologica registrada en el catalogo.
 */
export class Sample {
  /** Identificador unico de la muestra. */
  readonly id: string;

  /** Titulo corto de la muestra. */
  title: string;

  /** Descripcion detallada del hallazgo. */
  description: string;

  /** Estado actual dentro del catalogo. */
  status: SampleStatus;

  /** Propiedades detectadas en laboratorio. */
  properties: SampleProperty[];

  /** Fecha de recoleccion en campo. */
  collectedAt: Date;

  /** Sector o bioma donde fue recolectada. */
  sector: ExplorationSector;

  /** Ultimo analisis del espectrometro. */
  scan: ScanReport | null;

  /** Momento de alta en el catalogo. */
  readonly createdAt: Date;

  /** Momento de la ultima modificacion. */
  updatedAt: Date;

  /**
   * Construye una muestra.
   *
   * @param properties - Datos de la muestra.
   */
  constructor(properties: SampleProperties) {
    const now = new Date();

    this.id = properties.id ?? randomUUID();
    this.title = properties.title;
    this.description = properties.description;
    this.status = properties.status;
    this.properties = [...properties.properties];
    this.collectedAt = properties.collectedAt;
    this.sector = properties.sector;
    this.scan = properties.scan ?? null;
    this.createdAt = properties.createdAt ?? now;
    this.updatedAt = properties.updatedAt ?? now;
  }

  /**
   * Crea una copia independiente de la muestra.
   *
   * El repositorio en memoria la usa para que quien consulta el catalogo no
   * pueda mutar el estado almacenado por accidente.
   *
   * @returns Una nueva instancia con los mismos datos.
   */
  clone(): Sample {
    return new Sample({
      id: this.id,
      title: this.title,
      description: this.description,
      status: this.status,
      properties: [...this.properties],
      collectedAt: new Date(this.collectedAt),
      sector: this.sector,
      scan:
        this.scan === null
          ? null
          : { ...this.scan, performedAt: new Date(this.scan.performedAt) },
      createdAt: new Date(this.createdAt),
      updatedAt: new Date(this.updatedAt),
    });
  }

  /**
   * Marca la muestra como modificada en este instante.
   */
  touch(): void {
    this.updatedAt = new Date();
  }
}
