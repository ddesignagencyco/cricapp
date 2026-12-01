import { Module } from '@nestjs/common';
import { SiteSettingsModule } from '../site-settings/site-settings.module.js';
import { SiteKitController } from './site-kit.controller.js';
import { SiteKitService } from './site-kit.service.js';

@Module({
  imports: [SiteSettingsModule],
  controllers: [SiteKitController],
  providers: [SiteKitService],
  exports: [SiteKitService],
})
export class SiteKitModule {}
