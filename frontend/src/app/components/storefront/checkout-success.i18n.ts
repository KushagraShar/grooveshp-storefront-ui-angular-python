export const MESSAGES = {
  el: {
    heading: 'Ευχαριστούμε, {name}. Η παραγγελία σου καταχωρήθηκε.',
    heading_anonymous: 'Ευχαριστούμε. Η παραγγελία σου καταχωρήθηκε.',
    lead: 'Παραγγελία {number} · στείλαμε την επιβεβαίωση της παραγγελίας στο {email}.',
    verifying: {
      payment: 'Επαλήθευση πληρωμής...',
      description: 'Παρακαλώ περίμενε ενώ επιβεβαιώνουμε την πληρωμή σου.',
    },
    payment: {
      completed: {
        title: 'Η πληρωμή ολοκληρώθηκε',
        description: 'Η πληρωμή σου επιβεβαιώθηκε και θα λάβεις email επιβεβαίωσης σύντομα.',
      },
      failed: {
        title: 'Η πληρωμή απέτυχε',
        description:
          'Δεν έγινε καμία χρέωση. Η παραγγελία καταχωρήθηκε απλήρωτη — επικοινώνησε μαζί μας για να την ολοκληρώσεις.',
      },
      processing: {
        title: 'Η πληρωμή επεξεργάζεται',
        description: 'Η παραγγελία σου καταχωρήθηκε. Η επιβεβαίωση πληρωμής μπορεί να καθυστερήσει λίγα λεπτά.',
      },
      on_delivery: {
        title: 'Η παραγγελία σου καταχωρήθηκε',
        description: 'Θα πληρώσεις κατά την παραλαβή. Ποσό προς πληρωμή: {amount}.',
      },
    },
    next: 'Τι ακολουθεί',
    steps: {
      received: 'Η παραγγελία καταχωρήθηκε',
      payment: 'Επιβεβαίωση πληρωμής',
      preparing: 'Προετοιμασία',
      shipped: 'Αποστολή',
      delivered: 'Παράδοση',
      ready_for_pickup: 'Έτοιμη για παραλαβή',
      pay_there: 'Πληρωμή {amount} κατά την παραλαβή',
      estimated: 'Εκτιμώμενη: {date}',
    },
    summary: 'Σύνοψη',
    line: '{quantity} × {name}',
    totals: {
      discounts: 'Εκπτώσεις',
      gift_card: 'Δωροκάρτα',
      delivery: 'Αποστολή',
      free: 'Δωρεάν',
      payment_fee: 'Χρέωση τρόπου πληρωμής',
      paid: 'Πληρώθηκε',
      total: 'Σύνολο',
    },
    actions: {
      track: 'Παρακολούθηση παραγγελίας',
      continue: 'Συνέχεια αγορών',
      invoice: 'Απόδειξη (PDF)',
    },
    invoice: {
      error_title: 'Η απόδειξη δεν άνοιξε',
      error_missing: 'Η απόδειξη δεν είναι ακόμη έτοιμη. Δοκίμασε ξανά σε λίγο.',
      error_description: 'Κάτι πήγε στραβά. Δοκίμασε ξανά.',
    },
    guides: {
      title: 'Μέχρι να φτάσει',
      lead: 'Άρθρα από το blog μας.',
    },
  },
  en: {
    heading: 'Thank you, {name}. Your order is in.',
    heading_anonymous: 'Thank you. Your order is in.',
    lead: 'Order {number} · we emailed the order confirmation to {email}.',
    verifying: {
      payment: 'Verifying payment…',
      description: 'Please wait while we confirm your payment.',
    },
    payment: {
      completed: {
        title: 'Payment complete',
        description: 'Your payment is confirmed and a confirmation email is on its way.',
      },
      failed: {
        title: 'Payment failed',
        description: 'Nothing was charged. The order is registered unpaid — contact us to complete it.',
      },
      processing: {
        title: 'Payment is processing',
        description: 'Your order is registered. Confirming the payment can take a few minutes.',
      },
      on_delivery: {
        title: 'Your order is registered',
        description: 'You will pay on delivery. Amount due: {amount}.',
      },
    },
    next: 'What happens next',
    steps: {
      received: 'Order received',
      payment: 'Payment confirmed',
      preparing: 'Preparing',
      shipped: 'Shipped',
      delivered: 'Delivered',
      ready_for_pickup: 'Ready for pickup',
      pay_there: 'Pay {amount} on delivery',
      estimated: 'Estimated {date}',
    },
    summary: 'Summary',
    line: '{quantity} × {name}',
    totals: {
      discounts: 'Discounts',
      gift_card: 'Gift card',
      delivery: 'Delivery',
      free: 'Free',
      payment_fee: 'Payment method fee',
      paid: 'Paid',
      total: 'Total',
    },
    actions: {
      track: 'Track order',
      continue: 'Continue shopping',
      invoice: 'Receipt (PDF)',
    },
    invoice: {
      error_title: 'The receipt did not open',
      error_missing: 'The receipt is not ready yet. Try again shortly.',
      error_description: 'Something went wrong. Try again.',
    },
    guides: {
      title: 'While you wait',
      lead: 'Reads from our blog.',
    },
  },
};
