const presetSelect = document.getElementById("preset");
const widthInput = document.getElementById("width");
const heightInput = document.getElementById("height");
const imageModeSelect = document.getElementById("imageMode");
const imageIdInput = document.getElementById("imageId");
const seedModeSelect = document.getElementById("seedMode");
const seedInput = document.getElementById("seed");
const grayscaleModeSelect = document.getElementById("grayscaleMode");
const blurModeSelect = document.getElementById("blurMode");
const blurInput = document.getElementById("blur");
const autoRewriteInput = document.getElementById("autoRewrite");
const saveBtn = document.getElementById("saveBtn");
const openBtn = document.getElementById("openBtn");
const convertCurrentBtn = document.getElementById("convertCurrentBtn");
const previewUrl = document.getElementById("previewUrl");

const DEFAULT_SETTINGS = {
  picsumWidth: 1200,
  picsumHeight: 630,
  picsumPreset: "1200x630",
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
function buildDirectPicsumUrl({
  width, height, imageMode, imageId, seedMode, seed, grayscaleMode, blurMode, blur
}) {
  let finalImageId = "";
  let finalSeed = "";
  if (imageMode === "override" && imageId) {
    finalImageId = imageId;
  } else if (seedMode === "override" && seed) {
    finalSeed = seed;
  }
  let path = "";
  if (finalImageId) {
    path = `/id/${encodeURIComponent(finalImageId)}/${width}/${height}`;
  } else if (finalSeed) {
    path = `/seed/${encodeURIComponent(finalSeed)}/${width}/${height}`;
  } else {
    path = `/${width}/${height}`;
  }
  const params = new URLSearchParams();
  if (grayscaleMode === "on") params.append("grayscale", "");
  if (blurMode === "override" && blur) params.append("blur", blur);
  const queryString = params.toString();
  return `https://picsum.photos${path}${queryString ? `?${queryString}` : ""}`;
}
function updatePreview() {
  const width = sanitizeSize(widthInput.value, DEFAULT_SETTINGS.picsumWidth);
  const height = sanitizeSize(heightInput.value, DEFAULT_SETTINGS.picsumHeight);
  const imageMode = imageModeSelect.value;
  const imageId = sanitizePositiveInt(imageIdInput.value);
  const seedMode = seedModeSelect.value;
  const seed = seedInput.value.trim();
  const grayscaleMode = grayscaleModeSelect.value;
  const blurMode = blurModeSelect.value;
  const blur = sanitizeBlur(blurInput.value);
  previewUrl.textContent = buildDirectPicsumUrl({
    width, height, imageMode, imageId, seedMode, seed, grayscaleMode, blurMode, blur
  });
}
async function restoreSettings() {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  widthInput.value = settings.picsumWidth;
  heightInput.value = settings.picsumHeight;
  presetSelect.value = settings.picsumPreset;
  imageModeSelect.value = settings.picsumImageMode;
  imageIdInput.value = settings.picsumImageId;
  seedModeSelect.value = settings.picsumSeedMode;
  seedInput.value = settings.picsumSeed;
  grayscaleModeSelect.value = settings.picsumGrayscaleMode;
  blurModeSelect.value = settings.picsumBlurMode;
  blurInput.value = settings.picsumBlur;
  autoRewriteInput.checked = Boolean(settings.picsumAutoRewrite);
  updatePreview();
}
async function saveSettings() {
  const payload = {
    picsumWidth: sanitizeSize(widthInput.value, DEFAULT_SETTINGS.picsumWidth),
    picsumHeight: sanitizeSize(heightInput.value, DEFAULT_SETTINGS.picsumHeight),
    picsumPreset: presetSelect.value || "",
    picsumImageMode: imageModeSelect.value,
    picsumImageId: sanitizePositiveInt(imageIdInput.value),
    picsumSeedMode: seedModeSelect.value,
    picsumSeed: seedInput.value.trim(),
    picsumGrayscaleMode: grayscaleModeSelect.value,
    picsumBlurMode: blurModeSelect.value,
    picsumBlur: sanitizeBlur(blurInput.value),
    picsumAutoRewrite: autoRewriteInput.checked
  };
  await chrome.storage.sync.set(payload);
  return payload;
}
presetSelect.addEventListener("change", () => {
  const value = presetSelect.value;
  if (!value) return;
  const [width, height] = value.split("x").map(Number);
  widthInput.value = width;
  heightInput.value = height;
  updatePreview();
});
[
  widthInput, heightInput, imageModeSelect, imageIdInput, seedModeSelect, seedInput,
  grayscaleModeSelect, blurModeSelect, blurInput, autoRewriteInput
].forEach((element) => {
  element.addEventListener("input", updatePreview);
  element.addEventListener("change", updatePreview);
});
saveBtn.addEventListener("click", async () => { await saveSettings(); });
openBtn.addEventListener("click", async () => {
  const settings = await saveSettings();
  const url = buildDirectPicsumUrl({
    width: settings.picsumWidth,
    height: settings.picsumHeight,
    imageMode: settings.picsumImageMode,
    imageId: settings.picsumImageId,
    seedMode: settings.picsumSeedMode,
    seed: settings.picsumSeed,
    grayscaleMode: settings.picsumGrayscaleMode,
    blurMode: settings.picsumBlurMode,
    blur: settings.picsumBlur
  });
  chrome.tabs.create({ url });
});
convertCurrentBtn.addEventListener("click", async () => {
  const settings = await saveSettings();
  const fallbackUrl = buildDirectPicsumUrl({
    width: settings.picsumWidth,
    height: settings.picsumHeight,
    imageMode: settings.picsumImageMode,
    imageId: settings.picsumImageId,
    seedMode: settings.picsumSeedMode,
    seed: settings.picsumSeed,
    grayscaleMode: settings.picsumGrayscaleMode,
    blurMode: settings.picsumBlurMode,
    blur: settings.picsumBlur
  });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  await chrome.tabs.update(tab.id, { url: fallbackUrl });
});
restoreSettings();
