/**
 * @file DTO de los filtros de busqueda de la API REST.
 * @module samples/api/rest/dto/find-samples.query.dto
 */

import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  ExplorationSector,
  SampleProperty,
  SampleStatus,
} from '../../../domain/sample.enums';

/**
 * Parametros de consulta aceptados por `GET /api/samples`.
 */
export class FindSamplesQueryDto {
  /** Filtra por estado exacto. */
  @IsOptional()
  @IsEnum(SampleStatus, {
    message: `El estado debe ser uno de: ${Object.values(SampleStatus).join(', ')}`,
  })
  status?: SampleStatus;

  /** Filtra por sector de exploracion. */
  @IsOptional()
  @IsEnum(ExplorationSector, {
    message: `El sector debe ser uno de: ${Object.values(ExplorationSector).join(', ')}`,
  })
  sector?: ExplorationSector;

  /** Exige que la muestra tenga la propiedad indicada. */
  @IsOptional()
  @IsEnum(SampleProperty, {
    message: `La propiedad debe ser una de: ${Object.values(SampleProperty).join(', ')}`,
  })
  property?: SampleProperty;

  /** Busca el texto en el titulo o en la descripcion. */
  @IsOptional()
  @IsString({ message: 'El texto de busqueda debe ser texto' })
  @MaxLength(120, { message: 'El texto de busqueda no puede superar los 120 caracteres' })
  search?: string;
}
