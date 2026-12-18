import { t } from "../locale";
import * as vscode from "vscode";
import {
  ActiveProviderType,
  PROVIDER_LABELS,
  ProviderConfig,
  ProviderError,
  adapterFor,
  normalizeBaseUrl,
  redactSecrets,
} from "../core/providers";
import { cfg } from "../config";
import {
  deleteProviderKey,
  getProviderKey,
  getProviderKeyEndpoint,
  secretStorageAvailable,
  storeProviderKey,
} from "../model/secrets";
import { BackendUnavailableError, loadProviderConfig } from "../model/registry";

// Hosted providers need a key; a local OpenAI-compatible endpoint may not.
const TYPES: ActiveProviderType[] = ["anthropic", "openai", "google", "openai-compatible"];

function labelOf(type: ActiveProviderType): string {
  return PROVIDER_LABELS[type];
}

// Display order: the currently configured provider first, so re-running the
// command edits the thing the user is already using.
function orderedTypes(): ActiveProviderType[] {
  const current = cfg().providerType;
  const rest = TYPES.filter((t) => t !== current);
  return current !== "none" && TYPES.includes(current as ActiveProviderType)
    ? [current as ActiveProviderType, ...rest]
    : TYPES;
}

async function pickType(placeHolder: string): Promise<ActiveProviderType | undefined> {
  const items = orderedTypes().map((type) => ({
    label: labelOf(type),
    description: type === cfg().providerType ? t("currently configured") : undefined,
    type,
  }));
  const picked = (await vscode.window.showQuickPick(items, { placeHolder })) as
    | { type: ActiveProviderType }
    | undefined;
  return picked?.type;
}

// Model ids that can't write a stand-up; listing them just adds noise.
const NON_CHAT = /(embedding|whisper|tts|dall-e|moderation|audio|realtime|image|transcrib)/i;

async function listModels(config: ProviderConfig): Promise<string[]> {
  try {
    const models = await adapterFor(config.type).listModels(config);
    const filtered = config.type === "openai" ? models.filter((m) => !NON_CHAT.test(m)) : models;
    return filtered.sort((a, b) => a.localeCompare(b));
  } catch (e) {
    // A model list is a convenience, not a requirement: report and let the
    // user type the id instead.
    const message = e instanceof ProviderError ? e.message : t("Could not list models.");
    void vscode.window.showWarningMessage(t("Shiplogue: {0} You can enter a model id manually.", message));
    return [];
  }
}

async function pickModel(config: ProviderConfig): Promise<string | undefined> {
  const models = await listModels(config);
  if (models.length > 0) {
    // Cancel means cancel; manual entry is the fallback when listing failed.
    return vscode.window.showQuickPick(models, {
      placeHolder: t("Which {0} model should write your stand-up?", labelOf(config.type)),
      matchOnDescription: false,
    });
  }
  const typed = await vscode.window.showInputBox({
    title: t("Shiplogue: {0} model", labelOf(config.type)),
    prompt: t("Model id to use for generating stand-ups."),
    value: cfg().providerModel,
    ignoreFocusOut: true,
    validateInput: (v) => (v.trim() ? undefined : t("A model id is required.")),
  });
  return typed?.trim() || undefined;
}

// Well-known OpenAI-compatible endpoints. Picking one pre-fills the base URL
// (still editable, e.g. for a non-default LM Studio port); "Custom" keeps the
// previous free-form flow.
interface EndpointPreset {
  label: string;
  baseUrl?: string;
  requiresKey: boolean;
}

