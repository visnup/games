import { kitCard } from "../describe.ts";
import { createContext, type SVGProps, useContext, useId } from "react";
import type { Ambition } from "../cards.ts";
import { COURT, type Court } from "../court.ts";
import { CAMPAIGN_CARDS, UPGRADE_CARDS } from "../fates.ts";
import { ARTIFACTS, SUPPORT, VAULTS_LEADERS, WEAPON_CARTEL, ZEALOTS } from "../artifacts.ts";
import { LEADERS, LORE } from "../leaders.ts";
import { FEATURES } from "../features.ts";
import { POLITICS } from "../politics.ts";
import { VAULTS_COURT } from "../vaults.ts";
import { SHAPES } from "./shapes.ts";
import type { Game } from "../game.ts";
import { tint } from "./seats";

// Sampled from the game's resource tokens (arcs-ttpg's resources.jpg): each icon's color, then its field's.
export const RESOURCE_COLORS: Record<string, string> = { material: "#9c5484", fuel: "#8c742c", weapon: "#cc5424", relic: "#9ccce4", psionic: "#e46c84" };
/** The relic's 4-point star, centered on (112, 144) and 176 across: an action card's pip too. */
export const STAR =
  "M194.82,151.43l-55.09,20.3-20.3,55.09a7.92,7.92,0,0,1-14.86,0l-20.3-55.09-55.09-20.3a7.92,7.92,0,0,1,0-14.86l55.09-20.3,20.3-55.09a7.92,7.92,0,0,1,14.86,0l20.3,55.09,55.09,20.3A7.92,7.92,0,0,1,194.82,151.43Z";
export const FIELDS: Record<string, string> = { material: "#fcb424", fuel: "#ccb43c", weapon: "#6c3c24", relic: "#545454", psionic: "#0c6cb4" };

