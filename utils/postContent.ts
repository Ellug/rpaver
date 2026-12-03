import DOMPurify from "dompurify";

// Older posts can contain expired preview URLs. Their uploaded files are still
// recorded separately, but their original positions cannot always be recovered.
export function readPostContent(content: string, attachments: string[] = []) {
  const template = document.createElement("template");
  template.innerHTML = content;
  const brokenPreviews = template.content.querySelectorAll('img[src^="blob:"]');
  if (brokenPreviews.length) {
    brokenPreviews.forEach(image => image.remove());
    const sources = new Set(Array.from(template.content.querySelectorAll("img"), image => image.getAttribute("src")));
    for (const url of new Set(attachments)) {
      if (typeof url !== "string" || !/^https?:\/\//i.test(url) || sources.has(url)) continue;
      const image = document.createElement("img");
      image.setAttribute("src", url);
      template.content.append(image);
    }
  }

  const fragment = DOMPurify.sanitize(template.innerHTML, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: ["p", "br", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "b", "em", "i",
      "s", "del", "strike", "u", "span", "a", "img", "hr", "ul", "ol", "li", "blockquote", "pre", "code"],
    ALLOWED_ATTR: ["href", "src", "alt", "title", "width", "height", "start", "style", "target"],
    ALLOW_DATA_ATTR: false,
  });
  if (!fragment) return "";
  for (const element of fragment.querySelectorAll<HTMLElement>("[style]")) {
    const { color, fontSize, textAlign } = element.style;
    element.removeAttribute("style");
    Object.assign(element.style, { color, fontSize, textAlign });
  }
  fragment.querySelectorAll("a[target]").forEach(link => link.setAttribute("rel", "noopener noreferrer"));
  template.content.replaceChildren(fragment);
  return template.innerHTML;
}
