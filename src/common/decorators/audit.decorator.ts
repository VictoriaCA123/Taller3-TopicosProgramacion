/**
 * @file Decorador que marca los handlers auditables.
 *
 * Funciona como **pointcut declarativo** del aspecto de auditoria: el decorador
 * no ejecuta logica, solo deja metadata que
 * {@link AuditInterceptor} lee en tiempo de ejecucion para decidir si debe
 * registrar la operacion.
 *
 * @module common/decorators/audit.decorator
 */

import { SetMetadata, type CustomDecorator } from '@nestjs/common';

/** Clave con la que se guarda la metadata de auditoria. */
export const AUDIT_METADATA_KEY = 'aop:audit';

/**
 * Configuracion de una operacion auditable.
 */
export interface AuditOptions {
  /** Verbo de la operacion, por ejemplo `CREAR` o `ELIMINAR`. */
  readonly action: string;
  /** Recurso afectado, por ejemplo `muestra`. */
  readonly resource: string;
}

/**
 * Marca un handler como auditable.
 *
 * @param options - Accion y recurso que describen la operacion.
 * @returns El decorador que adjunta la metadata.
 *
 * @example
 * ```ts
 * @Post()
 * @Audit({ action: 'CREAR', resource: 'muestra' })
 * create(@Body() dto: CreateSampleDto): Promise<Sample> {
 *   return this.samplesService.create(dto);
 * }
 * ```
 */
export const Audit = (options: AuditOptions): CustomDecorator<string> =>
  SetMetadata(AUDIT_METADATA_KEY, options);
