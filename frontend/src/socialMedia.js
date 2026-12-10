const MIME_TYPES = {
  "image/jpeg": { kind: "image", extension: "jpg", maxBytes: 8 * 1024 * 1024 },
  "image/png": { kind: "image", extension: "png", maxBytes: 8 * 1024 * 1024 },
  "image/webp": { kind: "image", extension: "webp", maxBytes: 8 * 1024 * 1024 },
  "video/mp4": { kind: "video", extension: "mp4", maxBytes: 25 * 1024 * 1024 },
  "video/webm": { kind: "video", extension: "webm", maxBytes: 25 * 1024 * 1024 },
  "video/quicktime": { kind: "video", extension: "mov", maxBytes: 25 * 1024 * 1024 },
  "audio/webm": { kind: "audio", extension: "webm", maxBytes: 10 * 1024 * 1024 },
  "audio/mp4": { kind: "audio", extension: "m4a", maxBytes: 10 * 1024 * 1024 },
  "audio/mpeg": { kind: "audio", extension: "mp3", maxBytes: 10 * 1024 * 1024 },
  "audio/ogg": { kind: "audio", extension: "ogg", maxBytes: 10 * 1024 * 1024 },
  "audio/wav": { kind: "audio", extension: "wav", maxBytes: 10 * 1024 * 1024 },
  "audio/x-wav": { kind: "audio", extension: "wav", maxBytes: 10 * 1024 * 1024 },
};

/**
 * @param {{ type: string, size: number }} file
 * @param {"post" | "story" | "chat"} context
 */
export function describeSocialMedia(file, context = "chat") {
  const contentType = file.type.split(";")[0].trim().toLowerCase();
  const descriptor = MIME_TYPES[contentType];
  if (!descriptor || (context !== "chat" && descriptor.kind === "audio")) {
    throw new Error(context === "chat"
      ? "Elegí una imagen, video o audio compatible."
      : "Elegí una imagen JPG, PNG, WebP o un video MP4, WebM o MOV.");
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > descriptor.maxBytes) {
    const limitMb = Math.floor(descriptor.maxBytes / (1024 * 1024));
    throw new Error(`El archivo debe pesar más de 0 y hasta ${limitMb} MB.`);
  }
  return {
    kind: descriptor.kind,
    extension: descriptor.extension,
    contentType,
    maxBytes: descriptor.maxBytes,
  };
}

/**
 * @param {File} file
 * @returns {Promise<number>}
 */
export async function getVideoDurationSeconds(file) {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  try {
    const duration = await new Promise((resolve, reject) => {
      video.onloadedmetadata = () => resolve(video.duration);
      video.onerror = () => reject(new Error("No se pudo leer la duración del video."));
      video.src = objectUrl;
    });
    if (!Number.isFinite(duration) || duration <= 0 || duration > 60) {
      throw new Error("Los videos pueden durar hasta 60 segundos.");
    }
    return Math.ceil(duration);
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}
