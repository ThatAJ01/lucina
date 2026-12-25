import { isTouchDevice, wasCancelled } from './browser';

/** The share sheet on phones that allow this kind of file, a download everywhere else. */
export async function shareFile(name: string, content: string, mimeType: string) {
  const file = new File([content], name, { type: mimeType });
  if (isTouchDevice() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (wasCancelled(error)) return;
      // Some browsers promise more than they do; the download still works.
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
