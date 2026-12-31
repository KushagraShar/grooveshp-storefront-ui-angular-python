export const MESSAGES = {
  el: {
    name_placeholder: 'π.χ. "YubiKey μου" ή "Τηλέφωνο εργασίας"',
    add_key_title: 'Προσθήκη νέου κλειδιού ασφαλείας',
    add_key_description: 'Δώσε ένα περιγραφικό όνομα στο κλειδί σου για να το αναγνωρίζεις εύκολα.',
    passwordless: 'Χωρίς κωδικό',
    alert: {
      title: 'Τι είναι το WebAuthn;',
      description:
        'Το WebAuthn σου επιτρέπει να χρησιμοποιήσεις κλειδιά ασφαλείας (όπως YubiKey) ή βιομετρικά στοιχεία (όπως αναγνώριση προσώπου ή δακτυλικών αποτυπωμάτων) για ασφαλή σύνδεση στον λογαριασμό σου.',
    },
    tip: {
      title: 'Συμβουλές',
      browser: 'Βεβαιώσου ότι το πρόγραμμα περιήγησής σου υποστηρίζει WebAuthn',
      device: 'Έχεις έτοιμο το κλειδί ασφαλείας ή τη συσκευή σου',
      passwordless: 'Η επιλογή "Χωρίς κωδικό" σου επιτρέπει να συνδεθείς χωρίς κωδικό πρόσβασης',
    },
    failed: {
      cancelled: 'Η προσθήκη ακυρώθηκε ή έληξε ο χρόνος. Δοκίμασε ξανά.',
      registered: 'Αυτό το κλειδί είναι ήδη καταχωρημένο στον λογαριασμό σου.',
      other: 'Το κλειδί δεν προστέθηκε. Δοκίμασε ξανά.',
    },
  },
  en: {
    name_placeholder: 'e.g. "My YubiKey" or "Work phone"',
    add_key_title: 'Add a new security key',
    add_key_description: 'Give your key a name that tells you which one it is.',
    passwordless: 'Passwordless',
    alert: {
      title: 'What is WebAuthn?',
      description:
        'WebAuthn lets you sign in with a security key (a YubiKey, say) or with biometrics such as your face or fingerprint.',
    },
    tip: {
      title: 'Tips',
      browser: 'Check that your browser supports WebAuthn',
      device: 'Have your security key or device to hand',
      passwordless: 'Choosing passwordless lets you sign in without a password at all',
    },
    failed: {
      cancelled: 'Adding the key was cancelled or timed out. Please try again.',
      registered: 'That key is already registered on your account.',
      other: 'The key was not added. Please try again.',
    },
  },
};
