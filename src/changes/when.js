// "Today, 3:20 PM" or "Dec 9, 3:20 PM"
export function when(iso) {
  const date = new Date(iso);
  const day = date.toDateString() === new Date().toDateString() ? "Today" : date.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  return `${day}, ${date.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" })}`;
}
