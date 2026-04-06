import {
  Controller,
  Post,
  Delete,
  Param,
  Body,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { DeviceTokensRepository } from '../repositories';
import { RegisterDeviceTokenDto } from '../dto/device-token.dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';

@Controller('device-tokens')
@UseGuards(JwtAuthGuard)
export class DeviceTokensController {
  constructor(private readonly deviceTokensRepo: DeviceTokensRepository) {}

  @Post()
  async register(@CurrentUser('userId') userId: string, @Body() dto: RegisterDeviceTokenDto) {
    return this.deviceTokensRepo.upsert({
      userId,
      fcmToken: dto.fcmToken,
      platform: dto.platform,
      deviceId: dto.deviceId,
      appEnv: dto.appEnv,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser('userId') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.deviceTokensRepo.deactivate(id, userId);
  }
}
