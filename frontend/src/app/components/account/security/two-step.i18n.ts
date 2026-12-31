export const MESSAGES = {
  el: {
    on: 'Ενεργό',
    off: 'Ανενεργό',
    totp: {
      title: 'Εφαρμογή επαλήθευσης',
      since: 'Ενεργή από {date}',
      off: 'Κωδικοί από το κινητό σου, κάθε φορά που συνδέεσαι.',
      set_up: 'Ενεργοποίηση',
      turn_off: 'Απενεργοποίηση',
    },
    webauthn: {
      title: 'Passkeys & κλειδιά ασφαλείας',
      count: 'Κανένα ακόμα | {n} καταχωρημένο | {n} καταχωρημένα',
      manage: 'Διαχείριση',
      add: 'Προσθήκη',
    },
    codes: {
      title: 'Κωδικοί ανάκτησης',
      left: 'Απομένουν {count}',
      unused: '{unused} από {total} αχρησιμοποίητοι',
      none: 'Δεν έχουν δημιουργηθεί ακόμα.',
      view: 'Προβολή',
      generate: 'Δημιουργία',
    },
  },
  en: {
    on: 'On',
    off: 'Off',
    totp: {
      title: 'Authenticator app',
      since: 'Active since {date}',
      off: 'Codes from your phone each time you sign in.',
      set_up: 'Set up',
      turn_off: 'Turn off',
    },
    webauthn: {
      title: 'Passkeys & security keys',
      count: 'None yet | {n} registered | {n} registered',
      manage: 'Manage',
      add: 'Add',
    },
    codes: {
      title: 'Recovery codes',
      left: '{count} left',
      unused: '{unused} of {total} unused',
      none: 'Not generated yet.',
      view: 'View',
      generate: 'Generate',
    },
  },
};
