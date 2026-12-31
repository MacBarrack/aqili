export const aqiliLightTheme = {
  colors: {
    background: '#FFFFFF',
    surface: '#FAF9F7',
    surfaceRaised: '#F3F1EC',
    border: '#E6E4DF',
    text: '#111111',
    textMuted: '#6A6761',
    accent: '#D88B6D',
    accentSoftFill: '#F4B49C',
    accentInk: '#111111',
    accentSoft: '#FDEEE7',
    success: '#1E8E5A',
    successSoft: '#EAF7F0',
    warning: '#D88B6D',
    warningSoft: '#FDEEE7',
    danger: '#DC2626',
    dangerSoft: '#FEF2F2',
    iconMuted: '#7B7A74',
    tabBar: '#FFFFFF',
  },
  radius: {
    control: 12,
    card: 18,
    cover: 8,
    tabBar: 26,
  },
  layout: {
    pagePadding: 20,
    tabBarHeight: 68,
  },
} as const;

export const aqiliDarkTheme = {
  colors: {
    background: '#050505',
    surface: '#111111',
    surfaceRaised: '#1A1A1A',
    border: '#262626',
    text: '#FFFFFF',
    textMuted: '#9A9A9A',
    accent: '#F4B49C',
    accentSoftFill: '#F4B49C',
    accentInk: '#111111',
    accentSoft: '#261C18',
    success: '#4ADE80',
    successSoft: '#0E2418',
    warning: '#F4B49C',
    warningSoft: '#261C18',
    danger: '#F87171',
    dangerSoft: '#2A1212',
    iconMuted: '#737373',
    tabBar: 'rgba(17,17,17,0.96)',
  },
  radius: {
    control: 12,
    card: 18,
    cover: 8,
    tabBar: 26,
  },
  layout: {
    pagePadding: 20,
    tabBarHeight: 68,
  },
} as const;

// Light (white) mode is the default across AQILI web and mobile apps.
export const aqiliNativeTheme = aqiliLightTheme;
