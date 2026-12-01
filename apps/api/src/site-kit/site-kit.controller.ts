import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { AdminGuard } from '../auth/admin.guard.js';
import { SiteKitService } from './site-kit.service.js';

@ApiTags('admin')
@ApiCookieAuth()
@Controller('admin/site-kit')
@UseGuards(JwtAuthGuard, AdminGuard)
export class SiteKitController {
  constructor(private readonly siteKitService: SiteKitService) {}

  @Get('status')
  @ApiOperation({ summary: 'Get Google Site Kit connection & configuration status' })
  getStatus() {
    return this.siteKitService.getStatus();
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Fetch GA4 Data API report (users, pageviews, top pages, channels)' })
  getAnalytics(@Query('days') days?: string) {
    return this.siteKitService.getAnalyticsReport(days ? Number(days) : 28);
  }

  @Get('search-console')
  @ApiOperation({ summary: 'Fetch Google Search Console report (clicks, impressions, queries, pages)' })
  getSearchConsole(@Query('days') days?: string) {
    return this.siteKitService.getSearchConsoleReport(days ? Number(days) : 28);
  }

  @Get('pagespeed')
  @ApiOperation({ summary: 'Run Google PageSpeed Insights audit for a URL' })
  runPageSpeed(
    @Query('url') url?: string,
    @Query('strategy') strategy?: 'mobile' | 'desktop',
  ) {
    return this.siteKitService.runPageSpeedAudit(
      url,
      strategy === 'desktop' ? 'desktop' : 'mobile',
    );
  }
}
