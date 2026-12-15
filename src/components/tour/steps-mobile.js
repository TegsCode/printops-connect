// The live demo, shaped for a phone.
//
// The desktop tour leans on the menu rail; a phone has a bar along the bottom
// instead, and the rest of the shop lives behind More. So the tabs that are on
// the bar are still clicked by hand, and the screens behind More are opened for
// the person while the tour explains them.
//
// target  – CSS selector for the element to spotlight (null: a centred card)
// advance – "click" / "input" when doing the thing itself should move the tour on
// route   – opened automatically (screens that sit behind More)
// grant   – the permission a step needs; steps the person cannot reach are dropped
// adminOnly / staffOnly – the two dashboards are different screens
export const MOBILE_TOUR_STEPS = [
  {
    target: null,
    title: "Let's walk through the shop",
    body: "This is the real app, not a video. I point at something, you tap it, and I explain the next screen. Nothing is saved. Tap the X to stop.",
  },

  /* ------------------------------------------------------------- dashboard */
  {
    target: '[data-tour="mnav"]',
    title: "The bar at the bottom",
    body: "The five places you use all day: Home, Jobs, Tasks, Production and Clients.",
  },
  {
    target: '[data-tour="mnav"] button',
    title: "Everything else",
    body: "Approvals, accounting, vendors, reports, the assistant and settings sit behind More.",
  },
  {
    target: '[data-tour="fab"]',
    title: "Adding something",
    body: "The round + sits just above the bar, under your thumb. It adds a job, a payment, an expense or a client from any screen.",
  },
  {
    target: '[data-tour="mnav"] a[href="/"]',
    advance: "click",
    title: "Start at home",
    body: "Tap Home.",
  },
  {
    adminOnly: true,
    target: '[data-tour="dash-head"]',
    title: "The shop today",
    body: "Late jobs, work in progress, proofs waiting on a client, money owed. One quick look each morning.",
  },
  {
    staffOnly: true,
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
    body: "Rush work first, then whatever is due soonest. Mark done sends the stage to an admin.",
  },
  {
    adminOnly: true,
    target: '[data-tour="dash-recent"]',
    title: "Recent jobs",
    body: "The newest orders booked into the shop. Tap a job to open it.",
  },
  {
    adminOnly: true,
    target: '[data-tour="dash-owed"]',
    title: "Who owes you",
    body: "The biggest balances first. Tap a name to open that client.",
  },

  /* ------------------------------------------------------------------ jobs */
  {
    target: '[data-tour="mnav"] a[href="/jobs"]',
    advance: "click",
    title: "Now the work",
    body: "Tap Jobs.",
  },
  {
    target: '[data-tour="page-head"]',
    title: "The job list",
    body: "One card per order. The pill shows where it is, the right side shows what is still owed.",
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
    title: "The list",
    body: "Tap any card to open that job. Everything about the order lives inside it.",
  },
  {
    target: '[data-tour="job-list"] a',
    advance: "click",
    title: "Open one",
    body: "Tap a job to see the record.",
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
    title: "The buttons",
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
    target: '[data-tour="mnav"] a[href="/jobs"]',
    advance: "click",
    title: "Back to the list",
    body: "Tap Jobs again.",
  },
  {
    target: 'a[href="/jobs/new"]',
    advance: "click",
    title: "Booking an order",
    body: "Tap New job. This is the form you will use most.",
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
    target: '[data-tour="mnav"] a[href="/tasks"]',
    advance: "click",
    title: "Now your own list",
    body: "Tap Tasks.",
  },
  {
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
    target: '[data-tour="mnav"] a[href="/production"]',
    advance: "click",
    title: "The whole floor",
    body: "Tap Production.",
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

  /* --------------------------------------------------------------- clients */
  {
    target: '[data-tour="mnav"] a[href="/clients"]',
    advance: "click",
    title: "The customers",
    body: "Tap Clients.",
  },
  {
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
    body: "How many jobs, how much paid, how much still owed.",
  },
  {
    target: '[data-tour="clients-grid"] a',
    advance: "click",
    title: "Open a profile",
    body: "Tap any client.",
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

  /* ------------------------------------------- the screens behind More */
  {
    route: "/accounting",
    grant: "accounting",
    target: '[data-tour="page-head"]',
    title: "Accounting",
    body: "Behind More. Every payment and expense posts a balanced entry, so these figures come straight from the ledger.",
  },
  {
    route: "/accounting",
    grant: "accounting",
    target: '[data-tour="acct-cards"]',
    title: "Four figures",
    body: "Cash and bank, money owed to you, money you owe, and net profit.",
  },
  {
    route: "/accounting",
    grant: "accounting",
    target: '[data-tour="acct-accounts"]',
    title: "Accounts",
    body: "The live balance of each cash and bank account, and this period's revenue, cost and profit.",
  },
  {
    route: "/accounting",
    grant: "accounting",
    target: '[data-tour="acct-actions"]',
    title: "The two buttons",
    body: "Record a payment or an expense from here at any time.",
  },
  {
    route: "/accounting",
    grant: "accounting",
    target: '[data-tour="acct-entries"]',
    title: "Recent entries",
    body: "Posted by the shop's own activity, never typed by hand. The ledger link shows all of them.",
  },
  {
    route: "/parties",
    grant: "vendors",
    target: '[data-tour="page-head"]',
    title: "Vendors & suppliers",
    body: "Every vendor, what you owe them and what has been paid. Outsourced stages and material costs land here by themselves.",
  },
  {
    route: "/approvals",
    grant: "approvals.review",
    target: '[data-tour="page-head"]',
    title: "Approvals",
    body: "Stages staff marked done land here. Approve with the shop PIN, or send it back with a note.",
  },
  {
    route: "/reports",
    grant: "reports",
    target: '[data-tour="page-head"]',
    title: "Reports",
    body: "Profit and loss, balance sheet, trial balance, receivables and payables, all printed from the same entries.",
  },
  {
    route: "/assistant",
    grant: "assistant",
    target: '[data-tour="page-head"]',
    title: "The assistant",
    body: "Ask in plain words: who owes the most, which stage is slowest, what did we bill last month.",
  },
  {
    route: "/settings",
    grant: "settings",
    target: '[data-tour="page-head"]',
    title: "Settings",
    body: "Products, workflows, the chart of accounts, the team and the approval PIN. Set once, rarely touched.",
  },

  /* ------------------------------------------------------------------ end */
  {
    route: "/onboarding",
    target: null,
    title: "That is the whole shop",
    body: "Replay this from the button at the bottom of this page. The chapters above explain anything you want to read twice.",
  },
];