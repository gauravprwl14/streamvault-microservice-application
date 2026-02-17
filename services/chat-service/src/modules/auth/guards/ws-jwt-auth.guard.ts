import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { JwtPayload } from '@streamvault/common';

/**
 * WebSocket JWT Auth Guard
 * Validates JWT token from WebSocket handshake
 * Token can be provided in:
 * 1. Query parameter: ?token=xxx
 * 2. Auth header: Authorization: Bearer xxx
 */
@Injectable()
export class WsJwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      const client: Socket = context.switchToWs().getClient();
      const token = this.extractTokenFromClient(client);

      if (!token) {
        throw new WsException('Missing authentication token');
      }

      // Verify and decode token
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.configService.get<string>('jwt.secret'),
        issuer: this.configService.get<string>('jwt.issuer'),
        audience: this.configService.get<string>('jwt.audience'),
      });

      // Attach user to client data
      client.data.user = {
        id: payload.sub,
        email: payload.email,
        username: payload.username,
        role: payload.role,
        tenantId: payload.tenantId,
      };

      return true;
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new WsException('Token has expired');
      }
      if (error.name === 'JsonWebTokenError') {
        throw new WsException('Invalid token');
      }
      throw new WsException('Authentication failed');
    }
  }

  /**
   * Extract JWT token from WebSocket client
   * Supports both query parameter and authorization header
   */
  private extractTokenFromClient(client: Socket): string | null {
    // Try query parameter first (most common for WebSocket)
    const queryToken = client.handshake.query?.token as string;
    if (queryToken) {
      return queryToken;
    }

    // Try authorization header
    const authHeader = client.handshake.headers?.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }

    // Try auth object (some clients send it this way)
    const authToken = client.handshake.auth?.token as string;
    if (authToken) {
      return authToken;
    }

    return null;
  }
}