// Phosphor's duotone icons (MIT, Copyright (c) 2023 Phosphor Icons, github.com/phosphor-icons/core):
// cube, jar-label, crosshair, rocket, sparkle, eye, crown, city, person, hand-fist, question-mark, and the planet ID symbols navigation-arrow, moon and hexagon. Each is its tint at 20%, then its outline. An empty outline strokes the tint.
const ICONS: Record<string, [string, string]> = {
  material: [
    "M128,129.09V232a8,8,0,0,1-3.84-1l-88-48.16a8,8,0,0,1-4.16-7V80.2a8,8,0,0,1,.7-3.27Z",
    "M223.68,66.15,135.68,18h0a15.88,15.88,0,0,0-15.36,0l-88,48.17a16,16,0,0,0-8.32,14v95.64a16,16,0,0,0,8.32,14l88,48.17a15.88,15.88,0,0,0,15.36,0l88-48.17a16,16,0,0,0,8.32-14V80.18A16,16,0,0,0,223.68,66.15ZM128,32h0l80.34,44L128,120,47.66,76ZM40,90l80,43.78v85.79L40,175.82Zm96,129.57V133.82L216,90v85.78Z",
  ],
  fuel: [
    "M208,104v80H48V104Z",
    "M184,48.81V32a16,16,0,0,0-16-16H88A16,16,0,0,0,72,32V48.81A40.05,40.05,0,0,0,40,88V200a40,40,0,0,0,40,40h96a40,40,0,0,0,40-40V88A40.05,40.05,0,0,0,184,48.81ZM56,112H200v64H56ZM168,48H152V32h16Zm-48,0V32h16V48ZM104,32V48H88V32ZM80,64h96a24,24,0,0,1,24,24v8H56V88A24,24,0,0,1,80,64Zm96,160H80a24,24,0,0,1-24-24v-8H200v8A24,24,0,0,1,176,224Z",
  ],
  weapon: [
    "M94.81,192,65.36,214.24a8,8,0,0,1-12.81-4.51L40.19,154.1a8,8,0,0,1,1.66-6.86l30.31-36.33C71,134.25,76.7,161.43,94.81,192Zm119.34-44.76-30.31-36.33c1.21,23.34-4.54,50.52-22.65,81.09l29.45,22.24a8,8,0,0,0,12.81-4.51l12.36-55.63A8,8,0,0,0,214.15,147.24Z",
    "M152,224a8,8,0,0,1-8,8H112a8,8,0,0,1,0-16h32A8,8,0,0,1,152,224ZM128,112a12,12,0,1,0-12-12A12,12,0,0,0,128,112Zm95.62,43.83-12.36,55.63a16,16,0,0,1-25.51,9.11L158.51,200h-61L70.25,220.57a16,16,0,0,1-25.51-9.11L32.38,155.83a16.09,16.09,0,0,1,3.32-13.71l28.56-34.26a123.07,123.07,0,0,1,8.57-36.67c12.9-32.34,36-52.63,45.37-59.85a16,16,0,0,1,19.6,0c9.34,7.22,32.47,27.51,45.37,59.85a123.07,123.07,0,0,1,8.57,36.67l28.56,34.26A16.09,16.09,0,0,1,223.62,155.83ZM99.43,184h57.14c21.12-37.54,25.07-73.48,11.74-106.88C156.55,47.64,134.49,29,128,24c-6.51,5-28.57,23.64-40.33,53.12C74.36,110.52,78.31,146.46,99.43,184Zm-15,5.85Q68.28,160.5,64.83,132.16L48,152.36,60.36,208l.18-.13ZM208,152.36l-16.83-20.2q-3.42,28.28-19.56,57.69l23.85,18,.18.13Z",
  ],
  relic: [
    STAR,
    "M197.58,129.06,146,110l-19-51.62a15.92,15.92,0,0,0-29.88,0L78,110l-51.62,19a15.92,15.92,0,0,0,0,29.88L78,178l19,51.62a15.92,15.92,0,0,0,29.88,0L146,178l51.62-19a15.92,15.92,0,0,0,0-29.88ZM137,164.22a8,8,0,0,0-4.74,4.74L112,223.85,91.78,169A8,8,0,0,0,87,164.22L32.15,144,87,123.78A8,8,0,0,0,91.78,119L112,64.15,132.22,119a8,8,0,0,0,4.74,4.74L191.85,144ZM144,40a8,8,0,0,1,8-8h16V16a8,8,0,0,1,16,0V32h16a8,8,0,0,1,0,16H184V64a8,8,0,0,1-16,0V48H152A8,8,0,0,1,144,40ZM248,88a8,8,0,0,1-8,8h-8v8a8,8,0,0,1-16,0V96h-8a8,8,0,0,1,0-16h8V72a8,8,0,0,1,16,0v8h8A8,8,0,0,1,248,88Z",
  ],
  psionic: [
    "M128,56C48,56,16,128,16,128s32,72,112,72,112-72,112-72S208,56,128,56Zm0,112a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z",
    "M247.31,124.76c-.35-.79-8.82-19.58-27.65-38.41C194.57,61.26,162.88,48,128,48S61.43,61.26,36.34,86.35C17.51,105.18,9,124,8.69,124.76a8,8,0,0,0,0,6.5c.35.79,8.82,19.57,27.65,38.4C61.43,194.74,93.12,208,128,208s66.57-13.26,91.66-38.34c18.83-18.83,27.3-37.61,27.65-38.4A8,8,0,0,0,247.31,124.76ZM128,192c-30.78,0-57.67-11.19-79.93-33.25A133.47,133.47,0,0,1,25,128,133.33,133.33,0,0,1,48.07,97.25C70.33,75.19,97.22,64,128,64s57.67,11.19,79.93,33.25A133.46,133.46,0,0,1,231.05,128C223.84,141.46,192.43,192,128,192Zm0-112a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Z",
  ],
  // a gate's slice of the map, around the center's torn hole
  gate: ["M13,92A200,200,0,0,1,243,92L178,186L160,160L144,184L126,152L108,178L96,162L76,184Z", ""],
  // the Blight on the Blightkin Ambition card
  blightkin: [
    "M177,16L158,18L145,33L131,42L126,50L103,51L98,55L89,51L73,51L70,56L58,54L50,67L62,71L63,76L48,74L37,84L41,104L47,112L85,124L99,132L105,140L104,158L97,177L100,210L91,222L92,226L115,223L120,232L132,225L146,240L156,228L176,240L181,230L199,233L201,224L212,216L209,207L196,203L194,189L197,180L214,160L218,142L209,133L190,157L190,141L187,138L170,154L166,154L168,142L176,139L178,128L187,129L192,126L199,129L202,126L198,106L206,109L207,102L199,76L215,46L211,35L201,36L196,27L179,23ZM143,137L162,142L151,149Z",
    "",
  ],
  // its tint fills the ring, like the printed crosshairs
  grand: [
    "M216,128a88,88,0,1,1-88-88A88,88,0,0,1,216,128Z",
    "M232,120h-8.34A96.14,96.14,0,0,0,136,32.34V24a8,8,0,0,0-16,0v8.34A96.14,96.14,0,0,0,32.34,120H24a8,8,0,0,0,0,16h8.34A96.14,96.14,0,0,0,120,223.66V232a8,8,0,0,0,16,0v-8.34A96.14,96.14,0,0,0,223.66,136H232a8,8,0,0,0,0-16Zm-96,87.6V200a8,8,0,0,0-16,0v7.6A80.15,80.15,0,0,1,48.4,136H56a8,8,0,0,0,0-16H48.4A80.15,80.15,0,0,1,120,48.4V56a8,8,0,0,0,16,0V48.4A80.15,80.15,0,0,1,207.6,120H200a8,8,0,0,0,0,16h7.6A80.15,80.15,0,0,1,136,207.6ZM128,88a40,40,0,1,0,40,40A40,40,0,0,0,128,88Zm0,64a24,24,0,1,1,24-24A24,24,0,0,1,128,152Z",
  ],
  initiative: [
    "M216.71,99.73l-15.6,93.59a8,8,0,0,1-7.89,6.68H62.78a8,8,0,0,1-7.89-6.68L39.29,99.73l.08,0a19.82,19.82,0,0,0,9.22-4.16h0L88,144l32-73.65h0a20,20,0,0,0,15.92,0h0L168,144l39.39-48.48h0a19.82,19.82,0,0,0,9.22,4.16Z",
    "M248,80a28,28,0,1,0-51.12,15.77l-26.79,33L146,73.4a28,28,0,1,0-36.06,0L85.91,128.74l-26.79-33a28,28,0,1,0-26.6,12L47,194.63A16,16,0,0,0,62.78,208H193.22A16,16,0,0,0,209,194.63l14.47-86.85A28,28,0,0,0,248,80ZM128,40a12,12,0,1,1-12,12A12,12,0,0,1,128,40ZM24,80A12,12,0,1,1,36,92,12,12,0,0,1,24,80ZM193.22,192H62.78L48.86,108.52,81.79,149A8,8,0,0,0,88,152a7.83,7.83,0,0,0,1.08-.07,8,8,0,0,0,6.26-4.74l29.3-67.4a27,27,0,0,0,6.72,0l29.3,67.4a8,8,0,0,0,6.26,4.74A7.83,7.83,0,0,0,168,152a8,8,0,0,0,6.21-3l32.93-40.52ZM220,92a12,12,0,1,1,12-12A12,12,0,0,1,220,92Z",
  ],
  city: [
    "M32,40H96V216H32ZM160,88V216h64V88Z",
    "M240,208h-8V88a8,8,0,0,0-8-8H160a8,8,0,0,0-8,8v40H104V40a8,8,0,0,0-8-8H32a8,8,0,0,0-8,8V208H16a8,8,0,0,0,0,16H240a8,8,0,0,0,0-16ZM168,96h48V208H168Zm-16,48v64H104V144ZM40,48H88V208H40ZM72,72V88a8,8,0,0,1-16,0V72a8,8,0,0,1,16,0Zm0,48v16a8,8,0,0,1-16,0V120a8,8,0,0,1,16,0Zm0,48v16a8,8,0,0,1-16,0V168a8,8,0,0,1,16,0Zm48,16V168a8,8,0,0,1,16,0v16a8,8,0,0,1-16,0Zm64,0V168a8,8,0,0,1,16,0v16a8,8,0,0,1-16,0Zm0-48V120a8,8,0,0,1,16,0v16a8,8,0,0,1-16,0Z",
  ],
  agent: [
    "M104,40a24,24,0,1,1,24,24A24,24,0,0,1,104,40Zm108.49,99.51L167.17,88.13a24,24,0,0,0-18-8.13H106.83a24,24,0,0,0-18,8.13L43.51,139.51a12,12,0,0,0,17,17L96,128,73.13,214.93a12,12,0,0,0,21.75,10.14L128,168l33.12,57.07a12,12,0,0,0,21.75-10.14L160,128l35.51,28.49a12,12,0,0,0,17-17Z",
    "M160,40a32,32,0,1,0-32,32A32,32,0,0,0,160,40ZM128,56a16,16,0,1,1,16-16A16,16,0,0,1,128,56Zm90.34,78.05L173.17,82.83a32,32,0,0,0-24-10.83H106.83a32,32,0,0,0-24,10.83L37.66,134.05a20,20,0,0,0,28.13,28.43l16.3-13.08L65.55,212.28A20,20,0,0,0,102,228.8l26-44.87,26,44.87a20,20,0,0,0,36.41-16.52L173.91,149.4l16.3,13.08a20,20,0,0,0,28.13-28.43Zm-11.51,16.77a4,4,0,0,1-5.66,0c-.21-.2-.42-.4-.65-.58L165,121.76A8,8,0,0,0,152.26,130L175.14,217a7.72,7.72,0,0,0,.48,1.35,4,4,0,1,1-7.25,3.38,6.25,6.25,0,0,0-.33-.63L134.92,164a8,8,0,0,0-13.84,0L88,221.05a6.25,6.25,0,0,0-.33.63,4,4,0,0,1-2.26,2.07,4,4,0,0,1-5-5.45,7.72,7.72,0,0,0,.48-1.35L103.74,130A8,8,0,0,0,91,121.76L55.48,150.24c-.23.18-.44.38-.65.58a4,4,0,1,1-5.66-5.65c.12-.12.23-.24.34-.37L94.83,93.41a16,16,0,0,1,12-5.41h42.34a16,16,0,0,1,12,5.41l45.32,51.39c.11.13.22.25.34.37A4,4,0,0,1,206.83,150.82Z",
  ],
  vox: [
    "M224,112v16a96,96,0,0,1-192,0V88a24,24,0,0,1,48,0V64a24,24,0,0,1,48,0,24,24,0,0,1,48,0V88h24A24,24,0,0,1,224,112Z",
    "M200,80H184V64a32,32,0,0,0-56-21.13A32,32,0,0,0,72.21,60.42,32,32,0,0,0,24,88v40a104,104,0,0,0,208,0V112A32,32,0,0,0,200,80ZM152,48a16,16,0,0,1,16,16V80H136V64A16,16,0,0,1,152,48ZM88,64a16,16,0,0,1,32,0v40a16,16,0,0,1-32,0ZM40,88a16,16,0,0,1,32,0v16a16,16,0,0,1-32,0Zm176,40a88,88,0,0,1-175.92,3.75A31.93,31.93,0,0,0,80,125.13a31.93,31.93,0,0,0,44.58,3.35,32.21,32.21,0,0,0,11.8,11.44A47.88,47.88,0,0,0,120,176a8,8,0,0,0,16,0,32,32,0,0,1,32-32,8,8,0,0,0,0-16H152a16,16,0,0,1-16-16V96h64a16,16,0,0,1,16,16Z",
  ],
  question: [
    "M216,40V216a16,16,0,0,1-16,16H56a16,16,0,0,1-16-16V40A16,16,0,0,1,56,24H200A16,16,0,0,1,216,40Z",
    "M192,96c0,28.51-24.47,52.11-56,55.56V160a8,8,0,0,1-16,0V144a8,8,0,0,1,8-8c26.47,0,48-17.94,48-40s-21.53-40-48-40S80,73.94,80,96a8,8,0,0,1-16,0c0-30.88,28.71-56,64-56S192,65.12,192,96Zm-64,96a16,16,0,1,0,16,16A16,16,0,0,0,128,192Z",
  ],
  "▲": ["M152,152,234.35,129a8,8,0,0,0,.27-15.21l-176-65.28A8,8,0,0,0,48.46,58.63l65.28,176a8,8,0,0,0,15.21-.27Z", ""],
  "☾": [
    "M227.89,147.89A96,96,0,1,1,108.11,28.11,96.09,96.09,0,0,0,227.89,147.89Z",
    "M233.54,142.23a8,8,0,0,0-8-2,88.08,88.08,0,0,1-109.8-109.8,8,8,0,0,0-10-10,104.84,104.84,0,0,0-52.91,37A104,104,0,0,0,136,224a103.09,103.09,0,0,0,62.52-20.88,104.84,104.84,0,0,0,37-52.91A8,8,0,0,0,233.54,142.23ZM188.9,190.34A88,88,0,0,1,65.66,67.11a89,89,0,0,1,31.4-26A106,106,0,0,0,96,56,104.11,104.11,0,0,0,200,160a106,106,0,0,0,14.92-1.06A89,89,0,0,1,188.9,190.34Z",
  ],
  "⬡": [
    "M224,80.18v95.64a8,8,0,0,1-4.16,7l-88,48.18a8,8,0,0,1-7.68,0l-88-48.18a8,8,0,0,1-4.16-7V80.18a8,8,0,0,1,4.16-7l88-48.18a8,8,0,0,1,7.68,0l88,48.18A8,8,0,0,1,224,80.18Z",
    "M223.68,66.15,135.68,18a15.88,15.88,0,0,0-15.36,0l-88,48.17a16,16,0,0,0-8.32,14v95.64a16,16,0,0,0,8.32,14l88,48.17a15.88,15.88,0,0,0,15.36,0l88-48.17a16,16,0,0,0,8.32-14V80.18A16,16,0,0,0,223.68,66.15ZM216,175.82,128,224,40,175.82V80.18L128,32h0l88,48.17Z",
  ],
};

