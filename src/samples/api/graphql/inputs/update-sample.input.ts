/**
 * @file Input de edicion de muestras para la API GraphQL.
 * @module samples/api/graphql/inputs/update-sample.input
 */

import { InputType, PartialType } from '@nestjs/graphql';
import { CreateSampleInput } from './create-sample.input';

/**
 * Datos modificables de una muestra existente.
 *
 * `PartialType` reutiliza la definicion de {@link CreateSampleInput} y marca
 * todos sus campos como opcionales, conservando las reglas de validacion.
 */
@InputType({ description: 'Campos modificables de una muestra existente.' })
export class UpdateSampleInput extends PartialType(CreateSampleInput) {}
