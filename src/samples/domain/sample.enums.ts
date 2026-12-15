/**
 * @file Enumeraciones del dominio de muestras.
 * @module samples/domain/sample.enums
 */

/**
 * Estado del ciclo de vida de una muestra dentro del catalogo.
 */
export enum SampleStatus {
  /** Recien recolectada, aislada a la espera de analisis. */
  QUARANTINED = 'QUARANTINED',
  /** Bajo analisis del espectrometro. */
  SCANNING = 'SCANNING',
  /** Analizada y registrada de forma definitiva. */
  CATALOGED = 'CATALOGED',
  /** Retirada del catalogo activo. */
  DECOMMISSIONED = 'DECOMMISSIONED',
}

/**
 * Propiedades que el laboratorio puede detectar en una muestra.
 */
export enum SampleProperty {
  /** Emite radiacion por encima del nivel base del sector. */
  RADIOACTIVE = 'RADIOACTIVE',
  /** Presenta estructuras de origen biologico. */
  ORGANIC = 'ORGANIC',
  /** Posee estructura cristalina. */
  CRYSTALLINE = 'CRYSTALLINE',
  /** Se sublima o reacciona al cambiar de presion. */
  VOLATILE = 'VOLATILE',
}

/**
 * Sector o bioma de exploracion donde se recolecto la muestra.
 */
export enum ExplorationSector {
  /** Crater Norte. */
  CRATER_NORTE = 'CRATER_NORTE',
  /** Subsuelo Alpha. */
  SUBSUELO_ALPHA = 'SUBSUELO_ALPHA',
  /** Zona Abisal. */
  ZONA_ABISAL = 'ZONA_ABISAL',
}

/**
 * Nombres legibles de cada estado, usados por la interfaz web.
 */
export const SAMPLE_STATUS_LABELS: Readonly<Record<SampleStatus, string>> = Object.freeze({
  [SampleStatus.QUARANTINED]: 'En cuarentena',
  [SampleStatus.SCANNING]: 'En analisis',
  [SampleStatus.CATALOGED]: 'Catalogada',
  [SampleStatus.DECOMMISSIONED]: 'Dada de baja',
});

/**
 * Nombres legibles de cada propiedad, usados por la interfaz web.
 */
export const SAMPLE_PROPERTY_LABELS: Readonly<Record<SampleProperty, string>> = Object.freeze({
  [SampleProperty.RADIOACTIVE]: 'Radiactiva',
  [SampleProperty.ORGANIC]: 'Organica',
  [SampleProperty.CRYSTALLINE]: 'Cristalina',
  [SampleProperty.VOLATILE]: 'Volatil',
});

/**
 * Nombres legibles de cada sector, usados por la interfaz web.
 */
export const EXPLORATION_SECTOR_LABELS: Readonly<Record<ExplorationSector, string>> = Object.freeze(
  {
    [ExplorationSector.CRATER_NORTE]: 'Crater Norte',
    [ExplorationSector.SUBSUELO_ALPHA]: 'Subsuelo Alpha',
    [ExplorationSector.ZONA_ABISAL]: 'Zona Abisal',
  },
);
