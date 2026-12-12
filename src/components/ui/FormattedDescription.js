import { Fragment } from "react";
import { inlineDescriptionParts, parseDescription } from "@/lib/descriptionFormat";

function inlineText(line) {
  return inlineDescriptionParts(line).map(({ bold, text }, index) =>
    bold ? <strong key={index} className="font-semibold">{text}</strong> : text
  );
}

export default function FormattedDescription({ value, className = "" }) {
  const blocks = parseDescription(value);
  if (!blocks.length) return null;
  return (
    <div className={`qa-formatted-description space-y-3 break-words ${className}`}>
      {blocks.map(({ type, lines }, index) => {
        if (type === "heading") return <h3 key={index} className="font-semibold">{inlineText(lines[0])}</h3>;
        if (type === "list") return (
          <ul key={index} className="list-disc space-y-1 ps-5">
            {lines.map((line, n) => <li key={n}>{inlineText(line)}</li>)}
          </ul>
        );
        return <p key={index}>{lines.map((line, n) => (
          <Fragment key={n}>{n > 0 && <br />}{inlineText(line)}</Fragment>
        ))}</p>;
      })}
    </div>
  );
}
