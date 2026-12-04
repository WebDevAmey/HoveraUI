import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "auth-card",
  name: "Auth Card",
  description: "A sign-in card with every route in one place: passkey, social providers, email and password, a sign-in link and SSO, gliding between steps",
  category: "essentials",
  material: "Essential",
  exports: ["AuthCard"],
  props: [
    { name: "brand", type: "string", default: '"Atelier"', description: "Product name used in the headings." },
    { name: "logo", type: "ReactNode", description: "Mark for the brand tile. Defaults to a key glyph." },
    { name: "defaultMode", type: '"sign-in" | "sign-up"', default: '"sign-in"', description: "Which side of the switch starts selected." },
    { name: "onSubmit", type: "(details) => Promise<void> | void", description: "Gets { mode, email, password, name }. Throw an Error to show its message under the password." },
    { name: "onPasskey", type: "() => Promise<void> | void", description: "Adds a passkey button at the top. Throw to show an error." },
    { name: "providers", type: '("google" | "apple" | "github" | "microsoft")[]', description: "Social buttons, in this order. Needs onProvider." },
    { name: "onProvider", type: "(provider) => Promise<void> | void", description: "Runs when a provider button is pressed. Throw to show an error." },
    { name: "onMagicLink", type: "(email: string) => Promise<void> | void", description: "Adds “Email me a sign-in link instead” and a check-your-inbox step with a timed resend." },
    { name: "onSSO", type: "(email: string) => Promise<void> | void", description: "Adds a “Sign in with single sign-on” link that uses the typed work email." },
    { name: "onForgotPassword", type: "(email: string) => void", description: "Adds a Forgot password link on the sign-in password step." },
    { name: "onSignOut", type: "() => void", description: "Called from the success view's Sign out button." },
    { name: "terms", type: "ReactNode", description: "Small print shown when creating an account." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { AuthCard } from "@/components/ui/auth-card/auth-card";

<AuthCard
  brand="Atelier"
  providers={["google", "apple", "github"]}
  onProvider={(provider) => signInWith(provider)}
  onPasskey={signInWithPasskey}
  onMagicLink={(email) => sendSignInLink(email)}
  onSSO={(email) => startSSO(email)}
  onSubmit={async ({ mode, email, password, name }) => {
    const res = await api.auth({ mode, email, password, name });
    if (!res.ok) throw new Error("That password doesn’t match this email");
  }}
  onForgotPassword={(email) => router.push(\`/reset?email=\${email}\`)}
/>`,
  accessibility: [
    "Real labelled inputs with autocomplete hints (email webauthn, current-password, new-password), so password managers and passkey autofill work.",
    "Errors are written in words, tied to their field with aria-describedby, and announced. Focus returns to the field that needs fixing.",
    "Focus moves to the next field only after you act, never on page load. The email chip is a button that takes you back to edit it.",
    "The mode switch is a radio group; the password reveal reports its state with aria-pressed; Caps Lock is called out while typing.",
    "Provider and passkey buttons say what they do (Continue with Google) and report aria-busy while they work.",
    "Reduced motion keeps fades and colour changes and drops the slides, shake, tilt, lift and height glide.",
  ],
  variants: [
    { name: "Every route", description: "Only the routes you pass a handler for appear, so the same card can be just email and password, or everything." },
    { name: "Try it", description: "Any email and password signs in. The password “password” shows the error state. The sign-in link and SSO are simulated." },
  ],
};

export default meta;
