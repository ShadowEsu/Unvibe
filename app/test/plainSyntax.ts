/**
 * Markup with the syntax-colour spans (`<span class="tk-…">`, richText `highlight()`, v8 round 4) taken out, so a test
 * about a chip's text, escaping or structure reads the code as written. The colours themselves are pinned in
 * richText.test.ts ("code chips colour their tokens").
 */
export function plainSyntax(html: string): string {
  return html.replace(/<span class="tk-[a-z]">([^<]*)<\/span>/g, '$1');
}
