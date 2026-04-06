import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { UsersController, AuthController, DeviceTokensController } from './controllers';
import { UsersService, AuthService, JwtStrategy } from './services';
import { UsersRepository, DeviceTokensRepository } from './repositories';
import { EmailService } from '@common/services/email.service';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: configService.get<number>('JWT_ACCESS_EXPIRY_SECONDS', 900),
        },
      }),
    }),
  ],
  controllers: [UsersController, AuthController, DeviceTokensController],
  providers: [
    UsersService,
    AuthService,
    JwtStrategy,
    UsersRepository,
    DeviceTokensRepository,
    EmailService,
  ],
  exports: [UsersService, AuthService],
})
export class UsersModule {}
