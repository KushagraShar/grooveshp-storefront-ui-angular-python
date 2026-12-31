export const MESSAGES = {
  el: {
    label: 'Κωδικός δωροκάρτας',
    apply: 'Εφαρμογή',
    balance: 'υπόλοιπο {amount}',
    remove: 'Αφαίρεση',
    remove_card: 'Αφαίρεση δωροκάρτας {code}',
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
    label: 'Gift card code',
    apply: 'Apply',
    balance: 'balance {amount}',
    remove: 'Remove',
    remove_card: 'Remove gift card {code}',
    errors: {
      invalid: 'That gift card code is not valid',
      not_redeemable: 'This gift card cannot be used (inactive, expired, or empty)',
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
