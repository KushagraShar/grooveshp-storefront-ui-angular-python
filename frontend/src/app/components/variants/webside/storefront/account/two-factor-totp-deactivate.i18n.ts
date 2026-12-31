export const MESSAGES = {
  el: {
    title: 'Απενεργοποίηση εφαρμογής ελέγχου ταυτότητας (TOTP)',
    subtitle: 'Διαχείριση ρυθμίσεων ασφάλειας λογαριασμού',
    warning: {
      title: 'Προειδοποίηση Ασφαλείας',
      description:
        'Η απενεργοποίηση του TOTP θα μειώσει την ασφάλεια του λογαριασμού σου. Σιγουρέψου ότι έχεις εναλλακτικά μέτρα ασφαλείας.',
    },
    info: {
      paragraph1: 'Είσαι σίγουρος ότι θέλεις να απενεργοποιήσεις την εφαρμογή ελέγχου ταυτότητας;',
      consequences_title: 'Τι θα συμβεί αν απενεργοποιήσετε το TOTP',
      consequence1: 'Δεν θα χρειάζεται πλέον κωδικός επαλήθευσης κατά τη σύνδεση',
      consequence2: 'Ο λογαριασμός σου θα είναι λιγότερο ασφαλής',
      consequence3: 'Θα πρέπει να ρυθμίσεις ξανά το TOTP αν το ενεργοποιήσεις στο μέλλον',
    },
    confirmation: {
      checkbox: 'Κατανοώ τους κινδύνους και θέλω να συνεχίσω',
    },
    success: {
      description: 'Η εφαρμογή ελέγχου ταυτότητας απενεργοποιήθηκε επιτυχώς',
    },
  },
  en: {
    title: 'Turn off your authenticator app (TOTP)',
    subtitle: 'Manage your account security settings',
    warning: {
      title: 'Security Warning',
      description: 'Turning TOTP off makes your account less secure. Make sure you have another safeguard in place.',
    },
    info: {
      paragraph1: 'Are you sure you want to turn off your authenticator app?',
      consequences_title: 'What happens if you turn TOTP off',
      consequence1: 'You will no longer need a verification code to sign in',
      consequence2: 'Your account will be less secure',
      consequence3: 'You will have to set TOTP up again if you turn it back on',
    },
    confirmation: {
      checkbox: 'I understand the risks and want to continue',
    },
    success: {
      description: 'Your authenticator app has been turned off',
    },
  },
};
