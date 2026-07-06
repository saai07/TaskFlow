import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let errorResponse: ErrorEnvelope;

    if (exception instanceof HttpException) {
      const resObj = exception.getResponse();
      
      if (typeof resObj === 'object' && resObj !== null) {
        if ('error' in resObj) {
          errorResponse = resObj as ErrorEnvelope;
        } else {
          const rawMessage = (resObj as any).message || exception.message;
          const errorType = (resObj as any).error || 'BAD_REQUEST';
          
          let code = errorType.toUpperCase().replace(/\s+/g, '_');
          if (status === HttpStatus.UNAUTHORIZED) code = 'UNAUTHORIZED';
          if (status === HttpStatus.FORBIDDEN) code = 'FORBIDDEN';
          if (status === HttpStatus.NOT_FOUND) code = 'NOT_FOUND';
          
          if (Array.isArray(rawMessage)) {
            errorResponse = {
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Validation failed.',
                fields: this.parseValidationFields(rawMessage),
              },
            };
          } else {
            errorResponse = {
              error: {
                code,
                message: typeof rawMessage === 'string' ? rawMessage : 'An error occurred.',
              },
            };
          }
        }
      } else {
        errorResponse = {
          error: {
            code: 'ERROR',
            message: exception.message || 'An error occurred.',
          },
        };
      }
    } else {
      this.logger.error(
        `Unhandled Exception: ${exception instanceof Error ? exception.message : exception}`,
        exception instanceof Error ? exception.stack : undefined,
      );

      errorResponse = {
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An unexpected internal server error occurred.',
        },
      };
    }

    response.status(status).json(errorResponse);
  }

  private parseValidationFields(messages: string[]): Record<string, string> {
    const fields: Record<string, string> = {};
    messages.forEach((msg) => {
      const firstWord = msg.split(' ')[0];
      if (firstWord) {
        fields[firstWord] = msg;
      }
    });
    return fields;
  }
}
