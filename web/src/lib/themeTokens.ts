export interface SemanticColorScheme {
  background: string;
  onBackground: string;
  surface: string;
  surfaceDim: string;
  surfaceBright: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;
  textSecondary: string;
  primary: string;
  onPrimary: string;
  primaryHover: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  outline: string;
  outlineVariant: string;
  disabledSurface: string;
  disabledText: string;
  focusRing: string;
  success: string;
  onSuccess: string;
  successContainer: string;
  onSuccessContainer: string;
  warning: string;
  onWarning: string;
  warningContainer: string;
  onWarningContainer: string;
  danger: string;
  onDanger: string;
  dangerContainer: string;
  onDangerContainer: string;
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
}

export const ORGANIC_LIGHT_TOKENS: SemanticColorScheme = {
  background: "#FFF8F0",
  onBackground: "#1E1B16",
  surface: "#FFF8F0",
  surfaceDim: "#DFD9D0",
  surfaceBright: "#FFF8F0",
  surfaceContainerLowest: "#FFFFFF",
  surfaceContainerLow: "#F9F3EA",
  surfaceContainer: "#F4EDE4",
  surfaceContainerHigh: "#EEE7DE",
  surfaceContainerHighest: "#E8E2D9",
  onSurface: "#1E1B16",
  surfaceVariant: "#E4EDE5",
  onSurfaceVariant: "#3D453E",
  textSecondary: "#526158",
  primary: "#144227",
  onPrimary: "#FFFFFF",
  primaryHover: "#1E5634",
  primaryContainer: "#2D5A3D",
  onPrimaryContainer: "#E8F5EB",
  secondary: "#2E543B",
  onSecondary: "#FFFFFF",
  secondaryContainer: "#E4EDE5",
  onSecondaryContainer: "#183623",
  tertiary: "#6E3211",
  onTertiary: "#FFFFFF",
  tertiaryContainer: "#FFE4D1",
  onTertiaryContainer: "#4D2007",
  outline: "#6D756D",
  outlineVariant: "#C1C9C0",
  disabledSurface: "#E8E2D9",
  disabledText: "#5B574F",
  focusRing: "#144227",
  success: "#047857",
  onSuccess: "#FFFFFF",
  successContainer: "#ECFDF5",
  onSuccessContainer: "#064E3B",
  warning: "#B45309",
  onWarning: "#FFFFFF",
  warningContainer: "#FFFBEB",
  onWarningContainer: "#78350F",
  danger: "#B91C1C",
  onDanger: "#FFFFFF",
  dangerContainer: "#FFDAD6",
  onDangerContainer: "#93000B",
  inverseSurface: "#33302A",
  inverseOnSurface: "#F6F0E7",
  inversePrimary: "#A1D2AD",
};

export const ORGANIC_DARK_TOKENS: SemanticColorScheme = {
  background: "#15130E",
  onBackground: "#E8E2D9",
  surface: "#15130E",
  surfaceDim: "#15130E",
  surfaceBright: "#3C3933",
  surfaceContainerLowest: "#100E09",
  surfaceContainerLow: "#1E1B16",
  surfaceContainer: "#24211B",
  surfaceContainerHigh: "#2E2A23",
  surfaceContainerHighest: "#38342D",
  onSurface: "#E8E2D9",
  surfaceVariant: "#24382A",
  onSurfaceVariant: "#C7D2C7",
  textSecondary: "#B4C2B6",
  primary: "#A1D2AD",
  onPrimary: "#07381E",
  primaryHover: "#B5DFBF",
  primaryContainer: "#244D34",
  onPrimaryContainer: "#D6F2DC",
  secondary: "#B4D6BC",
  onSecondary: "#12301D",
  secondaryContainer: "#24382A",
  onSecondaryContainer: "#D3EBDA",
  tertiary: "#F6C2A1",
  onTertiary: "#4A2007",
  tertiaryContainer: "#4F2B16",
  onTertiaryContainer: "#FFE4D1",
  outline: "#8B938B",
  outlineVariant: "#3D453E",
  disabledSurface: "#2E2A23",
  disabledText: "#9E988E",
  focusRing: "#A1D2AD",
  success: "#34D399",
  onSuccess: "#022C22",
  successContainer: "#064E3B",
  onSuccessContainer: "#A7F3D0",
  warning: "#FBBF24",
  onWarning: "#451A03",
  warningContainer: "#78350F",
  onWarningContainer: "#FDE68A",
  danger: "#FFB4AB",
  onDanger: "#690005",
  dangerContainer: "#93000B",
  onDangerContainer: "#FFDAD6",
  inverseSurface: "#E8E2D9",
  inverseOnSurface: "#33302A",
  inversePrimary: "#144227",
};

/**
 * bKash payment gateway brand colors — reserved strictly for bKash payment CTAs,
 * bKash callback badges, and checkout verification banners.
 */
export const BKASH_BRAND_TOKENS = {
  brand: "#E2136E",
  brandHover: "#C81061",
  onBrand: "#FFFFFF",
} as const;

export const ORGANIC_GEOMETRY = {
  radius: {
    icon: "12px",
    button: "16px",
    card: "20px",
    featureCard: "24px",
    pill: "9999px",
  },
  spacing: {
    gutterXs: "4px",
    gutterSm: "8px",
    gutterMd: "16px",
    gutterLg: "20px",
    gutterXl: "24px",
    section: "24px",
    pageMargin: "20px",
  },
  touchTarget: {
    minimum: "48px",
    primary: "56px",
    easyView: "72px",
  },
} as const;

export const ORGANIC_MOTION = {
  stateChangeDuration: "140ms",
  stateChangeEasing: "ease-out",
  surfaceEnterDuration: "240ms",
  surfaceEnterEasing: "cubic-bezier(0.2, 0, 0, 1)",
} as const;