/**
 * The screen prints on ships, by shape: where each lies in its path's own coordinates (the path's bounding
 * box), and its images. The seats' are cut from SCPT_Matt's Arcs Beyond the Reach PnP textures for Tabletop
 * Playground: red, blue, yellow and white. Pink's and the Imperial ships' are cut from photos of the pieces.
 */
const PRINTS: Record<string, { box: { x: number; y: number; width: number; height: number }; files: string[] }> = {
  ship: { box: { x: 1.3, y: 1.4, width: 310.44, height: 123.6 }, files: ["0", "1", "2", "3", "4"] },
  broken: { box: { x: 13.8, y: 22, width: 274.7, height: 131 }, files: ["0", "1", "2", "3", "4"] },
  imperial: { box: { x: -0.1, y: 0.55, width: 316.93, height: 145.95 }, files: ["imperial"] },
};

/** How wide each ship's outline is, in its path's own units. */
const OUTLINES: Record<string, number> = { ship: 6, imperial: 6, flagship: 1.5, broken: 8 };

/** Icon `name` in `color`. A Phosphor icon's tint is at 20% unless `field` colors it. A ship wears print `print` of its shape's. */
export function Icon({ name, color, field, print, ...props }: { name: string; color: string; field?: string; print?: number } & SVGProps<SVGSVGElement>) {
  const shape = SHAPES[name];
  const file = print === undefined ? undefined : PRINTS[name]?.files[print];
  if (shape)
    return (
      <svg viewBox={shape.box} fill={color} role="img" aria-label={name} {...props}>
        <title>{name}</title>
        <path
          d={shape.d}
          transform={shape.transform}
          {...(name in OUTLINES && {
            style: { stroke: `color-mix(in oklab, ${color} 60%, black)` },
            strokeWidth: OUTLINES[name],
            strokeLinejoin: "round",
            // behind the fill, or it covers the shards
            paintOrder: name === "broken" ? "stroke" : undefined,
          })}
        />
        {file && (
          <>
            <clipPath id={`${name}-print`}>
              <path d={shape.d} />
            </clipPath>
            <image href={`/prints/${file}.png`} {...PRINTS[name].box} transform={shape.transform} clipPath={`url(#${name}-print)`} opacity={file === "4" ? 0.85 : 0.55} preserveAspectRatio="none" />
          </>
        )}
        {shape.light && <path d={shape.light} fillOpacity={0.2} stroke={color} strokeWidth={6} strokeLinejoin="round" />}
        {shape.line && <path d={shape.line} fill="none" stroke={color} strokeWidth={6} strokeLinejoin="round" />}
      </svg>
    );
  const [tint, outline] = ICONS[name];
  // turned to stand as printed on the map: the arrow points up, the moon opens like a C
  const turn = name === "▲" || name === "☾" ? "rotate(45 128 128)" : undefined;
  // the agent's glyph spans 32 to 224, so its counts sit as close as other pieces'
  const narrow = name === "agent";
  return (
    <svg viewBox={narrow ? "32 0 192 256" : "0 0 256 256"} fill={color} role="img" aria-label={name} {...props} style={narrow ? { width: "auto", ...props.style } : props.style}>
      <title>{name}</title>
      <g transform={turn}>
        <path d={tint} fill={field} opacity={field ? 1 : 0.2} />
        {outline ? <path d={outline} /> : <path d={tint} fill="none" stroke={color} strokeWidth={16} strokeLinejoin="round" />}
      </g>
    </svg>
  );
}

