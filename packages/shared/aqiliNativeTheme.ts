export const aqiliLightTheme = {
  colors: {
    background: '#FFFFFF',
    surface: '#F6F7FA',
    surfaceRaised: '#ECEEF3',
    border: '#E2E4EC',
    text: '#141416',
    textMuted: '#5E626E',
    accent: '#CF432E',
    accentInk: '#FFFFFF',
    accentSoft: '#FCEEEB',
    success: '#1D6B4F',
    successSoft: '#E8F4EE',
    warning: '#9A5B13',
    warningSoft: '#FDF3E5',
    danger: '#B42318',
    dangerSoft: '#FDECEC',
    iconMuted: '#7C808B',
    tabBar: 'rgba(255,255,255,0.97)',
  },
  radius: {
    control: 10,
    card: 12,
    cover: 6,
    tabBar: 24,
  },
  layout: {
    pagePadding: 20,
    tabBarHeight: 68,
  },
} as const;

export const aqiliDarkTheme = {
  colors: {
    background: '#111113',
    surface: '#1C1C20',
    surfaceRaised: '#242428',
    border: '#29292F',
    text: '#FFFFFF',
    textMuted: '#A19D97',
    accent: '#F4B49C',
    accentInk: '#111113',
    accentSoft: '#35221C',
    success: '#8ED9B6',
    successSoft: '#162C23',
    warning: '#F5C47A',
    warningSoft: '#332717',
    danger: '#F29A94',
    dangerSoft: '#351D1B',
    iconMuted: '#777780',
    tabBar: 'rgba(28,28,32,0.96)',
  },
  radius: {
    control: 10,
    card: 12,
    cover: 6,
    tabBar: 24,
  },
  layout: {
    pagePadding: 20,
    tabBarHeight: 68,
  },
} as const;

// Light (white) mode is the default across AQILI web and mobile apps.
export const aqiliNativeTheme = aqiliLightTheme;
