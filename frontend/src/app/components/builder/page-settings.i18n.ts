export const MESSAGES = {
  el: {
    tooLong: 'Είναι πολύ μεγάλο.',
    none: 'Αυτό το έγγραφο δεν έχει δικές του ρυθμίσεις σελίδας.',
    startAgain: {
      action: 'Ξεκινήστε από την αρχική μορφή',
      title: 'Να ξεκινήσετε ξανά από την αρχική μορφή της σελίδας;',
      description:
        'Φεύγουν από το πρόχειρο οι ενότητες που βάλατε, οι μεταφράσεις τους και τα κείμενα για την αναζήτηση. Οι πελάτες δεν βλέπουν αλλαγή μέχρι να δημοσιεύσετε, και η αναίρεση τα επαναφέρει.',
      descriptionWithoutTexts:
        'Φεύγουν από το πρόχειρο οι ενότητες που βάλατε και οι μεταφράσεις τους. Οι πελάτες δεν βλέπουν αλλαγή μέχρι να δημοσιεύσετε, και η αναίρεση τα επαναφέρει.',
      help: 'Επαναφέρει τη σελίδα όπως τη δίνει το σχέδιο του καταστήματος.',
      already: 'Η σελίδα είναι ήδη στην αρχική της μορφή.',
      cancel: 'Ακύρωση',
      confirm: 'Ξεκινήστε ξανά',
    },
    delete: {
      action: 'Διαγραφή σελίδας',
      title: 'Διαγραφή αυτής της σελίδας;',
      description:
        'Αν είναι δημοσιευμένη, φεύγει από το κατάστημα αμέσως. Δεν διαγράφεται αν άλλη σελίδα ή κάποιο μενού έχει σύνδεσμο προς αυτή.',
      cancel: 'Ακύρωση',
      confirm: 'Διαγραφή',
      failed: 'Η σελίδα δεν διαγράφηκε',
      inUse: 'Σε αυτή τη σελίδα οδηγούν: {documents}. Αφαιρέστε πρώτα αυτούς τους συνδέσμους.',
    },
  },
  en: {
    tooLong: "It's too long.",
    none: 'This document has no page settings of its own.',
    startAgain: {
      action: 'Start again from the standard page',
      title: "Start again from the store's standard page?",
      description:
        'The sections you added, their translations and the texts for search engines leave the draft. Shoppers see no change until you publish, and undo brings everything back.',
      descriptionWithoutTexts:
        'The sections you added and their translations leave the draft. Shoppers see no change until you publish, and undo brings everything back.',
      help: "Puts the page back as the store's design has it.",
      already: 'The page is the standard one already.',
      cancel: 'Cancel',
      confirm: 'Start again',
    },
    delete: {
      action: 'Delete page',
      title: 'Delete this page?',
      description:
        'If it is published, it leaves the store at once. It is not deleted while another page or a menu links to it.',
      cancel: 'Cancel',
      confirm: 'Delete',
      failed: 'The page was not deleted',
      inUse: 'These link to this page: {documents}. Remove those links first.',
    },
  },
};
