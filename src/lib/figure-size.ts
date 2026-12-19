/**
 * Font-size tier for a headline number so it always fits its box: the longer the figure, the smaller the type.
 * "narrow" = three tiles across a phone (about 85px of room); "wide" = two across. Length counts the comma
 * and decimal point because they take room too.
 */
export function figureSize(value: string, tile: "narrow" | "wide"): "text-3xl" | "text-2xl" | "text-xl" | "text-lg" {
  const n = value.length;
  if (tile === "wide") return n <= 6 ? "text-3xl" : n <= 8 ? "text-2xl" : "text-xl";
  return n <= 5 ? "text-2xl" : n === 6 ? "text-xl" : "text-lg";
}
