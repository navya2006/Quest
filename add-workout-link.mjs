// Adds "Workout" to the sidebar without replacing Shell.tsx, so your own changes there stay.
import { readFileSync, writeFileSync } from "node:fs";

const file = "components/Shell.tsx";
let text = readFileSync(file, "utf8");
if (text.includes('"/workout"')) {
  console.log("Workout is already in the sidebar.");
} else {
  const icons = /import \{([^}]*)\} from "lucide-react";/;
  const row = /^([ \t]*)\["\/study",/m;
  if (!icons.test(text) || !row.test(text)) {
    console.error("Could not find the sidebar list in components/Shell.tsx. Nothing was changed.");
    process.exit(1);
  }
  text = text.replace(icons, (_, names) => `import { Dumbbell, ${names.trim()} } from "lucide-react";`);
  text = text.replace(row, (line, space) => `${space}["/workout", "Workout", Dumbbell],\n${line}`);
  writeFileSync(file, text);
  console.log("Added Workout to the sidebar.");
}
