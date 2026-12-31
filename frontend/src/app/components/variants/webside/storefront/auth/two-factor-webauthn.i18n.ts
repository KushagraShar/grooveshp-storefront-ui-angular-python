export const MESSAGES = {
  el: {
    description: 'Χρησιμοποίησε το κλειδί ασφαλείας ή τη βιομετρική σου ταυτοποίηση',
    success: {
      title: 'Συνδέθηκες',
      description: 'Η ταυτοποίηση ολοκληρώθηκε επιτυχώς!',
    },
    error: {
      title: 'Σφάλμα ταυτοποίησης',
      description: 'Δεν ήταν δυνατή η επαλήθευση με το κλειδί ασφαλείας. Παρακαλώ δοκίμασε ξανά.',
    },
    steps: {
      '1': 'Κάνε κλικ στο κουμπί παρακάτω',
      '2': 'Ακολούθησε τις οδηγίες στη συσκευή σου',
      '3': 'Χρησιμοποίησε το δακτυλικό σου αποτύπωμα ή το κλειδί ασφαλείας',
    },
    use: {
      security: {
        key: 'Χρησιμοποίησε το κλειδί ασφαλείας',
      },
    },
    breadcrumb: {
      items: {
        'account-login': {
          label: 'Σύνδεση',
          icon: 'i-heroicons-arrow-right-on-rectangle',
        },
        'account-2fa-authenticate-webauthn': {
          label: 'Κλειδί',
          icon: 'i-heroicons-lock-closed',
        },
      },
    },
  },
  en: {
    description: 'Use your security key or biometric authentication',
    success: {
      title: 'You are signed in',
      description: 'Verification completed successfully!',
    },
    error: {
      title: 'Verification failed',
      description: 'Could not verify with your security key. Please try again.',
    },
    steps: {
      '1': 'Click the button below',
      '2': 'Follow the instructions on your device',
      '3': 'Use your fingerprint or security key',
    },
    use: {
      security: {
        key: 'Use your security key',
      },
    },
    breadcrumb: {
      items: {
        'account-login': {
          label: 'Sign in',
          icon: 'i-heroicons-arrow-right-on-rectangle',
        },
        'account-2fa-authenticate-webauthn': {
          label: 'Key',
          icon: 'i-heroicons-lock-closed',
        },
      },
    },
  },
};
