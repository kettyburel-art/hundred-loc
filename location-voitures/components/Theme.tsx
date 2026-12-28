"use client";
import { Icone } from "./Icone";
const basculer = () => { const c = document.documentElement, x = c.dataset.theme === "clair" ? "sombre" : "clair"; c.dataset.theme = x; try { localStorage.setItem("theme", x); } catch {} };
export const Theme = () => <button type="button" className="theme" onClick={basculer} aria-label="Changer entre mode sombre et mode clair"><Icone n="theme" /></button>;
export const ThemeTexte = () => <button type="button" onClick={basculer}>Mode clair ou sombre</button>;
