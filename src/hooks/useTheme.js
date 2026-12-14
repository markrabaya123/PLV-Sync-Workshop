import { useEffect, useState } from "react";

// Dark or light mode, remembered on this device.
export default function useTheme() {
  const [dark, setDark] = useState(() => localStorage.getItem("sw_theme") === "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("sw_theme", dark ? "dark" : "light");
  }, [dark]);

  return { dark, toggle: () => setDark(!dark) };
}
