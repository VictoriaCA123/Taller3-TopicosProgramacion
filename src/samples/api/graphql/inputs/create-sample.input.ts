/**
 * @file Input de creacion de muestras para la API GraphQL.
 * @module samples/api/graphql/inputs/create-sample.input
 */

import { Field, GraphQLISODateTime, InputType } from '@nestjs/graphql';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsDate,
  IsEnum,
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
 * Datos necesarios para registrar una muestra desde GraphQL.
 *
 * Lleva los mismos decoradores de `class-validator` que el DTO de REST: el
 * `ValidationPipe` global se aplica por igual a los dos transportes.
 */
@InputType({ description: 'Datos necesarios para registrar una muestra.' })
export class CreateSampleInput {
  /** Titulo corto de la muestra. */
  @Field(() => String, { description: 'Titulo corto de la muestra.' })
  @IsString({ message: 'El titulo debe ser texto' })
  @IsNotEmpty({ message: 'El titulo es obligatorio' })
  @MaxLength(120, { message: 'El titulo no puede superar los 120 caracteres' })
  title: string;

  /** Descripcion detallada del hallazgo. */
  @Field(() => String, { description: 'Descripcion detallada del hallazgo.' })
  @IsString({ message: 'La descripcion debe ser texto' })
  @MinLength(10, { message: 'La descripcion debe tener al menos 10 caracteres' })
  @MaxLength(2000, { message: 'La descripcion no puede superar los 2000 caracteres' })
  description: string;

  /** Estado inicial. Si se omite, la muestra entra en cuarentena. */
  @Field(() => SampleStatus, {
    nullable: true,
    description: 'Estado inicial. Si se omite, la muestra entra en cuarentena.',
  })
  @IsOptional()
  @IsEnum(SampleStatus, { message: 'El estado indicado no es valido' })
  status?: SampleStatus;

  /** Propiedades detectadas en laboratorio. */
  @Field(() => [SampleProperty], { description: 'Propiedades detectadas en laboratorio.' })
  @ArrayNotEmpty({ message: 'Debe indicar al menos una propiedad detectada' })
  @ArrayUnique({ message: 'Las propiedades no pueden repetirse' })
  @IsEnum(SampleProperty, { each: true, message: 'Alguna propiedad indicada no es valida' })
  properties: SampleProperty[];

  /** Fecha de recoleccion en campo. */
  @Field(() => GraphQLISODateTime, { description: 'Fecha de recoleccion en campo.' })
  @IsDate({ message: 'La fecha de recoleccion debe estar en formato ISO 8601' })
  collectedAt: Date;

  /** Sector o bioma donde fue recolectada. */
  @Field(() => ExplorationSector, { description: 'Sector o bioma donde fue recolectada.' })
  @IsEnum(ExplorationSector, { message: 'El sector indicado no es valido' })
  sector: ExplorationSector;
}
