export const MESSAGES = {
  el: {
    since: '{price} από {date}',
    range_label: 'Χρονικό διάστημα',
    ranges: {
      '1m': '1 μήνας',
      '3m': '3 μήνες',
      '6m': '6 μήνες',
      '1y': '1 έτος',
      all: 'Όλα',
    },
    stats: {
      change: 'Μεταβολή',
      lowest: 'Χαμηλότερη',
      highest: 'Υψηλότερη',
    },
    aria_label: 'Εξέλιξη τιμής για {product}',
    aria_description: 'Από {from}, χαμηλότερη τιμή {lowest}, υψηλότερη {highest}, τρέχουσα {current}.',
    failed: 'Δεν φορτώθηκε η εξέλιξη της τιμής.',
    retry: 'Δοκίμασε ξανά',
  },
  en: {
    since: '{price} since {date}',
    range_label: 'Time range',
    ranges: {
      '1m': '1 month',
      '3m': '3 months',
      '6m': '6 months',
      '1y': '1 year',
      all: 'All',
    },
    stats: {
      change: 'Change',
      lowest: 'Lowest',
      highest: 'Highest',
    },
    aria_label: 'Price history of {product}',
    aria_description: 'Since {from}, lowest {lowest}, highest {highest}, now {current}.',
    failed: 'The price history could not be loaded.',
    retry: 'Try again',
  },
};
