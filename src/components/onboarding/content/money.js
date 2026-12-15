// Chapters 10-16: clients, payments, expenses, vendors, reports, the assistant, settings.
export const money = [
  {
    id: "clients",
    num: 10,
    title: "Clients, mentions and the customer web",
    lead: "Nobody types a client's full name twice. The shop learns the names it is given, matches them, and keeps the odd spellings attached to the right profile.",
    screen: {
      path: "clients",
      role: "Everyone",
      body: [
        { type: "heading", title: "Clients", sub: "Profiles built from the names the shop already types" },
        { type: "form", title: "Find a client", fields: [{ label: "Name typed on the job", value: "Zenith prs", wide: true, mark: { n: 1 } }] },
        {
          type: "list",
          title: "Matches",
          items: [
            { title: "Zenith Press", meta: "12 jobs · ₦240,000 outstanding · alias “zenith prs”", pill: "Use profile", tone: "primary", mark: { n: 2 } },
            { title: "“Zenith prs”", meta: "Typed 2 times on old jobs, never linked", pill: "Promote", tone: "warning", mark: { n: 3 } },
          ],
        },
        {
          type: "tiles",
          title: "What a profile holds",
          items: [
            { label: "Jobs", meta: "Every job, open or closed" },
            { label: "Money", meta: "Billed, paid, outstanding" },
            { label: "Aliases", meta: "Every way the name was typed" },
            { label: "Notes", meta: "How they like their work" },
          ],
        },
        { type: "note", text: "Customer web links profiles that share a phone, an address or a name.", mark: { n: 4 } },
      ],
    },
    notes: [
      { n: 1, text: "Type what the client calls themselves, even half of it. Matching ignores case, spacing and small spelling slips." },
      { n: 2, text: "Picking a profile links this job to it and remembers the spelling as an alias, so it matches instantly next time." },
      { n: 3, text: "A name that matches nothing is kept as a mention. Promote it into a new profile, or link it to an existing one — nothing is lost." },
      { n: 4, text: "The customer web is the map of which accounts are really the same business, drawn from shared phone numbers, addresses and names." },
    ],
    admin: [
      "Clients → Mentions shows every name still waiting to be linked. Clear that list now and then; it is the shop's memory tidying itself.",
      "A profile carries the client's totals: jobs, billed, paid, outstanding. They come from jobs and payments, never typed by hand.",
      "Editing an existing profile needs Edit client profiles; adding a new one does not.",
      "Opening New job from a profile pre-fills the customer and keeps the link.",
    ],
    staff: [
      "Adding a client is always allowed; changing one afterwards needs the edit grant.",
      "When a name is unfamiliar, type it as the client said it — the match will be found later rather than guessed now.",
      "Use the customer web when a client insists they have ordered before: it shows which profile they are probably under.",
    ],
    gate: "Clients is open to everyone; Mentions is the admin's tidy-up queue.",
  },

  {
    id: "payments",
    num: 11,
    requires: "accounting",
    title: "Recording a payment",
    lead: "One dialog, two steps. The money is applied to jobs in a fixed order, so a client who owes on three jobs never has a payment sitting unattached.",
    screen: {
      path: "accounting / payments",
      role: "Granted staff",
      body: [
        { type: "heading", title: "Payments", sub: "Money in, applied to the right jobs" },
        { type: "stepper", steps: [{ label: "Who paid", state: "done" }, { label: "Amount & method", state: "active" }] },
        {
          type: "form",
          title: "New payment",
          fields: [
            { label: "Client", value: "Zenith Press", mark: { n: 1 } },
            { label: "Job (optional)", value: "JB-1042" },
            { label: "Amount", value: "₦120,000", mark: { n: 2 } },
            { label: "Method", value: "Bank transfer" },
            { label: "Into account", value: "1020 · GTBank", mark: { n: 3 } },
            { label: "Reference", value: "TRF/8841" },
          ],
          actions: [{ label: "Back" }, { label: "Record payment", tone: "primary" }],
        },
        { type: "note", text: "The named job clears first. What is left spreads to the client's other open jobs, biggest balance first.", mark: { n: 4 } },
        {
          type: "table",
          title: "How ₦120,000 lands",
          head: ["Job", "Before", "Applied", "After"],
          rows: [
            ["JB-1042", "₦60,000", "₦60,000", "Settled"],
            ["JB-1041", "₦120,000", "₦60,000", "₦60,000"],
            ["JB-1039", "₦240,000", "—", "₦240,000"],
          ],
        },
      ],
    },
    notes: [
      { n: 1, text: "Choose the client first; their open jobs appear so you can name the one the payment was for." },
      { n: 2, text: "The amount received, which may be more than the named job still owes." },
      { n: 3, text: "The account decides which cash or bank balance grows. The ledger posts the other side to receivables." },
      { n: 4, text: "Any remainder is spread automatically from the biggest balance down, so the client's total owing is always right." },
    ],
    admin: [
      "Record what actually arrived, not what was expected — the balance follows the money.",
      "Attach the transfer evidence if you have it; the file is stored privately.",
      "A payment posts one journal entry: cash in, receivables down. It is why the dashboard's figures move immediately.",
      "If a payment was recorded against the wrong client, correct it rather than adding a second payment.",
    ],
    staff: [
      "You see this tab only if Accounting was granted.",
      "The two steps exist to stop a half-entered payment: who paid, then how much and how.",
      "You can leave the job blank and the money still lands on that client's open jobs, largest first.",
      "Check the account before saving — cash and bank are separate balances.",
    ],
    gate: "Needs the Accounting area.",
    demo: {
      title: "A ₦120,000 transfer across three open jobs",
      frames: [
        {
          caption: "Step 1 — choose the client. Their open jobs appear, so you can name the one the payment was really for.",
          screen: {
            path: "accounting / payments",
            role: "Granted staff",
            body: [
              { type: "stepper", steps: [{ label: "Who paid", state: "active" }, { label: "Amount & method", state: "todo" }] },
              { type: "form", title: "Client", fields: [{ label: "Client", value: "Zenith Press", wide: true }] },
              {
                type: "list",
                title: "Open jobs for this client",
                items: [
                  { title: "JB-1042 · Brochures", meta: "₦60,000 still owed", pill: "Select", tone: "primary" },
                  { title: "JB-1041 · Banners", meta: "₦120,000 still owed", pill: "Select", tone: "muted" },
                  { title: "JB-1039 · Exercise books", meta: "₦240,000 still owed", pill: "Select", tone: "muted" },
                ],
              },
            ],
          },
        },
        {
          caption: "Step 2 — the amount, the method and the account it landed in. The reference is what the bank statement will say.",
          screen: {
            path: "accounting / payments",
            role: "Granted staff",
            body: [
              { type: "stepper", steps: [{ label: "Who paid", state: "done" }, { label: "Amount & method", state: "active" }] },
              { type: "form", title: "Payment", fields: [{ label: "Amount", value: "₦120,000" }, { label: "Method", value: "Bank transfer" }, { label: "Into account", value: "1020 · GTBank" }, { label: "Reference", value: "TRF/8841" }], actions: [{ label: "Record payment", tone: "primary" }] },
            ],
          },
        },
        {
          caption: "Saved. JB-1042 is settled, the leftover ₦60,000 moves to JB-1041, and JB-1039 keeps its balance. Nothing floats.",
          screen: {
            path: "accounting / payments",
            role: "Granted staff",
            body: [
              { type: "heading", title: "Payment PM-1088 recorded", sub: "₦120,000 from Zenith Press" },
              { type: "table", title: "Applied to", head: ["Job", "Before", "Applied", "After"], rows: [["JB-1042", "₦60,000", "₦60,000", { pill: "Settled", tone: "success" }], ["JB-1041", "₦120,000", "₦60,000", "₦60,000"], ["JB-1039", "₦240,000", "—", "₦240,000"]] },
              { type: "note", text: "The ledger posted cash in and receivables down in the same moment." },
            ],
          },
        },
      ],
    },
  },

  {
    id: "expenses",
    num: 12,
    requires: "accounting",
    title: "Expenses and the ledger",
    lead: "Every cost is recorded once, in the place it belongs: an expense account, a cash or bank account, and — when it is for a job — that job's direct costs.",
    screen: {
      path: "accounting / expenses",
      role: "Granted staff",
      body: [
        { type: "heading", title: "Record expense", sub: "Two steps: what it was, then how it was paid" },
        {
          type: "form",
          title: "The cost",
          fields: [
            { label: "Category", value: "Materials", mark: { n: 1 } },
            { label: "Amount", value: "₦40,000" },
            { label: "Paid now", value: "Yes", mark: { n: 2 } },
            { label: "Vendor", value: "Amaka Prints" },
            { label: "Job (optional)", value: "JB-1042 · Printing", mark: { n: 3 } },
            { label: "Receipt", value: "receipt.pdf" },
          ],
          actions: [{ label: "Save expense", tone: "primary" }],
        },
        {
          type: "table",
          title: "The entry it writes",
          mark: { n: 4 },
          head: ["Account", "Debit", "Credit"],
          rows: [
            ["5010 · Materials", "₦40,000", "—"],
            ["1010 · Cash", "—", "₦40,000"],
          ],
        },
        { type: "note", text: "Paid later? The credit goes to 2100 Payables instead, and the vendor's balance grows." },
      ],
    },
    notes: [
      { n: 1, text: "The category chooses the expense account. Materials, outsourced, transport, rent, utilities and the rest each have one." },
      { n: 2, text: "Paid now takes it out of cash or bank; on credit leaves it owed to the vendor until it is settled." },
      { n: 3, text: "Pinning the cost to a job — and optionally a stage — adds it to that job's direct costs, so profit per job is real." },
      { n: 4, text: "You never write the journal yourself: the app posts a balanced entry, and the Ledger shows it." },
    ],
    admin: [
      "Record materials and outsourced work against the job as you go; doing it at the end of the month loses the detail.",
      "Manual journals exist for corrections only, and need Post manual journal entries.",
      "The chart of accounts is in Settings: add an account there before using it.",
      "Every report is read from these posted entries, so a wrong expense is wrong everywhere until it is corrected.",
    ],
    staff: [
      "Buying paper for a specific job? Pin it to that job and the stage — it is the difference between a good month and a guess.",
      "Attach the receipt if you have a photo; the file is stored privately.",
      "If you are not sure which category, ask: the category is what the profit report groups by.",
    ],
    gate: "Needs the Accounting area; posting manual journals needs its own grant.",
  },

  {
    id: "vendors",
    num: 13,
    requires: "vendors",
    title: "Vendors and suppliers",
    lead: "The other half of the money: who the shop owes, for what, and how much is still open.",
    screen: {
      path: "parties",
      role: "Granted staff",
      body: [
        { type: "heading", title: "Vendors & suppliers", sub: "Everyone the shop buys from" },
        {
          type: "table",
          title: "Balances",
          mark: { n: 1 },
          head: ["Vendor", "For", "Billed", "Outstanding"],
          rows: [
            ["Amaka Prints", "Plate making, finishing", "₦310,000", { pill: "₦120,000", tone: "warning" }],
            ["Lagos Paper Co.", "Paper stock", "₦880,000", { pill: "Settled", tone: "success" }],
            ["Bright Lamination", "Outsourced lamination", "₦95,000", { pill: "₦45,000", tone: "warning" }],
          ],
        },
        { type: "tiles", title: "On a vendor", items: [{ label: "Services", meta: "What they do for us" }, { label: "Materials", meta: "What they supply" }, { label: "Contact", meta: "Phone and email" }, { label: "Notes", meta: "Rates, lead times" }], mark: { n: 2 } },
        { type: "note", text: "Recording an expense against a vendor is what moves their balance — there is no separate bill to enter.", mark: { n: 3 } },
      ],
    },
    notes: [
      { n: 1, text: "Outstanding is what the shop still owes: billed minus paid, kept up to date by the expenses recorded against that vendor." },
      { n: 2, text: "A vendor can be a supplier, a service provider, or both — services and materials are listed on the profile." },
      { n: 3, text: "An outsourced production stage can also name the vendor, which is how the job and the vendor's balance stay connected." },
    ],
    admin: [
      "Keep this list short and real. Every vendor here should be one the shop actually buys from.",
      "Settle a vendor by recording the expense as paid, or by paying down what is owed.",
      "Vendors feed the payables figure on the dashboard — nothing else does.",
    ],
    staff: [
      "You see this tab only if Vendors & suppliers was granted.",
      "Use it to check a rate or a phone number before you call.",
      "Costs are recorded from Accounting, not from here.",
    ],
    gate: "Needs the Vendors & suppliers area.",
  },

  {
    id: "reports",
    num: 14,
    requires: "reports",
    title: "Reports",
    lead: "Profit, sales and money — read from the posted entries rather than typed into a spreadsheet. If the ledger is right, the reports are right.",
    screen: {
      path: "reports",
      role: "Granted staff",
      body: [
        { type: "heading", title: "Reports", sub: "January – December 2026" },
        { type: "stats", mark: { n: 1 }, items: [{ label: "Revenue", value: "₦18.4m" }, { label: "Direct costs", value: "₦6.1m" }, { label: "Gross profit", value: "₦12.3m" }, { label: "Expenses", value: "₦7.0m" }] },
        { type: "bars", title: "Sales by month", items: [{ label: "Sep", value: 38 }, { label: "Oct", value: 54 }, { label: "Nov", value: 47 }, { label: "Dec", value: 66 }] },
        { type: "table", title: "Profit and loss", mark: { n: 2 }, head: ["Line", "This period"], rows: [["Revenue", "₦18,400,000"], ["Direct costs", "(₦6,100,000)"], ["Gross profit", "₦12,300,000"], ["Operating expenses", "(₦7,000,000)"], ["Net profit", { pill: "₦5,300,000", tone: "success" }]] },
        { type: "note", text: "Nothing here is entered by hand: it is a view over the journal.", mark: { n: 3 } },
      ],
    },
    notes: [
      { n: 1, text: "Revenue comes from invoices raised on jobs, not from cash received — a job on credit still counts." },
      { n: 2, text: "Direct costs are the job-pinned expenses, which is why pinning costs matters." },
      { n: 3, text: "A report that looks wrong is almost always an expense in the wrong category or a missing payment." },
    ],
    admin: [
      "Read the profit report monthly, not weekly: one late payment distorts a short window.",
      "Compare the period against the previous one before drawing conclusions.",
      "Reports need the Reports area; give it to whoever plans the shop's money.",
    ],
    staff: [
      "You see Reports only if granted. It is a reading tool — there is nothing to edit here.",
      "If a number looks off, note the period and tell an admin; the fix is in the ledger, not the report.",
    ],
    gate: "Needs the Reports area.",
  },

  {
    id: "assistant",
    num: 15,
    requires: "assistant",
    title: "The assistant",
    lead: "A question box over the shop's own records. Ask in plain English; it reads jobs, clients, payments and expenses and answers with what it finds.",
    screen: {
      path: "assistant",
      role: "Granted staff",
      body: [
        { type: "heading", title: "Assistant", sub: "Ask about the floor, the clients or the money" },
        {
          type: "chat",
          messages: [
            { role: "user", text: "Which jobs are overdue this week, and who is holding them?" },
            { role: "assistant", text: "Two jobs are past their due date: JB-1039 Greenfield School (Finishing, Ngozi Eze, 2 days late) and JB-1044 Lagos Textiles (Plate making, unassigned, 1 day late)." },
            { role: "user", text: "What has Zenith Press paid us this year?" },
            { role: "assistant", text: "₦1.24m across 9 payments, most recently ₦120,000 on 6 December. Their open balance is ₦240,000 on JB-1042." },
          ],
          mark: { n: 1 },
        },
        {
          type: "tiles",
          title: "Good questions",
          mark: { n: 2 },
          items: [
            { label: "What did we collect last month?", meta: "Money in, by period" },
            { label: "Who owes us and how much?", meta: "Client balances" },
            { label: "Which jobs are stuck?", meta: "Same stage too long" },
            { label: "What is owed to Amaka Prints?", meta: "Vendor balance" },
          ],
        },
        { type: "note", text: "It answers from records, not from the internet, and it does not change anything.", mark: { n: 3 } },
      ],
    },
    notes: [
      { n: 1, text: "Ask like you would ask a colleague: “what did we collect last month”, “what is owed to Amaka Prints”, “who is overloaded”." },
      { n: 2, text: "It reads the same records you can see. It is a way to ask, not a second opinion about the business." },
      { n: 3, text: "Nothing it does writes to the database — it cannot record a payment or move a stage." },
    ],
    admin: [
      "Give Assistant to people who need answers, not to everyone by default; it is a read of the shop's money and clients.",
      "Useful asks: month-on-month collections, jobs stuck at one stage, clients who owe and have stopped ordering.",
      "It is only as good as the records: unassigned stages and unpinned costs make its answers vaguer.",
    ],
    staff: [
      "You see Assistant only if granted.",
      "Use it before asking an admin a factual question: “how many banners are in finishing?”",
      "It will not invent a number. If a record is missing, it says so.",
    ],
    gate: "Needs the Assistant area.",
  },

  {
    id: "settings",
    num: 16,
    requires: "settings",
    title: "Settings: the shop describing itself",
    lead: "Products, stage lists, accounts and the team. This is where the app is taught how your shop actually works, and where access is handed out.",
    screen: {
      path: "settings",
      role: "Granted staff",
      body: [
        { type: "heading", title: "Settings", sub: "The shop's own catalogue, stages, accounts and team" },
        {
          type: "tiles",
          mark: { n: 1 },
          items: [
            { label: "Products", meta: "Name, category, default price, spec fields" },
            { label: "Production workflows", meta: "The stages a product runs through" },
            { label: "Chart of accounts", meta: "The ledger's accounts" },
            { label: "Team", meta: "People, roles and permissions" },
          ],
        },
        { type: "list", title: "Products", items: [{ title: "A5 Brochures", meta: "Print · 4 spec fields", pill: "₦360", tone: "muted" }, { title: "Roll-up Banner", meta: "Large format · 2 spec fields", pill: "₦28,000", tone: "muted" }], mark: { n: 2 } },
        { type: "list", title: "Workflows", items: [{ title: "Brochures", meta: "Design → Plate making → Printing → Finishing → QC → Ready" }, { title: "Large format", meta: "Design → Print → Trim → Ready" }], mark: { n: 3 } },
        { type: "note", text: "Team: invite, choose a role, then tick the areas and actions each person needs.", mark: { n: 4 } },
      ],
    },
    notes: [
      { n: 1, text: "Four cards, each behind its own grant: catalogue, catalogue, accounts, team." },
      { n: 2, text: "A product carries its price and its spec fields, so booking a job asks only the questions that matter for that product." },
      { n: 3, text: "A workflow is an ordered list of stages. Editing it changes future jobs, never the jobs already on the floor." },
      { n: 4, text: "The team card is where permissions are assigned, and where the approval PIN is set or changed." },
    ],
    admin: [
      "Set the catalogue up first: without products and workflows, every job falls back to a generic stage list.",
      "Add ledger accounts before recording costs in a new category, or the expense will refuse to post.",
      "Invite people as Staff, then add areas one at a time as they prove they need them.",
      "Set the approval PIN on day one — until it exists, finished work cannot be cleared.",
    ],
    staff: [
      "You see Settings only if granted, and then only the cards you were granted.",
      "Ask before changing a product price or a stage list: every new job uses it from then on.",
      "You cannot change your own permissions from here.",
    ],
    gate: "Needs the Settings area; each card inside needs its own action grant.",
  },
];