export const MESSAGES = {
  el: {
    title: 'Λογαριασμός χονδρικής',
    lead: 'Οι επαγγελματίες πελάτες αγοράζουν στις τιμές της ομάδας τους.',
    load_error: 'Δεν μπορέσαμε να φορτώσουμε τα στοιχεία της επιχείρησής σου.',
    intro: {
      title: 'Γίνε πελάτης χονδρικής',
      description:
        'Συμπλήρωσε τα στοιχεία της επιχείρησής σου. Μόλις τα εγκρίνει το κατάστημα, οι τιμές χονδρικής ισχύουν αυτόματα όσο είσαι συνδεδεμένος.',
    },
    status: {
      PENDING: {
        title: 'Η αίτησή σου εξετάζεται',
        description: 'Θα σου στείλουμε email μόλις το κατάστημα ολοκληρώσει τον έλεγχο.',
      },
      APPROVED: {
        title: 'Εγκεκριμένος',
        title_group: 'Εγκεκριμένος · {group}',
        description:
          'Οι τιμές σε όλο το κατάστημα περιλαμβάνουν ήδη την έκπτωση της ομάδας σου. Αν αλλάξεις τα στοιχεία της εταιρείας, η αίτηση ελέγχεται ξανά και μέχρι τότε ισχύουν οι τιμές λιανικής.',
      },
      REJECTED: {
        title: 'Η αίτησή σου δεν εγκρίθηκε',
        description: 'Μπορείς να διορθώσεις τα στοιχεία και να την υποβάλεις ξανά.',
      },
      SUSPENDED: {
        title: 'Ο λογαριασμός χονδρικής σου έχει ανασταλεί',
        description: 'Επικοινώνησε με το κατάστημα για περισσότερες πληροφορίες.',
      },
    },
    vies: {
      VALID: 'Έγκυρος · ελέγχθηκε στο VIES στις {date}',
      INVALID: 'Δεν βρέθηκε στο VIES στον έλεγχο της {date}',
      UNAVAILABLE: 'Το VIES δεν απάντησε στον έλεγχο της {date}',
    },
    submit: {
      success: 'Τα στοιχεία της επιχείρησης αποθηκεύτηκαν',
      error: 'Τα στοιχεία δεν αποθηκεύτηκαν. Δοκίμασε ξανά.',
    },
    form: {
      company_name: 'Επωνυμία εταιρείας',
      activity: 'Δραστηριότητα',
      activity_help: 'Όπως εμφανίζεται στο μητρώο.',
      vat_id: 'ΑΦΜ',
      vat_help: '9 ψηφία χωρίς πρόθεμα EL/GR.',
      tax_office: 'ΔΟΥ',
      tax_office_placeholder: "π.χ. Α' Αθηνών",
      billing_address: 'Διεύθυνση έδρας (προαιρετική)',
      billing_street: 'Οδός και αριθμός',
      billing_city: 'Πόλη',
      billing_zipcode: 'Τ.Κ.',
      submit: 'Υποβολή αίτησης',
      update: 'Αποθήκευση αλλαγών',
      cancel: 'Άκυρο',
    },
  },
  en: {
    title: 'Wholesale account',
    lead: "Business customers buy at their group's prices.",
    load_error: 'We could not load your company details.',
    intro: {
      title: 'Become a wholesale customer',
      description:
        'Fill in your company details. Once the store approves them, your wholesale prices apply automatically whenever you are signed in.',
    },
    status: {
      PENDING: {
        title: 'Your application is being reviewed',
        description: 'We will email you as soon as the store has finished checking it.',
      },
      APPROVED: {
        title: 'Approved',
        title_group: 'Approved · {group}',
        description:
          'Your prices across the shop already include your group discount. Changing your company details sends the profile back for review, and retail prices apply until then.',
      },
      REJECTED: {
        title: 'Your application was not approved',
        description: 'You can correct the details and submit it again.',
      },
      SUSPENDED: {
        title: 'Your wholesale account is suspended',
        description: 'Get in touch with the store for more information.',
      },
    },
    vies: {
      VALID: 'Valid · checked against VIES on {date}',
      INVALID: 'Not found in VIES when checked on {date}',
      UNAVAILABLE: 'VIES did not answer when checked on {date}',
    },
    submit: {
      success: 'Your company details were saved',
      error: 'The details were not saved. Please try again.',
    },
    form: {
      company_name: 'Company name',
      activity: 'Business activity',
      activity_help: 'As it appears on the register.',
      vat_id: 'VAT number (ΑΦΜ)',
      vat_help: 'Nine digits, without the EL/GR prefix.',
      tax_office: 'Tax office (ΔΟΥ)',
      tax_office_placeholder: 'e.g. Athens A',
      billing_address: 'Registered address (optional)',
      billing_street: 'Street and number',
      billing_city: 'City',
      billing_zipcode: 'Postcode',
      submit: 'Submit application',
      update: 'Save changes',
      cancel: 'Cancel',
    },
  },
};
