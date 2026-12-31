export const MESSAGES = {
  el: {
    is_current: 'Τρέχουσα',
    unknown: 'Άγνωστο',
    device: 'Συσκευή',
    activity: 'Δραστηριότητα',
    logout_all_other_sessions: 'Αποσύνδεση από όλες τις υπόλοιπες συσκευές',
    session: {
      logged_out: 'Η συνεδρία αποσυνδέθηκε | {count} συνεδρίες αποσυνδέθηκαν',
    },
    sessions: {
      info: {
        title: 'Ενεργές Συνεδρίες',
        description:
          'Παρακολούθησε και διαχειρίσου όλες τις ενεργές συνεδρίες σου. Μπορείς να αποσυνδεθείς από οποιαδήποτε συσκευή για επιπλέον ασφάλεια.',
      },
      active: 'Ενεργή',
      last_active: 'Ενεργή {when}',
      signed_in: 'Συνδέθηκε {when}',
      current: 'Αυτή είναι η τρέχουσα συνεδρία σου',
      other: 'Άλλη συσκευή',
      cannot_logout_current: 'Δεν μπορείς να αποσυνδεθείς από την τρέχουσα συνεδρία',
      menu: 'Ενέργειες για τη συνεδρία {browser} σε {system}',
      total: 'Συνεδρίες: {count} · Σε άλλες συσκευές: {other}',
      empty: {
        title: 'Δεν υπάρχουν ενεργές συνεδρίες',
        description: 'Θα δείς τις συνδεδεμένες συσκευές σου εδώ',
      },
      security: {
        title: 'Ασφάλεια Λογαριασμού',
        description: 'Αν δείς συνεδρίες που δεν αναγνωρίζεις, αποσυνδέσου αμέσως και αλλάξτε τον κωδικό σου.',
      },
    },
  },
  en: {
    is_current: 'Current',
    unknown: 'Unknown',
    device: 'Device',
    activity: 'Activity',
    logout_all_other_sessions: 'Sign out of every other device',
    session: {
      logged_out: 'The session was signed out | {count} sessions were signed out',
    },
    sessions: {
      info: {
        title: 'Active Sessions',
        description:
          'See and manage every session you have open. You can sign out of any device for extra peace of mind.',
      },
      active: 'Active',
      last_active: 'Active {when}',
      signed_in: 'Signed in {when}',
      current: 'This is the session you are using now',
      other: 'Another device',
      cannot_logout_current: 'You cannot sign out of the session you are using',
      menu: 'Actions for the {browser} on {system} session',
      total: 'Sessions: {count} · On other devices: {other}',
      empty: {
        title: 'No active sessions',
        description: 'The devices you are signed in on will appear here',
      },
      security: {
        title: 'Account Security',
        description: 'If you see a session you do not recognise, sign it out straight away and change your password.',
      },
    },
  },
};
