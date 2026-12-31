export const MESSAGES = {
  el: {
    description: 'Εμφανίζεται στο κατάστημα όταν τη δημοσιεύσετε.',
    fields: {
      title: 'Τίτλος',
      titleHelp: 'Ο τίτλος της σελίδας για τις μηχανές αναζήτησης. Αλλάζει από τις ρυθμίσεις της σελίδας.',
      address: 'Διεύθυνση',
      addressHelp: 'Πεζά λατινικά γράμματα, αριθμοί και παύλες, π.χ. kalokairines-prosfores.',
    },
    errors: {
      titleRequired: 'Γράψτε έναν τίτλο.',
      addressRequired: 'Γράψτε μια διεύθυνση.',
      addressFormat: 'Μόνο πεζά λατινικά γράμματα, αριθμοί και παύλες, έως 64 χαρακτήρες.',
      addressStart: 'Η διεύθυνση ξεκινά με γράμμα ή αριθμό, όχι με παύλα.',
      addressReserved: 'Αυτή τη διεύθυνση τη χρησιμοποιεί ήδη το κατάστημα. Διαλέξτε άλλη.',
      addressTaken: 'Υπάρχει ήδη σελίδα με αυτή τη διεύθυνση.',
      referenceRequired: 'Προσθέστε από κάτω μια εικόνα ή ένα αρχείο HTML.',
    },
    start: {
      label: 'Ξεκινήστε από',
      help: 'Τα κείμενα ενός σχεδίου είναι οδηγίες προς εσάς. Αλλάξτε τα πριν δημοσιεύσετε.',
      empty: {
        label: 'Κενή σελίδα',
        description: 'Προσθέτετε μόνοι σας κάθε ενότητα.',
      },
      reference: {
        label: 'Εικόνα ή αρχείο HTML',
        description:
          'Ο βοηθός AI διαβάζει το σχέδιό σας και προτείνει τις ενότητες. Τίποτα δεν φτιάχνεται πριν το εγκρίνετε.',
      },
    },
    preview: {
      open: 'Δείτε το στο κατάστημά σας',
      description: 'Στα δικά σας χρώματα, με δικά μας κείμενα. Δεν έχει δημιουργηθεί ακόμη τίποτα.',
      close: 'Πίσω στη νέα σελίδα',
    },
    unfinished: {
      title: 'Ο βοηθός δεν έχει τελειώσει με τη σελίδα: {page}',
      description:
        'Αν δημιουργήσετε τη νέα σελίδα από σχέδιο, χάνονται το πλάνο και οι αλλαγές που δεν έχετε κρατήσει εκεί.',
    },
    failed: 'Η σελίδα δεν δημιουργήθηκε',
    cancel: 'Ακύρωση',
    create: 'Δημιουργία',
  },
  en: {
    description: 'It shows on the store once you publish it.',
    fields: {
      title: 'Title',
      titleHelp: "The page's title for search engines. You can change it in the page's settings.",
      address: 'Address',
      addressHelp: 'Lowercase Latin letters, digits and hyphens, e.g. summer-sale.',
    },
    errors: {
      titleRequired: 'Write a title.',
      addressRequired: 'Write an address.',
      addressFormat: 'Only lowercase Latin letters, digits and hyphens, up to 64 characters.',
      addressStart: 'The address starts with a letter or a digit, not a hyphen.',
      addressReserved: 'The store already uses this address. Choose another one.',
      addressTaken: 'There is already a page at this address.',
      referenceRequired: 'Add a picture or an HTML file below.',
    },
    start: {
      label: 'Start from',
      help: "A design's texts are notes to you. Change them before you publish.",
      empty: {
        label: 'An empty page',
        description: 'You add every section yourself.',
      },
      reference: {
        label: 'A picture or an HTML file',
        description:
          'The AI assistant reads your design and proposes the sections. Nothing is built before you approve it.',
      },
    },
    preview: {
      open: 'See it in your store',
      description: 'In your own colours, with our texts. Nothing has been created yet.',
      close: 'Back to the new page',
    },
    unfinished: {
      title: 'The assistant is not finished with {page}',
      description:
        'If you create the new page from a design, the plan and the changes you have not kept there are lost.',
    },
    failed: 'The page was not created',
    cancel: 'Cancel',
    create: 'Create',
  },
};
