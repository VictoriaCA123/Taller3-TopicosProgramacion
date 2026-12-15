/**
 * @file DTO de edicion parcial de muestras para la API REST.
 * @module samples/api/rest/dto/update-sample.dto
 */

import {
  ArrayNotEmpty,
  ArrayUnique,
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  ExplorationSector,
  SampleProperty,
  SampleStatus,
} from '../../../domain/sample.enums';

/**
 * Cuerpo esperado al editar una muestra. Todos los campos son opcionales, de
 * modo que un `PATCH` puede enviar solo lo que cambia.
 */
export class UpdateSampleDto {
  /** Nuevo titulo. */
  @IsOptional()
  @IsString({ message: 'El titulo debe ser texto' })
  @IsNotEmpty({ message: 'El titulo no puede quedar vacio' })
  @MaxLength(120, { message: 'El titulo no puede superar los 120 caracteres' })
  title?: string;

  /** Nueva descripcion. */
  @IsOptional()
  @IsString({ message: 'La descripcion debe ser texto' })
  @MinLength(10, { message: 'La descripcion debe tener al menos 10 caracteres' })
  @MaxLength(2000, { message: 'La descripcion no puede superar los 2000 caracteres' })
  description?: string;

  /** Nuevo estado. Debe respetar las reglas de transicion del dominio. */
  @IsOptional()
  @IsEnum(SampleStatus, {
    message: `El estado debe ser uno de: ${Object.values(SampleStatus).join(', ')}`,
  })
  status?: SampleStatus;

  /** Nuevas propiedades detectadas. */
  @IsOptional()
  @ArrayNotEmpty({ message: 'Debe indicar al menos una propiedad detectada' })
  @ArrayUnique({ message: 'Las propiedades no pueden repetirse' })
  @IsEnum(SampleProperty, {
    each: true,
    message: `Cada propiedad debe ser una de: ${Object.values(SampleProperty).join(', ')}`,
  })
  properties?: SampleProperty[];

  /** Nueva fecha de recoleccion en formato ISO 8601. */
  @IsOptional()
  @IsISO8601({}, { message: 'La fecha de recoleccion debe estar en formato ISO 8601' })
  collectedAt?: string;

  /** Nuevo sector de exploracion. */
  @IsOptional()
  @IsEnum(ExplorationSector, {
    message: `El sector debe ser uno de: ${Object.values(ExplorationSector).join(', ')}`,
  })
  sector?: ExplorationSector;
}
