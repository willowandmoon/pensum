const ALLOWED_TYPES = new Set(["image/png", "image/webp", "image/jpeg", "image/gif"]);
const MAX_FINAL_BYTES = 1_572_864; // 1.5 MB
const MAX_DIMENSION = 256;

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("No se pudo leer la imagen."));
    };
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo procesar la imagen."));
    img.src = src;
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return 0;
  const base64 = dataUrl.slice(comma + 1);
  return Math.floor((base64.length * 3) / 4);
}

export function filenameToStickerLabel(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, "");
  const cleaned = withoutExt.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  return (cleaned.charAt(0).toUpperCase() + cleaned.slice(1)).slice(0, 40);
}

export async function prepareStickerImage(file: File): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Formato no soportado. Usa PNG, WebP, JPG o GIF.");
  }

  if (file.type === "image/gif") {
    if (file.size > MAX_FINAL_BYTES) {
      throw new Error("El GIF supera el tamaño máximo permitido (1.5 MB).");
    }
    return readAsDataUrl(file);
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("La imagen es demasiado grande (máximo 10 MB antes de optimizar).");
  }

  const rawDataUrl = await readAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const needsResize = img.naturalWidth > MAX_DIMENSION || img.naturalHeight > MAX_DIMENSION;
  if (!needsResize && estimateBase64Bytes(rawDataUrl) <= 300_000) {
    return rawDataUrl;
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la imagen.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);

  const preferredMime = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
  let result = canvas.toDataURL(preferredMime, 0.9);
  if (!result.startsWith(`data:${preferredMime};base64,`)) {
    result = canvas.toDataURL("image/png");
  }
  if (estimateBase64Bytes(result) > MAX_FINAL_BYTES) {
    throw new Error("La imagen optimizada sigue superando 1.5 MB.");
  }
  return result;
}

export async function prepareAvatarImage(file: File): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Formato no soportado. Usa PNG, WebP, JPG o GIF.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("La foto es demasiado grande (máximo 10 MB).");
  }

  const rawDataUrl = await readAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = Math.floor((img.naturalWidth - side) / 2);
  const sy = Math.floor((img.naturalHeight - side) / 2);
  const outSize = Math.min(256, side);

  const canvas = document.createElement("canvas");
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la foto.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);

  let result = canvas.toDataURL("image/webp", 0.88);
  if (!result.startsWith("data:image/webp;base64,")) {
    result = canvas.toDataURL("image/jpeg", 0.88);
  }
  if (estimateBase64Bytes(result) > MAX_FINAL_BYTES) {
    throw new Error("La foto optimizada sigue superando el límite permitido.");
  }
  return result;
}
