import "server-only";
import {
  Fragment,
  createElement,
  isValidElement,
  type ReactNode,
} from "react";
import { PetCharacter, type PetCharacterPose } from "@/components/pet-character";
import type { PetSpecies, PetStage } from "@/domain/pet";

/**
 * Raster/OG image renderers (Satori) only accept intrinsic elements inside an
 * inline `<svg>`, while the web companion is composed from React components.
 * This small serializer resolves those pure function components into one
 * standalone SVG string so cards reuse the exact illustration without keeping
 * a second art source or importing a browser/server renderer.
 */
const SVG_ATTRIBUTE_NAMES: Record<string, string> = {
  className: "class",
  strokeWidth: "stroke-width",
  strokeLinecap: "stroke-linecap",
  strokeLinejoin: "stroke-linejoin",
  strokeOpacity: "stroke-opacity",
  strokeDasharray: "stroke-dasharray",
  strokeDashoffset: "stroke-dashoffset",
  strokeMiterlimit: "stroke-miterlimit",
  fillOpacity: "fill-opacity",
  fillRule: "fill-rule",
  clipRule: "clip-rule",
  clipPath: "clip-path",
  stopColor: "stop-color",
  stopOpacity: "stop-opacity",
  fontSize: "font-size",
  fontWeight: "font-weight",
  fontFamily: "font-family",
  textAnchor: "text-anchor",
  dominantBaseline: "dominant-baseline",
  vectorEffect: "vector-effect",
};

const XML_TEXT_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};

function escapeXmlText(value: string): string {
  return value.replace(/[&<>]/g, (char) => XML_TEXT_ESCAPES[char] ?? char);
}

function escapeXmlAttribute(value: string): string {
  return escapeXmlText(value).replace(/"/g, "&quot;");
}

function serializeSvgNode(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return escapeXmlText(String(node));
  }
  if (Array.isArray(node)) {
    return node.map(serializeSvgNode).join("");
  }
  if (!isValidElement(node)) return "";

  const { type, props } = node;
  if (type === Fragment) {
    return serializeSvgNode((props as { children?: ReactNode }).children);
  }
  if (typeof type === "function") {
    return serializeSvgNode(
      (type as (componentProps: unknown) => ReactNode)(props),
    );
  }
  if (typeof type !== "string") return "";

  const { children, ...attributes } = props as Record<string, unknown> & {
    children?: ReactNode;
  };
  const serializedAttributes = Object.entries(attributes)
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .map(([key, value]) => {
      const name = SVG_ATTRIBUTE_NAMES[key] ?? key;
      const serialized =
        value === true ? "true" : typeof value === "object" ? "" : String(value);
      return serialized ? ` ${name}="${escapeXmlAttribute(serialized)}"` : "";
    })
    .join("");
  const serializedChildren = serializeSvgNode(children);

  return serializedChildren
    ? `<${type}${serializedAttributes}>${serializedChildren}</${type}>`
    : `<${type}${serializedAttributes}/>`;
}

export function petCharacterImageDataUri({
  species,
  stage,
  width,
  height,
  pose = "idle",
}: {
  species: PetSpecies;
  stage: PetStage;
  width: number;
  height: number;
  pose?: PetCharacterPose;
}): string {
  const markup = serializeSvgNode(
    createElement(PetCharacter, {
      species,
      stage,
      pose,
      width,
      height,
    }),
  );
  return `data:image/svg+xml;base64,${Buffer.from(markup, "utf8").toString("base64")}`;
}
