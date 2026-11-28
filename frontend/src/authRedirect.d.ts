export type AuthRedirectFlow = "signup" | "recovery" | "oauth" | "callback";

export interface AuthRedirectEnvironment {
  baseUrl: string;
  origin: string;
  publicSiteUrl?: string;
  isProduction: boolean;
}

export function getAuthRedirectUrl(
  flow: AuthRedirectFlow,
  environment: AuthRedirectEnvironment,
): string;

export function clearAuthCallbackUrl(): void;
export function hasAuthCallbackError(): boolean;
