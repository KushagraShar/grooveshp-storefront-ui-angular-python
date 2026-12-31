export const MESSAGES = {
  el: {
    name_label: 'Όνομα κλειδιού',
    name_hint: 'Χρησιμοποίησε ένα περιγραφικό όνομα για να αναγνωρίζεις αυτή τη συσκευή',
    name_placeholder: 'π.χ. iPhone μου, Laptop εργασίας',
    device_hint: 'Το όνομα βοηθά στην αναγνώριση αυτής της συσκευής όταν διαχειρίζεσαι τα κλειδιά σου.',
    or: 'ή',
    using_password: 'Εγγραφή με κωδικό',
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
    name_hint: 'Use a descriptive name to recognize this device',
    name_placeholder: 'e.g. My iPhone, Work laptop',
    device_hint: 'The name helps identify this device when managing your keys.',
    or: 'or',
    using_password: 'Sign up with password',
    success: {
      title: 'Done',
      description: 'Your passkey was created successfully.',
    },
    error: {
      title: 'Creation failed',
      description: 'We could not create the key. Make sure your device supports passkeys.',
    },
    validation: {
      required: 'A name is required',
      max: 'The name cannot be longer than {max} characters',
    },
  },
};
