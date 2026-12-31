export const MESSAGES = {
  el: {
    banner: {
      title: 'Κοινή προεπισκόπηση',
      description:
        'Βλέπετε αλλαγές που δεν έχουν δημοσιευτεί ακόμη. Ο σύνδεσμος λήγει και δεν είναι δημόσια σελίδα του καταστήματος.',
    },
    expired: {
      title: 'Ο σύνδεσμος δεν ισχύει πια',
      description:
        'Ο σύνδεσμος έχει λήξει, έχει ανακληθεί ή η σελίδα δεν υπάρχει. Ζητήστε νέο σύνδεσμο από όποιον σας τον έστειλε.',
    },
    unavailable: {
      title: 'Η προεπισκόπηση δεν φορτώθηκε',
      description: 'Δεν ήταν δυνατή η σύνδεση με το κατάστημα. Δοκιμάστε ξανά σε λίγο.',
    },
    readFailed: {
      title: 'Κάποια στοιχεία δεν φορτώθηκαν',
      description:
        'Μια ενότητα της σελίδας, της κεφαλίδας ή του υποσέλιδου μπορεί να λείπει ή να φαίνεται άδεια. Φορτώστε ξανά τη σελίδα σε λίγο.',
    },
    retry: 'Δοκιμή ξανά',
    records: {
      product: {
        none: {
          title: 'Δεν υπάρχει προϊόν για προεπισκόπηση',
          description: 'Αυτή η σελίδα εμφανίζεται σε κάθε προϊόν, και το κατάστημα δεν έχει ακόμη προϊόντα.',
        },
        finding: 'Φορτώνεται το προϊόν της προεπισκόπησης…',
        failed: {
          title: 'Το προϊόν για την προεπισκόπηση δεν φορτώθηκε',
          description: 'Αυτή η σελίδα εμφανίζεται σε κάθε προϊόν, και τα προϊόντα του καταστήματος δεν φορτώθηκαν.',
        },
      },
      category: {
        none: {
          title: 'Δεν υπάρχει κατηγορία για προεπισκόπηση',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία προϊόντων, και καμία κατηγορία του καταστήματος δεν έχει ακόμη προϊόντα.',
        },
        finding: 'Φορτώνεται η κατηγορία της προεπισκόπησης…',
        failed: {
          title: 'Η κατηγορία για την προεπισκόπηση δεν φορτώθηκε',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία προϊόντων, και οι κατηγορίες του καταστήματος δεν φορτώθηκαν.',
        },
      },
      blogPost: {
        none: {
          title: 'Δεν υπάρχει άρθρο για προεπισκόπηση',
          description:
            'Αυτή η σελίδα εμφανίζεται μέσα σε κάθε άρθρο του Blog, και το κατάστημα δεν έχει δημοσιεύσει ακόμη άρθρο.',
        },
        finding: 'Φορτώνεται το άρθρο της προεπισκόπησης…',
        failed: {
          title: 'Το άρθρο για την προεπισκόπηση δεν φορτώθηκε',
          description:
            'Αυτή η σελίδα εμφανίζεται μέσα σε κάθε άρθρο του Blog, και τα άρθρα του καταστήματος δεν φορτώθηκαν.',
        },
      },
      blogCategory: {
        none: {
          title: 'Δεν υπάρχει κατηγορία Blog για προεπισκόπηση',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία του Blog, και καμία κατηγορία δεν έχει ακόμη άρθρα.',
        },
        finding: 'Φορτώνεται η κατηγορία της προεπισκόπησης…',
        failed: {
          title: 'Η κατηγορία για την προεπισκόπηση δεν φορτώθηκε',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε κατηγορία του Blog, και οι κατηγορίες του Blog δεν φορτώθηκαν.',
        },
      },
      blogAuthor: {
        none: {
          title: 'Δεν υπάρχει συντάκτης για προεπισκόπηση',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε συντάκτη του Blog, και κανένας συντάκτης δεν έχει ακόμη άρθρα.',
        },
        finding: 'Φορτώνεται ο συντάκτης της προεπισκόπησης…',
        failed: {
          title: 'Ο συντάκτης για την προεπισκόπηση δεν φορτώθηκε',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε συντάκτη του Blog, και οι συντάκτες του καταστήματος δεν φορτώθηκαν.',
        },
      },
      contentPage: {
        none: {
          title: 'Δεν υπάρχει κείμενο για προεπισκόπηση',
          description:
            'Αυτή η σελίδα εμφανίζεται σε κάθε κείμενο του καταστήματος, και κανένα δεν έχει δημοσιευτεί ακόμη.',
        },
        finding: 'Φορτώνεται το κείμενο της προεπισκόπησης…',
        failed: {
          title: 'Το κείμενο για την προεπισκόπηση δεν φορτώθηκε',
          description: 'Αυτή η σελίδα εμφανίζεται σε κάθε κείμενο του καταστήματος, και τα κείμενα δεν φορτώθηκαν.',
        },
      },
    },
  },
  en: {
    banner: {
      title: 'Shared preview',
      description:
        "You're looking at changes that aren't published yet. The link expires and isn't a public page of the store.",
    },
    expired: {
      title: 'This link is no longer valid',
      description: "The link has expired, was revoked, or the page doesn't exist. Ask whoever sent it for a new one.",
    },
    unavailable: {
      title: "The preview didn't load",
      description: "The store couldn't be reached. Try again in a moment.",
    },
    readFailed: {
      title: "Some content didn't load",
      description:
        'A section of the page, the header or the footer may be missing or look empty. Reload the page in a moment.',
    },
    retry: 'Try again',
    records: {
      product: {
        none: {
          title: 'No product to preview on',
          description: 'This page is shown on every product, and the store has no products yet.',
        },
        finding: 'Loading the product to preview on…',
        failed: {
          title: "The product to preview on didn't load",
          description: "This page is shown on every product, and the store's products couldn't be loaded.",
        },
      },
      category: {
        none: {
          title: 'No category to preview on',
          description:
            "This page is shown on every product category, and none of the store's categories has products yet.",
        },
        finding: 'Loading the category to preview on…',
        failed: {
          title: "The category to preview on didn't load",
          description: "This page is shown on every product category, and the store's categories couldn't be loaded.",
        },
      },
      blogPost: {
        none: {
          title: 'No post to preview on',
          description: "This page is shown inside every blog post, and the store hasn't published a post yet.",
        },
        finding: 'Loading the post to preview on…',
        failed: {
          title: "The post to preview on didn't load",
          description: "This page is shown inside every blog post, and the store's posts couldn't be loaded.",
        },
      },
      blogCategory: {
        none: {
          title: 'No blog category to preview on',
          description: 'This page is shown on every blog category, and no category has posts yet.',
        },
        finding: 'Loading the category to preview on…',
        failed: {
          title: "The blog category to preview on didn't load",
          description: "This page is shown on every blog category, and the blog's categories couldn't be loaded.",
        },
      },
      blogAuthor: {
        none: {
          title: 'No author to preview on',
          description: 'This page is shown on every blog author, and no author has posts yet.',
        },
        finding: 'Loading the author to preview on…',
        failed: {
          title: "The author to preview on didn't load",
          description: "This page is shown on every blog author, and the store's authors couldn't be loaded.",
        },
      },
      contentPage: {
        none: {
          title: 'No text to preview on',
          description: 'This page is shown on every text of the store, and none has been published yet.',
        },
        finding: 'Loading the text to preview on…',
        failed: {
          title: "The text to preview on didn't load",
          description: "This page is shown on every text of the store, and the texts couldn't be loaded.",
        },
      },
    },
  },
};
