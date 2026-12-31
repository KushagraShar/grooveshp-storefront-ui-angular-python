export const MESSAGES = {
  el: {
    title: 'Επιβεβαίωση Email',
    description:
      'Σου στείλαμε έναν κωδικό. Γράψε τον εδώ μέσα σε 5 λεπτά για να δημιουργηθεί ο λογαριασμός σου. Κράτησε αυτή τη σελίδα ανοιχτή.',
    key: 'Κωδικός',
    code_hint: 'Εισάγετε τον 6-ψήφιο κωδικό από το email σας',
    info_text: 'Δεν ήρθε κωδικός; Διάβασε το email που σου στείλαμε, δες και τα ανεπιθύμητα.',
    wrong_address: 'Λάθος email;',
    change: 'Άλλαξέ το',
    new_email: 'Σωστό email',
    change_submit: 'Αλλαγή και νέα αποστολή',
    changed: 'Σου στείλαμε νέο κωδικό στο {email}.',
    change_limit: 'Δεν μπορείς να αλλάξεις ξανά τη διεύθυνση. Ξεκίνα από την αρχή.',
    added: {
      description:
        'Σου στείλαμε έναν κωδικό στο {email}. Γράψε τον μέσα σε 5 λεπτά. Μόλις επιβεβαιωθεί, παίρνει τη θέση του σημερινού email σου και αποσυνδέονται οι άλλες συσκευές σου.',
      description_unnamed:
        'Σου στείλαμε έναν κωδικό στη νέα διεύθυνση. Γράψε τον μέσα σε 5 λεπτά. Μόλις επιβεβαιωθεί, παίρνει τη θέση του σημερινού email σου και αποσυνδέονται οι άλλες συσκευές σου.',
    },
    success: {
      description: 'Το email σας επιβεβαιώθηκε επιτυχώς!',
    },
    error: {
      title: 'Μη έγκυρος κωδικός',
      description: 'Ο κωδικός που εισαγάγατε δεν είναι έγκυρος ή έχει λήξει.',
    },
    validation: {
      email_required: 'Απαιτείται email',
      email: 'Δώσε ένα έγκυρο email',
      code: {
        length: 'Ο κωδικός πρέπει να έχει 6 ψηφία',
      },
    },
    breadcrumb: {
      items: {
        'account-email': {
          label: 'Email',
          icon: 'i-heroicons-envelope',
        },
        'account-login': {
          label: 'Σύνδεση',
          icon: 'i-heroicons-arrow-right-on-rectangle',
        },
        'account-verify-email': {
          label: 'Επιβεβαίωση',
          icon: 'i-heroicons-envelope-open',
        },
      },
    },
  },
  en: {
    title: 'Confirm Email',
    description: 'We sent you a code. Enter it here within 5 minutes and your account is created. Keep this page open.',
    key: 'Code',
    code_hint: 'Enter the 6-digit code from your email',
    info_text: 'No code? Read the email we sent you, and check your spam folder.',
    wrong_address: 'Wrong email?',
    change: 'Change it',
    new_email: 'Correct email',
    change_submit: 'Change and resend',
    changed: 'We sent a new code to {email}.',
    change_limit: "You can't change the address again. Please start over.",
    added: {
      description:
        'We sent a code to {email}. Enter it within 5 minutes. Once confirmed, it takes the place of your current email and your other devices are signed out.',
      description_unnamed:
        'We sent a code to your new address. Enter it within 5 minutes. Once confirmed, it takes the place of your current email and your other devices are signed out.',
    },
    success: {
      description: 'Your email has been confirmed successfully!',
    },
    error: {
      title: 'That code is not valid',
      description: 'The code you entered is not valid or has expired.',
    },
    validation: {
      email_required: 'An email is required',
      email: 'Enter a valid email',
      code: {
        length: 'The code must be 6 digits',
      },
    },
    breadcrumb: {
      items: {
        'account-email': {
          label: 'Email',
          icon: 'i-heroicons-envelope',
        },
        'account-login': {
          label: 'Sign in',
          icon: 'i-heroicons-arrow-right-on-rectangle',
        },
        'account-verify-email': {
          label: 'Confirm',
          icon: 'i-heroicons-envelope-open',
        },
      },
    },
  },
};
