const COLORS = ["#4f46e5", "#0891b2", "#059669", "#d97706", "#db2777", "#7c3aed", "#dc2626", "#0d9488"];

// the same name always gets the same color
export const colorFor = (name = "") => COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length];
