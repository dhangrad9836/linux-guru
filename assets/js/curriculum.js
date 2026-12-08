import { modules as foundations } from "./data/foundations.js";
import { modules as text } from "./data/text.js";
import { modules as systems } from "./data/systems.js";
import { modules as power } from "./data/power.js";
import { modules as remote } from "./data/remote.js";

export const modules = [...foundations, ...text, ...systems, ...power, ...remote].map((mod, index) => ({
  ...mod,
  number: index + 1,
}));

export const lessons = modules.flatMap((mod) =>
  mod.lessons.map((lesson, index) => ({ ...lesson, index, mod })),
);

export const totalLessons = lessons.length;
