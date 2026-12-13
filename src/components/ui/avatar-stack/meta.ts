import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "avatar-stack",
  name: "Avatar Stack",
  description: "Who's here, as a row of overlapping faces. Pointing at the row fans it open on one spring, the face under the pointer rises while its neighbours lean away and a single name tag glides between faces, online dots ping softly, +N deals the rest of the group out of the chip, and inviting someone slides a new face in at the front",
  category: "essentials",
  material: "Essential",
  exports: ["AvatarStack"],
  dependencies: ["motion"],
  props: [
    { name: "people", type: "{ id, name, role?, src?, color?, online? }[]", description: "Everyone in the group, first shown frontmost." },
    { name: "max", type: "number", default: "4", description: "Faces shown before the rest fold into +N." },
    { name: "size", type: "number", default: "40", description: "Face size in pixels." },
    { name: "onInvite", type: "() => void", description: "Pass to show an invite button at the end." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { AvatarStack } from "@/components/ui/avatar-stack/avatar-stack";

<AvatarStack
  max={4}
  people={[
    { id: "ma", name: "Maya Chen", role: "Design lead", online: true },
    { id: "jo", name: "Jonas Weber", src: "/jonas.jpg" },
  ]}
  onInvite={openInviteDialog}
/>`,
  accessibility: [
    "Every face is a button named with the person's name and role, so the tag is never the only label.",
    "Focusing a face shows its name tag just like hovering it.",
    "+N is a toggle with aria-expanded and says how many more it will show.",
    "Reduced motion stops the online ping and the row changes without sliding.",
  ],
};

export default meta;