/** `r`'s icon in its color, as an SVG that nests in the map's SVG too. */
export const Resource = ({ r, ...props }: { r: string } & SVGProps<SVGSVGElement>) => <Icon name={r} color={RESOURCE_COLORS[r]} field={FIELDS[r]} {...props} />;

const BY_NAME = new Map<string, { id: string; print?: string; text: string; suit?: string; court?: boolean }>([
  // Campaign Kit One's two renamed Vox cards
  ...["CC12", "CC14"].map((id) => [kitCard(id)!.name, { id, text: kitCard(id)!.text, court: true }] as const),
  ...[...COURT, ...VAULTS_COURT, WEAPON_CARTEL, ...[...CAMPAIGN_CARDS.values()].filter((c) => c.kind !== "lore")].map((c) => [c.name, { ...c, court: true }] as const),
  ...[...LEADERS, ...VAULTS_LEADERS, ...ZEALOTS, ...ARTIFACTS, ...SUPPORT, ...LORE, ...POLITICS, ...FEATURES, ...UPGRADE_CARDS].map((c) => [c.name, c] as const),
]);
/** `text` as a pattern that matches it. `RegExp.escape` needs Safari 18.2. */
export const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PIECES = new RegExp(
  `(${[...BY_NAME.keys()]
    .sort((a, b) => b.length - a.length)
    .map(literal)
    .join("|")})(?! Golem)|\\b(material|fuel|weapon|relic|psionic|(?<=\\d )gate)s?\\b|(?:(?<=^Build )a|^A) (city|starport|ship)\\b|([▲☾⬡])`,
);

