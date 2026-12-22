import * as vscode from "vscode";
import { ActiveProviderType } from "../core/providers";

// The only place provider keys are read or written. Values live in the OS
// keychain via VS Code SecretStorage — never in settings, globalState, logs or
// error messages.
let secrets: vscode.SecretStorage | undefined;

export function setSecretStorage(storage: vscode.SecretStorage): void {
  secrets = storage;
}

export function secretStorageAvailable(): boolean {
  return secrets !== undefined;
}

export function providerKeyName(type: ActiveProviderType): string {
  return `shiplogue.provider.${type}.apiKey`;
}

// Manual GitHub tokens are optional: built-in editor auth is the default. When
// a user explicitly supplies one, it lives in SecretStorage, never settings.
export function manualGitHubTokenName(): string {
  return "shiplogue.github.token";
}

export async function getManualGitHubToken(): Promise<string | undefined> {
  if (!secrets) {
    return undefined;
  }
  const value = await secrets.get(manualGitHubTokenName());
  return value && value.trim() ? value.trim() : undefined;
}

export async function storeManualGitHubToken(token: string): Promise<void> {
  if (!secrets) {
    throw new Error("Secret storage is unavailable in this host.");
  }
  const trimmed = token.trim();
  if (!trimmed) {
    throw new Error("GitHub token cannot be empty.");
  }
  await secrets.store(manualGitHubTokenName(), trimmed);
}

export async function deleteManualGitHubToken(): Promise<void> {
  await secrets?.delete(manualGitHubTokenName());
}

// The endpoint a key was saved for. Every OpenAI-compatible endpoint shares one
// key slot, so the key is bound to the base URL it was entered for and is never
// sent anywhere else. Not secret, but kept beside the key so both change
// together.
export function providerEndpointName(type: ActiveProviderType): string {
  return `shiplogue.provider.${type}.endpoint`;
}

export async function getProviderKeyEndpoint(type: ActiveProviderType): Promise<string | undefined> {
  const value = await secrets?.get(providerEndpointName(type));
  return value && value.trim() ? value.trim() : undefined;
}

export async function getProviderKey(type: ActiveProviderType): Promise<string | undefined> {
  if (!secrets) {
    return undefined;
  }
  const value = await secrets.get(providerKeyName(type));
  return value && value.trim() ? value.trim() : undefined;
}

export async function storeProviderKey(
  type: ActiveProviderType,
  key: string,
  endpoint?: string,
): Promise<void> {
  if (!secrets) {
    throw new Error("Secret storage is unavailable in this host.");
  }
  // Order matters if a write fails part-way: the old key is removed before the
  // binding changes, and the new key is written last, so no step leaves a key
  // paired with an endpoint it wasn't entered for.
  await secrets.delete(providerKeyName(type));
  if (endpoint) {
    await secrets.store(providerEndpointName(type), endpoint);
  } else {
    await secrets.delete(providerEndpointName(type));
  }
  await secrets.store(providerKeyName(type), key.trim());
}

export async function deleteProviderKey(type: ActiveProviderType): Promise<void> {
  await secrets?.delete(providerKeyName(type));
  await secrets?.delete(providerEndpointName(type));
}
