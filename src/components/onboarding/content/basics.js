// Chapters 1-3: the shell, permissions, and the dashboard.
export const basics = [
  {
    id: "start",
    num: 1,
    title: "Start here: the shape of the app",
    lead: "PressLedger is one shop file: the work you have taken in, the floor where it is made, and the money it earns. Every tab is a part of that same story.",
    screen: {
      path: "pressledger / dashboard",
      role: "Everyone",
      navMark: { n: 1 },
      nav: [
        { label: "Dashboard", active: true },
        { label: "Jobs", mark: { n: 2 } },
        { label: "My tasks" },
        { label: "Production" },
        { label: "Clients" },
        { label: "Accounting" },
        { label: "Settings", mark: { n: 4 } },
      ],
      body: [
        { type: "heading", title: "The shop floor, at a glance", sub: "Wednesday, 10 December" },
        {
          type: "stats",
          mark: { n: 3 },
          items: [
            { label: "Active jobs", value: "12" },
            { label: "In production", value: "5" },
            { label: "Awaiting approval", value: "2" },
            { label: "Overdue", value: "1" },
          ],
        },
        {
          type: "panel",
          title: "This month",
          stats: [
            { label: "Received", value: "₦4.2m" },
            { label: "Receivables", value: "₦1.8m" },
            { label: "Owed to vendors", value: "₦620k" },
            { label: "Cash & bank", value: "₦3.1m" },
          ],
        },
        {
          type: "list",
          title: "Recent jobs",
          items: [
            { title: "JB-1042 · Zenith Press", meta: "Brochures · Printing", pill: "In production", tone: "accent" },
            { title: "JB-1041 · Amaka Stores", meta: "Banners · Finishing", pill: "Ready", tone: "success" },
          ],
        },
      ],
    },
    notes: [
      { n: 1, text: "The navigation rail is tucked away by default. Move the pointer to the left edge, or click the arrow at mid-left, and it slides out. The button at its top tucks it away again." },
      { n: 2, text: "Every tab here is a job you do. Jobs, Production and Clients are open to the whole team; the rest appear only when someone gives you access." },
      { n: 3, text: "These four numbers are the whole floor in one line: what is open, what is being made, what needs a decision, and what is late." },
      { n: 4, text: "Settings is where the shop describes itself: products, stage lists, accounts and the team. Only granted people see it." },
    ],
    admin: [
      "Set the shop up in Settings before the team starts: products, workflows, the chart of accounts, then invite people.",
      "You see every tab, plus the money panels and the team's permissions.",
      "The light/dark switch sits at the top right; the app remembers your choice.",
    ],
    staff: [
      "You land on a dashboard built around your own assigned work, not the shop's totals.",
      "You can book jobs, add clients, and move your stages without asking anyone.",
      "Anything missing from your rail is simply not granted yet. Ask an admin rather than trying to work around it.",
    ],
    gate: "Everyone who has been invited to the shop can open this page.",
  },

  {
    id: "permissions",
    num: 2,
    title: "Roles and permissions",
    lead: "Two roles and a set of grants. Admins can do everything; staff are given exactly the tabs and buttons they need. Nothing is shared by accident, and nothing needs a second app.",
    screen: {
      path: "settings / team",
      role: "Admin",
      body: [
        { type: "heading", title: "Team", sub: "Anyone who joins is staff: they see the shop's work, but only what you grant." },
        {
          type: "list",
          title: "People",
          items: [
            { title: "Ada Obi · ada@shop.ng", meta: "2 extra permissions", pill: "Founding admin", tone: "primary", mark: { n: 1 } },
            { title: "Tunde Bello · tunde@shop.ng", meta: "No extra permissions", pill: "Staff" },
            { title: "Ngozi Eze · ngozi@shop.ng", meta: "Accounting · Reports", pill: "Staff" },
          ],
        },
        {
          type: "tiles",
          title: "Areas",
          columns: 3,
          mark: { n: 2 },
          items: [
            { label: "Accounting", meta: "Payments, expenses, ledger" },
            { label: "Vendors", meta: "Who we owe" },
            { label: "Reports", meta: "Profit and sales" },
            { label: "Assistant", meta: "Ask the records" },
            { label: "Settings", meta: "Catalogue, accounts, team" },
          ],
        },
        {
          type: "form",
          title: "Advanced actions",
          mark: { n: 3 },
          fields: [
            { label: "Move any production stage", value: "On" },
            { label: "Approve or reject work", value: "Off" },
            { label: "Edit client profiles", value: "On" },
            { label: "Manage the team", value: "Off" },
          ],
        },
        { type: "note", text: "Approval PIN: set once, typed by an admin to clear finished work.", mark: { n: 4 } },
      ],
    },
    notes: [
      { n: 1, text: "The role decides the ceiling. Founding admin can promote and demote; Admin sees and does everything; Staff start with the work tabs only." },
      { n: 2, text: "Areas are whole tabs. Grant Accounting and the person gets Payments, Expenses and the Ledger as one block." },
      { n: 3, text: "Advanced actions are single buttons inside a tab — clearing approvals, editing a client, posting a journal, moving someone else's stage." },
      { n: 4, text: "The approval PIN is the shop's signature. Finished work is only cleared when an admin types it." },
    ],
    admin: [
      "Settings → Team → Invite staff, type the email, choose Staff or Admin, then Manage that person to tick their grants.",
      "A new staff member can already book jobs, add clients and move their own stages. Add money, reports or settings only when the job needs it.",
      "Only a founding admin can make someone else an admin. A promoted admin cannot create more admins.",
      "Every grant is read when the app loads, so a change lands the next time the person opens or refreshes the app.",
    ],
    staff: [
      "Your default set is Jobs, My tasks, Production and Clients. That is enough to do the work end to end.",
      "Accounting, Vendors, Reports, Assistant and Settings stay hidden until granted — they are not read-only versions, they are simply not there.",
      "Inside a tab you can only press what you were granted: for example you can edit a job's stage if it is assigned to you, not someone else's.",
      "You cannot change your own permissions. Ask an admin; the team list shows what you already have.",
    ],
    gate: "The Team card is only visible to someone with Manage the team.",
  },

  {
    id: "dashboard",
    num: 3,
    title: "Dashboard",
    lead: "The first screen answers one question: what needs me right now? An admin sees the shop's money and decisions; a staff member sees their own bench.",
    screen: {
      path: "dashboard",
      role: "Admin",
      body: [
        { type: "heading", title: "The shop floor, at a glance", sub: "Jobs, production and money in one place" },
        {
          type: "stats",
          items: [
            { label: "Active jobs", value: "12" },
            { label: "In production", value: "5" },
            { label: "Awaiting approval", value: "2" },
            { label: "Overdue", value: "1" },
          ],
        },
        {
          type: "list",
          title: "Needs your review",
          mark: { n: 1 },
          items: [
            { title: "JB-1042 · Zenith Press", meta: "Printing finished · 20 min ago", pill: "Approve", tone: "warning" },
            { title: "JB-1039 · Greenfield School", meta: "Finishing finished · 1 hr ago", pill: "Approve", tone: "warning" },
          ],
        },
        {
          type: "panel",
          title: "This month",
          mark: { n: 2 },
          stats: [
            { label: "Received", value: "₦4.2m" },
            { label: "Receivables", value: "₦1.8m" },
            { label: "Owed to vendors", value: "₦620k" },
            { label: "Cash & bank", value: "₦3.1m" },
          ],
        },
        {
          type: "table",
          title: "Recent jobs",
          head: ["Job", "Client", "Stage", "Balance"],
          rows: [
            ["JB-1042", "Zenith Press", { pill: "Printing", tone: "accent" }, "₦180,000"],
            ["JB-1041", "Amaka Stores", { pill: "Ready", tone: "success" }, "Settled"],
          ],
        },
      ],
    },
    staffScreen: {
      path: "dashboard",
      role: "Staff",
      body: [
        { type: "heading", title: "Your work today", sub: "2 stages assigned · 1 waiting on you" },
        { type: "stats", items: [{ label: "Assigned", value: "2" }, { label: "In progress", value: "1" }, { label: "Awaiting approval", value: "1" }, { label: "Done today", value: "3" }] },
        {
          type: "list",
          title: "On your bench",
          items: [
            { title: "JB-1042 · Printing", meta: "Zenith Press · due tomorrow", pill: "Start", tone: "accent", mark: { n: 1 } },
            { title: "JB-1040 · Finishing", meta: "Amaka Stores · due Friday", pill: "Continue", tone: "primary" },
          ],
        },
        { type: "tiles", title: "Quick actions", items: [{ label: "New job", meta: "Book work in" }, { label: "Record payment", meta: "If granted" }, { label: "New client", meta: "Add a profile" }, { label: "Record expense", meta: "If granted" }], mark: { n: 2 } },
      ],
    },
    notes: [
      { n: 1, text: "The approvals panel only appears when you are allowed to review work. It is the one place on the dashboard that asks you to act." },
      { n: 2, text: "The money panel is tied to Accounting access. Without it the dashboard stays about the work, never about the takings." },
    ],
    staffNotes: [
      { n: 1, text: "Your bench only lists stages assigned to you, with the job they belong to and the date they are due." },
      { n: 2, text: "Quick actions mirror your grants: a staff member without Accounting never sees a payment shortcut." },
    ],
    admin: [
      "Start the day on the approvals panel: clearing finished work is what keeps jobs moving.",
      "The money panel is a live read of posted entries, not a separate spreadsheet — it moves when you record a payment or an expense.",
      "Click any job number to jump straight to the job; click a client name to open their profile.",
    ],
    staff: [
      "Your dashboard is personal: assigned stages, what is due next, and what you already finished today.",
      "Anything waiting on an approval says so, so you know not to redo the work.",
      "The shortcuts only show the parts of the app you can already reach.",
    ],
    gate: "Everyone sees a dashboard; what it contains follows the role and the grants.",
  },
];