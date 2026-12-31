export const MESSAGES = {
  el: {
    publish: 'Δημοσίευση',
    title: 'Δημοσίευση στο κατάστημα',
    description: 'Ό,τι επιλέξετε βγαίνει μαζί στους πελάτες, ή τίποτα από αυτά.',
    documents: 'Τι δημοσιεύεται',
    changed: 'Έχει αλλαγές που δεν έχουν δημοσιευτεί',
    unchanged: 'Χωρίς αλλαγές',
    blank: {
      item: 'Δεν έχει ενότητες που να φαίνονται',
      title: 'Η σελίδα «{document}» είναι κενή',
      description:
        'Δεν έχει ενότητες που να φαίνονται. Αν τη δημοσιεύσετε, οι πελάτες θα δουν στη διεύθυνσή της μια κενή σελίδα.',
    },
    note: 'Σημείωση',
    noteHelp: 'Τι άλλαξε, για το ιστορικό. Προαιρετικό.',
    unsaved: {
      title: 'Δεν αποθηκεύτηκαν όλα',
      description: 'Δεν δημοσιεύτηκε τίποτα. Αποθηκεύστε πρώτα: {documents}.',
    },
    problems: 'Ένα πρόβλημα πρέπει να διορθωθεί πρώτα | {count} προβλήματα πρέπει να διορθωθούν πρώτα',
    show: 'Εμφάνιση',
    notes: {
      title: 'Μια οδηγία προς εσάς είναι ακόμη στη σελίδα | {count} οδηγίες προς εσάς είναι ακόμη στη σελίδα',
      description:
        'Τις έγραψε το έτοιμο σχέδιο, για να τις αλλάξετε. Δεν εμποδίζουν τη δημοσίευση, αλλά θα τις διαβάσουν οι πελάτες.',
    },
    themeWarnings: {
      title:
        'Ένα ζεύγος χρωμάτων του θέματος έχει λιγότερη αντίθεση από την προτεινόμενη | {count} ζεύγη χρωμάτων του θέματος έχουν λιγότερη αντίθεση από την προτεινόμενη',
      description: 'Δεν εμποδίζει τη δημοσίευση· κάποιοι πελάτες ίσως διαβάζουν δύσκολα.',
    },
    failed: 'Η δημοσίευση δεν έγινε',
    checkFailed: 'Ο έλεγχος πριν από τη δημοσίευση δεν έγινε',
    cancel: 'Ακύρωση',
    confirm: 'Δημοσίευση τώρα',
    confirmLater: 'Προγραμματισμός',
    when: {
      label: 'Πότε',
      now: 'Τώρα',
      later: 'Σε συγκεκριμένη ώρα',
    },
    at: {
      label: 'Ημερομηνία και ώρα',
      help: 'Στη δική σας ώρα ({zone}). Ελέγχεται τώρα και δημοσιεύεται όπως είναι τώρα.',
      past: 'Διαλέξτε μια ώρα που δεν έχει περάσει.',
    },
    scheduled: {
      title: 'Προγραμματίστηκε',
      description: 'Θα δημοσιευτεί στις {when}.',
    },
    done: {
      title: 'Δημοσιεύτηκε',
      description: 'Οι πελάτες βλέπουν πλέον τη δημοσίευση #{number}.',
    },
    schedules: {
      title: 'Προγραμματισμένες δημοσιεύσεις',
      failed: 'Η δημοσίευση για τις {when} δεν έγινε',
      acknowledge: 'Το είδα',
      cancel: 'Ακύρωση',
      cancelled: 'Ο προγραμματισμός ακυρώθηκε',
      loadFailed: 'Οι προγραμματισμένες δημοσιεύσεις δεν φορτώθηκαν',
      cancelFailed: 'Ο προγραμματισμός δεν ακυρώθηκε',
      acknowledgeFailed: 'Δεν καταγράφηκε ότι το είδατε',
    },
  },
  en: {
    publish: 'Publish',
    title: 'Publish to the store',
    description: 'What you pick goes live for shoppers together, or none of it does.',
    documents: 'What to publish',
    changed: 'Has changes that are not published',
    unchanged: 'No changes',
    blank: {
      item: 'Has no section that shows',
      title: 'The page “{document}” is empty',
      description: 'It has no section that shows. If you publish it, shoppers will see an empty page at its address.',
    },
    note: 'Note',
    noteHelp: 'What changed, for the history. Optional.',
    unsaved: {
      title: 'Not everything is saved',
      description: 'Nothing was published. Save these first: {documents}.',
    },
    problems: 'One problem must be fixed first | {count} problems must be fixed first',
    show: 'Show',
    notes: {
      title: 'One note to you is still on the page | {count} notes to you are still on the page',
      description:
        'The ready design wrote them for you to change. They do not stop the publish, but shoppers will read them.',
    },
    themeWarnings: {
      title:
        'One colour pair of the theme has less contrast than recommended | {count} colour pairs of the theme have less contrast than recommended',
      description: 'It does not stop the publish; some shoppers may find them hard to read.',
    },
    failed: "Publishing didn't work",
    checkFailed: "The check before publishing didn't work",
    cancel: 'Cancel',
    confirm: 'Publish now',
    confirmLater: 'Schedule',
    when: {
      label: 'When',
      now: 'Now',
      later: 'At a set time',
    },
    at: {
      label: 'Date and time',
      help: 'In your own time ({zone}). Checked now, and published as it is now.',
      past: 'Pick a time that has not passed.',
    },
    scheduled: {
      title: 'Scheduled',
      description: 'It will be published on {when}.',
    },
    done: {
      title: 'Published',
      description: 'Shoppers now see release #{number}.',
    },
    schedules: {
      title: 'Scheduled publishes',
      failed: 'The publish set for {when} did not happen',
      acknowledge: 'Got it',
      cancel: 'Unschedule',
      cancelled: 'The schedule was cancelled',
      loadFailed: 'The scheduled publishes could not be loaded',
      cancelFailed: 'The schedule was not cancelled',
      acknowledgeFailed: 'Could not record that you saw it',
    },
  },
};
