/**
 * @file Datos iniciales del catalogo.
 * @module samples/infrastructure/sample.seed
 */

import { Sample } from '../domain/sample.entity';
import { ExplorationSector, SampleProperty, SampleStatus } from '../domain/sample.enums';

/**
 * Construye el conjunto de muestras con el que arranca el servidor.
 *
 * Sirve para que la interfaz web y las dos APIs tengan contenido desde el
 * primer arranque, sin necesidad de sembrar datos a mano.
 *
 * @returns Las muestras iniciales del catalogo.
 */
export function buildSeedSamples(): Sample[] {
  return [
    new Sample({
      title: 'Nodulo ferroso KN-114',
      description:
        'Fragmento metalico con vetas de oxido recuperado en el borde del crater. ' +
        'Presenta emision gamma sostenida por encima del nivel base del sector.',
      status: SampleStatus.CATALOGED,
      properties: [SampleProperty.RADIOACTIVE, SampleProperty.CRYSTALLINE],
      collectedAt: new Date('2026-11-02T09:15:00.000Z'),
      sector: ExplorationSector.CRATER_NORTE,
    }),
    new Sample({
      title: 'Filamento bioluminiscente SA-07',
      description:
        'Estructura filamentosa que emite luz verde al contacto con el aire presurizado. ' +
        'Se sospecha metabolismo quimiotrofo.',
      status: SampleStatus.SCANNING,
      properties: [SampleProperty.ORGANIC, SampleProperty.VOLATILE],
      collectedAt: new Date('2026-11-18T14:40:00.000Z'),
      sector: ExplorationSector.SUBSUELO_ALPHA,
    }),
    new Sample({
      title: 'Geoda de cuarzo azul ZA-23',
      description:
        'Geoda cerrada de doce centimetros con cristales azules de crecimiento radial. ' +
        'Interior aun sin abrir por riesgo de descompresion.',
      status: SampleStatus.QUARANTINED,
      properties: [SampleProperty.CRYSTALLINE],
      collectedAt: new Date('2026-11-27T06:05:00.000Z'),
      sector: ExplorationSector.ZONA_ABISAL,
    }),
    new Sample({
      title: 'Anomalia gelatinosa ZA-31',
      description:
        'Masa semitransparente que cambia de volumen segun la temperatura ambiente. ' +
        'Produjo lecturas erraticas en dos espectrometros distintos.',
      status: SampleStatus.QUARANTINED,
      properties: [SampleProperty.ORGANIC, SampleProperty.VOLATILE, SampleProperty.RADIOACTIVE],
      collectedAt: new Date('2026-12-01T22:10:00.000Z'),
      sector: ExplorationSector.ZONA_ABISAL,
    }),
    new Sample({
      title: 'Capa sedimentaria SA-12',
      description:
        'Testigo de perforacion de treinta centimetros con bandas alternadas de sulfatos. ' +
        'Util para datar la actividad hidrotermal del subsuelo.',
      status: SampleStatus.CATALOGED,
      properties: [SampleProperty.CRYSTALLINE, SampleProperty.ORGANIC],
      collectedAt: new Date('2026-10-21T11:00:00.000Z'),
      sector: ExplorationSector.SUBSUELO_ALPHA,
    }),
    new Sample({
      title: 'Polvo volatil KN-88',
      description:
        'Polvo fino que se sublima por debajo de los cinco grados centigrados. ' +
        'La contencion original fallo y la muestra fue retirada del catalogo activo.',
      status: SampleStatus.DECOMMISSIONED,
      properties: [SampleProperty.VOLATILE],
      collectedAt: new Date('2026-09-30T18:25:00.000Z'),
      sector: ExplorationSector.CRATER_NORTE,
    }),
  ];
}
