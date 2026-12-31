/** Lowercase, trim, strip diacritics (incl. Vietnamese đ). Used by BR-09 and SR-F-26. */
export function foldText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}
