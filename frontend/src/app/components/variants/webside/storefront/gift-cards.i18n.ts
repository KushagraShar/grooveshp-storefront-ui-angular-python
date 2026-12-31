export const MESSAGES = {
  el: {
    title: 'Δωροκάρτες',
    description: 'Χαρίστε μια δωροκάρτα — παραδίδεται με email και εξαργυρώνεται στο ταμείο',
    form_title: 'Στοιχεία δωροκάρτας',
    payment_title: 'Πληρωμή {amount}',
    pay_now: 'Πληρωμή {amount}',
    fields: {
      amount: 'Ποσό',
      amount_hint: 'Από {min} έως {max}',
      buyer_email: 'Το email σας',
      recipient_email: 'Email παραλήπτη',
      recipient_name: 'Όνομα παραλήπτη',
      sender_name: 'Το όνομά σας',
      message: 'Μήνυμα',
      message_placeholder: 'Προσωπικό μήνυμα για τον παραλήπτη (προαιρετικό)',
      payment_method: 'Τρόπος πληρωμής',
    },
    providers: {
      viva_wallet: 'Viva Wallet',
      viva_wallet_hint: 'Κάρτα, Google Pay ή IRIS μέσω Viva',
      stripe: 'Κάρτα (Stripe)',
      stripe_hint: 'Πληρωμή με κάρτα στη σελίδα μας',
    },
    hero: {
      title: 'Δώρο που ταιριάζει πάντα',
      subtitle: 'Ο παραλήπτης διαλέγει ό,τι θέλει από το κατάστημα — εσύ διαλέγεις μόνο το ποσό.',
    },
    benefits: {
      delivery: {
        title: 'Παράδοση με email',
        description: 'Η δωροκάρτα φτάνει στον παραλήπτη με email μόλις ολοκληρωθεί η πληρωμή.',
      },
      balance: {
        title: 'Χρήση σε πολλές παραγγελίες',
        description: 'Το υπόλοιπο μένει στην κάρτα — μπορεί να χρησιμοποιηθεί ξανά μέχρι να εξαντληθεί.',
      },
      amount: {
        title: 'Εσύ επιλέγεις το ποσό',
        description: 'Από {min} έως {max}, με προτεινόμενες τιμές ή δικό σου ποσό.',
      },
    },
    success: {
      title: 'Η αγορά ολοκληρώθηκε!',
      description: 'Η δωροκάρτα θα σταλεί στο {email} μόλις επιβεβαιωθεί η πληρωμή',
    },
    errors: {
      purchase_failed: 'Η αγορά δεν μπόρεσε να ξεκινήσει',
      legal_changed:
        'Οι όροι χρήσης ή η πολιτική απορρήτου άλλαξαν, οπότε δεν έγινε χρέωση. Διαβάστε τα από τους συνδέσμους πάνω από το κουμπί και πατήστε ξανά την πληρωμή.',
      legal_unavailable:
        'Οι όροι χρήσης ή η πολιτική απορρήτου δεν μπορούν να εμφανιστούν αυτή τη στιγμή στη γλώσσα σας, οπότε δεν έγινε χρέωση. Επικοινωνήστε με το κατάστημα.',
      legal_unread:
        'Δεν φορτώθηκαν οι όροι χρήσης και η πολιτική απορρήτου, οπότε δεν έγινε χρέωση. Δοκιμάστε ξανά σε λίγο.',
      payment_failed: 'Η πληρωμή απέτυχε — δοκιμάστε ξανά',
      stripe_init: 'Αδυναμία φόρτωσης του συστήματος πληρωμών',
      no_provider: 'Δεν υπάρχει διαθέσιμος τρόπος online πληρωμής',
    },
    validation: {
      required: 'Υποχρεωτικό πεδίο',
      email: 'Μη έγκυρο email',
      amount_required: 'Συμπληρώστε ποσό',
      amount_min: 'Ελάχιστο ποσό {min} €',
      amount_max: 'Μέγιστο ποσό {max} €',
      message_max: 'Το μήνυμα είναι πολύ μεγάλο',
    },
  },
  en: {
    title: 'Gift cards',
    description: 'Give a gift card, delivered by email and redeemed at the checkout',
    form_title: 'Gift card details',
    payment_title: 'Pay {amount}',
    pay_now: 'Pay {amount}',
    fields: {
      amount: 'Amount',
      amount_hint: 'From {min} to {max}',
      buyer_email: 'Your email',
      recipient_email: "Recipient's email",
      recipient_name: "Recipient's name",
      sender_name: 'Your name',
      message: 'Message',
      message_placeholder: 'A personal message for the recipient (optional)',
      payment_method: 'Payment method',
    },
    providers: {
      viva_wallet: 'Viva Wallet',
      viva_wallet_hint: 'Card, Google Pay or IRIS through Viva',
      stripe: 'Card (Stripe)',
      stripe_hint: 'Pay by card on our own page',
    },
    hero: {
      title: 'A present that always fits',
      subtitle: 'The recipient picks anything in the shop, and you only pick the amount.',
    },
    benefits: {
      delivery: {
        title: 'Delivered by email',
        description: 'The gift card reaches the recipient by email as soon as the payment is complete.',
      },
      balance: {
        title: 'Spend it over several orders',
        description: 'The balance stays on the card and can be used again until it runs out.',
      },
      amount: {
        title: 'You choose the amount',
        description: 'From {min} to {max}, a suggested amount or your own.',
      },
    },
    success: {
      title: 'Purchase complete',
      description: 'The gift card will be sent to {email} as soon as the payment is confirmed',
    },
    errors: {
      purchase_failed: 'The purchase could not be started',
      legal_changed:
        'The terms of use or the privacy policy changed, so nothing was charged. Read them through the links above the button and press pay again.',
      legal_unavailable:
        'The terms of use or the privacy policy cannot be shown in your language right now, so nothing was charged. Please contact the store.',
      legal_unread:
        'We could not load the terms of use and the privacy policy, so nothing was charged. Please try again in a moment.',
      payment_failed: 'The payment failed. Please try again',
      stripe_init: 'The payment system could not be loaded',
      no_provider: 'No online payment method is available',
    },
    validation: {
      required: 'This field is required',
      email: 'Not a valid email address',
      amount_required: 'Please enter an amount',
      amount_min: 'The minimum amount is {min} €',
      amount_max: 'The maximum amount is {max} €',
      message_max: 'That message is too long',
    },
  },
};
