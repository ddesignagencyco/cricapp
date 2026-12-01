import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  EMPTY_AD_CONFIG,
  normalizeAdConfig,
  toAdConfigJson,
  type AdConfig,
  type AdPlacementConfig,
} from './ad.config.js';
import type { SiteSocialLinkDto, UpdateSiteSettingsDto } from './dto/site-settings.dto.js';

export interface SiteKitConfig {
  gaMeasurementId: string | null;
  gtmContainerId: string | null;
  searchConsoleToken: string | null;
  ga4PropertyId: string | null;
  searchConsoleSiteUrl: string | null;
}

export function normalizeSiteKitConfig(raw: unknown): SiteKitConfig {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  return {
    gaMeasurementId: str(obj.gaMeasurementId),
    gtmContainerId: str(obj.gtmContainerId),
    searchConsoleToken: str(obj.searchConsoleToken),
    ga4PropertyId: str(obj.ga4PropertyId),
    searchConsoleSiteUrl: str(obj.searchConsoleSiteUrl),
  };
}

export type SiteSettingsView = {
  email: string | null;
  supportEmail: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  mapsUrl: string | null;
  workingHours: string | null;
  socials: SiteSocialLinkDto[];
  ads: AdConfig;
  siteKit: SiteKitConfig;
  updatedAt: string | null;
};

const SETTINGS_ID = 'default';

type AdPlacementPatch = { enabled?: boolean; slotId?: string | null };

/**
 * Merges placement overrides per key, and per field within a key. A flat spread
 * would be wrong: re-enabling one placement sends only `{ enabled: true }`, and
 * a flat merge would drop the ad unit id the admin configured for it.
 */
function mergePlacements(
  base: Record<string, AdPlacementConfig>,
  incoming: Record<string, AdPlacementPatch>,
): Record<string, AdPlacementConfig> {
  const merged: Record<string, AdPlacementConfig> = { ...base };
  for (const [key, patch] of Object.entries(incoming)) {
    const existing = merged[key];
    merged[key] = {
      enabled: patch.enabled ?? existing?.enabled ?? true,
      slotId: patch.slotId !== undefined ? patch.slotId : (existing?.slotId ?? null),
    };
  }
  return merged;
}

