/** Escapes user-controlled values interpolated into email HTML. */
export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      (
        {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        } as const
      )[character as "&" | "<" | ">" | '"' | "'"],
  );
}
