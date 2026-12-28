import type { EditorMap } from "@/types/editorMap";

const MAX_SIDE = 4000;

/** Starts a map from a picture. Very big pictures are made smaller. */
export async function newMap(
  picture: Blob,
  about: { title: string; book: string },
): Promise<EditorMap> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(picture);
  } catch {
    throw new Error("This file isn't a picture that can be opened.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  return {
    ...about,
    id: crypto.randomUUID(),
    picture: scale < 1 ? await resize(image, width, height) : picture,
    width,
    height,
    step: "names",
    names: null,
    shapes: [],
    skipped: [],
    isFinished: false,
    updatedAt: Date.now(),
  };
}

async function resize(image: ImageBitmap, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Out of memory"))),
      "image/jpeg",
      0.9,
    ),
  );
}
