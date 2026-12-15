/**
 * @file Modulo del catalogo de muestras.
 * @module samples/samples.module
 */

import { Module } from '@nestjs/common';
import { SpectrometerService } from '../scanner/spectrometer.service';
import { SamplesResolver } from './api/graphql/samples.resolver';
import { SamplesController } from './api/rest/samples.controller';
import { SamplesService } from './application/samples.service';
import { SAMPLE_REPOSITORY } from './domain/sample.repository';
import { InMemorySampleRepository } from './infrastructure/in-memory-sample.repository';

/**
 * Agrupa el dominio, la aplicacion y las dos APIs del catalogo.
 *
 * El repositorio se registra contra un token de inyeccion, de modo que el
 * servicio depende de la abstraccion {@link SampleRepository} y no de la
 * implementacion en memoria.
 */
@Module({
  controllers: [SamplesController],
  providers: [
    SamplesService,
    SamplesResolver,
    SpectrometerService,
    { provide: SAMPLE_REPOSITORY, useClass: InMemorySampleRepository },
  ],
  exports: [SamplesService],
})
export class SamplesModule {}
