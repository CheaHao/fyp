/**
 * ┌────────────────────────────────────────────────────────────────────────┐
 * │  AidProgramsController — REST endpoints for Aid Program management    │
 * │                                                                        │
 * │  All routes are protected by JwtAuthGuard. Mutating operations (POST,  │
 * │  PATCH, DELETE) additionally require the 'admin' role.                  │
 * │                                                                        │
 * │  Endpoints:                                                            │
 * │    POST   /aid/programs          — Create a new aid program            │
 * │    GET    /aid/programs          — List all programs (paginated)        │
 * │    GET    /aid/programs/:id      — Get a single program by UUID         │
 * │    PATCH  /aid/programs/:id      — Update program metadata              │
 * │    DELETE /aid/programs/:id      — Delete a program (204 No Content)    │
 * │                                                                        │
 * │  Note: Eligibility management for products/supermarkets under a         │
 * │  program is handled by AidEligibilityController at                      │
 * │  /aid/programs/:programId/eligibility/*.                                │
 * └────────────────────────────────────────────────────────────────────────┘
 */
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
  UseInterceptors,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { AidProgramsService } from '../services';
import { CreateAidProgramDto, UpdateAidProgramDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Audited } from '@common/decorators/audited.decorator';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';
import { MANAGER_AND_ABOVE } from '@common/constants/permissions';

@Controller('aid/programs')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(AuditInterceptor)
export class AidProgramsController {
  constructor(private readonly programsService: AidProgramsService) {}

  @Post()
  @Roles(...MANAGER_AND_ABOVE)
  @Audited({ action: 'create_aid_program', entityType: 'aid_program' })
  async create(@Body() dto: CreateAidProgramDto) {
    return this.programsService.create(dto);
  }

  @Get()
  async findAll(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.programsService.findAll({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.programsService.findById(id);
  }

  @Patch(':id')
  @Roles(...MANAGER_AND_ABOVE)
  @Audited({ action: 'update_aid_program', entityType: 'aid_program', entityIdParam: 'id' })
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAidProgramDto, @Req() req: Request) {
    const entity = await this.programsService.findById(id);
    (req as any).auditOldValue = entity;
    return this.programsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(...MANAGER_AND_ABOVE)
  @Audited({ action: 'delete_aid_program', entityType: 'aid_program', entityIdParam: 'id' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const entity = await this.programsService.findById(id);
    (req as any).auditOldValue = entity;
    await this.programsService.delete(id);
  }
}
