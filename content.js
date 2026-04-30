const DEFAULT_SETTINGS = {
  picsumWidth: 1200,
  picsumHeight: 630,
  picsumImageMode: "keep",
  picsumImageId: "",
  picsumSeedMode: "keep",
  picsumSeed: "",
  picsumGrayscaleMode: "keep",
  picsumBlurMode: "keep",
  picsumBlur: "",
  picsumAutoRewrite: true
};

function sanitizeSize(value, fallback) {
  const num = Number.parseInt(value, 10);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}
function sanitizePositiveInt(value) {
  const num = Number.parseInt(value, 10);
  return Number.isFinite(num) && num > 0 ? String(num) : "";
}
function sanitizeBlur(value) {
  const num = Number.parseInt(value, 10);
  if (!Number.isFinite(num)) return "";
  if (num < 1) return "";
  if (num > 10) return "10";
  return String(num);
}
function isPicsumUrl(url) {
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.hostname === "picsum.photos";
  } catch {
    return false;
  }
}
function parsePicsumUrl(rawUrl) {
  try {
    const url = new URL(rawUrl, window.location.href);
    if (url.hostname !== "picsum.photos") return null;
    const parts = url.pathname.split("/").filter(Boolean);
    let imageId = "";
    let seed = "";
    let width = "";
    let height = "";
    if (parts[0] === "id" && parts.length >= 4) {
      imageId = parts[1] || "";
      width = parts[2] || "";
      height = parts[3] || "";
    } else if (parts[0] === "seed" && parts.length >= 4) {
      seed = parts[1] || "";
      width = parts[2] || "";
      height = parts[3] || "";
    } else if (parts.length >= 2) {
      width = parts[0] || "";
      height = parts[1] || "";
    }
    return {
      imageId, seed, width, height,
      grayscale: url.searchParams.has("grayscale"),
      blur: sanitizeBlur(url.searchParams.get("blur"))
    };
  } catch {
    return null;
  }
}
function buildPicsumUrl({ width, height, imageId, seed, grayscale, blur }) {
  let path = "";
  if (imageId) {
    path = `/id/${encodeURIComponent(imageId)}/${width}/${height}`;
  } else if (seed) {
    path = `/seed/${encodeURIComponent(seed)}/${width}/${height}`;
  } else {
    path = `/${width}/${height}`;
  }
  const params = new URLSearchParams();
  if (grayscale) params.append("grayscale", "");
  if (blur) params.append("blur", blur);
  const queryString = params.toString();
  return `https://picsum.photos${path}${queryString ? `?${queryString}` : ""}`;
}
async function getSettings() {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  return {
    width: sanitizeSize(settings.picsumWidth, DEFAULT_SETTINGS.picsumWidth),
    height: sanitizeSize(settings.picsumHeight, DEFAULT_SETTINGS.picsumHeight),
    imageMode: settings.picsumImageMode || "keep",
    imageId: sanitizePositiveInt(settings.picsumImageId),
    seedMode: settings.picsumSeedMode || "keep",
    seed: String(settings.picsumSeed || "").trim(),
    grayscaleMode: settings.picsumGrayscaleMode || "keep",
    blurMode: settings.picsumBlurMode || "keep",
    blur: sanitizeBlur(settings.picsumBlur),
    autoRewrite: Boolean(settings.picsumAutoRewrite)
  };
}
function mergePicsumConfig(originalConfig, settings) {
  const finalWidth = settings.width;
  const finalHeight = settings.height;
  let finalImageId = "";
  let finalSeed = "";
  if (settings.imageMode === "override") {
    finalImageId = settings.imageId || "";
  } else if (settings.imageMode === "keep") {
    finalImageId = originalConfig?.imageId || "";
  }
  if (!finalImageId) {
    if (settings.seedMode === "override") {
      finalSeed = settings.seed || "";
    } else if (settings.seedMode === "keep") {
      finalSeed = originalConfig?.seed || "";
    }
  }
  let finalGrayscale = false;
  if (settings.grayscaleMode === "on") {
    finalGrayscale = true;
  } else if (settings.grayscaleMode === "off") {
    finalGrayscale = false;
  } else {
    finalGrayscale = Boolean(originalConfig?.grayscale);
  }
  let finalBlur = "";
  if (settings.blurMode === "override") {
    finalBlur = settings.blur || "";
  } else if (settings.blurMode === "keep") {
    finalBlur = originalConfig?.blur || "";
  }
  return {
    width: finalWidth,
    height: finalHeight,
    imageId: finalImageId,
    seed: finalSeed,
    grayscale: finalGrayscale,
    blur: finalBlur
  };
}
function rewriteElementUrl(element, attribute, settings) {
  const currentValue = element.getAttribute(attribute);
  if (!currentValue || !isPicsumUrl(currentValue)) return;
  const original = parsePicsumUrl(currentValue);
  const merged = mergePicsumConfig(original, settings);
  const nextUrl = buildPicsumUrl(merged);
  if (currentValue !== nextUrl) {
    element.setAttribute(attribute, nextUrl);
    element.dataset.picsumRewritten = "true";
  }
}
async function rewritePicsumUrls(root = document) {
  const settings = await getSettings();
  if (!settings.autoRewrite) return;
  if (root.matches?.("a[href]")) rewriteElementUrl(root, "href", settings);
  if (root.matches?.("img[src]")) rewriteElementUrl(root, "src", settings);
  const links = root.querySelectorAll?.("a[href]") ?? [];
  for (const link of links) rewriteElementUrl(link, "href", settings);
  const images = root.querySelectorAll?.("img[src]") ?? [];
  for (const image of images) rewriteElementUrl(image, "src", settings);
}
async function init() {
  await rewritePicsumUrls(document);
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        rewritePicsumUrls(node);
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "sync") return;
    if (
      changes.picsumWidth || changes.picsumHeight || changes.picsumImageMode ||
      changes.picsumImageId || changes.picsumSeedMode || changes.picsumSeed ||
      changes.picsumGrayscaleMode || changes.picsumBlurMode || changes.picsumBlur ||
      changes.picsumAutoRewrite
    ) {
      rewritePicsumUrls(document);
    }
  });
}
init();
