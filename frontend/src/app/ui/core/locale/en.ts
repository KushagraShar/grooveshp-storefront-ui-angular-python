/** The texts of the UI components themselves (close buttons, empty lists), in English. */
export const en = {
  alert: {
    close: 'Close',
  },
  authForm: {
    hidePassword: 'Hide password',
    showPassword: 'Show password',
    submit: 'Continue',
  },
  banner: {
    close: 'Close',
  },
  breadcrumb: {
    label: 'breadcrumb',
  },
  calendar: {
    label: 'Event date',
    monthPicker: 'Month picker',
    nextMonth: 'Next month',
    nextYear: 'Next year',
    prevMonth: 'Previous month',
    prevYear: 'Previous year',
    yearPicker: 'Year picker',
  },
  carousel: {
    dots: 'Choose slide to display',
    goto: 'Go to slide {slide}',
    next: 'Next',
    prev: 'Prev',
    roledescription: 'carousel',
    slide: 'slide',
  },
  chatMessages: {
    autoScroll: 'Scroll to bottom',
  },
  chatPrompt: {
    placeholder: 'Type your message here…',
    queue: 'Queued messages',
    sendNow: 'Send now',
    edit: 'Edit',
    remove: 'Remove',
  },
  chatPromptSubmit: {
    label: 'Send prompt',
    reload: 'Retry',
    stop: 'Stop generating',
  },
  colorMode: {
    dark: 'Dark',
    light: 'Light',
    switchToDark: 'Switch to dark mode',
    switchToLight: 'Switch to light mode',
    system: 'System',
  },
  commandPalette: {
    back: 'Back',
    close: 'Close',
    noData: 'No data',
    noMatch: 'No matching data',
    placeholder: 'Type a command or search…',
    results: 'Results',
  },
  contentToc: {
    title: 'On this page',
  },
  dashboardSidebarCollapse: {
    collapse: 'Collapse sidebar',
    expand: 'Expand sidebar',
  },
  dashboardSidebarToggle: {
    close: 'Close sidebar',
    open: 'Open sidebar',
  },
  drawer: {
    close: 'Close',
  },
  dropdownMenu: {
    noMatch: 'No matching data',
    search: 'Search…',
  },
  fileUpload: {
    removeFile: 'Remove {filename}',
  },
  inputDate: {
    day: 'day',
    dayPeriod: 'AM/PM',
    era: 'era',
    hour: 'hour',
    minute: 'minute',
    month: 'month',
    second: 'second',
    timeZoneName: 'timezone',
    year: 'year',
  },
  inputNumber: {
    decrement: 'Decrement',
    increment: 'Increment',
    roledescription: 'number field',
  },
  inputRating: {
    rate: 'Rate {value} out of {length}',
  },
  modal: {
    close: 'Close',
  },
  pagination: {
    first: 'First page',
    last: 'Last page',
    next: 'Next page',
    page: 'Page {page}',
    prev: 'Previous page',
  },
  pinInput: {
    input: 'pin input {index} of {length}',
  },
  selectMenu: {
    create: 'Create "{label}"',
    noData: 'No data',
    noMatch: 'No matching data',
    search: 'Search…',
  },
  sidebar: {
    close: 'Close',
    toggle: 'Toggle',
  },
  skeleton: {
    label: 'loading',
  },
  slideover: {
    close: 'Close',
  },
  slider: {
    max: 'Maximum',
    min: 'Minimum',
    thumb: 'Thumb',
    value: 'Value {index} of {total}',
  },
  stepper: {
    label: 'progress',
  },
  table: {
    noData: 'No data',
  },
  toast: {
    close: 'Close',
  },
  toaster: {
    label: 'Notification',
    viewport: 'Notifications ({hotkey})',
  },
};

export type UiMessages = typeof en;
