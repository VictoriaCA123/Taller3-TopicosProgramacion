/**
 * @file Servicio de aplicacion del catalogo de muestras.
 * @module samples/application/samples.service
 */

import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LogExecution } from '../../common/aspects';
import { AppLoggerService } from '../../common/logging/app-logger.service';
import { SpectrometerService } from '../../scanner/spectrometer.service';
import { Sample } from '../domain/sample.entity';
import { SampleStatus } from '../domain/sample.enums';
import { allowedTransitionsFrom, isTransitionAllowed } from '../domain/sample-status.policy';
import {
  SAMPLE_REPOSITORY,
  type SampleFilter,
  type SampleRepository,
} from '../domain/sample.repository';
import type { CreateSampleCommand, UpdateSampleCommand } from './sample.commands';

/**
 * Orquesta las operaciones del catalogo de muestras.
 *
 * Es el unico lugar donde viven las reglas de negocio; los controladores REST y
 * los resolvers de GraphQL se limitan a traducir su transporte y delegar aqui.
 *
 * Observese que ningun metodo escribe logs ni mide tiempos a mano: de eso se
 * encargan los aspectos `@LogExecution` y `@Measure`.
 */
@Injectable()
export class SamplesService {
  /**
   * @param repository - Puerto de persistencia de muestras.
   * @param spectrometer - Instrumento que analiza las muestras.
   * @param logger - Logger estructurado de la aplicacion.
   */
  constructor(
    @Inject(SAMPLE_REPOSITORY) private readonly repository: SampleRepository,
    private readonly spectrometer: SpectrometerService,
    private readonly logger: AppLoggerService,
  ) {}

  /**
   * Lista las muestras del catalogo.
   *
   * @param filter - Criterios de busqueda opcionales.
   * @returns Las muestras que cumplen el criterio.
   */
  @LogExecution()
  async findAll(filter: SampleFilter = {}): Promise<Sample[]> {
    return this.repository.findAll(filter);
  }

  /**
   * Obtiene una muestra por su identificador.
   *
   * @param id - Identificador de la muestra.
   * @returns La muestra solicitada.
   * @throws {NotFoundException} Cuando la muestra no existe.
   */
  @LogExecution({ includeArgs: true })
  async findById(id: string): Promise<Sample> {
    const sample: Sample | null = await this.repository.findById(id);

    if (sample === null) {
      throw new NotFoundException(`No existe una muestra con el identificador ${id}`);
    }

    return sample;
  }

  /**
   * Registra una nueva muestra en el catalogo.
   *
   * @param command - Datos de la muestra.
   * @returns La muestra creada.
   */
  @LogExecution()
  async create(command: CreateSampleCommand): Promise<Sample> {
    const sample = new Sample({
      title: command.title.trim(),
      description: command.description.trim(),
      status: command.status ?? SampleStatus.QUARANTINED,
      properties: [...new Set(command.properties)],
      collectedAt: this.parseCollectedAt(command.collectedAt),
      sector: command.sector,
    });

    const created: Sample = await this.repository.save(sample);
    this.logger.log(`Muestra ${created.id} registrada en ${created.sector}`, SamplesService.name, {
      sampleId: created.id,
      status: created.status,
    });

    return created;
  }

  /**
   * Reemplaza por completo los datos de una muestra.
   *
   * @param id - Identificador de la muestra.
   * @param command - Nuevos datos de la muestra.
   * @returns La muestra actualizada.
   * @throws {NotFoundException} Cuando la muestra no existe.
   * @throws {BadRequestException} Cuando el cambio de estado no esta permitido.
   */
  @LogExecution({ includeArgs: true })
  async replace(id: string, command: CreateSampleCommand): Promise<Sample> {
    const existing: Sample = await this.findById(id);
    const requestedStatus: SampleStatus = command.status ?? existing.status;

    this.assertTransitionAllowed(existing, requestedStatus);

    existing.title = command.title.trim();
    existing.description = command.description.trim();
    existing.properties = [...new Set(command.properties)];
    existing.collectedAt = this.parseCollectedAt(command.collectedAt);
    existing.sector = command.sector;
    existing.status = requestedStatus;
    existing.touch();

    return this.repository.save(existing);
  }

