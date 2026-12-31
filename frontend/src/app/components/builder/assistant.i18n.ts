export const MESSAGES = {
  el: {
    new: 'Νέα συζήτηση',
    loading: 'Φόρτωση του βοηθού…',
    placeholder: 'Ρωτήστε ή ζητήστε μια αλλαγή…',
    blocked: 'Ο βοηθός δεν είναι διαθέσιμος',
    shortcut: 'για να ρωτήσετε από παντού',
    brandVoice: {
      uses: 'Χρησιμοποιεί τον οδηγό επωνυμίας σας',
      open: 'Επεξεργασία',
    },
    working: 'Ο βοηθός δουλεύει…',
    unreachable: {
      title: 'Ο βοηθός δεν φορτώθηκε',
      description: 'Δεν ήταν δυνατή η σύνδεση με το κατάστημα.',
      retry: 'Δοκιμάστε ξανά',
    },
    empty: {
      title: 'Τι θέλετε να αλλάξει;',
      description: 'Ο βοηθός προτείνει αλλαγές στην ενότητα που διαλέξατε. Εσείς αποφασίζετε τι θα κρατήσετε.',
      page: 'Ο βοηθός προτείνει αλλαγές σε όλες τις ενότητες της σελίδας. Η κεφαλίδα και το υποσέλιδο εμφανίζονται σε κάθε σελίδα· για αυτά, διαλέξτε μια ενότητά τους.',
    },
    scope: {
      label: 'Τι αφορά η ερώτηση',
      page: 'Όλη η σελίδα',
    },
    asks: {
      pageReview: {
        label: 'Έλεγχος της σελίδας',
        message:
          'Έλεγξε όλη τη σελίδα, ενότητα προς ενότητα, και διόρθωσε ό,τι βρεις, πρώτα τα πιο σημαντικά. Ορθογραφικά λάθη, κείμενα που δεν ταιριάζουν μεταξύ τους, κουμπιά χωρίς σύνδεσμο ή χωρίς κείμενο, εικόνες χωρίς περιγραφή.',
      },
      pageShorter: {
        label: 'Πιο σύντομα κείμενα σε όλη τη σελίδα',
        message:
          'Κάνε τα κείμενα όλης της σελίδας πιο σύντομα και πιο εύκολα στην ανάγνωση, χωρίς να χαθεί κάτι σημαντικό.',
      },
      pageTranslate: {
        label: 'Μεταφράσεις που λείπουν',
        message: 'Βρες τα κείμενα της σελίδας που λείπουν σε κάποια γλώσσα του καταστήματος και γράψε τα σε αυτή.',
      },
      pageAltText: {
        label: 'Περιγραφές για όλες τις εικόνες',
        message: 'Γράψε περιγραφές για όλες τις εικόνες της σελίδας που δεν έχουν, σε κάθε γλώσσα του καταστήματος.',
      },
      shorter: {
        label: 'Πιο σύντομο κείμενο',
        message: "Κάν' το πιο σύντομο.",
      },
      warmer: {
        label: 'Πιο ζεστό ύφος',
        message: "Κάν' το πιο ζεστό στο ύφος.",
      },
      ideas: {
        label: '3 ιδέες για αυτή την ενότητα',
        message: 'Δώσε μου 3 ιδέες για αυτή την ενότητα.',
      },
      chooseImage: {
        label: 'Επιλογή εικόνων από τη βιβλιοθήκη',
        message: 'Διάλεξε κατάλληλες εικόνες από τη βιβλιοθήκη εικόνων για αυτή την ενότητα.',
      },
      altText: {
        label: 'Περιγραφές εικόνων σε όλες τις γλώσσες',
        message: 'Γράψε περιγραφές για τις εικόνες, σε κάθε γλώσσα του καταστήματος.',
      },
      link: {
        label: 'Σύνδεσμος σε κατηγορία ή προϊόν',
        message: 'Σύνδεσε αυτή την ενότητα με μια κατάλληλη κατηγορία ή ένα προϊόν.',
      },
      reorder: {
        label: 'Νέα σειρά',
        message: 'Πρότεινε μια καλύτερη σειρά για τα στοιχεία αυτής της ενότητας.',
      },
    },
    tools: {
      read: 'Διαβάζω τη σελίδα',
      catalogue: 'Κοιτάζω τις διαθέσιμες ενότητες',
      links: 'Ψάχνω προορισμούς για τον σύνδεσμο',
      media: 'Ψάχνω στη βιβλιοθήκη εικόνων',
      add: 'Προσθέτω ενότητα',
      update: 'Αλλάζω την ενότητα',
      move: 'Αλλάζω τη σειρά',
      remove: 'Αφαιρώ ενότητα',
      texts: 'Γράφω τα κείμενα σε όλες τις γλώσσες',
      ideas: 'Σκέφτομαι ιδέες',
      design: 'Διαβάζω το σχέδιο',
      generic: 'Δουλεύω στη σελίδα',
    },
    design: {
      start: 'Σελίδα από σχέδιο',
      title: 'Σχέδιο για: {page}',
      description:
        'Ο βοηθός διαβάζει το σχέδιο και προτείνει τις ενότητες της σελίδας. Δεν φτιάχνεται τίποτα πριν εγκρίνετε το πλάνο.',
      send: 'Διαβάστε το σχέδιο',
      cancel: 'Ακύρωση',
      failed: 'Το σχέδιο δεν διαβάστηκε',
      another: 'Άλλο σχέδιο',
    },
    plan: {
      build: 'Φτιάξτε τη σελίδα',
      elsewhere: 'Αυτό το πλάνο είναι για: {page}',
      elsewhereHelp: 'Ανοίξτε εκείνη τη σελίδα για να φτιαχτεί.',
    },
    error: {
      title: 'Ο βοηθός δεν ολοκλήρωσε την αλλαγή',
      retry: 'Δοκιμή ξανά',
      rateLimited: 'Ο βοηθός έχει πολλά αιτήματα αυτή τη στιγμή. Δοκιμάστε ξανά {when}.',
      rateLimitedSoon: 'Ο βοηθός έχει πολλά αιτήματα αυτή τη στιγμή. Δοκιμάστε ξανά σε λίγο.',
      unreadable: {
        manage:
          'Το μοντέλο AI του καταστήματος δεν διαβάζει εικόνες. Διαλέξτε ένα που διαβάζει, στις ρυθμίσεις AI της διαχείρισης, ή δώστε μόνο ένα αρχείο HTML.',
        ask: 'Το μοντέλο AI του καταστήματος δεν διαβάζει εικόνες. Ζητήστε από τον ιδιοκτήτη ή έναν διαχειριστή του καταστήματος να διαλέξει ένα που διαβάζει, στις ρυθμίσεις AI της διαχείρισης, ή δώστε μόνο ένα αρχείο HTML.',
      },
      codes: {
        session_expired: 'Η σύνδεσή σας έληξε. Ανοίξτε ξανά τον επεξεργαστή από τη διαχείριση του καταστήματος.',
        cannot_edit: 'Ο ρόλος σας δεν επιτρέπει αλλαγές στις σελίδες.',
        assistant_unavailable: 'Το κατάστημα δεν έχει ρυθμίσει AI.',
        bad_request:
          'Ο βοηθός δεν δέχτηκε το αίτημα. Η σελίδα δεν άλλαξε. Ανανεώστε τον επεξεργαστή και δοκιμάστε ξανά.',
        budget_exhausted: 'Ο μηνιαίος προϋπολογισμός AI εξαντλήθηκε.',
        turn_too_large:
          'Η σελίδα μαζί με τη συζήτηση είναι πολύ μεγάλη για τον βοηθό. Η σελίδα δεν άλλαξε. Ξεκινήστε νέα συζήτηση· αν δεν αρκεί, μοιράστε το περιεχόμενο σε δύο σελίδες.',
        reference_rejected: 'Δώστε το σχέδιο αλλιώς, π.χ. ως εικόνα PNG της σελίδας.',
        plan_invalid:
          'Ο βοηθός δεν έβγαλε πλάνο από αυτό το σχέδιο. Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά ή δώστε πιο καθαρή εικόνα, με λιγότερα μέρη.',
        provider_error: 'Ο πάροχος AI του καταστήματος δεν απάντησε. Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά σε λίγο.',
        turn_timeout: 'Ο βοηθός άργησε πολύ. Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά με πιο μικρό αίτημα.',
        shutting_down: 'Ο βοηθός επανεκκινείται. Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά σε λίγο.',
        unavailable: 'Ο βοηθός δεν είναι προσωρινά διαθέσιμος. Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά σε λίγο.',
        turn_failed: 'Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά σε λίγο.',
      },
    },
    budget: {
      title: 'Ο μηνιαίος προϋπολογισμός AI εξαντλήθηκε',
      description:
        'Ανανεώνεται στις {date}. Μέχρι τότε συνεχίζετε τη σελίδα μόνοι σας, και ό,τι έχετε κάνει είναι ασφαλές.',
    },
    noProfile: {
      title: 'Το κατάστημα δεν έχει ρυθμίσει AI',
      manage: 'Διαλέξτε πάροχο και μοντέλο και προσθέστε το κλειδί του καταστήματος στη διαχείριση.',
      ask: 'Ζητήστε από τον ιδιοκτήτη ή έναν διαχειριστή του καταστήματος να ρυθμίσει το AI στη διαχείριση.',
      action: 'Ρύθμιση στη διαχείριση',
    },
    elsewhere: {
      title: 'Αυτές οι αλλαγές είναι για: {page}',
      description: 'Ανοίξτε εκείνη τη σελίδα για να τις κρατήσετε. Η Αναίρεση ισχύει από οπουδήποτε.',
      open: 'Άνοιγμα: {page}',
    },
    unsaved: {
      title: 'Δεν κρατήθηκε τίποτα',
      description:
        'Οι προηγούμενες αλλαγές σας δεν έχουν αποθηκευτεί ακόμη. Η αποθήκευση δοκιμάζεται ξανά· πατήστε Διατήρηση όταν ολοκληρωθεί.',
    },
    stale: {
      title: 'Δεν ισχύει πια',
      description:
        'Αλλάξατε την ενότητα όσο δούλευε ο βοηθός. Η αλλαγή σας κρατήθηκε· αυτές οι προτάσεις δεν εφαρμόστηκαν.',
      retry: 'Ξανά στην τρέχουσα έκδοση',
      badge: 'Δεν ισχύει',
    },
    review: {
      group: 'Αλλαγές του βοηθού',
      keep: 'Διατήρηση',
      undo: 'Αναίρεση',
      keepAll: 'Διατήρηση όλων',
      undoAll: 'Αναίρεση όλων',
      hint: 'Η σελίδα δείχνει πώς θα γίνει με τις αλλαγές που απομένουν. Δεν αποθηκεύεται τίποτα πριν τη διατήρηση.',
      cleared: 'Αφαιρέθηκε το κείμενο',
      page: 'τη σελίδα',
      hidden: 'Απόκρυψη: {name}',
      shown: 'Εμφάνιση: {name}',
      added: 'Νέο στοιχείο: {name}',
      moved: 'Μετακίνηση: {name}',
      needs: 'Χρειάζεται πρώτα το: {name}',
      removed: 'Αφαίρεση: {name}',
      order: 'Νέα σειρά στο: {name}',
    },
    ideas: {
      group: 'Ιδέες του βοηθού',
      previewing: 'Στη σελίδα',
      hint: 'Η επιλεγμένη ιδέα φαίνεται στη σελίδα ως προεπισκόπηση.',
      keep: 'Διατήρηση',
      discard: 'Απόρριψη',
    },
  },
  en: {
    new: 'New conversation',
    loading: 'Loading the assistant…',
    placeholder: 'Ask or request a change…',
    blocked: "The assistant isn't available",
    shortcut: 'to ask from anywhere',
    brandVoice: {
      uses: 'Uses your brand voice',
      open: 'Edit',
    },
    working: 'The assistant is working…',
    unreachable: {
      title: "The assistant didn't load",
      description: "The store couldn't be reached.",
      retry: 'Try again',
    },
    empty: {
      title: 'What should change?',
      description: 'The assistant suggests changes to the section you picked. You decide what to keep.',
      page: 'The assistant suggests changes to every section of the page. The header and footer show on every page; for them, pick one of their sections.',
    },
    scope: {
      label: 'What the question is about',
      page: 'Whole page',
    },
    asks: {
      pageReview: {
        label: 'Review the page',
        message:
          'Review the whole page, section by section, and fix what you find, the most important first. Spelling mistakes, texts that do not agree with each other, buttons with no link or no text, images with no description.',
      },
      pageShorter: {
        label: 'Shorter texts across the page',
        message: 'Make the texts of the whole page shorter and easier to read, without losing anything important.',
      },
      pageTranslate: {
        label: 'Missing translations',
        message: 'Find the texts of the page that are missing in a language of the store and write them in it.',
      },
      pageAltText: {
        label: 'Descriptions for every image',
        message: 'Write descriptions for every image of the page that has none, in every language of the store.',
      },
      shorter: {
        label: 'Shorter text',
        message: 'Make it shorter.',
      },
      warmer: {
        label: 'Warmer tone',
        message: 'Make the tone warmer.',
      },
      ideas: {
        label: '3 ideas for this section',
        message: 'Give me 3 ideas for this section.',
      },
      chooseImage: {
        label: 'Choose images from the library',
        message: 'Choose fitting images from the media library for this section.',
      },
      altText: {
        label: 'Image descriptions in every language',
        message: 'Write descriptions for the images, in every language of the store.',
      },
      link: {
        label: 'Link to a category or product',
        message: 'Link this section to a fitting category or product.',
      },
      reorder: {
        label: 'New order',
        message: 'Suggest a better order for the items of this section.',
      },
    },
    tools: {
      read: 'Reading the page',
      catalogue: 'Looking at the available sections',
      links: 'Looking for link destinations',
      media: 'Searching the image library',
      add: 'Adding a section',
      update: 'Changing the section',
      move: 'Changing the order',
      remove: 'Removing a section',
      texts: 'Writing the texts in every language',
      ideas: 'Thinking of ideas',
      design: 'Reading the design',
      generic: 'Working on the page',
    },
    design: {
      start: 'A page from a design',
      title: 'A design for {page}',
      description:
        "The assistant reads the design and proposes the page's sections. Nothing is built before you approve the plan.",
      send: 'Read the design',
      cancel: 'Cancel',
      failed: 'The design was not read',
      another: 'Another design',
    },
    plan: {
      build: 'Build the page',
      elsewhere: 'This plan is for {page}',
      elsewhereHelp: 'Open that page to build it.',
    },
    error: {
      title: "The assistant didn't finish the change",
      retry: 'Try again',
      rateLimited: 'The assistant is busy right now. Try again {when}.',
      rateLimitedSoon: 'The assistant is busy right now. Try again in a moment.',
      unreadable: {
        manage:
          "The store's AI model does not read pictures. Choose one that does in the admin's AI settings, or give only an HTML file.",
        ask: "The store's AI model does not read pictures. Ask the store's owner or an admin to choose one that does in the admin's AI settings, or give only an HTML file.",
      },
      codes: {
        session_expired: "Your session has ended. Open the editor again from your store's admin.",
        cannot_edit: "Your role can't change pages.",
        assistant_unavailable: "This store hasn't set up AI.",
        bad_request:
          'The assistant did not accept the request. The page is unchanged. Reload the editor and try again.',
        budget_exhausted: "This month's AI budget is used up.",
        turn_too_large:
          'The page and the conversation together are too large for the assistant. The page is unchanged. Start a new conversation; if that is not enough, split the content over two pages.',
        reference_rejected: 'Give the design another way, for example as a PNG picture of the page.',
        plan_invalid:
          'The assistant could not make a plan of this design. The page is unchanged. Try again, or give a clearer picture with fewer parts.',
        provider_error: "The store's AI provider didn't answer. The page is unchanged. Try again in a moment.",
        turn_timeout: 'The assistant took too long. The page is unchanged. Try again with a smaller request.',
        shutting_down: 'The assistant is restarting. The page is unchanged. Try again in a moment.',
        unavailable: "The assistant can't be reached right now. The page is unchanged. Try again in a moment.",
        turn_failed: 'The page is unchanged. Try again in a moment.',
      },
    },
    budget: {
      title: "This month's AI budget is used up",
      description:
        'It renews on {date}. Until then you can keep building the page by hand, and everything you made is safe.',
    },
    noProfile: {
      title: "This store hasn't set up AI",
      manage: "Choose a provider and a model and add the store's key in the admin.",
      ask: "Ask the store's owner or an admin to set up AI in the admin.",
      action: 'Set up in the admin',
    },
    elsewhere: {
      title: 'These changes are for {page}',
      description: 'Open that page to keep them. Undo works from anywhere.',
      open: 'Open {page}',
    },
    unsaved: {
      title: 'Nothing was kept',
      description: 'Your earlier changes are not saved yet. Saving is being retried; press Keep once it succeeds.',
    },
    stale: {
      title: 'Out of date',
      description:
        'You changed this section while the assistant was working. Your edit is kept; these suggestions were not applied.',
      retry: 'Try again on the current version',
      badge: 'Out of date',
    },
    review: {
      group: "The assistant's changes",
      keep: 'Keep',
      undo: 'Undo',
      keepAll: 'Keep all',
      undoAll: 'Undo all',
      hint: 'The page shows how it will look with the changes left. Nothing is saved before you keep it.',
      cleared: 'The text was removed',
      page: 'the page',
      hidden: 'Hide: {name}',
      shown: 'Show: {name}',
      added: 'New item: {name}',
      moved: 'Move: {name}',
      needs: 'Needs {name} first',
      removed: 'Remove: {name}',
      order: 'New order in: {name}',
    },
    ideas: {
      group: "The assistant's ideas",
      previewing: 'On the page',
      hint: 'The chosen idea is shown on the page as a preview.',
      keep: 'Keep',
      discard: 'Discard',
    },
  },
};
