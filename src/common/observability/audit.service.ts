/**
 * @file Bitacora de auditoria en memoria.
 * @module common/observability/audit.service
 */

import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';

/**
 * Entrada de la bitacora de auditoria.
 */
export interface AuditEntry {
  /** Identificador unico de la entrada. */
  readonly id: string;
  /** Verbo de la operacion ejecutada. */
  readonly action: string;
  /** Recurso afectado. */
  readonly resource: string;
  /** Identificador del recurso afectado, si se pudo determinar. */
  readonly resourceId: string | null;
  /** Operador responsable de la operacion. */
  readonly operator: string;
  /** Transporte por el que se ejecuto la operacion. */
  readonly transport: string;
  /** Identificador de correlacion de la peticion. */
  readonly correlationId: string;
  /** Momento de la operacion en formato ISO 8601. */
  readonly occurredAt: string;
}

/** Cantidad maxima de entradas que se conservan en memoria. */
const MAX_ENTRIES = 200;

/**
 * Almacena las operaciones auditables ejecutadas contra el catalogo.
 *
 * La escribe exclusivamente el aspecto de auditoria; ningun servicio de dominio
 * la conoce.
 */
@Injectable()
export class AuditService {
  /** Entradas acumuladas, de la mas reciente a la mas antigua. */
  private readonly entries: AuditEntry[] = [];

  /**
   * Registra una operacion auditable.
   *
   * @param entry - Datos de la operacion, sin identificador ni marca de tiempo.
   * @returns La entrada almacenada.
   */
  record(entry: Omit<AuditEntry, 'id' | 'occurredAt'>): AuditEntry {
    const stored: AuditEntry = {
      ...entry,
      id: randomUUID(),
      occurredAt: new Date().toISOString(),
    };

    this.entries.unshift(stored);
    if (this.entries.length > MAX_ENTRIES) {
      this.entries.length = MAX_ENTRIES;
    }

    return stored;
  }

  /**
   * Devuelve las entradas mas recientes de la bitacora.
   *
   * @param limit - Cantidad maxima de entradas a devolver.
   * @returns Las entradas solicitadas.
   */
  list(limit = 50): AuditEntry[] {
    return this.entries.slice(0, Math.max(limit, 1));
  }
}