@Injectable()
export class SiteSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  private toView(row: {
    email: string | null;
    supportEmail: string | null;
    phone: string | null;
    whatsapp: string | null;
    address: string | null;
    city: string | null;
    country: string | null;
    mapsUrl: string | null;
    workingHours: string | null;
    socials: Prisma.JsonValue;
    ads: Prisma.JsonValue;
    siteKit?: Prisma.JsonValue;
    updatedAt: Date;
  } | null): SiteSettingsView {
    const socials = Array.isArray(row?.socials)
      ? (row!.socials as unknown as SiteSocialLinkDto[])
      : [];
    return {
      email: row?.email ?? null,
      supportEmail: row?.supportEmail ?? null,
      phone: row?.phone ?? null,
      whatsapp: row?.whatsapp ?? null,
      address: row?.address ?? null,
      city: row?.city ?? null,
      country: row?.country ?? null,
      mapsUrl: row?.mapsUrl ?? null,
      workingHours: row?.workingHours ?? null,
      socials,
      ads: normalizeAdConfig(row?.ads),
      siteKit: normalizeSiteKitConfig(row?.siteKit),
      updatedAt: row?.updatedAt?.toISOString() ?? null,
    };
  }

  async getPublic(): Promise<SiteSettingsView> {
    const row = await this.prisma.siteSettings.findUnique({ where: { id: SETTINGS_ID } });
    return this.toView(row);
  }

  async update(dto: UpdateSiteSettingsDto): Promise<SiteSettingsView> {
    const socials =
      dto.socials?.filter((s) => s.platform?.trim() && s.value?.trim()) ?? undefined;

    // A partial ads payload merges over the stored config so toggling one
    // placement from the admin screen cannot drop the other 24.
    let ads: AdConfig | undefined;
    if (dto.ads !== undefined) {
      const current = await this.prisma.siteSettings.findUnique({
        where: { id: SETTINGS_ID },
        select: { ads: true },
      });
      const base = current ? normalizeAdConfig(current.ads) : { ...EMPTY_AD_CONFIG };
      const incomingAdsterra =
        dto.ads.adsterra && typeof dto.ads.adsterra === 'object'
          ? (dto.ads.adsterra as Record<string, unknown>)
          : null;
      ads = normalizeAdConfig({
        ...base,
        ...(dto.ads.mode !== undefined ? { mode: dto.ads.mode } : {}),
        ...(dto.ads.clientId !== undefined ? { clientId: dto.ads.clientId } : {}),
        ...(dto.ads.defaultSlots !== undefined
          ? { defaultSlots: { ...base.defaultSlots, ...dto.ads.defaultSlots } }
          : {}),
        ...(dto.ads.placements !== undefined
          ? { placements: mergePlacements(base.placements, dto.ads.placements) }
          : {}),
        ...(dto.ads.gamblingAds !== undefined ? { gamblingAds: dto.ads.gamblingAds } : {}),
        ...(incomingAdsterra
          ? {
              adsterra: {
                ...base.adsterra,
                ...(incomingAdsterra.scriptHost !== undefined
                  ? { scriptHost: incomingAdsterra.scriptHost }
                  : {}),
                ...(incomingAdsterra.socialBarUrl !== undefined
                  ? { socialBarUrl: incomingAdsterra.socialBarUrl }
                  : {}),
                ...(incomingAdsterra.popunderUrl !== undefined
                  ? { popunderUrl: incomingAdsterra.popunderUrl }
                  : {}),
                ...(incomingAdsterra.defaultKeys && typeof incomingAdsterra.defaultKeys === 'object'
                  ? {
                      defaultKeys: {
                        ...base.adsterra.defaultKeys,
                        ...(incomingAdsterra.defaultKeys as Record<string, unknown>),
                      },
                    }
                  : {}),
                ...(incomingAdsterra.placements && typeof incomingAdsterra.placements === 'object'
                  ? {
                      placements: {
                        ...base.adsterra.placements,
                        ...(incomingAdsterra.placements as Record<string, unknown>),
                      },
                    }
                  : {}),
              },
            }
          : {}),
      });
    }

    let siteKit: SiteKitConfig | undefined;
    if (dto.siteKit !== undefined) {
      const current = await this.prisma.siteSettings.findUnique({
        where: { id: SETTINGS_ID },
        select: { siteKit: true },
      });
      const base = normalizeSiteKitConfig(current?.siteKit);
      siteKit = normalizeSiteKitConfig({
        ...base,
        ...(dto.siteKit.gaMeasurementId !== undefined ? { gaMeasurementId: dto.siteKit.gaMeasurementId } : {}),
        ...(dto.siteKit.gtmContainerId !== undefined ? { gtmContainerId: dto.siteKit.gtmContainerId } : {}),
        ...(dto.siteKit.searchConsoleToken !== undefined ? { searchConsoleToken: dto.siteKit.searchConsoleToken } : {}),
        ...(dto.siteKit.ga4PropertyId !== undefined ? { ga4PropertyId: dto.siteKit.ga4PropertyId } : {}),
        ...(dto.siteKit.searchConsoleSiteUrl !== undefined ? { searchConsoleSiteUrl: dto.siteKit.searchConsoleSiteUrl } : {}),
      });
    }

    const row = await this.prisma.siteSettings.upsert({
      where: { id: SETTINGS_ID },
      create: {
        id: SETTINGS_ID,
        email: dto.email?.trim() || null,
        supportEmail: dto.supportEmail?.trim() || null,
        phone: dto.phone?.trim() || null,
        whatsapp: dto.whatsapp?.trim() || null,
        address: dto.address?.trim() || null,
        city: dto.city?.trim() || null,
        country: dto.country?.trim() || null,
        mapsUrl: dto.mapsUrl?.trim() || null,
        workingHours: dto.workingHours?.trim() || null,
        socials: (socials ?? []) as unknown as Prisma.InputJsonValue,
        ads: toAdConfigJson(ads ?? { ...EMPTY_AD_CONFIG }),
        siteKit: (siteKit ?? normalizeSiteKitConfig({})) as unknown as Prisma.InputJsonValue,
      },
      update: {
        ...(dto.email !== undefined ? { email: dto.email.trim() || null } : {}),
        ...(dto.supportEmail !== undefined
          ? { supportEmail: dto.supportEmail.trim() || null }
          : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
        ...(dto.whatsapp !== undefined ? { whatsapp: dto.whatsapp.trim() || null } : {}),
        ...(dto.address !== undefined ? { address: dto.address.trim() || null } : {}),
        ...(dto.city !== undefined ? { city: dto.city.trim() || null } : {}),
        ...(dto.country !== undefined ? { country: dto.country.trim() || null } : {}),
        ...(dto.mapsUrl !== undefined ? { mapsUrl: dto.mapsUrl.trim() || null } : {}),
        ...(dto.workingHours !== undefined
          ? { workingHours: dto.workingHours.trim() || null }
          : {}),
        ...(socials !== undefined
          ? { socials: socials as unknown as Prisma.InputJsonValue }
          : {}),
        ...(ads !== undefined ? { ads: toAdConfigJson(ads) } : {}),
        ...(siteKit !== undefined
          ? { siteKit: siteKit as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });

    return this.toView(row);
  }
}
