export const MESSAGES = {
  el: {
    moved: '{name}: μετακινήθηκε στη θέση {position} από {count}',
    assistant: 'Βοηθός',
    planWaits: {
      title: 'Ένα πλάνο σελίδας περιμένει την απάντησή σας',
      description: 'Ο βοηθός πρότεινε τις ενότητες για: {page}. Δεν έχει φτιαχτεί ακόμη τίποτα.',
      open: 'Δείτε το πλάνο',
    },
    settings: {
      title: 'Ρυθμίσεις',
      close: 'Κλείσιμο των ρυθμίσεων',
    },
    expiring: {
      title: 'Η σύνδεση λήγει σε λίγα λεπτά',
      description:
        'Οι αλλαγές σας αποθηκεύονται. Για να συνεχίσετε μετά, ανοίξτε ξανά τον επεξεργαστή από τη διαχείριση του καταστήματος.',
    },
    signedOut: {
      title: 'Η σύνδεση έληξε',
      description:
        'Όσα δεν αποθηκεύτηκαν κρατήθηκαν σε αυτή τη συσκευή. Ανοίξτε ξανά τον επεξεργαστή από τη διαχείριση του καταστήματος για να τα επαναφέρετε.',
    },
    invalid: {
      title: 'Η αλλαγή δεν αποθηκεύτηκε',
      description: 'Το κατάστημα δεν τη δέχτηκε. Αναιρέστε την ή διορθώστε την ενότητα και θα αποθηκευτεί ξανά.',
    },
    failed: {
      title: 'Η αποθήκευση απέτυχε',
      description: 'Οι αλλαγές σας είναι ακόμη εδώ. Δοκιμάστε ξανά σε λίγο.',
    },
    outline: {
      title: 'Δομή σελίδας',
      close: 'Κλείσιμο της δομής',
    },
    loading: 'Άνοιγμα της σελίδας…',
    notFound: {
      title: 'Η σελίδα δεν βρέθηκε',
      description: 'Το κατάστημα δεν έχει αυτή τη σελίδα. Μπορεί να διαγράφηκε.',
      home: 'Άνοιγμα της αρχικής σελίδας',
    },
    unreadable: {
      title: 'Η σελίδα δεν ανοίγει',
      description: 'Γράφτηκε σε μορφή που αυτή η έκδοση του επεξεργαστή δεν διαβάζει. Δεν αλλάξαμε τίποτα σε αυτήν.',
    },
    error: {
      title: 'Η σελίδα δεν φορτώθηκε',
      description: 'Δεν ήταν δυνατή η σύνδεση με το κατάστημα.',
      retry: 'Δοκιμάστε ξανά',
    },
  },
  en: {
    moved: '{name} moved to position {position} of {count}',
    assistant: 'Assistant',
    planWaits: {
      title: "A page's plan waits for your answer",
      description: 'The assistant proposed the sections for {page}. Nothing has been built yet.',
      open: 'See the plan',
    },
    settings: {
      title: 'Settings',
      close: 'Close the settings',
    },
    expiring: {
      title: 'Your session ends in a few minutes',
      description:
        "Your changes are being saved. To carry on afterwards, open the editor again from your store's admin.",
    },
    signedOut: {
      title: 'Your session has ended',
      description:
        "What was not saved is kept on this device. Open the editor again from your store's admin to restore it.",
    },
    invalid: {
      title: 'The change was not saved',
      description: 'The store refused it. Undo it, or fix the section, and it will be saved again.',
    },
    failed: {
      title: 'Saving failed',
      description: 'Your changes are still here. Try again in a moment.',
    },
    outline: {
      title: 'Page outline',
      close: 'Close the outline',
    },
    loading: 'Opening the page…',
    notFound: {
      title: 'Page not found',
      description: 'The store has no such page. It may have been deleted.',
      home: 'Open the home page',
    },
    unreadable: {
      title: "This page can't be opened",
      description: "It was written in a format this version of the editor can't read. Nothing in it was changed.",
    },
    error: {
      title: "The page didn't load",
      description: "The store couldn't be reached.",
      retry: 'Try again',
    },
  },
};
