/**
 * @file Punto de entrada del servidor.
 * @module main
 */

// Debe ser el primer import: carga el .env antes de que se evalue la configuracion.
import './config/load-env';

import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'node:path';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AppLoggerService } from './common/logging/app-logger.service';
import { correlationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { appConfig } from './config/app.config';

/**
 * Crea la aplicacion NestJS, le aplica los aspectos globales y la pone a
 * escuchar.
 *
 * - **Correlacion:** cada peticion recibe un identificador que acompana a
 *   todos sus logs y se devuelve en el encabezado `X-Correlation-Id`.
 * - **Logger:** se reemplaza el de NestJS por {@link AppLoggerService}, de modo
 *   que los mensajes del framework y los de la aplicacion comparten formato,
 *   nivel minimo e identificador de correlacion.
 * - **Validacion:** un `ValidationPipe` global valida los DTO de REST y los
 *   input de GraphQL; ningun controlador valida a mano.
 * - **Errores:** {@link AllExceptionsFilter} centraliza el registro y la forma
 *   de las respuestas de error.
 * - **Interfaz web:** la carpeta `public/` se sirve en la raiz del servidor.
 *
 * @returns Una promesa que se resuelve cuando el servidor esta escuchando.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  const logger: AppLoggerService = app.get(AppLoggerService);

  app.useLogger(logger);
  // Se registra con app.use() y no en el modulo para que cubra tambien /graphql,
  // que queda fuera del prefijo global de la API REST.
  app.use(correlationIdMiddleware);
  app.setGlobalPrefix(appConfig.apiPrefix, { exclude: ['graphql'] });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter(logger));
  app.useStaticAssets(join(__dirname, '..', 'public'));
  app.enableShutdownHooks();

  await app.listen(appConfig.port);

  const baseUrl = `http://localhost:${appConfig.port}`;
  logger.log(`Servidor escuchando en ${baseUrl} (${appConfig.nodeEnv})`, 'Bootstrap');
  logger.log(
    `Interfaz web: ${baseUrl} | REST: ${baseUrl}/${appConfig.apiPrefix}/samples | GraphQL: ${baseUrl}/graphql`,
    'Bootstrap',
  );
}

void bootstrap();
