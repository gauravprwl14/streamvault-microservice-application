import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { JwtStrategy } from './strategies/jwt.strategy';
import { WsJwtAuthGuard } from './guards/ws-jwt-auth.guard';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.secret'),
        signOptions: {
          expiresIn: configService.get<string>('jwt.expiresIn', '15m'),
          issuer: configService.get<string>('jwt.issuer', 'streamvault'),
          audience: configService.get<string>('jwt.audience', 'streamvault-api'),
        },
        verifyOptions: {
          issuer: configService.get<string>('jwt.issuer', 'streamvault'),
          audience: configService.get<string>('jwt.audience', 'streamvault-api'),
        },
      }),
    }),
  ],
  providers: [JwtStrategy, WsJwtAuthGuard],
  exports: [JwtModule, WsJwtAuthGuard],
})
export class AuthModule {}
