/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status: number;
    let message: string | object;
    let error: string;

    // Determinar el tipo de excepción y extraer información
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
        error = exception.constructor.name;
      } else {
        message = (exceptionResponse as any).message || exceptionResponse;
        error = (exceptionResponse as any).error || exception.constructor.name;

        // ✅ Manejo especial para errores de validación de class-validator
        if (status === 400 && Array.isArray(message)) {
          error = 'ValidationError';
        }
      }
    } else if (exception instanceof Error) {
      // Error genérico no HTTP
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      message = 'Error interno del servidor';
      error = 'InternalServerError';

      // Log del error completo para debugging
      this.logger.error(
        `Error no controlado: ${exception.message}`,
        exception.stack,
      );
    } else {
      // Error desconocido
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      message = 'Error interno del servidor';
      error = 'UnknownError';

      this.logger.error('Error desconocido:', exception);
    }

    // Información de la petición para el log
    const method = request.method;
    const url = request.url;
    const userAgent = request.get('User-Agent') || 'Unknown';
    const ip = request.ip || request.connection?.remoteAddress || 'Unknown';

    // Log del error - diferente formato para validaciones
    let errorLog: string;
    if (status === 400 && Array.isArray(message)) {
      // Para errores de validación, mostrar todos los mensajes
      errorLog = `${method} ${url} ${status} - ${ip} - "${userAgent}" - VALIDATION ERROR: ${message.join(', ')}`;
    } else {
      // Para otros errores
      errorLog = `${method} ${url} ${status} - ${ip} - "${userAgent}" - ERROR: ${
        exception instanceof Error ? exception.message : 'Unknown error'
      }`;
    }

    if (status >= 500) {
      this.logger.error(errorLog);
    } else {
      this.logger.warn(errorLog);
    }

    // Respuesta estructurada al cliente
    const errorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      error: error,
      message: message,
      // Solo incluir stack trace en desarrollo para errores del servidor
      ...(process.env.NODE_ENV === 'development' &&
        status >= 500 &&
        exception instanceof Error && {
          stack: exception.stack,
        }),
    };

    response.status(status).json(errorResponse);
  }
}
