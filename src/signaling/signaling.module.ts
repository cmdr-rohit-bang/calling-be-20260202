import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SignalingGateway } from './signaling.gateway';
import { SignalingService } from './services/signaling.service';
import { CallStateService } from './services/call-state.service';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        secret:
          config.get<string>('JWT_SECRET') ||
          'your-secret-key-change-in-production',
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [SignalingGateway, SignalingService, CallStateService],
})
export class SignalingModule {}
