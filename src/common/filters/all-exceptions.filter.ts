/**
 * @file Aspecto de manejo centralizado de errores.
 * @module common/filters/all-exceptions.filter
 */

import {
  Catch,
  HttpException,
  HttpStatus,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { isGraphQlContext } from '../execution-context.util';
import { AppLoggerService } from '../logging/app-logger.service';
import { getCorrelationId, getRequestContext } from '../logging/request-context';

/**
 * Cuerpo estandar de una respuesta REST con error.
 */
export interface ErrorEnvelope {
  /** Siempre `false` en respuestas con error. */
  readonly success: false;
  /** Detalle del error ocurrido. */
  readonly error: {
    /** Codigo HTTP devuelto. */
    readonly statusCode: number;
    /** Mensaje principal del error. */
    readonly message: string;
    /** Mensajes adicionales, por ejemplo los de validacion. */
    readonly details: string[];
    /** Identificador de correlacion para rastrear el error en los logs. */
    readonly correlationId: string;
    /** Ruta solicitada. */
    readonly path: string;
    /** Momento del error en formato ISO 8601. */
    readonly timestamp: string;
  };
}

/**
 * Captura cualquier excepcion no controlada del servidor.
 *
 * Equivale a un advice de tipo `afterThrowing` aplicado a toda la aplicacion:
 * centraliza el registro del error y la forma de la respuesta, de modo que
 * ningun controlador necesita bloques `try/catch`.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  /**
   * @param logger - Logger estructurado de la aplicacion.
   */
  constructor(private readonly logger: AppLoggerService) {}

  /**
   * Procesa la excepcion y produce la respuesta adecuada al transporte.
   *
   * @param exception - Excepcion capturada.
   * @param host - Contexto de argumentos de NestJS.
   * @returns La excepcion original cuando el transporte es GraphQL, para que
   * Apollo le de formato segun su propio contrato.
   */
  catch(exception: unknown, host: ArgumentsHost): unknown {
    const statusCode: number = this.resolveStatus(exception);
    const messages: string[] = this.resolveMessages(exception);
    const correlationId: string = getCorrelationId();
    const path: string = getRequestContext()?.path ?? 'desconocida';

    this.logError(exception, statusCode, messages, path);

    if (isGraphQlContext(host)) {
      return exception;
    }

    const response = host.switchToHttp().getResponse<Response>();
    const body: ErrorEnvelope = {
      success: false,
      error: {
        statusCode,
        message: messages[0] ?? 'Error interno del servidor',
        details: messages.slice(1),
        correlationId,
        path,
        timestamp: new Date().toISOString(),
      },
    };

    response.status(statusCode).json(body);
    return undefined;
  }

  /**
   * Determina el codigo HTTP correspondiente a la excepcion.
   *
   * @param exception - Excepcion capturada.
   * @returns El codigo HTTP a devolver.
   */
  private resolveStatus(exception: unknown): number {
    return exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
  }

  /**
   * Extrae los mensajes legibles de la excepcion.
   *
   * Contempla el formato que produce `ValidationPipe`, que devuelve un arreglo
   * de mensajes dentro del cuerpo de la excepcion.
   *
   * @param exception - Excepcion capturada.
   * @returns Los mensajes encontrados.
   */
  private resolveMessages(exception: unknown): string[] {
    if (exception instanceof HttpException) {
      const payload: string | object = exception.getResponse();

      if (typeof payload === 'string') {
        return [payload];
      }

      const message: unknown = (payload as { message?: unknown }).message;
      if (Array.isArray(message)) {
        return message.map((item) => String(item));
      }
      if (typeof message === 'string') {
        return [message];
      }
      return [exception.message];
    }

    if (exception instanceof Error) {
      return [exception.message];
    }

    return ['Error interno del servidor'];
  }

  /**
   * Registra el error con el nivel adecuado segun su severidad.
   *
   * @param exception - Excepcion capturada.
   * @param statusCode - Codigo HTTP resuelto.
   * @param messages - Mensajes extraidos de la excepcion.
   * @param path - Ruta solicitada.
   */
  private logError(
    exception: unknown,
    statusCode: number,
    messages: string[],
    path: string,
  ): void {
    const summary = `${statusCode} en ${path}: ${messages.join(' | ')}`;

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        summary,
        exception instanceof Error ? exception.stack : undefined,
        'AllExceptionsFilter',
        { aspect: 'AllExceptionsFilter', statusCode },
      );
      return;
    }

    this.logger.warn(summary, 'AllExceptionsFilter', {
      aspect: 'AllExceptionsFilter',
      statusCode,
    });
  }
}
