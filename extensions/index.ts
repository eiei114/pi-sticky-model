import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import {
  setStickyModel,
  getStickyModel,
  clearStickyModel,
  copyStickyModel,
  type StickyModelRef,
} from "../lib/sticky-model.ts";

const STATUS_KEY = "sticky-model";

/** Status text for a stored ref: the thinking level joins the bar when present. */
function stickyStatusText(ref: StickyModelRef): string {
  const model = `sticky: ${ref.provider}/${ref.model}`;
  return ref.thinkingLevel === undefined
    ? model
    : `${model} (thinking: ${ref.thinkingLevel})`;
}

export default function (pi: ExtensionAPI) {
  let activeSessionKey = "__default__";
  const sessionKey = (ctx: { sessionManager?: { getSessionFile(): string | undefined } }) =>
    (typeof ctx.sessionManager?.getSessionFile === "function"
      ? ctx.sessionManager.getSessionFile()
      : undefined) ?? "__default__";

  // Capture model on explicit user selection
  pi.on("model_select", async (event, ctx) => {
    activeSessionKey = sessionKey(ctx);
    if (event.source === "restore") return; // don't re-sticky a restored model

    const ref: StickyModelRef = {
      provider: event.model.provider,
      model: event.model.id,
      thinkingLevel: pi.getThinkingLevel(),
    };
    setStickyModel(ref, sessionKey(ctx));
    if (ctx.hasUI) {
      ctx.ui.setStatus(STATUS_KEY, stickyStatusText(ref));
    }
  });

  // Capture explicit thinking changes independently from model selection so a
  // replacement tab inherits the complete model configuration.
  pi.on("thinking_level_select", async (event, ctx) => {
    activeSessionKey = sessionKey(ctx);
    if (!ctx.model) return;
    const ref: StickyModelRef = {
      provider: ctx.model.provider,
      model: ctx.model.id,
      thinkingLevel: event.level,
    };
    setStickyModel(ref, sessionKey(ctx));
    if (ctx.hasUI) {
      ctx.ui.setStatus(STATUS_KEY, stickyStatusText(ref));
    }
  });

  // Restore sticky model on session transitions
  pi.on("session_start", async (event, ctx) => {
    activeSessionKey = sessionKey(ctx);
    if (event.reason === "startup") return; // respect settings.json default

    const currentSessionKey = activeSessionKey;
    if ((event.reason === "new" || event.reason === "fork") && event.previousSessionFile) {
      copyStickyModel(event.previousSessionFile, currentSessionKey);
    }
    const sticky = getStickyModel(currentSessionKey);
    if (!sticky) {
      if (ctx.hasUI) ctx.ui.setStatus(STATUS_KEY, undefined);
      return;
    }

    // Find the model in the registry to get the full Model object
    const model = ctx.modelRegistry.find(sticky.provider, sticky.model);
    if (!model) {
      if (ctx.hasUI) {
        ctx.ui.setStatus(STATUS_KEY, undefined);
        ctx.ui.notify(
          `pi-sticky-model: saved model ${sticky.provider}/${sticky.model} not found in registry, falling back to default.`,
          "warning",
        );
      }
      return;
    }

    let restored = false;
    try {
      restored = await pi.setModel(model);
    } catch {
      // A rejected restore follows the same non-fatal path as a false result.
    }
    if (restored && sticky.thinkingLevel !== undefined) {
      pi.setThinkingLevel(sticky.thinkingLevel);
    }
    if (ctx.hasUI) {
      if (restored) {
        ctx.ui.setStatus(STATUS_KEY, stickyStatusText(sticky));
        ctx.ui.notify(
          `Restored sticky model: ${sticky.provider}/${sticky.model}`,
          "info",
        );
      } else {
        ctx.ui.setStatus(STATUS_KEY, undefined);
        ctx.ui.notify(
          `pi-sticky-model: failed to restore ${sticky.provider}/${sticky.model}`,
          "warning",
        );
      }
    }
  });

  pi.on("session_shutdown", async (event, ctx) => {
    // Keep the old session's value during /new, /resume, and /fork so the
    // replacement session can inherit only from its own predecessor.
    if (!event.reason || event.reason === "quit") {
      // Session replacement invalidates the old extension context before
      // shutdown handlers can run. Use the key captured while it was active.
      clearStickyModel(activeSessionKey);
    }
  });
}
