export const MESSAGES = {
  el: {
    alternative_options: 'Εναλλακτικές μέθοδοι',
    current_method: 'Τρέχουσα',
    mfa_reauthenticate: {
      totp: 'Εφαρμογή επαλήθευσης',
      totp_description: 'Χρησιμοποιήστε τον 6ψήφιο κωδικό από την εφαρμογή σας',
      recovery_codes: 'Κωδικοί ανάκτησης',
      recovery_codes_description: 'Χρησιμοποιήστε έναν εφεδρικό κωδικό ανάκτησης',
      webauthn: 'Κλειδί ασφαλείας',
      webauthn_description: 'Χρησιμοποιήστε το κλειδί ασφαλείας ή βιομετρικά στοιχεία',
    },
    reauthenticate: {
      title: 'Κωδικός πρόσβασης',
      description: 'Επιβεβαιώστε την ταυτότητά σας με τον κωδικό σας',
    },
    reauthenticate_by_code: {
      title: 'Κωδικός με email',
      description: 'Στείλτε έναν κωδικό μίας χρήσης στο email σας',
    },
  },
  en: {
    alternative_options: 'Other methods',
    current_method: 'Current',
    mfa_reauthenticate: {
      totp: 'Authenticator app',
      totp_description: 'Use the 6-digit code from your app',
      recovery_codes: 'Recovery codes',
      recovery_codes_description: 'Use one of your backup recovery codes',
      webauthn: 'Security key',
      webauthn_description: 'Use your security key or your biometrics',
    },
    reauthenticate: {
      title: 'Password',
      description: 'Confirm it is you with your password',
    },
    reauthenticate_by_code: {
      title: 'Code by email',
      description: 'Have a one-time code sent to your email',
    },
  },
};
