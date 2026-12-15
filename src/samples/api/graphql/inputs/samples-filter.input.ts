/**
 * @file Input de filtros de busqueda para la API GraphQL.
 * @module samples/api/graphql/inputs/samples-filter.input
 */

import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  ExplorationSector,
  SampleProperty,
  SampleStatus,
} from '../../../domain/sample.enums';

/**
 * Criterios opcionales para filtrar el catalogo.
 */
@InputType({ description: 'Criterios opcionales para filtrar el catalogo.' })
export class SamplesFilterInput {
  /** Filtra por estado exacto. */
  @Field(() => SampleStatus, { nullable: true, description: 'Filtra por estado exacto.' })
  @IsOptional()
  @IsEnum(SampleStatus, { message: 'El estado indicado no es valido' })
  status?: SampleStatus;

  /** Filtra por sector de exploracion. */
  @Field(() => ExplorationSector, {
    nullable: true,
    description: 'Filtra por sector de exploracion.',
  })
  @IsOptional()
  @IsEnum(ExplorationSector, { message: 'El sector indicado no es valido' })
  sector?: ExplorationSector;

  /** Exige que la muestra tenga la propiedad indicada. */
  @Field(() => SampleProperty, {
    nullable: true,
    description: 'Exige que la muestra tenga la propiedad indicada.',
  })
  @IsOptional()
  @IsEnum(SampleProperty, { message: 'La propiedad indicada no es valida' })
  property?: SampleProperty;

  /** Busca el texto en el titulo o en la descripcion. */
  @Field(() => String, {
    nullable: true,
    description: 'Busca el texto en el titulo o en la descripcion.',
  })
  @IsOptional()
  @IsString({ message: 'El texto de busqueda debe ser texto' })
  @MaxLength(120, { message: 'El texto de busqueda no puede superar los 120 caracteres' })
  search?: string;
}
