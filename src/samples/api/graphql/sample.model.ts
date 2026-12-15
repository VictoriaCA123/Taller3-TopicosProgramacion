/**
 * @file Tipos del esquema GraphQL del catalogo de muestras.
 * @module samples/api/graphql/sample.model
 */

import { Field, Float, GraphQLISODateTime, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import {
  ExplorationSector,
  SampleProperty,
  SampleStatus,
} from '../../domain/sample.enums';

registerEnumType(SampleStatus, {
  name: 'SampleStatus',
  description: 'Estado del ciclo de vida de una muestra dentro del catalogo.',
});

registerEnumType(SampleProperty, {
  name: 'SampleProperty',
  description: 'Propiedad detectada en laboratorio.',
});

registerEnumType(ExplorationSector, {
  name: 'ExplorationSector',
  description: 'Sector o bioma de exploracion del planeta.',
});

/**
 * Reporte del espectrometro expuesto por GraphQL.
 */
@ObjectType('ScanReport', { description: 'Resultado del analisis del espectrometro.' })
export class ScanReportModel {
  /** Integridad estructural detectada, de 0 a 100. */
  @Field(() => Float, { description: 'Integridad estructural detectada, de 0 a 100.' })
  integrity: number;

  /** Momento del analisis. */
  @Field(() => GraphQLISODateTime, { description: 'Momento en que se realizo el analisis.' })
  performedAt: Date;
}

/**
 * Muestra del catalogo expuesta por GraphQL.
 *
 * Es el tipo de salida del esquema. Se mantiene separado de la entidad de
 * dominio para que el contrato publico pueda evolucionar sin arrastrar
 * decisiones internas del dominio.
 */
@ObjectType('Sample', {
  description: 'Muestra geologica o anomalia biologica registrada en el catalogo.',
})
export class SampleModel {
  /** Identificador unico de la muestra. */
  @Field(() => ID, { description: 'Identificador unico de la muestra.' })
  id: string;

  /** Titulo corto de la muestra. */
  @Field(() => String, { description: 'Titulo corto de la muestra.' })
  title: string;

  /** Descripcion detallada del hallazgo. */
  @Field(() => String, { description: 'Descripcion detallada del hallazgo.' })
  description: string;

  /** Estado actual dentro del catalogo. */
  @Field(() => SampleStatus, { description: 'Estado actual dentro del catalogo.' })
  status: SampleStatus;

  /** Propiedades detectadas en laboratorio. */
  @Field(() => [SampleProperty], { description: 'Propiedades detectadas en laboratorio.' })
  properties: SampleProperty[];

  /** Fecha de recoleccion en campo. */
  @Field(() => GraphQLISODateTime, { description: 'Fecha de recoleccion en campo.' })
  collectedAt: Date;

  /** Sector o bioma donde fue recolectada. */
  @Field(() => ExplorationSector, { description: 'Sector o bioma donde fue recolectada.' })
  sector: ExplorationSector;

  /** Ultimo analisis del espectrometro. */
  @Field(() => ScanReportModel, {
    nullable: true,
    description: 'Ultimo analisis del espectrometro, si la muestra ya fue escaneada.',
  })
  scan: ScanReportModel | null;

  /** Momento de alta en el catalogo. */
  @Field(() => GraphQLISODateTime, { description: 'Momento de alta en el catalogo.' })
  createdAt: Date;

  /** Momento de la ultima modificacion. */
  @Field(() => GraphQLISODateTime, { description: 'Momento de la ultima modificacion.' })
  updatedAt: Date;
}
