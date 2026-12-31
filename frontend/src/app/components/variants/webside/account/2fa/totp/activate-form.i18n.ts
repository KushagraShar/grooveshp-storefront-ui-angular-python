export const MESSAGES = {
  el: {
    qr_code_alt: 'Κωδικός QR για ρύθμιση ελέγχου ταυτότητας δύο παραγόντων',
    authenticator_code: 'Κωδικός',
    authenticator_secret: 'Μυστικό κλειδί',
    authenticator_secret_description:
      'Μπορείς να αποθηκεύσεις αυτό το μυστικό κλειδί και να το χρησιμοποιήσεις για να επανεγκαταστήσεις την εφαρμογή ελέγχου ταυτότητας σε μεταγενέστερο χρόνο.',
    setup_instructions: 'Οδηγίες ενεργοποίησης',
    setup_instructions_description:
      'Σάρωσε τον κωδικό QR με την εφαρμογή ελέγχου ταυτότητας (Google Authenticator, Authy, κλπ.) ή εισάγαγε το μυστικό κλειδί χειροκίνητα.',
    scan_qr_code: 'Σάρωσε τον κωδικό QR',
    enter_verification_code: 'Εισάγαγε τον κωδικό επαλήθευσης',
    verification_code_help: 'Εισάγαγε τον κωδικό 6 ψηφίων από την εφαρμογή σου',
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
    authenticator_code: 'Code',
    authenticator_secret: 'Secret key',
    authenticator_secret_description:
      'You can save this secret key and use it to set your authenticator app up again later.',
    setup_instructions: 'How to turn it on',
    setup_instructions_description:
      'Scan the QR code with your authenticator app (Google Authenticator, Authy and so on), or enter the secret key by hand.',
    scan_qr_code: 'Scan the QR code',
    enter_verification_code: 'Enter the verification code',
    verification_code_help: 'Enter the 6-digit code from your app',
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
