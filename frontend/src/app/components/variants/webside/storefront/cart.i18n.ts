export const MESSAGES = {
  el: {
    home: 'Αρχική',
    payment_lookup_failed_title: 'Σφάλμα επαλήθευσης πληρωμής',
    payment_lookup_failed_description:
      'Δεν μπορέσαμε να εντοπίσουμε την παραγγελία σου. Αν χρεώθηκες, θα λάβεις email επιβεβαίωσης — αλλιώς επικοινώνησε με την υποστήριξη.',
    shopping_cart: 'Καλάθι Αγορών',
    items_in_cart: '{count} προϊόντα',
    empty: {
      title: 'Το καλάθι σου είναι άδειο',
      description: 'Συνέχεια',
      description_long: 'Δεν έχεις προσθέσει ακόμα προϊόντα στο καλάθι σου',
    },
    order_summary: 'Σύνοψη Παραγγελίας',
    b2b_pricing_applied: 'Τιμές χονδρικής: {group}',
    b2b_pricing_applied_generic: 'Τιμές χονδρικής',
    b2b_below_minimum:
      'Η ελάχιστη αξία παραγγελίας χονδρικής είναι {minimum}. Πρόσθεσε προϊόντα για να ολοκληρώσεις την παραγγελία.',
    subtotal: 'Κόστος Προϊόντος | Κόστος Προϊόντων',
    shipping: 'Μεταφορικά',
    shipping_from: 'από {price}',
    shipping_free: 'Δωρεάν',
    vat: 'ΦΠΑ',
    discount: 'Έκπτωση προϊόντων (ήδη στις τιμές)',
    promotion_discount: 'Έκπτωση προσφοράς',
    near_miss: 'Προσθέστε {amount} ακόμη για να ξεκλειδώσετε «{name}»',
    near_miss_quantity:
      'Προσθέστε {count} ακόμη τεμάχιο για να ξεκλειδώσετε «{name}» | Προσθέστε {count} ακόμη τεμάχια για να ξεκλειδώσετε «{name}»',
    near_miss_reward:
      'Προσθέστε αυτό για να ξεκλειδώσετε «{name}» | Προσθέστε ένα από αυτά για να ξεκλειδώσετε «{name}»',
    total: 'Σύνολο',
    proceed_to_checkout: 'Ολοκλήρωση Παραγγελίας',
    fix_stock_issues_first: 'Διόρθωσε τα προβλήματα',
    recovered: {
      title: 'Καλωσόρισες πίσω!',
      description: 'Κρατήσαμε το καλάθι σου. Έλεγξε τα προϊόντα πριν κάποια εξαντληθούν.',
      merged_description:
        'Προσθέσαμε προϊόντα από το αποθηκευμένο σου καλάθι σε αυτό που είχες. Έλεγξε τα προϊόντα πριν κάποια εξαντληθούν.',
    },
  },
  en: {
    home: 'Home',
    payment_lookup_failed_title: 'Could not verify the payment',
    payment_lookup_failed_description:
      'We could not find your order. If you were charged you will get a confirmation email — otherwise please contact support.',
    shopping_cart: 'Shopping Cart',
    items_in_cart: '{count} items',
    empty: {
      title: 'Your cart is empty',
      description: 'Keep shopping',
      description_long: 'You have not added any products to your cart yet',
    },
    order_summary: 'Order Summary',
    b2b_pricing_applied: 'Wholesale pricing: {group}',
    b2b_pricing_applied_generic: 'Wholesale pricing',
    b2b_below_minimum: 'The minimum wholesale order value is {minimum}. Add products to complete your order.',
    subtotal: 'Subtotal',
    shipping: 'Shipping',
    shipping_from: 'from {price}',
    shipping_free: 'Free',
    vat: 'VAT',
    discount: 'Product discount (already in prices)',
    promotion_discount: 'Promotion discount',
    near_miss: 'Add {amount} more to unlock {name}',
    near_miss_quantity: 'Add {count} more item to unlock {name} | Add {count} more items to unlock {name}',
    near_miss_reward: 'Add this to unlock {name} | Add one of these to unlock {name}',
    total: 'Total',
    proceed_to_checkout: 'Proceed to Checkout',
    fix_stock_issues_first: 'Fix the problems',
    recovered: {
      title: 'Welcome back!',
      description: 'We kept your cart. Check the items before any of them sell out.',
      merged_description:
        'We added items from your saved cart to the one you had. Check the items before any of them sell out.',
    },
  },
};
