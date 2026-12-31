export const MESSAGES = {
  el: {
    title: 'Ασφάλεια',
    lead: 'Μέθοδοι σύνδεσης, επαλήθευση δύο βημάτων και πού είσαι συνδεδεμένος.',
    two_step: {
      title: 'Επαλήθευση δύο βημάτων',
      on: 'Ενεργή · {factors}',
      off: 'Ανενεργή. Πρόσθεσε ένα δεύτερο βήμα για να προστατεύσεις τον λογαριασμό σου.',
      factors: {
        totp: 'εφαρμογή επαλήθευσης',
        webauthn: 'passkeys',
      },
      load_error: 'Δεν μπορέσαμε να φορτώσουμε την επαλήθευση δύο βημάτων.',
    },
    password: {
      title: 'Κωδικός πρόσβασης',
      set: 'Ο κωδικός με τον οποίο συνδέεσαι με το email σου.',
      unset: 'Συνδέεσαι χωρίς κωδικό. Όρισε έναν για να συνδέεσαι και με το email σου.',
      change: 'Αλλαγή κωδικού',
      create: 'Ορισμός κωδικού',
    },
  },
  en: {
    title: 'Security',
    lead: 'Sign-in methods, two-step verification and where you are signed in.',
    two_step: {
      title: 'Two-step verification',
      on: 'On · {factors}',
      off: 'Off. Add a second step to protect your account.',
      factors: {
        totp: 'authenticator app',
        webauthn: 'passkeys',
      },
      load_error: 'We could not load two-step verification.',
    },
    password: {
      title: 'Password',
      set: 'The password you sign in with alongside your email.',
      unset: 'You sign in without a password. Set one to sign in with your email too.',
      change: 'Change password',
      create: 'Set a password',
    },
  },
};
