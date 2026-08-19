import { BookOpenText, Headphones, LibraryBig, Mic2, PenLine } from "lucide-react";
import type { SkillId } from "@/lib/catalog";

const skillIcons = {
  vocabulary: LibraryBig,
  listening: Headphones,
  speaking: Mic2,
  reading: BookOpenText,
  writing: PenLine,
} satisfies Record<SkillId, typeof Headphones>;

export function SkillIcon({ skill, size = 20 }: { skill: SkillId; size?: number }) {
  const Icon = skillIcons[skill];
  return <Icon aria-hidden="true" size={size} strokeWidth={1.9} />;
}
