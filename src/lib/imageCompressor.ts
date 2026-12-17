import * as ImageManipulator from "expo-image-manipulator";

export interface CompressedImageResult {
  uri: string;
  width: number;
  height: number;
}

export async function compressQcPhoto(
  uri: string,
  maxWidth = 1440,
  compress = 0.72
): Promise<CompressedImageResult> {
  try {
    const context = ImageManipulator.ImageManipulator.manipulate(uri);
    context.resize({ width: maxWidth });
    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({
      compress,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    return {
      uri: saved.uri,
      width: saved.width,
      height: saved.height,
    };
  } catch {
    return { uri, width: 0, height: 0 };
  }
}
