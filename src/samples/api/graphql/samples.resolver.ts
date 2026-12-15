/**
 * @file Resolver GraphQL del catalogo de muestras.
 * @module samples/api/graphql/samples.resolver
 */

import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Audit } from '../../../common/decorators/audit.decorator';
import { SamplesService } from '../../application/samples.service';
import type { Sample } from '../../domain/sample.entity';
import { SampleStatus } from '../../domain/sample.enums';
import { allowedTransitionsFrom } from '../../domain/sample-status.policy';
import { CreateSampleInput } from './inputs/create-sample.input';
import { SamplesFilterInput } from './inputs/samples-filter.input';
import { UpdateSampleInput } from './inputs/update-sample.input';
import { SampleModel } from './sample.model';

/**
 * Expone el catalogo de muestras sobre GraphQL.
 *
 * Igual que el controlador REST, delega toda la logica en
 * {@link SamplesService}. Las dos APIs comparten reglas de negocio, validacion
 * y aspectos; solo cambia el transporte.
 */
@Resolver(() => SampleModel)
export class SamplesResolver {
  /**
   * @param samplesService - Servicio de aplicacion del catalogo.
   */
  constructor(private readonly samplesService: SamplesService) {}

  /**
   * Lista las muestras del catalogo.
   *
   * @param filter - Criterios opcionales de busqueda.
   * @returns Las muestras encontradas.
   */
  @Query(() => [SampleModel], {
    name: 'samples',
    description: 'Lista las muestras del catalogo, con filtros opcionales.',
  })
  findAll(
    @Args('filter', { type: () => SamplesFilterInput, nullable: true })
    filter?: SamplesFilterInput,
  ): Promise<Sample[]> {
    return this.samplesService.findAll(filter ?? {});
  }

  /**
   * Obtiene una muestra por su identificador.
   *
   * @param id - Identificador de la muestra.
   * @returns La muestra solicitada.
   */
  @Query(() => SampleModel, {
    name: 'sample',
    description: 'Obtiene una muestra por su identificador.',
  })
  findOne(@Args('id', { type: () => ID }) id: string): Promise<Sample> {
    return this.samplesService.findById(id);
  }

  /**
   * Devuelve los estados a los que puede moverse una muestra.
   *
   * @param status - Estado de partida.
   * @returns Los estados alcanzables.
   */
  @Query(() => [SampleStatus], {
    name: 'allowedTransitions',
    description: 'Estados a los que puede moverse una muestra desde el estado indicado.',
  })
  findAllowedTransitions(
    @Args('status', { type: () => SampleStatus }) status: SampleStatus,
  ): SampleStatus[] {
    return [...allowedTransitionsFrom(status)];
  }

  /**
   * Registra una nueva muestra.
   *
   * @param input - Datos de la muestra.
   * @returns La muestra creada.
   */
  @Mutation(() => SampleModel, {
    name: 'createSample',
    description: 'Registra una nueva muestra en el catalogo.',
  })
  @Audit({ action: 'CREAR', resource: 'muestra' })
  create(
    @Args('input', { type: () => CreateSampleInput }) input: CreateSampleInput,
  ): Promise<Sample> {
    return this.samplesService.create(input);
  }

  /**
   * Modifica parcialmente una muestra.
   *
   * @param id - Identificador de la muestra.
   * @param input - Campos a modificar.
   * @returns La muestra actualizada.
   */
  @Mutation(() => SampleModel, {
    name: 'updateSample',
    description: 'Modifica los campos indicados de una muestra existente.',
  })
  @Audit({ action: 'EDITAR', resource: 'muestra' })
  update(
    @Args('id', { type: () => ID }) id: string,
    @Args('input', { type: () => UpdateSampleInput }) input: UpdateSampleInput,
  ): Promise<Sample> {
    return this.samplesService.update(id, input);
  }

  /**
   * Mueve una muestra a otro estado del ciclo de vida.
   *
   * @param id - Identificador de la muestra.
   * @param status - Estado solicitado.
   * @returns La muestra con su nuevo estado.
   */
  @Mutation(() => SampleModel, {
    name: 'changeSampleStatus',
    description: 'Mueve una muestra a otro estado, respetando las reglas de transicion.',
  })
  @Audit({ action: 'CAMBIAR_ESTADO', resource: 'muestra' })
  changeStatus(
    @Args('id', { type: () => ID }) id: string,
    @Args('status', { type: () => SampleStatus }) status: SampleStatus,
  ): Promise<Sample> {
    return this.samplesService.changeStatus(id, status);
  }

  /**
   * Elimina una muestra del catalogo.
   *
   * @param id - Identificador de la muestra.
   * @returns `true` cuando la muestra fue eliminada.
   */
  @Mutation(() => Boolean, {
    name: 'deleteSample',
    description: 'Elimina una muestra del catalogo.',
  })
  @Audit({ action: 'ELIMINAR', resource: 'muestra' })
  remove(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.samplesService.remove(id);
  }
}
