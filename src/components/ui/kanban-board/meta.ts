import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "kanban-board",
  name: "Kanban Board",
  description: "A task board you drag cards across, open into a detail sheet, regroup by stage, owner or urgency, and fill from one line that reads #tags, @people and !urgency",
  category: "blocks",
  material: "Essential",
  exports: ["KanbanBoard"],
  props: [
    { name: "columns", type: "{ id, title, hue? }[]", description: "The stages, left to right. Their ring fills as work moves right, and the sheet shows them as a track of stops." },
    { name: "cards", type: "KanbanCard[]", description: "Controlled cards: { id, title, column, ref?, priority?, labels?, assignee?, notes?, due?, effort?, steps? }. Array order is board order." },
    { name: "defaultCards", type: "KanbanCard[]", description: "Starting cards when uncontrolled." },
    { name: "onCardsChange", type: "(cards: KanbanCard[]) => void", description: "Called with the whole list after every move, add, edit, delete or undo." },
    { name: "people", type: "{ id, name, hue? }[]", description: "Who can own a task. Also an Owner filter and a way to group the board." },
    { name: "labels", type: "{ id, name, hue? }[]", description: "Tags a card can carry, shown as Tags in the interface." },
    { name: "defaultGroupBy", type: '"stage" | "owner" | "urgency"', default: '"stage"', description: "What the columns are at first. Dragging between owner or urgency columns changes that field." },
    { name: "title", type: "ReactNode", default: '"Board"', description: "Board name in the header." },
    { name: "prefix", type: "string", default: '"TSK"', description: "Reference prefix for new cards, numbered after the highest existing one." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root. Set the height with style or className; the default is 640px." },
  ],
  usage: `import { KanbanBoard } from "@/components/ui/kanban-board/kanban-board";

const [cards, setCards] = useState(initialCards);

<KanbanBoard
  title="Launch"
  columns={[{ id: "queued", title: "Queued" }, { id: "moving", title: "In motion" }, { id: "landed", title: "Landed" }]}
  people={team}
  labels={[{ id: "fix", name: "Fix", hue: "red" }]}
  cards={cards}
  onCardsChange={(next) => {
    setCards(next);
    save(next);
  }}
/>`,
  accessibility: [
    "Every card is focusable. Enter opens it in the sheet; Space picks it up, arrow keys move it within and between columns, Space drops it and Escape puts it back. Each step is announced.",
    "Without a card picked up, arrow keys move focus between cards and columns. Delete removes (with an Undo toast), and U, T and O open urgency, tags and owner. N starts a new task and / jumps to search.",
    "The sheet is a labelled dialog that takes focus and returns it to the card on Escape. J and K step through tasks; the stage track, urgency and effort are radio groups driven by arrow keys; steps are checkboxes.",
    "Menus are listboxes: arrows move, Enter picks, Escape closes and returns focus. Filter menus show how many tasks each choice holds.",
    "On touch, a tap opens a card and a short hold picks it up, so the board still scrolls normally.",
    "Reduced motion keeps fades but drops sliding, tilting, scaling and the drawn check and strike lines.",
  ],
  tall: true,
};

export default meta;
