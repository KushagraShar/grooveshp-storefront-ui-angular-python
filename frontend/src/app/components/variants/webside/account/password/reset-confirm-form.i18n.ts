export const MESSAGES = {
  el: {
    form: {
      newPassword1: {
        label: 'Κωδικός πρόσβασης',
      },
      newPassword2: {
        label: 'Επιβεβαίωση κωδικού πρόσβασης',
        errors: {
          match: 'Η επιβεβαίωση κωδικού πρόσβασης πρέπει να ταιριάζει με τον κωδικό πρόσβασης',
        },
      },
      submit: 'Επαναφορά',
    },
    password: {
      placeholder: 'Εισάγετε νέο κωδικό πρόσβασης',
      placeholder_confirm: 'Επιβεβαιώστε τον νέο κωδικό',
      strength: {
        none: 'Εισάγετε κωδικό πρόσβασης',
        weak: 'Αδύναμος κωδικός',
        medium: 'Μέτριος κωδικός',
        strong: 'Ισχυρός κωδικός',
      },
      requirements: {
        title: 'Πρέπει να περιέχει',
        length: 'Τουλάχιστον 8 χαρακτήρες',
        number: 'Τουλάχιστον 1 αριθμό',
        lowercase: 'Τουλάχιστον 1 πεζό γράμμα',
        uppercase: 'Τουλάχιστον 1 κεφαλαίο γράμμα',
        complete: 'Ολοκληρώστε όλες τις απαιτήσεις για να συνεχίσετε',
      },
    },
    success: {
      description: 'Ο κωδικός σας έχει επαναφερθεί επιτυχώς.',
    },
    error: {
      title: 'Σφάλμα επαναφοράς',
      description: 'Ο σύνδεσμος επαναφοράς μπορεί να έχει λήξει ή να είναι άκυρος.',
    },
  },
  en: {
    form: {
      newPassword1: {
        label: 'Password',
      },
      newPassword2: {
        label: 'Confirm password',
        errors: {
          match: 'Password confirmation must match the password',
        },
      },
      submit: 'Reset',
    },
    password: {
      placeholder: 'Enter new password',
      placeholder_confirm: 'Confirm new password',
      strength: {
        none: 'Enter a password',
        weak: 'Weak password',
        medium: 'Medium password',
        strong: 'Strong password',
      },
      requirements: {
        title: 'Must contain',
        length: 'At least 8 characters',
        number: 'At least 1 number',
        lowercase: 'At least 1 lowercase letter',
        uppercase: 'At least 1 uppercase letter',
        complete: 'Complete all requirements to continue',
      },
    },
    success: {
      description: 'Your password has been reset successfully.',
    },
    error: {
      title: 'Reset failed',
      description: 'The reset link may have expired or is invalid.',
    },
  },
};
