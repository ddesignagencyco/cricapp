export interface OfficialCricketChannelSeed {
  name: string;
  channelId: string;
  handle: string;
  teamName: string | null;
}

export const OFFICIAL_CRICKET_CHANNELS: OfficialCricketChannelSeed[] = [
  { name: 'ICC', channelId: 'UCt2JXOLNxqry7B_4rRZME3Q', handle: '@ICC', teamName: null },
  { name: 'ACC', channelId: 'UC7ITT3ooYWDYY_ehIUbt6eg', handle: '@AsianCricketCouncilTV', teamName: null },
  { name: 'ECN', channelId: 'UCzpKcXOP32CxF-X6iTpM7EQ', handle: '@europeancricketnetwork', teamName: null },
  { name: 'PCB', channelId: 'UCiWrjBhlICf_L_RK5y6Vrxw', handle: '@pakistancricket', teamName: 'Pakistan' },
  { name: 'Pakistan Super League', channelId: 'UCpNzXJ5jpcJojC5mHQvGA8w', handle: '@PakistanSuperLeagueOfficial', teamName: 'PSL' },
  { name: 'Cricket Australia', channelId: 'UCkBY0aHJP9BwjZLDYxAQrKg', handle: '@cricketcomau', teamName: 'Australia' },
  { name: 'ECB', channelId: 'UCz1D0n02BR3t51KuBOPmfTQ', handle: '@officialenglandcricket', teamName: 'England' },
  { name: 'New Zealand Cricket', channelId: 'UCuKowzPg2-A0FcmyPa3yWug', handle: '@nzctv', teamName: 'New Zealand' },
  { name: 'Cricket South Africa', channelId: 'UCzevPCfP7MtRqOB0ZkU5cwg', handle: '@cricketsatv', teamName: 'South Africa' },
  { name: 'Sri Lanka Cricket', channelId: 'UCJA-NQ4MtcRIog66wziD8fA', handle: '@srilankacricket', teamName: 'Sri Lanka' },
  { name: 'Windies Cricket', channelId: 'UC2MHTOXktfTK26aDKyQs3cQ', handle: '@WindiesCricket', teamName: 'West Indies' },
  { name: 'Bangladesh Cricket', channelId: 'UC0gsMYK1dqQ5KqOQfavVNkg', handle: '@bcbtigercricket', teamName: 'Bangladesh' },
  { name: 'Afghanistan Cricket', channelId: 'UCdFZnFf0nGeync5_gLJvcfg', handle: '@ACBofficial', teamName: 'Afghanistan' },
  { name: 'Zimbabwe Cricket', channelId: 'UCe-5I6Hd1Oxy9xke1a_LIaQ', handle: '@zimbabwecricket431', teamName: 'Zimbabwe' },
  { name: 'Sports Central DRM', channelId: 'UC-fzWbU1zavz77kP1gPPdSg', handle: '@SportsCentralOfficial', teamName: 'Pakistan' },
  { name: 'Tamasha Sports', channelId: 'UCX49tdEOWfOrkBiwZ9VX2GQ', handle: '@tamasha.digital', teamName: 'Pakistan' },
  { name: 'Cricket Nepal', channelId: 'UClpu0IX_KhT4IlQzmEs76sg', handle: '@cricketassociationofnepal', teamName: 'Nepal' },
  { name: 'Cricket Scotland', channelId: 'UC-PTVoMuQbduPiUguSVaqfA', handle: '@CricketScotlandTV', teamName: 'Scotland' },
  { name: 'Cricket Netherlands', channelId: 'UCvBdh4MaNoWRCwJDaUrO-BQ', handle: '@KNCBCricket', teamName: 'Netherlands' },
  { name: 'Emirates Cricket', channelId: 'UCiU6arECb1-EkweiXnCUpPw', handle: '@EmiratesCricketOfficial', teamName: 'UAE' },
  { name: 'Cricket Namibia', channelId: 'UCtQjXG3rS5XmFfX-4mOA-MQ', handle: '@cricketnamibia3358', teamName: 'Namibia' },
];
