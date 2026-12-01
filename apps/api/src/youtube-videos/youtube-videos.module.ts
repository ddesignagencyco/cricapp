import { Module } from '@nestjs/common';
import {
  YoutubeVideosAdminController,
  YoutubeVideosPublicController,
} from './youtube-videos.controller.js';
import { YoutubeVideosService } from './youtube-videos.service.js';

@Module({
  controllers: [YoutubeVideosPublicController, YoutubeVideosAdminController],
  providers: [YoutubeVideosService],
  exports: [YoutubeVideosService],
})
export class YoutubeVideosModule {}
