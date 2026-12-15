export const PICTURE = /^image\/(jpeg|png|webp)$/;

export function pastedFiles(data: DataTransfer): File[] {
  const fromItems = [...data.items].filter((i) => i.kind === "file").map((i) => i.getAsFile()).filter((f): f is File => !!f);
  return fromItems.length ? fromItems : [...data.files];
}

export async function readClipboardPictures(): Promise<File[]> {
  const files: File[] = [];
  for (const item of await navigator.clipboard.read()) {
    const type = item.types.find((t) => PICTURE.test(t));
    if (type) files.push(new File([await item.getType(type)], `pasted.${type.split("/")[1]}`, { type }));
  }
  return files;
}

export const NO_PICTURE = "The clipboard has no picture. Copy an image (in Preview, Photos or a browser) first.";
export const CANT_READ = "AquaTrak could not read the clipboard. Click the pictures area and press ⌘V instead.";
