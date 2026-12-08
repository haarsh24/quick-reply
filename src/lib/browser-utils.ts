import { MAX_IMAGE_BASE64_CHARS } from "./gemini.ts";

export interface ProcessedImage {
  data: string;
  mimeType: string;
}

/**
 * Cross-browser clipboard copy supporting Chrome, Desktop/iOS Safari, and sandboxed iframes.
 */
export async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below (common in iOS Safari or restricted iframe contexts)
    }
  }

  if (typeof document === "undefined") return false;

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    textarea.style.fontSize = "16px"; // Prevents iOS Safari zoom on focus
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);

    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

/**
 * Safely reads plain text from clipboard when browser permissions permit.
 */
export async function readClipboardTextSafely(): Promise<string | null> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.readText) {
    return null;
  }
  try {
    const text = await navigator.clipboard.readText();
    return text?.trim() ? text : "";
  } catch {
    return null;
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Unsupported image format."));
    img.src = src;
  });
}

/**
 * Normalizes and downscales large mobile/Retina screenshots (> 1400px or > 1MB)
 * so uploads work reliably across iOS Safari, Android Chrome, and desktop browsers.
 */
export async function prepareScreenshotImage(file: File): Promise<ProcessedImage> {
  if (!file.type.startsWith("image/") && !/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) {
    throw new Error("Please select an image file (PNG, JPG, or WebP).");
  }

  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Image file is too large (max 15 MB).");
  }

  const dataUrl = await readFileAsDataUrl(file);
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) {
    throw new Error("Invalid image data.");
  }

  const rawBase64 = dataUrl.slice(commaIdx + 1);
  const originalMime = file.type || "image/png";
  const unreadable = "That image couldn't be opened. Try a PNG, JPG or WebP screenshot.";

  // Decode first, so a broken file is rejected here instead of showing as ready
  let img: HTMLImageElement;
  try {
    img = await loadImageElement(dataUrl);
  } catch {
    throw new Error(unreadable);
  }

  const asOriginal = (): ProcessedImage => {
    if (!["image/png", "image/jpeg", "image/webp"].includes(originalMime)) {
      throw new Error(unreadable);
    }
    return withinLimit({ data: rawBase64, mimeType: originalMime });
  };

  // Keep small PNG/JPEG files untouched to preserve sharp text edges
  if (file.size <= 900 * 1024 && (originalMime === "image/png" || originalMime === "image/jpeg")) {
    return asOriginal();
  }

  const maxDim = 1400;
  let { naturalWidth: width, naturalHeight: height } = img;
  if (!width || !height) return asOriginal();

  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return asOriginal();

  // Fill white background before drawing so transparent PNGs convert cleanly
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const encode = (mimeType: string): ProcessedImage => {
    const url = canvas.toDataURL(mimeType, 0.88);
    return { data: url.slice(url.indexOf(",") + 1), mimeType };
  };

  if (originalMime === "image/png" && file.size <= 1.8 * 1024 * 1024) {
    const png = encode("image/png");
    if (png.data.length <= MAX_IMAGE_BASE64_CHARS) return png;
  }
  return withinLimit(encode("image/jpeg"));
}

function withinLimit(image: ProcessedImage): ProcessedImage {
  if (image.data.length > MAX_IMAGE_BASE64_CHARS) {
    throw new Error("That screenshot is too large. Try cropping it.");
  }
  return image;
}
