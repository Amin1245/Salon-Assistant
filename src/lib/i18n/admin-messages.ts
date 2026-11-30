/** Admin panels (super admin and salon admin) are English only. Keep their text here, not in components. */
export const adminMessages = {
  superLogin: {
    title: "Sign in as super admin",
    email: "Email",
    password: "Password",
    submit: "Sign in",
    invalid: "Wrong email or password.",
    invalidInput: "Enter a valid email and a password.",
    locked: "Too many attempts. Try again in a moment.",
    failed: "Something went wrong. Please try again.",
  },
  superDashboard: {
    title: "Super admin",
    signedInAs: "Signed in as",
    logout: "Sign out",
  },
} as const;

export type AdminMessages = typeof adminMessages;
