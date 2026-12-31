export const MESSAGES = {
  el: {
    title: 'Δημιουργία Νέων Κωδικών Ανάκτησης',
    subtitle: 'Δημιούργησε ένα νέο σύνολο κωδικών ασφαλείας',
    existing: {
      title: 'Δεν έχεις διαθέσιμο κωδικό | Έχεις {n} διαθέσιμο κωδικό | Έχεις {n} διαθέσιμους κωδικούς',
      description:
        'Η δημιουργία νέων κωδικών θα ακυρώσει όλους τους υπάρχοντες κωδικούς σου. Οι παλιοί κωδικοί δεν θα λειτουργούν πλέον.',
    },
    no_existing: {
      title: 'Δεν έχεις κωδικούς ανάκτησης',
      description: 'Δημιούργησε ένα νέο σύνολο κωδικών για χρήση σε περίπτωση έκτακτης ανάγκης.',
    },
    info: {
      title: 'Τι πρέπει να κάνεις',
      step1: 'Δημιούργησε νέους κωδικούς ανάκτησης πατώντας το κουμπί παρακάτω',
      step2: 'Αποθήκευσε τους κωδικούς σε ασφαλές μέρος (διαχειριστής κωδικών, εκτύπωση, κλπ)',
      step3: 'Χρησιμοποίησε τους μόνο αν χάσεις την πρόσβαση στην εφαρμογή ελέγχου ταυτότητας',
    },
    what_happens: {
      title: 'Τι θα συμβεί',
      point1: 'Θα δημιουργηθούν 10 νέοι κωδικοί ανάκτησης',
      point2: 'Όλοι οι παλιοί κωδικοί θα ακυρωθούν αμέσως',
      point3: 'Κάθε νέος κωδικός μπορεί να χρησιμοποιηθεί μόνο μία φορά',
    },
    confirmation: {
      checkbox: 'Κατανοώ ότι οι παλιοί κωδικοί θα ακυρωθούν και θέλω να συνεχίσω',
    },
    action: {
      generate: 'Δημιουργία Κωδικών',
    },
    toast: {
      success: {
        title: 'Επιτυχής δημιουργία κωδικών',
        description: 'Αποθήκευσε τους νέους κωδικούς σου',
      },
    },
  },
  en: {
    title: 'Generate New Recovery Codes',
    subtitle: 'Create a fresh set of backup codes',
    existing: {
      title: 'You have no codes left | You have {n} code left | You have {n} codes left',
      description: 'Generating new codes cancels every code you already have. The old ones will stop working.',
    },
    no_existing: {
      title: 'You have no recovery codes',
      description: 'Generate a set to use if you are ever locked out.',
    },
    info: {
      title: 'What to do',
      step1: 'Generate new recovery codes with the button below',
      step2: 'Keep them somewhere safe — a password manager, or on paper',
      step3: 'Use them only if you lose access to your authenticator app',
    },
    what_happens: {
      title: 'What will happen',
      point1: 'Ten new recovery codes are generated',
      point2: 'Every old code is cancelled immediately',
      point3: 'Each new code can be used only once',
    },
    confirmation: {
      checkbox: 'I understand the old codes will be cancelled and want to continue',
    },
    action: {
      generate: 'Generate Codes',
    },
    toast: {
      success: {
        title: 'New codes generated',
        description: 'Keep your new codes somewhere safe',
      },
    },
  },
};
