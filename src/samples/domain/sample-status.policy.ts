/**
 * @file Reglas de transicion entre estados de una muestra.
 *
 * Se aislan del servicio para que la regla de negocio sea legible y verificable
 * por si misma, sin mezclarse con la orquestacion ni con el acceso a datos.
 *
 * @module samples/domain/sample-status.policy
 */

import { SampleStatus } from './sample.enums';

/**
 * Transiciones permitidas desde cada estado.
 *
 * El flujo nominal es
 * `QUARANTINED -> SCANNING -> CATALOGED -> DECOMMISSIONED`.
 * Una muestra dada de baja es un estado terminal.
 */
const ALLOWED_TRANSITIONS: Readonly<Record<SampleStatus, readonly SampleStatus[]>> = Object.freeze({
  [SampleStatus.QUARANTINED]: [SampleStatus.SCANNING, SampleStatus.DECOMMISSIONED],
  [SampleStatus.SCANNING]: [
    SampleStatus.CATALOGED,
    SampleStatus.QUARANTINED,
    SampleStatus.DECOMMISSIONED,
  ],
  [SampleStatus.CATALOGED]: [SampleStatus.SCANNING, SampleStatus.DECOMMISSIONED],
  [SampleStatus.DECOMMISSIONED]: [],
});

/**
 * Indica si una transicion de estado es valida.
 *
 * Permanecer en el mismo estado siempre se considera valido, para que una
 * edicion que no toca el estado no sea rechazada.
 *
 * @param from - Estado actual de la muestra.
 * @param to - Estado solicitado.
 * @returns `true` cuando la transicion esta permitida.
 */
export function isTransitionAllowed(from: SampleStatus, to: SampleStatus): boolean {
  return from === to || ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * Devuelve los estados a los que puede moverse una muestra.
 *
 * @param from - Estado actual de la muestra.
 * @returns Los estados alcanzables desde `from`.
 */
export function allowedTransitionsFrom(from: SampleStatus): readonly SampleStatus[] {
  return ALLOWED_TRANSITIONS[from];
}
