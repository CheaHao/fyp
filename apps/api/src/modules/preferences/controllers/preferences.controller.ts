import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import { PreferencesService } from '../services';
import { UpdatePreferencesDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';

@Controller('preferences')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PreferencesController {
  constructor(private readonly preferencesService: PreferencesService) {}

  @Get()
  async get(@CurrentUser('userId') userId: string) {
    return this.preferencesService.getOrCreate(userId);
  }

  @Patch()
  async update(@CurrentUser('userId') userId: string, @Body() dto: UpdatePreferencesDto) {
    return this.preferencesService.update(userId, dto);
  }
}
