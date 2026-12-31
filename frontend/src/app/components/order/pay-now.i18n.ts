export const MESSAGES = {
  el: {
    title: 'Η πληρωμή εκκρεμεί',
    description: 'Πλήρωσε {amount} έως {deadline} για να ολοκληρωθεί η παραγγελία σου.',
    pay: 'Πληρωμή τώρα',
    reminder: {
      title: 'Η παραγγελία #{id} περιμένει την πληρωμή σου',
      description: 'Πλήρωσε {amount} έως {deadline}, αντί να παραγγείλεις ξανά τα ίδια προϊόντα.',
      view: 'Δες την παραγγελία',
    },
    expired: {
      title: 'Ο χρόνος πληρωμής έληξε',
      description: 'Η παραγγελία θα ακυρωθεί. Για να αγοράσεις αυτά τα προϊόντα, κάνε νέα παραγγελία.',
    },
    closed_title: 'Η παραγγελία δεν πληρώνεται πια',
    error_title: 'Η πληρωμή δεν ξεκίνησε',
    error_fallback: 'Δεν ανοίξαμε τη σελίδα πληρωμής. Δοκίμασε ξανά.',
  },
  en: {
    title: 'Payment pending',
    description: 'Pay {amount} by {deadline} to complete your order.',
    pay: 'Pay now',
    reminder: {
      title: 'Order #{id} is waiting for your payment',
      description: 'Pay {amount} by {deadline} instead of ordering the same items again.',
      view: 'View order',
    },
    expired: {
      title: 'The time to pay has run out',
      description: 'The order will be canceled. To buy these items, place a new order.',
    },
    closed_title: 'This order can no longer be paid',
    error_title: 'The payment did not start',
    error_fallback: 'We could not open the payment page. Please try again.',
  },
};
