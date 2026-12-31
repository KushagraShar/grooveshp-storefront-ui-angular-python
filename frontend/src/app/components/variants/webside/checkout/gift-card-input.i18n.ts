export const MESSAGES = {
  el: {
    title: 'Δωροκάρτα',
    label: 'Κωδικός δωροκάρτας',
    placeholder: 'GC-XXXX-XXXX-XXXX',
    apply: 'Προσθήκη',
    balance: 'Υπόλοιπο',
    info: 'Το υπόλοιπο της δωροκάρτας αφαιρείται από το πληρωτέο ποσό — ό,τι περισσέψει μένει στην κάρτα',
    errors: {
      invalid: 'Ο κωδικός δωροκάρτας δεν είναι έγκυρος',
      not_redeemable: 'Η δωροκάρτα δεν είναι διαθέσιμη (ανενεργή, ληγμένη ή χωρίς υπόλοιπο)',
      already_applied: 'Η δωροκάρτα έχει ήδη προστεθεί',
      too_many: 'Έως {max} δωροκάρτες ανά παραγγελία',
    },
    validation: {
      required: 'Συμπληρώστε τον κωδικό',
      too_short: 'Ο κωδικός είναι πολύ σύντομος',
      too_long: 'Ο κωδικός είναι πολύ μεγάλος',
    },
  },
  en: {
    title: 'Gift Card',
    label: 'Gift card code',
    placeholder: 'GC-XXXX-XXXX-XXXX',
    apply: 'Apply',
    balance: 'Balance',
    info: 'The gift card balance is deducted from the amount due — any remainder stays on the card',
    errors: {
      invalid: 'That gift card code is not valid',
      not_redeemable: 'This gift card is not available (inactive, expired, or empty)',
      already_applied: 'That gift card is already added',
      too_many: 'Up to {max} gift cards per order',
    },
    validation: {
      required: 'Enter the code',
      too_short: 'That code is too short',
      too_long: 'That code is too long',
    },
  },
};