  /**
   * Modifica parcialmente una muestra.
   *
   * @param id - Identificador de la muestra.
   * @param command - Campos a modificar.
   * @returns La muestra actualizada.
   * @throws {NotFoundException} Cuando la muestra no existe.
   * @throws {BadRequestException} Cuando el cambio de estado no esta permitido.
   */
  @LogExecution({ includeArgs: true })
  async update(id: string, command: UpdateSampleCommand): Promise<Sample> {
    const existing: Sample = await this.findById(id);

    if (command.status !== undefined) {
      this.assertTransitionAllowed(existing, command.status);
      existing.status = command.status;
    }
    if (command.title !== undefined) {
      existing.title = command.title.trim();
    }
    if (command.description !== undefined) {
      existing.description = command.description.trim();
    }
    if (command.properties !== undefined) {
      existing.properties = [...new Set(command.properties)];
    }
    if (command.collectedAt !== undefined) {
      existing.collectedAt = this.parseCollectedAt(command.collectedAt);
    }
    if (command.sector !== undefined) {
      existing.sector = command.sector;
    }

    existing.touch();
    return this.repository.save(existing);
  }

  /**
   * Cambia el estado de una muestra respetando las reglas de transicion.
   *
   * Al pasar a `SCANNING` se dispara el espectrometro. Si el instrumento no
   * responde tras agotar los reintentos, la transicion se completa igualmente y
   * la muestra queda sin reporte: la disponibilidad del catalogo no depende de
   * la del instrumento.
   *
   * @param id - Identificador de la muestra.
   * @param status - Estado solicitado.
   * @returns La muestra con su nuevo estado.
   * @throws {NotFoundException} Cuando la muestra no existe.
   * @throws {BadRequestException} Cuando la transicion no esta permitida.
   */
  @LogExecution({ includeArgs: true })
  async changeStatus(id: string, status: SampleStatus): Promise<Sample> {
    const sample: Sample = await this.findById(id);
    this.assertTransitionAllowed(sample, status);

    sample.status = status;

    if (status === SampleStatus.SCANNING) {
      sample.scan = await this.tryScan(sample.id);
    }

    sample.touch();
    return this.repository.save(sample);
  }

  /**
   * Elimina una muestra del catalogo.
   *
   * @param id - Identificador de la muestra.
   * @returns `true` cuando la muestra fue eliminada.
   * @throws {NotFoundException} Cuando la muestra no existe.
   */
  @LogExecution({ includeArgs: true })
  async remove(id: string): Promise<boolean> {
    await this.findById(id);
    return this.repository.delete(id);
  }

  /**
   * Ejecuta el analisis del espectrometro tolerando su indisponibilidad.
   *
   * @param sampleId - Identificador de la muestra analizada.
   * @returns El reporte obtenido, o `null` si el instrumento no respondio.
   */
  private async tryScan(sampleId: string): Promise<Sample['scan']> {
    try {
      return await this.spectrometer.scan(sampleId);
    } catch {
      this.logger.warn(
        `La muestra ${sampleId} paso a analisis sin reporte del espectrometro`,
        SamplesService.name,
        { sampleId },
      );
      return null;
    }
  }

  /**
   * Verifica que una transicion de estado sea valida.
   *
   * @param sample - Muestra evaluada.
   * @param target - Estado solicitado.
   * @throws {BadRequestException} Cuando la transicion no esta permitida.
   */
  private assertTransitionAllowed(sample: Sample, target: SampleStatus): void {
    if (isTransitionAllowed(sample.status, target)) {
      return;
    }

    const allowed: string = allowedTransitionsFrom(sample.status).join(', ') || 'ninguno';
    throw new BadRequestException(
      `No se puede pasar de ${sample.status} a ${target}. Estados permitidos: ${allowed}`,
    );
  }

  /**
   * Convierte y valida la fecha de recoleccion.
   *
   * @param value - Fecha en formato ISO 8601 o instancia de `Date`.
   * @returns La fecha convertida.
   * @throws {BadRequestException} Cuando la fecha no es valida.
   */
  private parseCollectedAt(value: string | Date): Date {
    const parsed: Date = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException(`La fecha de recoleccion "${String(value)}" no es valida`);
    }

    return parsed;
  }
}