export const COMPATIBLE_PRESETS: EndpointPreset[] = [
  { label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", requiresKey: true },
  { label: "Groq", baseUrl: "https://api.groq.com/openai/v1", requiresKey: true },
  { label: "LM Studio (local)", baseUrl: "http://localhost:1234/v1", requiresKey: false },
  { label: "Custom URL", requiresKey: false },
];

async function pickPreset(): Promise<EndpointPreset | undefined> {
  const current = normalizeBaseUrl(cfg().providerBaseUrl);
  const items = COMPATIBLE_PRESETS.map((preset) => ({
    label: preset.label,
    description:
      preset.baseUrl && normalizeBaseUrl(preset.baseUrl) === current
        ? `${preset.baseUrl} — currently configured`
        : preset.baseUrl,
    preset,
  }));
  const picked = (await vscode.window.showQuickPick(items, {
    placeHolder: t("Which OpenAI-compatible endpoint?"),
  })) as { preset: EndpointPreset } | undefined;
  return picked?.preset;
}

async function setConfigValue(key: string, value: string): Promise<void> {
  await vscode.workspace
    .getConfiguration("shiplogue")
    .update(key, value, vscode.ConfigurationTarget.Global);
}

export async function setProviderKey(): Promise<void> {
  if (!secretStorageAvailable()) {
    void vscode.window.showErrorMessage(
      t("Shiplogue: this editor does not expose secret storage, so API keys can't be saved. Use Ollama instead."),
    );
    return;
  }
  const type = await pickType(t("Which provider should write your stand-ups?"));
  if (!type) {
    return;
  }
  const label = labelOf(type);
  const previousType = cfg().providerType;
  const previousUrl = normalizeBaseUrl(cfg().providerBaseUrl);
  // Replacing a key is optional: an existing key is kept if the field is left
  // blank, so re-running this command to change models doesn't force a re-paste.
  let existingKey = await getProviderKey(type);

  // `provider.baseUrl` is shared: for a native provider it is a proxy override,
  // for openai-compatible it is the endpoint. A URL left over from a compatible
  // setup must never become the native provider's endpoint, or its key would be
  // sent there.
  const dropStaleUrl = type !== "openai-compatible" && previousType === "openai-compatible";

  let baseUrl: string | undefined;
  let keyRequired = type !== "openai-compatible";
  if (type === "openai-compatible") {
    const preset = await pickPreset();
    if (!preset) {
      return;
    }
    keyRequired = preset.requiresKey;
    const raw = await vscode.window.showInputBox({
      title: t("Shiplogue: {0} base URL", preset.label),
      prompt: t("Base URL of the OpenAI-compatible API (for example http://localhost:1234/v1)."),
      value: preset.baseUrl || cfg().providerBaseUrl || "http://localhost:1234/v1",
      ignoreFocusOut: true,
      validateInput: (v) => (/^https?:\/\/\S+$/i.test(v.trim()) ? undefined : t("Enter an http(s) URL.")),
    });
    if (!raw) {
      return;
    }
    baseUrl = normalizeBaseUrl(raw);
    // All compatible endpoints share one keychain slot. Only offer to keep a
    // key that is known to belong to this endpoint: either bound to it, or an
    // older unbound key whose configured URL is this one.
    const bound = await getProviderKeyEndpoint(type);
    const keyEndpoint = bound ? normalizeBaseUrl(bound) : previousUrl;
    if (existingKey && keyEndpoint !== baseUrl) {
      existingKey = undefined;
    }
  }

  const key = await vscode.window.showInputBox({
    title: t("Shiplogue: {0} API key", label),
    prompt:
      !keyRequired && !existingKey
        ? t("API key, if the endpoint needs one. Stored in the OS keychain, never in settings.")
        : existingKey
          ? t("A {0} key is already stored. Paste a new one, or leave blank to keep it.", label)
          : t("Paste your {0} API key. It is stored in the OS keychain (VS Code SecretStorage), never in settings or logs.", label),
    password: true,
    ignoreFocusOut: true,
    validateInput: (v) => {
      const trimmed = v.trim();
      if (!trimmed && keyRequired && !existingKey) {
        return t("A key is required for this provider.");
      }
      if (/\s/.test(trimmed)) {
        return t("Keys don't contain spaces — check for a copy/paste error.");
      }
      return undefined;
    },
  });

  // Escape (undefined) cancels. An empty string is deliberate: keep an existing
  // key, or no auth for a local endpoint.
  if (key === undefined) {
    return;
  }
  const trimmedKey = key.trim();
  const apiKey = trimmedKey || existingKey || undefined;

  // Discovery uses the candidate key in memory; nothing is persisted until the
  // user has finished or deliberately stopped at the model step.
  const config: ProviderConfig = {
    type,
    model: cfg().providerModel,
    apiKey,
    baseUrl: baseUrl || (dropStaleUrl ? undefined : cfg().providerBaseUrl) || undefined,
    maxOutputTokens: cfg().providerMaxOutputTokens,
  };
  const model = await pickModel(config);

  if (trimmedKey) {
    await storeProviderKey(type, trimmedKey, baseUrl);
  } else if (!existingKey) {
    // Keyless endpoint, or a key stored for a different endpoint: remove it so
    // it isn't sent to this one.
    await deleteProviderKey(type);
  }
  await setConfigValue("provider.type", type);
  if (baseUrl) {
    await setConfigValue("provider.baseUrl", baseUrl);
  } else if (dropStaleUrl) {
    await setConfigValue("provider.baseUrl", "");
  }

  if (!model) {
    // Keep the key and endpoint so a later run only asks for the model. If the
    // provider or endpoint changed, the previous model id belongs to something
    // else: clear it so the half-finished setup isn't treated as configured.
    if (type !== previousType || (baseUrl !== undefined && baseUrl !== previousUrl)) {
      await setConfigValue("provider.model", "");
    }
    void vscode.window.showInformationMessage(
      t("Shiplogue: {0} key saved, but no model chosen yet. Run \"Shiplogue: Set API Key\" again to finish.", label),
    );
    return;
  }

  await setConfigValue("provider.model", model);
  await setConfigValue("model.backend", "provider");

  void vscode.window.showInformationMessage(
    t("Shiplogue will use {0} — {1}. Run \"Shiplogue: Test Provider\" to check the key.", label, model),
  );
}

export async function clearProviderKey(): Promise<void> {
  if (!secretStorageAvailable()) {
    void vscode.window.showErrorMessage(t("Shiplogue: this editor does not expose secret storage."));
    return;
  }
  const type = await pickType(t("Remove the stored API key for which provider?"));
  if (!type) {
    return;
  }
  await deleteProviderKey(type);
  if (cfg().providerType === type) {
    await setConfigValue("provider.type", "none");
    await setConfigValue("model.backend", "auto");
  }
  void vscode.window.showInformationMessage(
    t("Shiplogue: removed the stored {0} key.", labelOf(type)),
  );
}

// Exercises the same adapter path generateStandup uses, without gathering
// activity: proves the key, endpoint and model id all work together.
export async function testProvider(): Promise<void> {
  let config: ProviderConfig | undefined;
  try {
    config = await loadProviderConfig();
  } catch (e) {
    config = undefined;
  }
  if (!config) {
    const message =
      "No provider is configured. Run \"Shiplogue: Set API Key\" first, or switch shiplogue.model.backend to 'auto'.";
    void vscode.window.showErrorMessage(`Shiplogue: ${message}`);
    return;
  }

  const label = labelOf(config.type);
  // Reasoning models spend output tokens on hidden thinking before the answer
  // starts. A 16-token probe is spent entirely on that CoT and always reports a
  // failure, so probe with a realistic budget (and honour a larger user cap).
  const probeBudget = Math.max(cfg().providerMaxOutputTokens, 512);
  try {
    const res = await adapterFor(config.type).generate(
      {
        prompt: "Reply with the single word OK.",
        temperature: 0,
        maxTokens: probeBudget,
      },
      config,
    );
    void vscode.window.showInformationMessage(
      t("Shiplogue: {0} works — {1} replied \"{2}\".", label, config.model, redactSecrets(res.text).slice(0, 40)),
    );
  } catch (e) {
    const message =
      e instanceof ProviderError || e instanceof BackendUnavailableError
        ? e.message
        : `Something went wrong: ${(e as Error)?.message ?? e}`;
    void vscode.window.showErrorMessage(`Shiplogue: ${redactSecrets(message)}`);
  }
}
