import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "code-input",
  name: "Code Input",
  description: "A one-time-code field made of liquid slots: the focus lens flows from slot to slot, the row gels into one bar while it checks, and pours together into a single pill when the code is accepted",
  category: "essentials",
  material: "Essential",
  exports: ["CodeInput"],
  props: [
    { name: "length", type: "number", default: "6", description: "How many characters the code has." },
    { name: "groupSize", type: "number", default: "3", description: "Leaves a wider gap after every this-many slots. 0 for none." },
    { name: "mode", type: '"numeric" | "alphanumeric"', default: '"numeric"', description: "Digits only, or letters and digits. Letters are upper-cased." },
    { name: "value", type: "string", description: "Controlled value." },
    { name: "defaultValue", type: "string", description: "Starting value when uncontrolled." },
    { name: "onChange", type: "(value: string) => void", description: "Called with the cleaned value on every change." },
    { name: "onComplete", type: "(code) => Promise<boolean | void> | boolean | void", description: "Runs once every slot is filled. Return false to reject: the slots wobble like jelly and drain right to left. A pending promise gels the slots into one rippling bar." },
    { name: "hint", type: "string", description: "Short line under the slots." },
    { name: "errorMessage", type: "string", default: '"That code didn’t work. Try again."', description: "Shown after a rejected code." },
    { name: "successMessage", type: "string", default: '"Verified"', description: "Shown after an accepted code." },
    { name: "label", type: "string", default: '"Verification code"', description: "Accessible name for the field." },
    { name: "disabled", type: "boolean", default: "false", description: "Turn the field off." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { CodeInput } from "@/components/ui/code-input/code-input";

<CodeInput
  length={6}
  onComplete={async (code) => {
    const ok = await verify(code);
    return ok;
  }}
/>`,
  accessibility: [
    "One real input sits under the slots, so it is a single text box to screen readers, keyboards, password managers and the SMS code suggestion (autocomplete=\"one-time-code\").",
    "Paste keeps only valid characters, so “123 456” or “AB-12CD” fill the field in one go.",
    "Checking, success and error messages are announced through a polite live region, and a rejected code sets aria-invalid.",
    "Reduced motion keeps colour and opacity changes but drops the travel, squash and ripple, so the slots change state in place.",
    "A key the field can't take (a letter in numeric mode) is refused with a short shudder and a \u201cDigits only\u201d line in the live region, instead of being ignored silently.",
    "Hover lean and press squish only follow a mouse; phones get a light vibration on success, error and refused keys where the browser supports it, never under reduced motion.",
    "Success is announced from a visually hidden copy of the message, since the visible label lives inside the pill.",
  ],
};

export default meta;
