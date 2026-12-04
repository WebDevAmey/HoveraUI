import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "file-upload",
  name: "File Upload",
  description: "A drop tray whose stack of glossy tiles fans out as a file arrives, with rows that track progress and pop a check when each file lands",
  category: "essentials",
  material: "Essential",
  exports: ["FileUpload"],
  props: [
    { name: "label", type: "ReactNode", default: '"Upload files"', description: "Visible label above the tray." },
    { name: "hint", type: "ReactNode", description: "Small print under the tray, such as allowed types and size." },
    { name: "accept", type: "string", description: 'Allowed types, as for the input: "image/*,.pdf".' },
    { name: "maxSize", type: "number", description: "Largest allowed file in bytes. Bigger files show an error row." },
    { name: "maxFiles", type: "number", description: "Most files the list will hold." },
    { name: "multiple", type: "boolean", default: "true", description: "Allow several files at once." },
    { name: "disabled", type: "boolean", default: "false", description: "Turn the tray off." },
    {
      name: "upload",
      type: "(file, report, signal) => Promise<void>",
      description: "Sends one file. Call report(0..1) as it goes, resolve when done, reject on failure. Watch signal to cancel. Without it, files are accepted at once.",
    },
    { name: "onUploaded", type: "(file: File) => void", description: "Called when a file finishes." },
    { name: "onRemove", type: "(file: File) => void", description: "Called when a file is removed or cancelled." },
    { name: "defaultFiles", type: "File[]", description: "Files already uploaded, shown as done." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { FileUpload } from "@/components/ui/file-upload/file-upload";

<FileUpload
  accept="image/*,.pdf"
  maxSize={10 * 1024 * 1024}
  hint="Images and PDFs up to 10 MB"
  upload={async (file, report, signal) => {
    // send the file, calling report(0..1) as bytes go out
  }}
/>`,
  accessibility: [
    "The tray is a real, labelled file input stretched over the drop area, so click, tap, Enter and Space all open the picker.",
    "Each file has a progressbar with its percentage, and named Cancel, Remove and Retry buttons.",
    "A status region announces files added, uploaded, failed and removed.",
    "Errors are written out (type not allowed, over the size limit, upload failed), not shown by colour alone.",
    "Reduced motion keeps the colour changes and drops the fanning, sheen, pops and row slides.",
  ],
  variants: [
    { name: "Tiles", description: "Each file gets a glossy tile coloured by type: images, video, audio, sheets, archives and documents. Images show a real thumbnail." },
  ],
};

export default meta;
