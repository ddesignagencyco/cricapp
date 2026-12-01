import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { AdminGuard } from '../auth/admin.guard.js';
import { YoutubeVideosService } from './youtube-videos.service.js';

class PublicVideosQuery {
  @IsOptional()
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  limit?: number;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsString()
  team?: string;

  @IsOptional()
  @IsString()
  q?: string;
}

class CreateChannelDto {
  @IsString()
  name!: string;

  @IsString()
  channelId!: string;

  @IsOptional()
  @IsString()
  handle?: string;

  @IsOptional()
  @IsString()
  teamName?: string;
}

class UpdateChannelDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  handle?: string;

  @IsOptional()
  @IsString()
  teamName?: string | null;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  includeKeywords?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludeKeywords?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedTypes?: string[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  maxVideosPerSync?: number;
}

class UpdateVideoDto {
  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @IsOptional()
  @IsString()
  videoType?: string;

  @IsOptional()
  @IsString()
  matchId?: string | null;
}

@ApiTags('videos')
@Controller('videos')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class YoutubeVideosPublicController {
  constructor(private readonly videosService: YoutubeVideosService) {}

  @Get()
  @ApiOperation({ summary: 'List categorized official cricket YouTube videos (PK-safe)' })
  list(@Query() query: PublicVideosQuery) {
    return this.videosService.listPublic(query);
  }

  @Get('teams')
  @ApiOperation({ summary: 'List available team tags for synced cricket videos' })
  listTeams() {
    return this.videosService.listPublicTeams();
  }
}

@ApiTags('admin/videos')
@ApiCookieAuth()
@Controller('admin/videos')
@UseGuards(JwtAuthGuard, AdminGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class YoutubeVideosAdminController {
  constructor(private readonly videosService: YoutubeVideosService) {}

  @Get()
  @ApiOperation({ summary: 'List all synced YouTube videos (admin)' })
  listVideos(@Query() query: PublicVideosQuery) {
    return this.videosService.listAdminVideos(query);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update video visibility, category, or match link' })
  updateVideo(@Param('id') id: string, @Body() dto: UpdateVideoDto) {
    return this.videosService.updateVideo(id, dto);
  }

  @Get('channels')
  @ApiOperation({ summary: 'List configured official cricket YouTube channels' })
  listChannels() {
    return this.videosService.listChannels();
  }

  @Post('channels')
  @ApiOperation({ summary: 'Add a YouTube channel source' })
  createChannel(@Body() dto: CreateChannelDto) {
    return this.videosService.createChannel(dto);
  }

  @Patch('channels/:id')
  @ApiOperation({ summary: 'Update a YouTube channel source' })
  updateChannel(@Param('id') id: string, @Body() dto: UpdateChannelDto) {
    return this.videosService.updateChannel(id, dto);
  }

  @Delete('channels/:id')
  @ApiOperation({ summary: 'Delete a YouTube channel source' })
  removeChannel(@Param('id') id: string) {
    return this.videosService.removeChannel(id);
  }

  @Post('sync-all')
  @ApiOperation({ summary: 'Sync all enabled YouTube XML feeds now' })
  syncAll() {
    return this.videosService.syncAllEnabled();
  }

  @Post('channels/:id/sync')
  @ApiOperation({ summary: 'Sync a single YouTube XML feed now' })
  syncOne(@Param('id') id: string) {
    return this.videosService.syncChannel(id);
  }
}
