import { exhibits as publicExhibits } from "../exhibits.js";
import { precursorExhibits } from "./exhibits.js";

export { PrecursorModel } from "./models.js";
export { default as storyData } from "./story.json";
export { default as soundtrack } from "./story.mp3?url";

export const exhibits = [...precursorExhibits, ...publicExhibits];
export const precursorIds = new Set(precursorExhibits.map(({ id }) => id));
const plates = import.meta.glob("../media/studio/*.webp", {
  eager: true, query: "?url", import: "default",
});

export function studioPlate(id) {
  return plates[`../media/studio/${id}.webp`];
}
