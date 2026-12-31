export const MESSAGES = {
  el: {
    stock_error: {
      title: 'Ανεπαρκές Απόθεμα',
      description: 'Ορισμένα προϊόντα στο καλάθι σου δεν έχουν επαρκές απόθεμα για να ολοκληρωθεί η παραγγελία.',
      requested_vs_available: "Ζητήθηκαν: {requested} {'|'} Διαθέσιμα: {available}",
      shortage: '-{count}',
      update_cart: 'Ενημέρωση Καλαθιού',
      retry: 'Δοκιμή Ξανά',
    },
  },
  en: {
    stock_error: {
      title: 'Not Enough Stock',
      description: 'Some items in your cart do not have enough stock to complete this order.',
      requested_vs_available: "Requested: {requested} {'|'} Available: {available}",
      shortage: '-{count}',
      update_cart: 'Update Cart',
      retry: 'Try Again',
    },
  },
};
