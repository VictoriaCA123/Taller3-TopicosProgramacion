/**
 * @file DTO del cambio de estado de una muestra.
 * @module samples/api/rest/dto/change-status.dto
 */

import { IsEnum } from 'class-validator';
import { SampleStatus } from '../../../domain/sample.enums';

/**
 * Cuerpo esperado al mover una muestra a otro estado.
 */
export class ChangeStatusDto {
  /** Estado al que se quiere mover la muestra. */
  @IsEnum(SampleStatus, {
    message: `El estado debe ser uno de: ${Object.values(SampleStatus).join(', ')}`,
  })
  status: SampleStatus;
}
