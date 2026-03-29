import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { AlertRulesService } from '../services';
import { CreateAlertRuleDto, UpdateAlertRuleDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { Roles } from '@common/decorators/roles.decorator';
import { UserRole } from '@valuetrack/shared-types';
import { hasMinRole } from '@common/constants/permissions';

@Controller('alerts/rules')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AlertRulesController {
  constructor(private readonly rulesService: AlertRulesService) {}

  @Post()
  async create(@CurrentUser('userId') userId: string, @Body() dto: CreateAlertRuleDto) {
    return this.rulesService.create(userId, dto);
  }

  @Get()
  async findAll(
    @CurrentUser() user: { userId: string; role: string },
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const opts = {
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    };

    // Staff+ sees all rules; consumer sees only their own
    if (hasMinRole(user.role, UserRole.STAFF)) {
      return this.rulesService.findAll(opts);
    }

    return this.rulesService.findByUserId(user.userId, opts);
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: { userId: string; role: string },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.rulesService.findById(id, user.userId, hasMinRole(user.role, UserRole.STAFF));
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: { userId: string; role: string },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAlertRuleDto,
  ) {
    return this.rulesService.update(id, user.userId, hasMinRole(user.role, UserRole.STAFF), dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: { userId: string; role: string },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.rulesService.delete(id, user.userId, hasMinRole(user.role, UserRole.STAFF));
  }
}
