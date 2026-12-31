export const MESSAGES = {
  el: {
    name_label: 'Όνομα κλειδιού',
    name_hint: 'Χρησιμοποίησε ένα περιγραφικό όνομα για να αναγνωρίζεις αυτή τη συσκευή',
    name_placeholder: 'π.χ. iPhone μου, Laptop εργασίας',
    submit: 'Δημιουργία passkey',
    prefer_password: 'Προτιμάς κωδικό;',
    using_password: 'Εγγραφή με email',
    success: {
      title: 'Επιτυχία',
      description: 'Το κλειδί πρόσβασης δημιουργήθηκε επιτυχώς.',
    },
    error: {
      title: 'Σφάλμα δημιουργίας',
      description: 'Δεν ήταν δυνατή η δημιουργία του κλειδιού. Βεβαιώσου ότι η συσκευή σου υποστηρίζει passkeys.',
    },
    validation: {
      required: 'Απαιτείται όνομα',
      max: 'Το όνομα δεν μπορεί να υπερβαίνει τους {max} χαρακτήρες',
    },
  },
  en: {
    name_label: 'Key name',
    name_hint: 'Use a name that tells you which device this is',
    name_placeholder: 'e.g. My iPhone, Work laptop',
    submit: 'Create passkey',
    prefer_password: 'Prefer a password?',
    using_password: 'Sign up with email',
    success: {
      title: 'Done',
      description: 'Your passkey was created.',
    },
    error: {
      title: 'The key could not be created',
      description: 'We could not create the key. Check that your device supports passkeys.',
    },
    validation: {
      required: 'A name is required',
      max: 'The name cannot be longer than {max} characters',
    },
  },
};
