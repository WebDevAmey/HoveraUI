import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "share-dialog",
  name: "Share Dialog",
  description:
    "Add people and set what they can do. Paste any messy list and it turns into people, outsiders are flagged and start as view only, and each face flies from the field to its row, asleep until the invite is opened",
  category: "blocks",
  material: "Essential",
  exports: ["ShareDialog"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "title", type: "string", description: "The name of the thing being shared." },
    { name: "url", type: "string", description: "What Copy link puts on the clipboard." },
    { name: "org", type: "{ name, domain }", description: "Your organisation. Anyone on another email domain is flagged as outside it." },
    {
      name: "directory",
      type: "{ email, name, hue }[]",
      description: "People the field can suggest. hue picks one of seven avatar colours, 0 to 6.",
    },
    {
      name: "access",
      type: "{ person, role, state }[]",
      description: 'Who has access to begin with. role is "edit" or "view"; state is "owner", "member" or "invited".',
    },
    {
      name: "opened",
      type: "string[]",
      default: "[]",
      description: "Emails of invited people who have since opened it. Their faces wake up.",
    },
    { name: "defaultLinkOpen", type: "boolean", default: "false", description: "Whether anyone with the link can view at first." },
    {
      name: "onInvite",
      type: "(people: { email, role }[]) => void | Promise<void>",
      description: "Send the invites. Reject to keep everyone in the field and show an error.",
    },
    {
      name: "onAccessChange",
      type: "(email: string, role: ShareRole | null) => void",
      description: "Called with a new role, or null once a removal can no longer be undone.",
    },
    { name: "onLinkChange", type: "(open: boolean) => void", description: "Called when link access is switched." },
    { name: "ref", type: "Ref<{ paste(text: string): void }>", description: "Read a list as if it had been pasted into the field." },
    { name: "...props", type: "HTMLAttributes<HTMLElement>", description: "Passed to the root." },
  ],
  usage: `import { ShareDialog } from "@/components/ui/share-dialog/share-dialog";

<ShareDialog
  title="Spring launch plan"
  url="https://fern.example/d/spring-launch-plan"
  org={{ name: "Fern", domain: "fern.example" }}
  directory={teammates}
  access={[{ person: maya, role: "edit", state: "owner" }]}
  onInvite={(people) => sendInvites(people)}
  onAccessChange={(email, role) => updateAccess(email, role)}
/>`,
  accessibility: [
    "The field is a combobox: arrow keys move through matches, Enter adds one, Escape clears. Backspace selects the last person, then removes them.",
    "Role menus open with focus on the current role, move with the arrow keys, and return focus when they close.",
    "Problems, such as a name with no email address, are announced as they appear, and unfinished text is never dropped when sending.",
    "Removing someone leaves an Undo button in their place for four seconds.",
    "Reduced motion removes the flight, blinking and gaze; everything else changes in place.",
  ],
};

export default meta;