/** A card's face on Buried Giant's card CDN, by its printed id. The Council shows its In Session side. Faithful cards have none, and the CDN doesn't have the new Court deck's, the artifacts', their leaders', the Fated Leaders' support cards', the Politics cards', the Reach Features', the new Fates' or the 5-player setup cards'. */
export const cardImage = (c: { id: string; print?: string }) =>
  c.id.startsWith("FAITH")
    ? undefined
    : /^(5SETUP|K[AC]|FL|CO|RA|SO|BO|SP|HE|MA)|^LEAD(1[7-9]|2)|^FATE(2[5-9]|3)|^[a-z]/.test(c.id)
      ? kitImage(c.id)
      : `https://cardcdn.buriedgiant.com/cards/arcs/en-US/${c.id === "AID01" ? "AID01A" : (c.print ?? c.id)}.webp`;

/** A card's face as Campaign Kit One reprints it, by the id of the card it replaces. Buried Giant's CDN doesn't have these. */
export const kitImage = (id: string) => `/kit/${id}.webp`;

/** A Fate's card. */
export const fateImage = (fate: string) => cardImage({ id: `FATE${fate.slice(1).padStart(2, "0")}` });

/** Each Fate's Objective cards by number, ending with Act III's. */
const OBJECTIVE_CARDS = [
  [101, 112, 122], [201, 212, 225], [301, 312, 325], [401, 412, 423], [501, 512, 520], [601, 615, 624], [701, 712, 719], [801, 820, 829],
  [901, 907], [1001, 1011], [1101, 1112], [1201, 1208], [1301, 1312], [1401, 1408], [1501, 1507], [1601, 1617],
  [1701], [1801], [1901], [2001], [2101], [2201], [2301], [2401],
]; // prettier-ignore

