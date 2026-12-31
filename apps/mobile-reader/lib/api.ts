import * as SecureStore from 'expo-secure-store';
import { DeviceEventEmitter } from 'react-native';

const TOKEN_KEY = 'aqili_reader_auth_token';

export type ReaderUser = {
  id: string;
  email: string;
  name: string;
  roles: string[];
  bio?: string;
  preferredCurrency?: 'USD' | 'KES';
};

function getApiBaseUrl(): string | null {
  const configuredUrl = process.env.EXPO_PUBLIC_AQILI_API_URL?.trim().replace(/\/+$/, '');
  if (!configuredUrl) return null;

  try {
    const url = new URL(configuredUrl);
    const localHost = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
    const normalizedPath = url.pathname.replace(/\/+$/, '');
    const allowedPath = normalizedPath === '' || normalizedPath === '/api' || normalizedPath === '/api/v1';
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !allowedPath ||
      url.search ||
      url.hash ||
      url.username ||
      url.password ||
      (process.env.NODE_ENV === 'production' && (url.protocol !== 'https:' || localHost))
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export function isApiConfigured(): boolean {
  return getApiBaseUrl() !== null;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function resolveAssetUrl(assetUrl: string | undefined): string | undefined {
  if (!assetUrl) return undefined;
  if (/^data:image\/(webp|jpeg|png);base64,/i.test(assetUrl)) return assetUrl;
  try {
    const parsed = new URL(assetUrl);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : undefined;
  } catch {
    const baseUrl = getApiBaseUrl();
    if (!baseUrl) return undefined;
    try {
      const resolved = new URL(assetUrl, baseUrl);
      return ['http:', 'https:'].includes(resolved.protocol) ? resolved.toString() : undefined;
    } catch {
      return undefined;
    }
  }
}

export async function setAuthToken(token: string | null): Promise<void> {
  if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
  else await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new ApiError('Configure EXPO_PUBLIC_AQILI_API_URL with the reachable AQILI API HTTPS origin.', 0);

  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${baseUrl}/api/v1${endpoint}`, { ...options, headers });
  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      if (response.status === 401) {
        await setAuthToken(null);
        DeviceEventEmitter.emit('aqili-reader-auth-expired');
      }
    }
    const message =
      typeof payload === 'object' && payload !== null && 'error' in payload && typeof payload.error === 'string'
        ? payload.error
        : `AQILI API request failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return payload as T;
}