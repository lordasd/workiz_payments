// Every text the technician sees, in one place. A second language would be another object with the
// same shape (TypeScript then flags any missing text). Text with values is a function, so word order
// and plurals can differ per language.
export const copy = {
  common: {
    tryAgain: 'Try again',
    close: 'Close',
    cancel: 'Cancel',
    noConnection: 'No connection to the server. Check your internet and try again.',
    somethingWrong: 'Something went wrong, please try again.',
  },
  login: {
    logo: 'PAYMENTS',
    tagline: 'COLLECT PAYMENTS IN THE FIELD',
    email: 'Email',
    emailPlaceholder: 'you@company.com',
    password: 'Password',
    submit: 'Log in',
    invalidEmail: 'Enter a valid email',
    missingPassword: 'Enter your password',
    demo: (email: string, password: string) => `Demo account: ${email} / ${password} `,
    tapToFill: '(tap to fill)',
  },
  logout: {
    title: 'Log out?',
    message: 'You will need to log in again to collect payments.',
    confirm: 'Log out',
  },
  tabs: {
    home: 'Home',
    homeTitle: 'Workiz Payments',
    reports: 'Reports',
  },
  home: {
    // The name is shown in bold between the two parts.
    greetingBefore: 'Hey ',
    greetingAfter: ', here are your payments',
    today: 'Today',
    updated: (time: string) => `Updated ${time}`,
    collected: 'Collected',
    payments: (count: number) => (count === 1 ? '1 payment' : `${count} payments`),
    last7Days: 'Last 7 days',
    dashboard: 'Dashboard',
    collectedThisWeek: 'Collected this week',
    cards: 'Cards',
    checks: 'Checks',
    successRate: 'Success rate',
    averagePayment: 'Average payment',
    latestPayments: 'Latest payments',
    noPayments: 'No payments yet',
    addPayment: '+ Add a payment',
  },
  reports: {
    comingSoon: 'Reports are coming soon',
  },
  addPayment: {
    title: 'Add payment',
    comingSoon: 'Add payment is coming soon',
  },
  payment: {
    status: { approved: 'Approved', pending: 'Pending', declined: 'Declined' },
    check: (checkNumber: string) => `Check #${checkNumber}`,
  },
};