/** The new Fates' Objective cards, the same way. */
const NEW_OBJECTIVES: Record<string, string[]> = { F25: ["CO01", "CO07", "CO17"], F26: ["RA01", "RA11", "RA18"], F27: ["SO01", "SO11"], F28: ["BO01", "BO09"], F29: ["SP01", "SP09"], F31: ["HE01"], F30: ["MA01"] };

export const objectiveImage = (fate: string, era: number) => cardImage({ id: `${NEW_OBJECTIVES[fate]?.at(era - 4) ?? `F${OBJECTIVE_CARDS[Number(fate.slice(1)) - 1].at(era - 4)}`}B` });

/** A Court card's suit, or the Vox icon. */
export const CourtSuit = ({ suit, className }: { suit?: string; className: string }) => (suit ? <Resource r={suit} className={className} /> : <Icon name="vox" color="#ddd" className={className} />);

/** `prints` of the game on the page. */
export const Prints = createContext<ReadonlyMap<string, Court>>(new Map());

/** A Court card's name after its suit, but a card with a Spy has none, or a leader's or lore card's name, with its text on hover. */
export function CourtName({ name, id, suitless }: { name: string; id?: string; suitless?: boolean }) {
  const print = useContext(Prints).get(name);
  const c = print ? { ...print, court: true } : BY_NAME.get(name);
  if (!c && id)
    return (
      <span data-tip={name} data-card={cardImage({ id })} className="tip whitespace-nowrap">
        {name}
      </span>
    );
  if (!c) return <span className="whitespace-nowrap">{name}</span>;
  return (
    <span data-tip={c.text.replace(/\*/g, "")} data-card={cardImage(c)} className="cursor-help whitespace-nowrap">
      {c.court && !suitless && <CourtSuit suit={c.suit} className="mr-0.5 inline size-[1.1em] align-[-0.2em]" />}
      <span className="tip">{name}</span>
    </span>
  );
}

/** An action card's pip, a four-pointed star. */
export const Pip = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="28 60 168 168" fill="currentColor" {...props}>
    <path d={STAR} />
  </svg>
);

/** The key from arcs-ttpg's dice texture, traced and upright. It fills with the inherited fill. Android has no ⚷ glyph. */
export const KeyIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 167 342" {...props}>
    <path
      transform="translate(167 0) rotate(90)"
      fillRule="evenodd"
      d="M76,166C11,160 -22,83 18,33C31,16 47,8 75,3C110,-4 128,2 143,26C147,32 155,40 159,41C162,42 184,40 194,38C217,35 263,22 295,10C315,2 321,1 329,5C334,6 335,10 337,24C338,31 338,32 336,36C335,40 327,48 325,48C323,48 328,62 333,72C341,88 343,96 341,100C340,103 330,107 319,110C305,114 301,111 300,95C298,68 289,53 275,53C270,53 267,55 265,59C263,63 263,64 266,82C269,110 268,118 259,121C249,124 241,115 230,84C227,77 224,70 223,69C219,66 202,68 184,74C169,79 166,84 163,99C156,135 128,163 95,166C92,166 87,166 86,166C85,167 80,166 76,166ZM98,120C109,117 119,104 124,90C128,79 125,68 114,54C96,30 86,28 61,41C38,53 32,72 44,95C48,103 59,114 67,118C77,123 88,124 98,120Z"
    />
  </svg>
);

