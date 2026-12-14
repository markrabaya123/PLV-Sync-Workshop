// 45 -> "Less than a minute", 1500 -> "25 min", 3900 -> "1 hr 5 min"
export function duration(seconds) {
  const mins = Math.round(seconds / 60);
  if (mins < 1) return "Less than a minute";
  const hours = Math.floor(mins / 60);
  return [hours && `${hours} hr`, mins % 60 && `${mins % 60} min`].filter(Boolean).join(" ");
}
