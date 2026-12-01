import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module.js';
import { RedisModule } from './redis/redis.module.js';
import { MatchesModule } from './matches/matches.module.js';
import { TeamsModule } from './teams/teams.module.js';
import { PlayersModule } from './players/players.module.js';
import { LiveModule } from './live/live.module.js';
import { HealthModule } from './health/health.module.js';
import { PslModule } from './psl/psl.module.js';
import { ToursModule } from './tours/tours.module.js';
import { TournamentsModule } from './tournaments/tournaments.module.js';
import { SchedulesModule } from './schedules/schedules.module.js';
import { HeadToHeadModule } from './head-to-head/head-to-head.module.js';
import { AuthModule } from './auth/auth.module.js';
import { NewsModule } from './news/news.module.js';
import { StreamsModule } from './streams/streams.module.js';
import { SharingModule } from './sharing/sharing.module.js';
import { FavoritesModule } from './favorites/favorites.module.js';
import { CommentsModule } from './comments/comments.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { AdminModule } from './admin/admin.module.js';
import { SearchModule } from './search/search.module.js';
import { PredictionsModule } from './predictions/predictions.module.js';
import { OddsModule } from './odds/odds.module.js';
import { AssistantModule } from './assistant/assistant.module.js';
import { MediaModule } from './media/media.module.js';
import { NewsletterModule } from './newsletter/newsletter.module.js';
import { ContactModule } from './contact/contact.module.js';
import { GalleryModule } from './gallery/gallery.module.js';
import { SiteSettingsModule } from './site-settings/site-settings.module.js';
import { AdSenseModule } from './adsense/adsense.module.js';
import { SportradarModule } from './sportradar/sportradar.module.js';
import { RequestLogger } from './common/request-logger.middleware.js';
import { MetricsModule } from './common/metrics.module.js';
import { LandingModule } from './landing/landing.module.js';
import { RssFeedsModule } from './rss-feeds/rss-feeds.module.js';
import { EditorialModule } from './editorial/editorial.module.js';
import { SiteKitModule } from './site-kit/site-kit.module.js';
import { YoutubeVideosModule } from './youtube-videos/youtube-videos.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        throttlers: [
          {
            ttl: cfg.get('RATE_LIMIT_TTL', 60) * 1000,
            limit: cfg.get('RATE_LIMIT_MAX', 100),
          },
        ],
      }),
    }),
    PrismaModule,
    RedisModule,
    SportradarModule,
    HealthModule,
    MatchesModule,
    TeamsModule,
    PlayersModule,
    LiveModule,
    PslModule,
    ToursModule,
    TournamentsModule,
    SchedulesModule,
    HeadToHeadModule,
    AuthModule,
    NewsModule,
    StreamsModule,
    SharingModule,
    FavoritesModule,
    CommentsModule,
    NotificationsModule,
    AdminModule,
    SearchModule,
    PredictionsModule,
    OddsModule,
    AssistantModule,
    MediaModule,
    NewsletterModule,
    ContactModule,
    GalleryModule,
    SiteSettingsModule,
    AdSenseModule,
    MetricsModule,
    LandingModule,
    RssFeedsModule,
    EditorialModule,
    SiteKitModule,
    YoutubeVideosModule,
  ],
  providers: [
    RequestLogger,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLogger).forRoutes('*');
  }
}
