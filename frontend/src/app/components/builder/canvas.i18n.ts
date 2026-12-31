export const MESSAGES = {
  el: {
    label: 'Προεπισκόπηση',
    insert: {
      below: 'Προσθήκη ενότητας κάτω από: {name}',
      above: 'Προσθήκη ενότητας πάνω από: {name}',
    },
    frame: 'Προεπισκόπηση: {name}',
    editing: {
      name: 'Επεξεργασία κειμένου: {name}',
      line: 'Γράψτε πάνω στη σελίδα. Enter για τέλος, Esc για να μείνει όπως ήταν.',
      lines:
        'Γράψτε πάνω στη σελίδα. Enter για νέα γραμμή, Tab ή κλικ έξω από το κείμενο για τέλος, Esc για να μείνει όπως ήταν.',
      full: 'Το κείμενο χωράει έως {max} χαρακτήρες.',
      refused: 'Οι τελευταίες λέξεις δεν κρατήθηκαν',
    },
    loading: 'Η προεπισκόπηση σχεδιάζεται…',
    assistantPreview: 'Προεπισκόπηση από τον βοηθό',
    devices: {
      label: 'Πλάτος προεπισκόπησης',
      phone: 'Κινητό',
      tablet: 'Tablet',
      desktop: 'Υπολογιστής',
      full: 'Όλο το πλάτος',
    },
    failed: {
      title: 'Η προεπισκόπηση δεν ενημερώθηκε',
      description: 'Δείχνει την τελευταία εκδοχή που μπόρεσε να σχεδιάσει. Οι αλλαγές σας αποθηκεύονται κανονικά.',
      notSaved:
        'Δείχνει την τελευταία εκδοχή που μπόρεσε να σχεδιάσει. Οι τελευταίες αλλαγές σας δεν έχουν αποθηκευτεί.',
      retry: 'Δοκιμή ξανά',
      preview: {
        title: 'Η προεπισκόπηση δεν σχεδιάστηκε',
        description: 'Δεν άλλαξε τίποτα στο κατάστημά σας.',
      },
    },
    readFailed: {
      title: 'Κάποια στοιχεία δεν φορτώθηκαν',
      description:
        'Μια ενότητα της σελίδας, της κεφαλίδας ή του υποσέλιδου μπορεί να λείπει ή να φαίνεται άδεια. Δεν άλλαξε τίποτα σε όσα έχετε φτιάξει.',
    },
    sample: 'Δεδομένα δείγματος',
    oneOfMany: {
      'account-page':
        'Εδώ φαίνονται οι παραγγελίες. Οι άλλες σελίδες του λογαριασμού δεν έχουν δική τους προεπισκόπηση· οι ενότητές σας μπαίνουν κάτω από κάθε μία.',
      'sign-in':
        'Εδώ φαίνεται η σύνδεση. Οι σελίδες για κωδικό με email, δεύτερο βήμα, νέο κωδικό πρόσβασης και επιβεβαίωση δεν έχουν δική τους προεπισκόπηση· οι ενότητές σας μπαίνουν κάτω από κάθε μία.',
      'sign-up':
        'Εδώ φαίνεται η εγγραφή. Οι σελίδες για εγγραφή με passkey ή μέσω άλλου λογαριασμού δεν έχουν δική τους προεπισκόπηση· οι ενότητές σας μπαίνουν κάτω από κάθε μία.',
    },
    states: {
      label: 'Τι δείχνει η σελίδα',
      full: 'Με προϊόντα',
      empty: 'Άδειο',
      'sold-out': 'Με εξαντλημένα',
    },
    unanswered: {
      title: 'Κάτι λείπει από την προεπισκόπηση',
      description:
        'Η σελίδα ζήτησε στοιχεία που τα δείγματα δεν έχουν. Στο κατάστημα εμφανίζεται κανονικά. Αν μας γράψετε, στείλτε και αυτό:',
    },
    refused: {
      title: 'Η σελίδα δεν αποθηκεύτηκε',
      codes: {
        too_many_queries:
          'Η σελίδα έχει {count} λίστες, ενώ επιτρέπονται έως {max}, και οι κρυμμένες ενότητες μετρούν. Αφαιρέστε μια ενότητα με λίστα προϊόντων, άρθρων ή κατηγοριών για να αποθηκευτεί.',
      },
    },
    elsewhere: {
      title: 'Αυτή η σελίδα δεν φτιάχνεται εδώ',
      description: 'Ο σύνδεσμος οδηγεί στο {path}, που δεν είναι σελίδα του επεξεργαστή.',
    },
    none: {
      title: 'Δεν υπάρχει προεπισκόπηση',
      description: 'Αυτή η σελίδα δεν εμφανίζεται μόνη της στο κατάστημα.',
    },
    records: {
      product: {
        empty: {
          title: 'Δεν υπάρχει προϊόν για προεπισκόπηση',
          description: 'Αυτή η σελίδα εμφανίζεται σε κάθε προϊόν. Προσθέστε ένα προϊόν για να τη δείτε εδώ.',
        },
        failed: {
          title: 'Το προϊόν για την προεπισκόπηση δεν φορτώθηκε',
          description: 'Αυτή η σελίδα εμφανίζεται σε κάθε προϊόν, και τα προϊόντα του καταστήματος δεν φορτώθηκαν.',
        },
      },
      category: {
        empty: {
          title: 'Δεν υπάρχει κατηγορία για προεπισκόπηση',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία προϊόντων. Βάλτε προϊόντα σε μια κατηγορία για να τη δείτε εδώ.',
        },
        failed: {
          title: 'Η κατηγορία για την προεπισκόπηση δεν φορτώθηκε',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία προϊόντων, και οι κατηγορίες του καταστήματος δεν φορτώθηκαν.',
        },
      },
      blogPost: {
        empty: {
          title: 'Δεν υπάρχει άρθρο για προεπισκόπηση',
          description:
            'Αυτή η σελίδα εμφανίζεται μέσα σε κάθε άρθρο του Blog. Δημοσιεύστε ένα άρθρο για να τη δείτε εδώ.',
        },
        failed: {
          title: 'Το άρθρο για την προεπισκόπηση δεν φορτώθηκε',
          description:
            'Αυτή η σελίδα εμφανίζεται μέσα σε κάθε άρθρο του Blog, και τα άρθρα του καταστήματος δεν φορτώθηκαν.',
        },
      },
      blogCategory: {
        empty: {
          title: 'Δεν υπάρχει κατηγορία Blog για προεπισκόπηση',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία του Blog. Δημοσιεύστε ένα άρθρο σε μια κατηγορία για να τη δείτε εδώ.',
        },
        failed: {
          title: 'Η κατηγορία για την προεπισκόπηση δεν φορτώθηκε',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία του Blog, και οι κατηγορίες του Blog δεν φορτώθηκαν.',
        },
      },
      blogAuthor: {
        empty: {
          title: 'Δεν υπάρχει συντάκτης για προεπισκόπηση',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε συντάκτη του Blog. Δημοσιεύστε ένα άρθρο με συντάκτη για να τη δείτε εδώ.',
        },
        failed: {
          title: 'Ο συντάκτης για την προεπισκόπηση δεν φορτώθηκε',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε συντάκτη του Blog, και οι συντάκτες του καταστήματος δεν φορτώθηκαν.',
        },
      },
      contentPage: {
        empty: {
          title: 'Δεν υπάρχει κείμενο για προεπισκόπηση',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε κείμενο του καταστήματος. Δημοσιεύστε ένα στις Σελίδες περιεχομένου για να τη δείτε εδώ.',
        },
        failed: {
          title: 'Το κείμενο για την προεπισκόπηση δεν φορτώθηκε',
          description: 'Αυτή η σελίδα εμφανίζεται σε κάθε κείμενο του καταστήματος, και τα κείμενα δεν φορτώθηκαν.',
        },
      },
    },
  },
  en: {
    label: 'Preview',
    insert: {
      below: 'Add a section below {name}',
      above: 'Add a section above {name}',
    },
    frame: 'Preview: {name}',
    editing: {
      name: 'Editing text: {name}',
      line: 'Type on the page. Enter to finish, Esc to leave it as it was.',
      lines:
        'Type on the page. Enter for a new line, Tab or a click outside the text to finish, Esc to leave it as it was.',
      full: 'The text takes up to {max} characters.',
      refused: 'Your last words were not kept',
    },
    loading: 'Drawing the preview…',
    assistantPreview: "The assistant's preview",
    devices: {
      label: 'Preview width',
      phone: 'Phone',
      tablet: 'Tablet',
      desktop: 'Desktop',
      full: 'Full width',
    },
    failed: {
      title: "The preview didn't update",
      description: 'It shows the last version it could draw. Your changes are still being saved.',
      notSaved: 'It shows the last version it could draw. Your latest changes are not saved.',
      retry: 'Try again',
      preview: {
        title: 'The preview could not be drawn',
        description: 'Nothing has changed in your store.',
      },
    },
    readFailed: {
      title: "Some content didn't load",
      description:
        'A section of the page, the header or the footer may be missing or look empty. Nothing you made has changed.',
    },
    sample: 'Sample data',
    oneOfMany: {
      'account-page':
        "You see the orders here. The account's other pages have no preview of their own; your sections go below each of them.",
      'sign-in':
        'You see the sign-in here. The pages for a code by email, the second step, a new password and confirming have no preview of their own; your sections go below each of them.',
      'sign-up':
        'You see the sign-up here. The pages for signing up with a passkey or another account have no preview of their own; your sections go below each of them.',
    },
    states: {
      label: 'What the page shows',
      full: 'With products',
      empty: 'Empty',
      'sold-out': 'With sold out products',
    },
    unanswered: {
      title: 'Something is missing from the preview',
      description:
        "The page asked for data the samples don't have. Your store shows it as usual. If you write to us, include this:",
    },
    refused: {
      title: 'The page was not saved',
      codes: {
        too_many_queries:
          'The page has {count} lists, and {max} at most are allowed, hidden sections included. Remove a section with a list of products, posts or categories to save it.',
      },
    },
    elsewhere: {
      title: "This page isn't built here",
      description: "The link leads to {path}, which isn't a page of the editor.",
    },
    none: {
      title: 'No preview',
      description: "This page isn't shown on its own in the store.",
    },
    records: {
      product: {
        empty: {
          title: 'No product to preview on',
          description: 'This page is shown on every product. Add a product to see it here.',
        },
        failed: {
          title: "The product to preview on didn't load",
          description: "This page is shown on every product, and the store's products couldn't be loaded.",
        },
      },
      category: {
        empty: {
          title: 'No category to preview on',
          description: 'This page is shown on every product category. Put products in a category to see it here.',
        },
        failed: {
          title: "The category to preview on didn't load",
          description: "This page is shown on every product category, and the store's categories couldn't be loaded.",
        },
      },
      blogPost: {
        empty: {
          title: 'No post to preview on',
          description: 'This page is shown inside every blog post. Publish a post to see it here.',
        },
        failed: {
          title: "The post to preview on didn't load",
          description: "This page is shown inside every blog post, and the store's posts couldn't be loaded.",
        },
      },
      blogCategory: {
        empty: {
          title: 'No blog category to preview on',
          description: 'This page is shown on every blog category. Publish a post in a category to see it here.',
        },
        failed: {
          title: "The blog category to preview on didn't load",
          description: "This page is shown on every blog category, and the blog's categories couldn't be loaded.",
        },
      },
      blogAuthor: {
        empty: {
          title: 'No author to preview on',
          description: 'This page is shown on every blog author. Publish a post with an author to see it here.',
        },
        failed: {
          title: "The author to preview on didn't load",
          description: "This page is shown on every blog author, and the store's authors couldn't be loaded.",
        },
      },
      contentPage: {
        empty: {
          title: 'No text to preview on',
          description: 'This page is shown on every text of the store. Publish one under Content pages to see it here.',
        },
        failed: {
          title: "The text to preview on didn't load",
          description: "This page is shown on every text of the store, and the texts couldn't be loaded.",
        },
      },
    },
  },
};
