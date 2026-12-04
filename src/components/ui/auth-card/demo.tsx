"use client";

import { AuthCard, type AuthDetails } from "./auth-card";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Any password signs in, except "password", which shows the error state.
async function signIn({ password }: AuthDetails) {
  await wait(900);
  if (password === "password") throw new Error("That password doesn’t match this email");
}

export default function Demo() {
  return (
    <AuthCard
      brand="Atelier"
      providers={["google", "apple", "github", "microsoft"]}
      onProvider={() => wait(1000)}
      onPasskey={() => wait(1100)}
      onSubmit={signIn}
      onMagicLink={() => wait(800)}
      onSSO={() => wait(1200)}
      onForgotPassword={() => {}}
      terms={
        <>
          By creating an account you agree to the <a href="#">Terms</a> and <a href="#">Privacy Policy</a>.
        </>
      }
    />
  );
}
