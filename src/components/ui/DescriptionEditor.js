"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Bold, Heading3, List } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { escapeDescriptionText, inlineDescriptionParts } from "@/lib/descriptionFormat";

function loadEditor(root, value) {
  const doc = root.ownerDocument;
  const fragment = doc.createDocumentFragment();
  let list = null;
  for (const line of value.replace(/\r\n?/g, "\n").split("\n")) {
    const bullet = line.startsWith("- ");
    const heading = line.startsWith("### ");
    const block = doc.createElement(bullet ? "li" : heading ? "h3" : "div");
    if (!bullet) list = null;
    if (bullet && !list) {
      list = doc.createElement("ul");
      fragment.append(list);
    }
    (list || fragment).append(block);
    const content = line.slice(bullet ? 2 : heading ? 4 : 0);
    for (const part of inlineDescriptionParts(content)) {
      if (part.bold) {
        const strong = doc.createElement("strong");
        strong.textContent = part.text;
        block.append(strong);
      } else {
        block.append(doc.createTextNode(part.text));
      }
    }
    if (!content) block.append(doc.createElement("br"));
  }
  root.replaceChildren(fragment);
}

// Editing engines create a mixture of bare text, divs and soft breaks. Read
// them as lines, ignoring the final placeholder BR in each editable block.
function editorLines(parent, kind = "plain", bold = false) {
  const lines = [];
  let parts = [];
  function finish() {
    lines.push({ kind, parts });
    parts = [];
  }
  function walk(container, strong) {
    for (const node of container.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent.replace(/\u00a0/g, " ");
        if (!text) continue;
        if (parts.length && parts.at(-1).bold === strong) parts.at(-1).text += text;
        else parts.push({ text, bold: strong });
      } else if (node.nodeName === "BR") {
        if (node.nextSibling) finish();
      } else if (["DIV", "P", "H3", "UL", "OL", "LI"].includes(node.nodeName)) {
        if (parts.length) finish();
        const blockKind = node.nodeName === "H3" ? "heading" : node.nodeName === "LI" ? "bullet" : kind;
        lines.push(...editorLines(node, blockKind, strong));
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const weight = node.style.fontWeight;
        walk(node, weight === "normal" ? false : strong || ["B", "STRONG"].includes(node.nodeName) || weight === "bold" || Number(weight) >= 600);
      }
    }
  }
  walk(parent, bold);
  if (parts.length || !lines.length) finish();
  return lines;
}

function serialize(root) {
  const lines = editorLines(root);
  if (!lines.some(line => line.parts.some(part => part.text.trim()))) return "";
  return lines.map(({ kind, parts }) => {
    const prefix = kind === "heading" ? "### " : kind === "bullet" ? "- " : "";
    return prefix + parts.map(({ text, bold }) => {
      const escaped = escapeDescriptionText(text);
      return bold ? `**${escaped}**` : escaped;
    }).join("");
  }).join("\n");
}

export default function DescriptionEditor({ value = "", onChange, label, placeholder, disabled = false }) {
  const root = useRef(null);
  const previous = useRef(null);
  const range = useRef(null);
  const labelId = useId();
  const { t } = useLocale();
  const name = label || t("descriptionEditor.label", "Description");
  const [active, setActive] = useState({});
  useLayoutEffect(() => {
    if (previous.current === value) return;
    loadEditor(root.current, value || "");
    previous.current = value;
    range.current = null;
  }, [value]);

  useEffect(() => {
    function selectionChanged() {
      const selection = window.getSelection();
      if (!selection?.rangeCount || !root.current.contains(selection.getRangeAt(0).commonAncestorContainer)) return;
      range.current = selection.getRangeAt(0).cloneRange();
      setActive({
        bold: document.queryCommandState("bold"),
        heading: String(document.queryCommandValue("formatBlock")).toLowerCase() === "h3",
        list: document.queryCommandState("insertUnorderedList"),
      });
    }
    document.addEventListener("selectionchange", selectionChanged);
    return () => document.removeEventListener("selectionchange", selectionChanged);
  }, []);

  function sync() {
    const next = serialize(root.current);
    if (next === previous.current) return;
    previous.current = next;
    onChange(next);
  }

  function format(command, argument) {
    root.current.focus();
    if (range.current && root.current.contains(range.current.commonAncestorContainer)) {
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range.current);
    }
    // Native editing commands retain the browser's undo history and the
    // platform's handling of touch selections, list continuation and IME.
    document.execCommand(command, false, argument);
    sync();
  }

  const tools = [
    { icon: Bold, title: t("descriptionEditor.bold", "Bold"), key: "bold", command: "bold" },
    { icon: Heading3, title: t("descriptionEditor.subheading", "Subheading"), key: "heading", command: "formatBlock", argument: active.heading ? "div" : "h3" },
    { icon: List, title: t("descriptionEditor.bulletList", "Bulleted list"), key: "list", command: "insertUnorderedList" },
  ];
  return (
    <div className="min-w-0">
      <div id={labelId} className="mb-1.5 text-sm font-medium text-white/85">{name}</div>
      <div className="overflow-hidden rounded-2xl border border-white/15 bg-black/25 focus-within:border-violet-300/65">
        <div role="group" aria-label={t("descriptionEditor.formatting", "Description formatting")} className="flex gap-1 border-b border-white/10 px-2 py-0.5">
          {tools.map(({ icon: Icon, title, key, command, argument }) => (
            <button type="button" key={key} title={title} aria-label={title} aria-pressed={!!active[key]}
              disabled={disabled} onMouseDown={event => event.preventDefault()} onClick={() => format(command, argument)}
              className="grid size-11 place-items-center rounded-lg text-white/75 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-violet-300 aria-pressed:bg-violet-300/20 aria-pressed:text-violet-100">
              <Icon size={17} aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="relative">
          {!value && placeholder && <span aria-hidden="true" className="pointer-events-none absolute inset-x-3 top-3 text-sm text-white/45">{placeholder}</span>}
          <div ref={root} role="textbox" aria-labelledby={labelId} aria-multiline="true" aria-placeholder={placeholder}
            aria-disabled={disabled || undefined} contentEditable={!disabled} suppressContentEditableWarning
            onInput={sync} onDrop={event => event.preventDefault()}
            onPaste={event => {
              event.preventDefault();
              document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
            }}
            className="min-h-32 whitespace-pre-wrap break-words p-3 text-base font-normal leading-7 text-white/90 outline-none [&_h3]:text-lg [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_strong]:font-bold" />
        </div>
      </div>
    </div>
  );
}
