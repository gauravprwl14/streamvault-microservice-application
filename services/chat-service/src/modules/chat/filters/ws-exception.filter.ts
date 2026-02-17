import { Catch, ArgumentsHost, Logger } from '@nestjs/common';
import { BaseWsExceptionFilter, WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';

@Catch()
export class WsExceptionFilter extends BaseWsExceptionFilter {
  private readonly logger = new Logger(WsExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const client = host.switchToWs().getClient<Socket>();

    let error: { code: string; message: string };

    if (exception instanceof WsException) {
      const errorResponse = exception.getError();
      if (typeof errorResponse === 'object') {
        error = errorResponse as { code: string; message: string };
      } else {
        error = { code: 'WS_ERROR', message: String(errorResponse) };
      }
    } else if (exception instanceof Error) {
      error = { code: 'INTERNAL_ERROR', message: exception.message };
      this.logger.error('WebSocket exception:', exception);
    } else {
      error = { code: 'UNKNOWN_ERROR', message: 'An unknown error occurred' };
      this.logger.error('Unknown WebSocket exception:', exception);
    }

    client.emit('error', error);
  }
}
