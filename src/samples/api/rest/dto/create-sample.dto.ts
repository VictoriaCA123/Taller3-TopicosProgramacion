/**
 * @file DTO de creacion de muestras para la API REST.
 * @module samples/api/rest/dto/create-sample.dto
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
 * Cuerpo esperado al registrar una muestra.
 *
 * La validacion se declara con decoradores y la aplica el `ValidationPipe`
 * global, que es otro aspecto: ningun controlador valida a mano.
 */
export class CreateSampleDto {
  /** Titulo corto de la muestra. */
  @IsString({ message: 'El titulo debe ser texto' })
  @IsNotEmpty({ message: 'El titulo es obligatorio' })
  @MaxLength(120, { message: 'El titulo no puede superar los 120 caracteres' })
  title: string;

  /** Descripcion detallada del hallazgo. */
  @IsString({ message: 'La descripcion debe ser texto' })
  @MinLength(10, { message: 'La descripcion debe tener al menos 10 caracteres' })
  @MaxLength(2000, { message: 'La descripcion no puede superar los 2000 caracteres' })
  description: string;

  /** Estado inicial. Si se omite, la muestra entra en cuarentena. */
  @IsOptional()
  @IsEnum(SampleStatus, {
    message: `El estado debe ser uno de: ${Object.values(SampleStatus).join(', ')}`,
  })
  status?: SampleStatus;

  /** Propiedades detectadas en laboratorio. */
  @ArrayNotEmpty({ message: 'Debe indicar al menos una propiedad detectada' })
  @ArrayUnique({ message: 'Las propiedades no pueden repetirse' })
  @IsEnum(SampleProperty, {
    each: true,
    message: `Cada propiedad debe ser una de: ${Object.values(SampleProperty).join(', ')}`,
  })
  properties: SampleProperty[];

  /** Fecha de recoleccion en formato ISO 8601. */
  @IsISO8601({}, { message: 'La fecha de recoleccion debe estar en formato ISO 8601' })
  collectedAt: string;

  /** Sector o bioma donde fue recolectada. */
  @IsEnum(ExplorationSector, {
    message: `El sector debe ser uno de: ${Object.values(ExplorationSector).join(', ')}`,
  })
  sector: ExplorationSector;
}
