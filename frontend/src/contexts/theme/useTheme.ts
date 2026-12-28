import { use } from "react";
import { ThemeContext } from "./ThemeContext";

export function useTheme() {
  const context = use(ThemeContext);
  if (!context) throw new Error("useTheme called outside its provider");
  return context;
}