/** `text` with each run of ✦ drawn as that many pips, and each run of ⚷ as that many keys. */
export const WithPips = ({ text }: { text: string }) =>
  text.split(/(✦+|⚷+)/).map((run, i) =>
    i % 2 && run[0] === "⚷" ? (
      <span key={i} className="inline-flex gap-[0.05em] align-[-0.1em]" aria-label={`${run.length} key${run.length === 1 ? "" : "s"}`}>
        {Array.from(run, (_, k) => (
          <KeyIcon key={k} className="h-[0.9em] w-[0.45em] fill-current" />
        ))}
      </span>
    ) : i % 2 ? (
      <span key={i} className="inline-flex align-[-0.05em]" aria-label={`${run.length} pip${run.length === 1 ? "" : "s"}`}>
        {Array.from(run, (_, k) => (
          <Pip key={k} className="size-[0.7em]" />
        ))}
      </span>
    ) : (
      run
    ),
  );

/** `text` with each Court card's name hovering its text, each resource's name and a system's "gate" as its icon, and a built piece as its icon in `color`, or its damaged side's. */
export function WithIcons({ text, color, damaged }: { text: string; color?: string; damaged?: boolean }) {
  const icon = "inline size-[1.1em] align-[-0.2em]";
  return text
    .split(PIECES)
    .map((run, i) =>
      run === undefined ? null : i % 5 === 1 ? (
        <CourtName key={i} name={run} />
      ) : i % 5 === 2 ? (
        run === "gate" ? (
          <Icon key={i} name="gate" color="#b9b4d6" field="#57518a" className={icon} />
        ) : (
          <Resource key={i} r={run} className={icon} />
        )
      ) : i % 5 === 4 ? (
        <Icon key={i} name={run} color="currentColor" className={icon} />
      ) : i % 5 === 3 ? (
        run === "ship" ? (
          <Icon key={i} name={damaged ? "broken" : "ship"} color={color ?? "currentColor"} field={color} className={icon} />
        ) : (
          <Building key={i} kind={run as "city" | "starport"} color={color ?? "#ddd"} damaged={damaged} className={icon} />
        )
      ) : (
        <WithPips key={i} text={run} />
      ),
    );
}

/** The initiative: a crown, like a chess queen's. */
export const Initiative = (props: SVGProps<SVGSVGElement>) => <Icon name="initiative" color="#f2b134" {...props} />;

/** Past the lines a third of the way along each side from each corner of the triangle (50,10), (92,84), (8,84). */
const CORNERS = (() => {
  const v = [
    [50, 10],
    [92, 84],
    [8, 84],
  ];
  const c = [50, 59.3];
  return v
    .map((p, i) => {
      const [a, b] = [v[(i + 1) % 3], v[(i + 2) % 3]];
      const at = (q: number[], t: number) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const [s, e] = [at(a, 1 / 3), at(b, 1 / 3)];
      const far = [p[0] + (p[0] - c[0]) * 2, p[1] + (p[1] - c[1]) * 2];
      return `M${2 * s[0] - e[0]},${2 * s[1] - e[1]}L${2 * e[0] - s[0]},${2 * e[1] - s[1]}L${far[0]},${far[1]}Z`;
    })
    .join("");
})();

/** The triangle (50,10), (92,84), (8,84), grown by `d` with corners rounded to radius `d`. */
function rounded(d: number) {
  const p = [
    [50, 10],
    [92, 84],
    [8, 84],
  ];
  const normal = (a: number[], b: number[]) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy);
    return [dy / l, -dx / l];
  };
  return (
    p
      .map((v, i) => {
        const nIn = normal(p[(i + 2) % 3], v);
        const nOut = normal(v, p[(i + 1) % 3]);
        return `${i ? "L" : "M"}${v[0] + nIn[0] * d},${v[1] + nIn[1] * d}A${d},${d} 0 0 1 ${v[0] + nOut[0] * d},${v[1] + nOut[1] * d}`;
      })
      .join("") + "Z"
  );
}

/**
 * A city or starport: its icon in a rounded triangle of its owner's color, pointing down for a starport so it reads
 * apart from a city. A damaged one darkens its three corners, as arcs-ttpg's damaged side does. Without a color,
 * the empty space for one, pointing up.
 */
