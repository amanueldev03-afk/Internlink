// Shared Axios instance configured with API base URL, credentials for Better-Auth cookies, and error formatting.
import axios, { AxiosError } from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');

export const apiClient = axios.create({
  // Empty string uses Vite's /api dev proxy (same-origin cookies); explicit URL works in production.
  baseURL: API_BASE_URL || (import.meta.env.DEV ? '' : 'http://localhost:3001'),
  withCredentials: true,
  timeout: 20_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{
      error?: { message?: string };
      message?: string;
    }>;
    return (
      axiosErr.response?.data?.error?.message ??
      axiosErr.response?.data?.message ??
      axiosErr.message ??
      fallback
    );
  }
  if (error instanceof Error) return error.message;
  return fallback;
}
