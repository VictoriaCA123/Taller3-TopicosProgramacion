/**
 * @file Controlador REST del catalogo de muestras.
 * @module samples/api/rest/samples.controller
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { Audit } from '../../../common/decorators/audit.decorator';
import { ResponseEnvelopeInterceptor } from '../../../common/interceptors/response-envelope.interceptor';
import { SamplesService } from '../../application/samples.service';
import type { Sample } from '../../domain/sample.entity';
import {
  EXPLORATION_SECTOR_LABELS,
  ExplorationSector,
  SAMPLE_PROPERTY_LABELS,
  SAMPLE_STATUS_LABELS,
  SampleProperty,
  SampleStatus,
} from '../../domain/sample.enums';
import { allowedTransitionsFrom } from '../../domain/sample-status.policy';
import { ChangeStatusDto } from './dto/change-status.dto';
import { CreateSampleDto } from './dto/create-sample.dto';
import { FindSamplesQueryDto } from './dto/find-samples.query.dto';
import { UpdateSampleDto } from './dto/update-sample.dto';

/**
 * Opcion de un catalogo de valores expuesta a la interfaz web.
 */
interface CatalogOption {
  /** Valor tecnico enviado por la API. */
  readonly value: string;
  /** Nombre legible mostrado al usuario. */
  readonly label: string;
}

/**
 * Catalogos auxiliares que consume la interfaz web.
 */
interface CatalogOptions {
  /** Estados disponibles. */
  readonly statuses: CatalogOption[];
  /** Propiedades detectables. */
  readonly properties: CatalogOption[];
  /** Sectores de exploracion. */
  readonly sectors: CatalogOption[];
  /** Transiciones permitidas desde cada estado. */
  readonly transitions: Record<string, readonly string[]>;
}

/**
 * Expone el catalogo de muestras sobre HTTP.
 *
 * El controlador solo traduce HTTP a llamadas del servicio: no valida (lo hace
 * el `ValidationPipe`), no registra logs (lo hacen los interceptores) y no
 * maneja errores (lo hace el filtro global). Ese reparto es el objetivo de la
 * AOP aplicada en este proyecto.
 */
@Controller('samples')
@UseInterceptors(ResponseEnvelopeInterceptor)
export class SamplesController {
  /**
   * @param samplesService - Servicio de aplicacion del catalogo.
   */
  constructor(private readonly samplesService: SamplesService) {}

  /**
   * Lista las muestras del catalogo.
   *
   * @param query - Filtros opcionales de busqueda.
   * @returns Las muestras encontradas.
   */
  @Get()
  findAll(@Query() query: FindSamplesQueryDto): Promise<Sample[]> {
    return this.samplesService.findAll(query);
  }

  /**
   * Devuelve los catalogos de valores que necesita la interfaz web.
   *
   * @returns Estados, propiedades, sectores y transiciones permitidas.
   */
  @Get('options')
  findOptions(): CatalogOptions {
    return {
      statuses: Object.values(SampleStatus).map((value) => ({
        value,
        label: SAMPLE_STATUS_LABELS[value],
      })),
      properties: Object.values(SampleProperty).map((value) => ({
        value,
        label: SAMPLE_PROPERTY_LABELS[value],
      })),
      sectors: Object.values(ExplorationSector).map((value) => ({
        value,
        label: EXPLORATION_SECTOR_LABELS[value],
      })),
      transitions: Object.fromEntries(
        Object.values(SampleStatus).map((status) => [status, allowedTransitionsFrom(status)]),
      ),
    };
  }

  /**
   * Obtiene una muestra por su identificador.
   *
   * @param id - Identificador de la muestra.
   * @returns La muestra solicitada.
   */
  @Get(':id')
  findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<Sample> {
    return this.samplesService.findById(id);
  }

  /**
   * Registra una nueva muestra.
   *
   * @param dto - Datos de la muestra.
   * @returns La muestra creada.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Audit({ action: 'CREAR', resource: 'muestra' })
  create(@Body() dto: CreateSampleDto): Promise<Sample> {
    return this.samplesService.create(dto);
  }

  /**
   * Reemplaza por completo los datos de una muestra.
   *
   * @param id - Identificador de la muestra.
   * @param dto - Nuevos datos de la muestra.
   * @returns La muestra actualizada.
   */
  @Put(':id')
  @Audit({ action: 'REEMPLAZAR', resource: 'muestra' })
  replace(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateSampleDto,
  ): Promise<Sample> {
    return this.samplesService.replace(id, dto);
  }

  /**
   * Modifica parcialmente una muestra.
   *
   * @param id - Identificador de la muestra.
   * @param dto - Campos a modificar.
   * @returns La muestra actualizada.
   */
  @Patch(':id')
  @Audit({ action: 'EDITAR', resource: 'muestra' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateSampleDto,
  ): Promise<Sample> {
    return this.samplesService.update(id, dto);
  }

  /**
   * Mueve una muestra a otro estado del ciclo de vida.
   *
   * @param id - Identificador de la muestra.
   * @param dto - Estado solicitado.
   * @returns La muestra con su nuevo estado.
   */
  @Patch(':id/status')
  @Audit({ action: 'CAMBIAR_ESTADO', resource: 'muestra' })
  changeStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ChangeStatusDto,
  ): Promise<Sample> {
    return this.samplesService.changeStatus(id, dto.status);
  }

  /**
   * Elimina una muestra del catalogo.
   *
   * @param id - Identificador de la muestra.
   * @returns El identificador eliminado.
   */
  @Delete(':id')
  @Audit({ action: 'ELIMINAR', resource: 'muestra' })
  async remove(@Param('id', new ParseUUIDPipe()) id: string): Promise<{ id: string }> {
    await this.samplesService.remove(id);
    return { id };
  }
}
