export const MESSAGES = {
  el: {
    email_label: 'Email',
    email_placeholder: "you{'@'}example.com",
    logged_in_hint: 'Θα στείλουμε την ειδοποίηση στο {email}.',
    cancel: 'Άκυρο',
    submit: 'Ενεργοποίηση ειδοποίησης',
    pending: {
      title: 'Έλεγξε το email σου',
      description: 'Σου στείλαμε έναν σύνδεσμο επιβεβαίωσης. Πάτα τον για να ενεργοποιηθεί η ειδοποίηση.',
    },
    conflict: {
      title: 'Έχεις ήδη ενεργή ειδοποίηση',
      description: 'Η προηγούμενη εγγραφή σου ισχύει ακόμη — θα σε ειδοποιήσουμε όταν το κριτήριο ικανοποιηθεί.',
    },
    error: {
      title: 'Αποτυχία ενεργοποίησης',
      description: 'Δοκίμασε ξανά σε λίγο ή επικοινώνησε μαζί μας.',
    },
    active: {
      cancel: 'Απενεργοποίηση ειδοποίησης',
    },
    compact: {
      cta: 'Ειδοποίηση',
      active: 'Ενεργή',
    },
    cancel_success: {
      title: 'Η ειδοποίηση απενεργοποιήθηκε',
      description: 'Δεν θα σου στείλουμε email για αυτή την ειδοποίηση.',
    },
    cancel_error: {
      title: 'Αποτυχία απενεργοποίησης',
      description: 'Δοκίμασε ξανά σε λίγο.',
    },
    restock: {
      cta: 'Ειδοποίησέ με όταν γίνει διαθέσιμο',
      compact: {
        name: 'Ειδοποίηση όταν γίνει διαθέσιμο',
        active_name: 'Ενεργή ειδοποίηση διαθεσιμότητας',
      },
      modal_title: 'Ειδοποίηση επαναφοράς αποθέματος',
      modal_description: 'Θα σου στείλουμε email μόλις το προϊόν γίνει ξανά διαθέσιμο.',
      success: {
        title: 'Η ειδοποίηση ενεργοποιήθηκε',
        description: 'Θα σε ειδοποιήσουμε μόλις το προϊόν επιστρέψει σε απόθεμα.',
      },
      active: {
        title: 'Η ειδοποίηση διαθεσιμότητας είναι ενεργή',
        description: 'Θα σε ειδοποιήσουμε μόλις το προϊόν γίνει ξανά διαθέσιμο.',
      },
    },
    price_drop: {
      cta: 'Ειδοποίησέ με όταν πέσει η τιμή',
      compact: {
        name: 'Ειδοποίηση όταν πέσει η τιμή',
        active_name: 'Ενεργή ειδοποίηση τιμής',
      },
      modal_title: 'Ειδοποίηση πτώσης τιμής',
      modal_description:
        'Δώσε την τιμή που σε ενδιαφέρει. Θα σου στείλουμε email όταν το προϊόν φτάσει ή πέσει κάτω από αυτή.',
      target_price_label: 'Επιθυμητή τιμή',
      target_price_help: 'Πρέπει να είναι μικρότερη από την τρέχουσα τιμή.',
      target_price_placeholder: 'π.χ. 19.99',
      success: {
        title: 'Η ειδοποίηση τιμής ενεργοποιήθηκε',
        description: 'Θα σε ειδοποιήσουμε μόλις η τιμή φτάσει στο επιθυμητό επίπεδο.',
      },
      validation: {
        required: 'Δώσε μια επιθυμητή τιμή.',
        positive: 'Η τιμή πρέπει να είναι μεγαλύτερη από 0.',
        below_current: 'Η επιθυμητή τιμή πρέπει να είναι μικρότερη από την τρέχουσα.',
      },
      active: {
        title: 'Η ειδοποίηση τιμής είναι ενεργή',
        description: 'Θα σε ειδοποιήσουμε μόλις η τιμή πέσει.',
        description_with_target: 'Θα σε ειδοποιήσουμε μόλις η τιμή φτάσει στα {amount} € ή χαμηλότερα.',
      },
    },
  },
  en: {
    email_label: 'Email',
    email_placeholder: "you{'@'}example.com",
    logged_in_hint: 'We will send the alert to {email}.',
    cancel: 'Cancel',
    submit: 'Turn the alert on',
    pending: {
      title: 'Check your inbox',
      description: 'We sent you a confirmation link. Press it to switch the alert on.',
    },
    conflict: {
      title: 'You already have an active alert',
      description: 'Your earlier sign-up still stands — we will let you know when the condition is met.',
    },
    error: {
      title: 'The alert could not be turned on',
      description: 'Try again shortly or get in touch with us.',
    },
    active: {
      cancel: 'Turn the alert off',
    },
    compact: {
      cta: 'Notify me',
      active: 'Alert on',
    },
    cancel_success: {
      title: 'The alert is off',
      description: 'We will not email you about this alert.',
    },
    cancel_error: {
      title: 'The alert could not be turned off',
      description: 'Try again shortly.',
    },
    restock: {
      cta: 'Notify me when it is back',
      compact: {
        name: 'Notify me when it is back',
        active_name: 'Alert on: back in stock',
      },
      modal_title: 'Back-in-stock alert',
      modal_description: 'We will email you as soon as the product is available again.',
      success: {
        title: 'The alert is on',
        description: 'We will let you know as soon as the product is back in stock.',
      },
      active: {
        title: 'Your back-in-stock alert is on',
        description: 'We will let you know as soon as the product is available again.',
      },
    },
    price_drop: {
      cta: 'Notify me when the price drops',
      compact: {
        name: 'Notify me when the price drops',
        active_name: 'Alert on: price drop',
      },
      modal_title: 'Price-drop alert',
      modal_description:
        'Give us the price you are after. We will email you when the product reaches it or goes below.',
      target_price_label: 'Target price',
      target_price_help: 'It has to be lower than the current price.',
      target_price_placeholder: 'e.g. 19.99',
      success: {
        title: 'The price alert is on',
        description: 'We will let you know as soon as the price reaches your target.',
      },
      validation: {
        required: 'Give a target price.',
        positive: 'The price has to be greater than 0.',
        below_current: 'The target price has to be lower than the current one.',
      },
      active: {
        title: 'Your price alert is on',
        description: 'We will let you know as soon as the price drops.',
        description_with_target: 'We will let you know as soon as the price reaches {amount} € or lower.',
      },
    },
  },
};