export function Building({ kind, color, damaged, ...props }: { kind: "city" | "starport"; color?: string; damaged?: boolean } & SVGProps<SVGSVGElement>) {
  const id = useId();
  const flip = kind === "starport" ? "matrix(1 0 0 -1 0 92)" : undefined;
  return (
    <svg viewBox="0 0 100 92" role="img" aria-label={damaged ? `damaged ${kind}` : kind} {...props}>
      <title>{damaged ? `damaged ${kind}` : kind}</title>
      {color ? (
        <>
          <path d={rounded(7)} fill={color} transform={flip} />
          {damaged && (
            <g transform={flip}>
              <clipPath id={id}>
                <path d={rounded(7)} />
              </clipPath>
              <path d={CORNERS} fill={`color-mix(in oklab, ${color} 40%, black)`} clipPath={`url(#${id})`} />
            </g>
          )}
        </>
      ) : (
        <path d={rounded(4.5)} fill="rgb(32 27 61 / 0.7)" stroke="rgb(255 255 255 / 0.5)" strokeWidth={3.8} />
      )}
      {color && <Icon name={kind} color="#000" x={kind === "starport" ? 26 : 29} y={kind === "starport" ? 8 : 38} width={kind === "starport" ? 48 : 42} height={kind === "starport" ? 48 : 42} />}
    </svg>
  );
}

/** What each ambition counts: an agent is a captive and a broken ship a trophy. */
const AMBITION_ICONS: Record<Ambition, string[]> = { tycoon: ["material", "fuel"], tyrant: ["agent"], warlord: ["broken"], keeper: ["relic"], empath: ["psionic"] };

/** A campaign's other ambitions: Edenguard and Blightkin, as their Law cards print them, and a grand ambition's crosshairs. */
type Other = "edenguard" | "blightkin" | "grand";

export function AmbitionIcon({ a, className }: { a: Ambition | Other; className: string }) {
  // as tall as `className` says, and as wide as the drawing
  const svg = { role: "img", "aria-label": a, className: `inline-block align-[-0.2em] ${className}`, style: { width: "auto" } };
  // Tycoon's stack in a planet's ring, where the card gives each resource its own
  if (a === "edenguard")
    return (
      <svg viewBox="0 0 256 256" {...svg}>
        <Icon name="material" color="currentColor" x={2} y={44} width={122} height={122} />
        <Icon name="fuel" color="currentColor" x={92} y={88} width={122} height={122} />
        <path d="M64 28A118 118 0 1 1 64 228" fill="none" stroke="currentColor" strokeWidth={18} />
      </svg>
    );
  if (a === "blightkin") return <Icon name="blightkin" color="currentColor" className={svg.className} />;
  if (a === "grand") return <Icon name="grand" color="#f04e23" field="#ff941f" className={svg.className} />;
  return (
    <span className={`relative inline-block align-[-0.2em] ${className}`} title={a}>
      {AMBITION_ICONS[a].map((r, i, all) => (
        <Icon key={r} name={r} color="currentColor" className={all.length === 1 ? "mx-auto block size-full" : `absolute size-[70%] ${i ? "right-0 bottom-0" : "top-0 left-0"}`} />
      ))}
    </span>
  );
}

/** A campaign token from arcs-ttpg's `set.jpg`, by its cell, 6 by 6, or its back's. */
export function Token({ cell, back, tip }: { cell: number; back?: boolean; tip?: string }) {
  return (
    <span
      data-tip={tip}
      className="inline-block size-4 rounded-full"
      style={{ backgroundImage: `url(/tokens/${back ? "set-back" : "set"}.webp)`, backgroundSize: "600%", backgroundPosition: `${(cell % 6) * 20}% ${Math.floor(cell / 6) * 20}%` }}
    />
  );
}

/** One piece in its owner's color, by its `shape`. Blight is its token. */
export const Piece = ({ color, kind, field = "none", className = "size-3.5" }: { color: string; kind: string; field?: string; className?: string }) =>
  kind === "blight" || kind === "damaged blight" ? <Token cell={35} back={kind === "blight"} /> : <Icon name={kind} color={color} field={field} className={className} />;

/** Seat `s`'s `name` in its color, then its `icon`. */
export const Whose = ({ game, s, name, icon }: { game: Game; s: number; name?: string; icon?: string }) => (
  <span style={{ color: tint(game, s) }}>
    {name}
    {name && icon && " "}
    {icon && (
      <span className="inline-flex align-[-0.2em]">
        <Piece kind={icon} color={tint(game, s)} field={icon === "agent" ? undefined : tint(game, s)} className="size-[1.1em]" />
      </span>
    )}
  </span>
);

/** A count of pieces in their owner's color: a trophy, or ships on a card. */
export const Pieces = ({ color, k, kind, leads }: { color: string; k: number; kind: string; leads?: boolean }) => (
  <span className="count" style={leads ? { boxShadow: `0 2px ${color}` } : undefined}>
    <Piece kind={kind} color={color} field={leads ? color : "none"} />
    {k}
  </span>
);

/** A fold's arrow, pointing down. */
export const Chevron = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6l5 5 5-5" />
  </svg>
);
