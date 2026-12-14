/**
 * @file Espectrometro simulado del laboratorio.
 * @module scanner/spectrometer.service
 */

import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { LogExecution, Retry } from '../common/aspects';
import { appConfig } from '../config/app.config';
import type { ScanReport } from '../samples/domain/sample.entity';

/**
 * Simula el instrumento que analiza una muestra al ponerla en estado
 * `SCANNING`.
 *
 * El instrumento es deliberadamente inestable: falla con la probabilidad
 * indicada por `SCANNER_FAILURE_RATE`. El metodo `scan` no contiene ninguna
 * logica de reintentos; esa politica la aporta el aspecto {@link Retry}, que es
 * precisamente el punto que se quiere demostrar con la AOP.
 */
@Injectable()
export class SpectrometerService {
  /**
   * Analiza una muestra y devuelve su reporte de integridad.
   *
   * @param sampleId - Identificador de la muestra analizada.
   * @returns El reporte del analisis.
   * @throws {InternalServerErrorException} Cuando el instrumento pierde la
   * calibracion durante el intento.
   */
  @LogExecution({ level: 'debug', includeArgs: true })
  @Retry({ attempts: appConfig.scannerRetryAttempts, delayMs: 120 })
  async scan(sampleId: string): Promise<ScanReport> {
    await this.simulateInstrumentDelay();

    if (Math.random() < appConfig.scannerFailureRate) {
      throw new InternalServerErrorException(
        `El espectrometro perdio la calibracion al analizar la muestra ${sampleId}`,
      );
    }

    return {
      integrity: Number((60 + Math.random() * 40).toFixed(1)),
      performedAt: new Date(),
    };
  }

  /**
   * Simula el tiempo que tarda el instrumento en completar una lectura.
   *
   * @returns Una promesa que se resuelve al terminar la espera.
   */
  private simulateInstrumentDelay(): Promise<void> {
    const durationMs: number = 20 + Math.random() * 60;
    return new Promise((resolve) => setTimeout(resolve, durationMs));
  }
}
