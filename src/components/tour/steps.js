// The live demo. Each step points at something really on screen, so the tour
// works on the shop's own data rather than a picture of it.
//
// target  – CSS selector for the element to spotlight (null: a centred card)
// rail    – pin the navigation rail open, so the highlighted menu item is visible
// advance – "click" / "input" when doing the thing itself should move the tour on
// grant   – the permission a step needs; steps the person cannot reach are dropped
// adminOnly / staffOnly – the two dashboards are different screens
//
// Moving between tabs is deliberately NOT automatic: the person clicks the menu
// item themselves, so they learn where everything lives.
export const TOUR_STEPS = [
  {
    target: null,
    title: "Let's walk through the shop",
    body: "This is the real app, not a video. I point at something, you click it, and I explain the next screen. Nothing is saved. Esc stops the tour.",
  },

  /* ------------------------------------------------------------- dashboard */
  {
    rail: true,
    target: '[data-tour="nav"]',
    title: "The menu",
    body: "Everything sits here. It hides itself to give the page room: push your pointer to the left edge and it slides back out.",
  },
  {
    rail: true,
    target: '[data-tour="/"]',
    advance: "click",
    title: "Start at the dashboard",
    body: "Click Dashboard in the menu.",
  },
  {
    adminOnly: true,
    rail: false,
    target: '[data-tour="dash-head"]',
    title: "The shop today",
    body: "Late jobs, work in progress, proofs waiting on a client, money owed. One quick look each morning.",
  },
  {
    staffOnly: true,
    rail: false,
    target: '[data-tour="dash-head"]',
    title: "Your day",
    body: "Your own stages, in the order they need doing.",
  },
  {
    target: '[data-tour="dash-quick"]',
    title: "Four shortcuts",
    body: "New job, new client, take a payment, record an expense. Most days start with one of these.",
  },
  {
    adminOnly: true,
    target: '[data-tour="dash-stats"]',
    title: "Four counters",
    body: "Live jobs, jobs in production, proofs waiting for a client, and jobs past their promised date.",
  },
  {
    staffOnly: true,
    target: '[data-tour="dash-stats"]',
    title: "Your four counters",
    body: "Your tasks, the ones you are working on, the ones sent for approval, and the ones cleared.",
  },
  {
    adminOnly: true,
    target: '[data-tour="dash-month"]',
    title: "This month's money",
    body: "Received, still owed to you, owed to vendors, and cash in hand. All of it read from the ledger.",
  },
  {
    staffOnly: true,
    target: '[data-tour="staff-tasks"]',
    title: "Your list",
    body: "Rush work first, then whatever is due soonest. Mark done sends the stage to an admin; it does not close by itself.",
  },
  {
    staffOnly: true,
    target: '[data-tour="staff-waiting"]',
    title: "Waiting on an admin",
    body: "Work you have finished that has not been cleared yet.",
  },
  {
    staffOnly: true,
    target: '[data-tour="staff-done"]',
    title: "Recently completed",
    body: "What was approved, so you can see your own progress.",
  },
  {
    adminOnly: true,
    target: '[data-tour="dash-recent"]',
    title: "Recent jobs",
    body: "The newest orders booked into the shop. Click a job number to open it.",
  },
  {
    adminOnly: true,
    target: '[data-tour="dash-web"]',
    title: "Customer web",
    body: "Accounts that share a phone, email or address are drawn together, so a duplicate shows up before it costs you.",
  },
  {
    adminOnly: true,
    target: '[data-tour="dash-pipeline"]',
    title: "Production pipeline",
    body: "How many jobs are sitting at each stage right now.",
  },
  {
    adminOnly: true,
    target: '[data-tour="dash-owed"]',
    title: "Who owes you",
    body: "The biggest balances first. Click a name to open that client.",
  },

  /* ------------------------------------------------------------------ jobs */
  {
    rail: true,
    target: '[data-tour="/jobs"]',
    advance: "click",
    title: "Now the work",
    body: "Click Jobs in the menu.",
  },
  {
    rail: false,
    target: '[data-tour="page-head"]',
    title: "The job list",
    body: "One row per order. The stage shows where it is; the balance shows what is still owed.",
  },
  {
    target: '[data-tour="jobs-views"]',
    title: "The views",
    body: "All, Active, Awaiting approval, Ready, Overdue, With balance, Delivered. Overdue is the one to check every morning.",
  },
  {
    target: '[data-tour="jobs-search"]',
    title: "Search",
    body: "Type a job number, a client name or a product.",
  },
  {
    target: '[data-tour="job-list"]',
    title: "The table",
    body: "Click any row to open that job. Everything about the order lives inside it.",
  },
  {
    target: '[data-tour="job-list"] tbody a',
    advance: "click",
    title: "Open one",
    body: "Click a job number to see the record.",
  },

  /* ------------------------------------------------------------ job detail */
  {
    target: '[data-tour="job-head"]',
    title: "One job",
    body: "Its number, the product, the customer, how many, and the date you promised.",
  },
  {
    target: '[data-tour="job-money"]',
    title: "Four numbers",
    body: "What it is worth, what has been paid, what is left, and the profit after costs.",
  },
  {
    target: '[data-tour="job-actions"]',
    title: "Three buttons",
    body: "Take a payment, add a cost to this job, or jump to the client's profile.",
  },
  {
    target: '[data-tour="job-stages"]',
    title: "Production",
    body: "Every stage and who has it. Finishing one starts the next. Redo reopens a stage when work must be done again. Staff send a stage for approval; an admin clears it with the PIN.",
  },
  {
    target: '[data-tour="job-payments"]',
    title: "Payments here",
    body: "Every payment that cleared this order, newest first. The balance above is never a guess.",
  },

  /* --------------------------------------------------------------- new job */
  {
    rail: true,
    target: '[data-tour="/jobs"]',
    advance: "click",
    title: "Back to the list",
    body: "Click Jobs again.",
  },
  {
    rail: false,
    target: 'a[href="/jobs/new"]',
    advance: "click",
    title: "Booking an order",
    body: "Click New job. This is the form you will use most.",
  },
  {
    target: '[data-tour="job-steps"]',
    title: "Three short steps",
    body: "The customer, then the product, then the schedule. Back and Continue move between them, and nothing is saved until the very end.",
  },
  {
    target: '[data-tour="client-name"]',
    advance: "input",
    title: "Type the customer",
    body: "Start typing a name. Existing accounts appear with what they owe, so you pick the right one instead of making a second.",
  },
  {
    target: '[data-tour="job-summary"]',
    title: "This panel adds it up",
    body: "Quantity times price. The stages below come from the product you choose.",
  },

  /* ----------------------------------------------------------------- tasks */
  {
    rail: true,
    target: '[data-tour="/tasks"]',
    advance: "click",
    title: "Now your own list",
    body: "Click My tasks in the menu.",
  },
  {
    rail: false,
    target: '[data-tour="page-head"]',
    title: "My tasks",
    body: "Only the stages the shop has put on your plate.",
  },
  {
    target: '[data-tour="tasks-open"]',
    title: "To do",
    body: "Rush work first, then whatever is due soonest. Mark done sends the stage to an admin; it does not close by itself.",
  },
  {
    target: '[data-tour="tasks-awaiting"]',
    title: "Waiting on an admin",
    body: "Work you have marked done and an admin has not cleared yet.",
  },
  {
    target: '[data-tour="tasks-done"]',
    title: "Completed",
    body: "Stages that were approved, newest first.",
  },

  /* ------------------------------------------------------------ production */
  {
    rail: true,
    target: '[data-tour="/production"]',
    advance: "click",
    title: "The whole floor",
    body: "Click Production.",
  },
  {
    rail: false,
    target: '[data-tour="page-head"]',
    title: "Production",
    body: "Every job being made, in one list, whatever the stage.",
  },
  {
    target: '[data-tour="production-board"]',
    title: "Each card is a job",
    body: "The bar shows progress. The chips show done, current and still to come. The button moves the next stage on.",
  },
  {
    target: '[data-tour="prod-vendors"]',
    title: "Out with vendors",
    body: "Stages sent outside the shop, and who has them.",
  },
  {
    target: '[data-tour="prod-approvals"]',
    title: "Waiting on approval",
    body: "Work held until a client or an admin signs it off.",
  },

  /* ------------------------------------------------------------- approvals */
  {
    rail: true,
    grant: "approvals.review",
    target: '[data-tour="/approvals"]',
    advance: "click",
    title: "Clearing finished work",
    body: "Click Approvals.",
  },
  {
    rail: false,
    grant: "approvals.review",
    target: '[data-tour="page-head"]',
    title: "Approvals",
    body: "Stages staff marked done land here. Approve with the shop PIN, or send it back with a note.",
  },

  /* --------------------------------------------------------------- clients */
  {
    rail: true,
    target: '[data-tour="/clients"]',
    advance: "click",
    title: "The customers",
    body: "Click Clients.",
  },
  {
    rail: false,
    target: '[data-tour="page-head"]',
    title: "Clients",
    body: "One profile per customer, not one per job.",
  },
  {
    target: '[data-tour="clients-search"]',
    title: "Find one",
    body: "Search by name, phone or email.",
  },
  {
    target: '[data-tour="clients-grid"]',
    title: "Each card",
    body: "How many jobs, how much paid, how much still owed. Business or individual is marked at the top.",
  },
  {
    target: '[data-tour="clients-grid"] a',
    advance: "click",
    title: "Open a profile",
    body: "Click any client.",
  },
  {
    target: '[data-tour="client-head"]',
    title: "The profile",
    body: "Name, phone, address, and tags that tell you what kind of customer this is.",
  },
  {
    target: '[data-tour="client-metrics"]',
    title: "Four numbers",
    body: "Jobs, billed, received, still owed. Payments and invoices keep these right; nobody types them in.",
  },
  {
    target: '[data-tour="client-jobs"]',
    title: "Job history",
    body: "Everything they have ever ordered, with its stage and value.",
  },
  {
    target: '[data-tour="client-related"]',
    title: "Looks related to",
    body: "Possible duplicates with a match score, so you link them instead of billing twice.",
  },
  {
    target: '[data-tour="client-payments"]',
    title: "Payments",
    body: "What they have paid, newest first.",
  },

  /* ---------------------------------------------------------- customer web */
  {
    rail: true,
    target: '[data-tour="/clients/web"]',
    advance: "click",
    title: "The customer web",
    body: "Click Customer web.",
  },
  {
    rail: false,
    target: '[data-tour="page-head"]',
    title: "Customer web",
    body: "Accounts that share a phone, email or address are drawn as one picture, so the same customer never hides twice.",
  },

  /* -------------------------------------------------------------- vendors */
  {
    rail: true,
    grant: "vendors",
    target: '[data-tour="/parties"]',
    advance: "click",
    title: "Who you owe",
    body: "Click Vendors & suppliers.",
  },
  {
    rail: false,
    grant: "vendors",
    target: '[data-tour="page-head"]',
    title: "Vendors & suppliers",
    body: "Every vendor, what you owe them and what has been paid. Outsourced stages and material costs land here by themselves.",
  },

  /* ----------------------------------------------------------- accounting */
  {
    rail: true,
    grant: "accounting",
    target: '[data-tour="/accounting"]',
    advance: "click",
    title: "The money page",
    body: "Click Accounting.",
  },
  {
    rail: false,
    grant: "accounting",
    target: '[data-tour="page-head"]',
    title: "Accounting",
    body: "Every payment and expense posts a balanced entry, so these figures come straight from the ledger.",
  },
  {
    grant: "accounting",
    target: '[data-tour="acct-cards"]',
    title: "Four figures",
    body: "Cash and bank, money owed to you, money you owe, and net profit.",
  },
  {
    grant: "accounting",
    target: '[data-tour="acct-accounts"]',
    title: "Accounts",
    body: "The live balance of each cash and bank account, and this period's revenue, cost and profit.",
  },
  {
    grant: "accounting",
    target: '[data-tour="acct-entries"]',
    title: "Recent entries",
    body: "Posted by the shop's own activity, never typed by hand. The ledger link shows all of them.",
  },
  {
    grant: "accounting",
    target: '[data-tour="acct-actions"]',
    title: "The two buttons",
    body: "Record a payment or an expense from here at any time.",
  },
  {
    grant: "accounting",
    target: 'a[href="/accounting/ledger"]',
    advance: "click",
    title: "The book itself",
    body: "Click Ledger, at the top of the entries list.",
  },
  {
    grant: "accounting",
    target: '[data-tour="page-head"]',
    title: "The ledger",
    body: "Both sides of every entry, with the thing that caused it. Nothing reaches a report without passing through here.",
  },

  /* -------------------------------------------------------------- reports */
  {
    rail: true,
    grant: "reports",
    target: '[data-tour="/reports"]',
    advance: "click",
    title: "The reports",
    body: "Click Reports.",
  },
  {
    rail: false,
    grant: "reports",
    target: '[data-tour="page-head"]',
    title: "Reports",
    body: "Profit and loss, balance sheet, trial balance, receivables and payables, all printed from the same entries.",
  },

  /* ------------------------------------------------------------ assistant */
  {
    rail: true,
    grant: "assistant",
    target: '[data-tour="/assistant"]',
    advance: "click",
    title: "Asking questions",
    body: "Click Assistant.",
  },
  {
    rail: false,
    grant: "assistant",
    target: '[data-tour="page-head"]',
    title: "The assistant",
    body: "Ask in plain words: who owes the most, which stage is slowest, what did we bill last month.",
  },
  {
    grant: "assistant",
    target: '[data-tour="assistant-composer"]',
    title: "Ask here",
    body: "It reads only what you are allowed to see, and never changes a record.",
  },

  /* ------------------------------------------------------------- settings */
  {
    rail: true,
    grant: "settings",
    target: '[data-tour="/settings"]',
    advance: "click",
    title: "Setting the shop up",
    body: "Click Settings.",
  },
  {
    rail: false,
    grant: "settings",
    target: '[data-tour="page-head"]',
    title: "Settings",
    body: "Products, workflows, the chart of accounts, the team and the approval PIN. Set once, rarely touched.",
  },

  /* ------------------------------------------------------------------ end */
  {
    rail: true,
    target: '[data-tour="/onboarding"]',
    advance: "click",
    title: "One last thing",
    body: "Click Onboarding.",
  },
  {
    rail: false,
    target: null,
    title: "That is the whole shop",
    body: "Replay this from the button at the bottom of this page. The chapters above explain anything you want to read twice.",
  },
];