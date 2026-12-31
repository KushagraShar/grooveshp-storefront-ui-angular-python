export const MESSAGES = {
  el: {
    qr_code_alt: 'Κωδικός QR για ρύθμιση ελέγχου ταυτότητας δύο παραγόντων',
    scan_title: 'Σάρωσε με την εφαρμογή επαλήθευσης',
    cant_scan: 'Δεν μπορείς να σαρώσεις; Εισήγαγε αυτό το κλειδί.',
    copy_secret: 'Αντιγραφή κλειδιού',
    code_title: 'Εισήγαγε τον κωδικό 6 ψηφίων',
    activate: 'Ενεργοποίηση',
    copied: 'Αντιγράφηκε στο πρόχειρο',
    success: {
      totp_activated: 'Ο έλεγχος ταυτότητας δύο παραγόντων ενεργοποιήθηκε επιτυχώς',
    },
    error: {
      failed_to_load: 'Αποτυχία φόρτωσης δεδομένων',
      failed_to_load_description: 'Δεν ήταν δυνατή η φόρτωση των δεδομένων TOTP. Παρακαλώ δοκίμασε ξανά.',
    },
  },
  en: {
    qr_code_alt: 'QR code for setting up two-factor authentication',
    scan_title: 'Scan with your authenticator app',
    cant_scan: "Can't scan? Enter this key instead.",
    copy_secret: 'Copy the key',
    code_title: 'Enter the 6-digit code',
    activate: 'Activate',
    copied: 'Copied to the clipboard',
    success: {
      totp_activated: 'Two-factor authentication is on',
    },
    error: {
      failed_to_load: 'Could not load',
      failed_to_load_description: 'We could not load the TOTP data. Please try again.',
    },
  },
};
