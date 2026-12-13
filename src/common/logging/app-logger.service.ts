/**
 * @file Servicio de logging estructurado del servidor.
 * @module common/logging/app-logger.service
 */

import { Injectable, type LoggerService } from '@nestjs/common';
import { appConfig, type LogLevelName } from '../../config/app.config';
import { getCorrelationId, getRequestContext } from './request-context';

/**
 * Metadatos adicionales que pueden acompanar a una linea de log.
 */
export type LogMetadata = Record<string, unknown>;

/**
 * Prioridad numerica de cada nivel. A menor numero, mayor severidad.
 */
const LEVEL_PRIORITY: Readonly<Record<LogLevelName, number>> = Object.freeze({
  error: 0,
  warn: 1,
  log: 2,
  debug: 3,
  verbose: 4,
});

/**
 * Codigos de color ANSI usados en el modo legible (desarrollo).
 */
const LEVEL_COLOR: Readonly<Record<LogLevelName, string>> = Object.freeze({
  error: '\x1b[31m',
  warn: '\x1b[33m',
  log: '\x1b[32m',
  debug: '\x1b[36m',
  verbose: '\x1b[35m',
});

/** Secuencia ANSI que restablece el color. */
const COLOR_RESET = '\x1b[0m';

/**
 * Logger de la aplicacion.
 *
 * Reemplaza al logger por defecto de NestJS y agrega:
 * - identificador de correlacion tomado del contexto de la peticion;
 * - salida en JSON por linea cuando `NODE_ENV=production`, pensada para ser
 *   consumida por un agregador de logs;
 * - salida legible y coloreada en desarrollo;
 * - filtrado por nivel configurable con `LOG_LEVEL`.
 *
 * @example
 * ```ts
 * logger.log('Muestra creada', 'SamplesService', { sampleId: 'abc' });
 * ```
 */
@Injectable()
export class AppLoggerService implements LoggerService {
  /** Nivel minimo que se escribe en la salida. */
  private readonly minimumLevel: LogLevelName = appConfig.logLevel;

  /** Indica si la salida debe emitirse en formato JSON. */
  private readonly useJsonOutput: boolean = appConfig.nodeEnv === 'production';

  /**
   * Registra un mensaje informativo.
   *
   * @param message - Mensaje a registrar.
   * @param context - Nombre de la clase o modulo que origina el mensaje.
   * @param metadata - Datos adicionales asociados al evento.
   */
  log(message: unknown, context?: string, metadata?: LogMetadata): void {
    this.write('log', message, context, metadata);
  }

  /**
   * Registra una advertencia.
   *
   * @param message - Mensaje a registrar.
   * @param context - Nombre de la clase o modulo que origina el mensaje.
   * @param metadata - Datos adicionales asociados al evento.
   */
  warn(message: unknown, context?: string, metadata?: LogMetadata): void {
    this.write('warn', message, context, metadata);
  }

  /**
   * Registra un error.
   *
   * @param message - Mensaje a registrar.
   * @param stack - Traza de la excepcion, si existe.
   * @param context - Nombre de la clase o modulo que origina el mensaje.
   * @param metadata - Datos adicionales asociados al evento.
   */
  error(message: unknown, stack?: string, context?: string, metadata?: LogMetadata): void {
    this.write('error', message, context, { ...metadata, stack });
  }

  /**
   * Registra un mensaje de depuracion.
   *
   * @param message - Mensaje a registrar.
   * @param context - Nombre de la clase o modulo que origina el mensaje.
   * @param metadata - Datos adicionales asociados al evento.
   */
  debug(message: unknown, context?: string, metadata?: LogMetadata): void {
    this.write('debug', message, context, metadata);
  }

  /**
   * Registra un mensaje de maximo detalle.
   *
   * @param message - Mensaje a registrar.
   * @param context - Nombre de la clase o modulo que origina el mensaje.
   * @param metadata - Datos adicionales asociados al evento.
   */
  verbose(message: unknown, context?: string, metadata?: LogMetadata): void {
    this.write('verbose', message, context, metadata);
  }

  /**
   * Determina si un nivel debe escribirse segun la configuracion vigente.
   *
   * @param level - Nivel evaluado.
   * @returns `true` cuando el nivel debe emitirse.
   */
  isLevelEnabled(level: LogLevelName): boolean {
    return LEVEL_PRIORITY[level] <= LEVEL_PRIORITY[this.minimumLevel];
  }

  /**
   * Escribe una linea de log en la salida estandar.
   *
   * @param level - Severidad del evento.
   * @param message - Mensaje a registrar.
   * @param context - Nombre de la clase o modulo que origina el mensaje.
   * @param metadata - Datos adicionales asociados al evento.
   */
  private write(
    level: LogLevelName,
    message: unknown,
    context?: string,
    metadata?: LogMetadata,
  ): void {
    if (!this.isLevelEnabled(level)) {
      return;
    }

    const requestContext = getRequestContext();
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      context: context ?? 'Application',
      correlationId: getCorrelationId(),
      transport: requestContext?.transport ?? 'SYSTEM',
      message: this.stringify(message),
      ...this.cleanMetadata(metadata),
    };

    const line: string = this.useJsonOutput ? JSON.stringify(entry) : this.formatHuman(entry);
    const stream: NodeJS.WriteStream = level === 'error' ? process.stderr : process.stdout;
    stream.write(`${line}\n`);
  }

  /**
   * Da formato legible y coloreado a una entrada de log.
   *
   * @param entry - Entrada ya normalizada.
   * @returns La linea lista para imprimir.
   */
  private formatHuman(entry: Record<string, unknown>): string {
    const level = entry.level as LogLevelName;
    const color: string = LEVEL_COLOR[level];
    const { timestamp, context, correlationId, message, transport, ...rest } = entry;
    delete (rest as Record<string, unknown>).level;

    const head = `${color}[${String(level).toUpperCase().padEnd(7)}]${COLOR_RESET}`;
    const origin = `\x1b[90m${String(timestamp)}\x1b[0m \x1b[1m[${String(context)}]\x1b[0m`;
    const trace = `\x1b[90m(${String(transport)} ${String(correlationId)})\x1b[0m`;
    const extras: string = Object.keys(rest).length > 0 ? ` ${JSON.stringify(rest)}` : '';

    return `${head} ${origin} ${trace} ${String(message)}${extras}`;
  }

  /**
   * Elimina las claves sin valor para no ensuciar la salida.
   *
   * @param metadata - Metadatos crudos.
   * @returns Metadatos sin claves `undefined` ni `null`.
   */
  private cleanMetadata(metadata?: LogMetadata): LogMetadata {
    if (metadata === undefined) {
      return {};
    }
    return Object.fromEntries(
      Object.entries(metadata).filter(([, value]) => value !== undefined && value !== null),
    );
  }

  /**
   * Convierte cualquier valor en texto apto para el log.
   *
   * @param message - Valor original.
   * @returns Representacion textual del valor.
   */
  private stringify(message: unknown): string {
    if (typeof message === 'string') {
      return message;
    }
    if (message instanceof Error) {
      return message.message;
    }
    try {
      return JSON.stringify(message);
    } catch {
      return String(message);
    }
  }
}
