export const MESSAGES = {
  el: {
    description: 'Αποθηκευμένες και δημοσιευμένες εκδόσεις: {document}',
    subject: 'Ιστορικό για',
    draft: 'Πρόχειρο',
    current: 'Τρέχον',
    live: 'Ζωντανή',
    unreadableRow: 'Δεν ανοίγει εδώ',
    kind: {
      checkpoint: 'Αποθηκευμένη έκδοση {number}',
      publish: 'Δημοσιευμένη έκδοση {number}',
      restore: 'Επαναφορά, έκδοση {number}',
      restoreFrom: 'Έκδοση {number}: επαναφορά από την έκδοση {from}',
    },
    by: 'από {name}',
    viaAgent: 'AI μέσω {agent}',
    viaAssistant: 'AI μέσω του βοηθού',
    loading: 'Φόρτωση του ιστορικού…',
    more: 'Παλαιότερες εκδόσεις',
    cancel: 'Ακύρωση',
    preview: 'Προεπισκόπηση',
    previewOf: 'Προεπισκόπηση: {title}',
    readFailed: 'Η έκδοση δεν άνοιξε',
    unreadable: {
      title: 'Αυτή η έκδοση δεν ανοίγει',
      description:
        'Έχει ενότητα που δεν υπάρχει πια στον επεξεργαστή ή γράφτηκε σε μορφή που δεν διαβάζει. Μένει στο ιστορικό όπως είναι.',
    },
    empty: {
      title: 'Δεν υπάρχουν εκδόσεις ακόμη',
      description:
        'Οι εκδόσεις δημιουργούνται όταν δημοσιεύετε ή αποθηκεύετε μια έκδοση με όνομα. Οι αυτόματες αποθηκεύσεις δεν δημιουργούν εκδόσεις.',
    },
    error: {
      title: 'Το ιστορικό δεν φορτώθηκε',
      description: 'Δεν ήταν δυνατή η σύνδεση με το κατάστημα.',
      retry: 'Δοκιμάστε ξανά',
    },
    save: {
      open: 'Αποθήκευση έκδοσης με όνομα',
      title: 'Αποθήκευση έκδοσης',
      description: 'Κρατά το πρόχειρο όπως είναι τώρα, για να μπορείτε να επιστρέψετε σε αυτό.',
      note: 'Σημείωση (προαιρετική)',
      confirm: 'Αποθήκευση',
    },
    saved: 'Η έκδοση αποθηκεύτηκε',
    saveFailed: {
      title: 'Η έκδοση δεν αποθηκεύτηκε',
      description: 'Το πρόχειρο δεν είναι έγκυρο ή το κατάστημα δεν απάντησε. Δοκιμάστε ξανά σε λίγο.',
    },
    beforeRestore: 'Πριν την επαναφορά της έκδοσης {number}',
    restore: {
      action: 'Επαναφορά ως πρόχειρο',
      of: 'Επαναφορά ως πρόχειρο: {title}',
      title: 'Επαναφορά: {title}',
      description:
        'Το πρόχειρο αντικαθίσταται από αυτή την έκδοση. Οι πελάτες δεν βλέπουν την αλλαγή μέχρι να δημοσιεύσετε. Το τρέχον πρόχειρο κρατιέται ως έκδοση, αν έχει αλλαγές.',
      confirm: 'Επαναφορά',
    },
    restored: 'Επαναφέρθηκε: {title}',
    restoreFailed: {
      unsaved: {
        title: 'Οι αλλαγές σας δεν έχουν αποθηκευτεί ακόμη',
        description: 'Περιμένετε να ολοκληρωθεί η αποθήκευση και δοκιμάστε ξανά.',
      },
      unreadable: {
        title: 'Αυτή η έκδοση δεν ανοίγει εδώ: {document}',
        description:
          'Έχει ενότητα που δεν υπάρχει πια στον επεξεργαστή ή γράφτηκε σε μορφή που δεν διαβάζει. Μένει στο ιστορικό όπως είναι.',
      },
      failed: {
        title: 'Η επαναφορά απέτυχε',
        description: 'Δεν άλλαξε τίποτα. Δοκιμάστε ξανά σε λίγο.',
      },
    },
  },
  en: {
    description: 'Saved and published versions: {document}',
    subject: 'History of',
    draft: 'Draft',
    current: 'Current',
    live: 'Live',
    unreadableRow: "Can't be opened here",
    kind: {
      checkpoint: 'Saved version {number}',
      publish: 'Published version {number}',
      restore: 'Restore, version {number}',
      restoreFrom: 'Version {number}: restored from version {from}',
    },
    by: 'by {name}',
    viaAgent: 'AI via {agent}',
    viaAssistant: 'AI via the assistant',
    loading: 'Loading the history…',
    more: 'Older versions',
    cancel: 'Cancel',
    preview: 'Preview',
    previewOf: 'Preview: {title}',
    readFailed: "The version didn't open",
    unreadable: {
      title: "This version can't be opened",
      description:
        "It has a section the editor no longer has, or was written in a format it can't read. It stays in the history as it is.",
    },
    empty: {
      title: 'No versions yet',
      description: "Versions are made when you publish or save a named version. Autosaves don't make versions.",
    },
    error: {
      title: "The history didn't load",
      description: "The store couldn't be reached.",
      retry: 'Try again',
    },
    save: {
      open: 'Save a named version',
      title: 'Save a version',
      description: 'Keeps the draft as it is now, so you can come back to it.',
      note: 'Note (optional)',
      confirm: 'Save',
    },
    saved: 'Version saved',
    saveFailed: {
      title: "The version wasn't saved",
      description: "The draft isn't valid, or the store didn't answer. Try again in a moment.",
    },
    beforeRestore: 'Before restoring version {number}',
    restore: {
      action: 'Restore as draft',
      of: 'Restore as draft: {title}',
      title: 'Restore: {title}',
      description:
        "The draft is replaced by this version. Shoppers don't see the change until you publish. The current draft is kept as a version if it has changes.",
      confirm: 'Restore',
    },
    restored: 'Restored: {title}',
    restoreFailed: {
      unsaved: {
        title: "Your changes aren't saved yet",
        description: 'Wait for saving to finish and try again.',
      },
      unreadable: {
        title: "This version can't be opened here: {document}",
        description:
          "It has a section the editor no longer has, or was written in a format it can't read. It stays in the history as it is.",
      },
      failed: {
        title: 'Restoring failed',
        description: 'Nothing was changed. Try again in a moment.',
      },
    },
  },
};
