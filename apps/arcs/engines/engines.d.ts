// The frozen engines' types, so that TypeScript doesn't read each one's source. `allowJs` is off in tsconfig.json for the same reason.
declare module "*.js" {
  export const play: typeof import("../src/frozen.ts").play;
  export const save: typeof import("../src/frozen.ts").save;
}
