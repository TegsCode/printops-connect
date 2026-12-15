// Chapters 4-9: jobs, the new job form, job detail, tasks, production, approvals.

const stageList = (items, title = "Stages") => ({ type: "list", title, items });

export const work = [
  {
    id: "jobs",
    num: 4,
    title: "Jobs",
    lead: "The register of everything the shop has taken in. One row per job, with its client, its stage and what is still owed.",
    screen: {
      path: "jobs",
      role: "Everyone",
      body: [
        { type: "heading", title: "Jobs", sub: "All work booked into the shop" },
        { type: "form", title: "", fields: [{ label: "Search", value: "zenith", wide: true, mark: { n: 1 } }] },
        {
          type: "table",
          title: "Open jobs",
          mark: { n: 2 },
          head: ["Job", "Client", "Product", "Stage", "Balance"],
          rows: [
            ["JB-1042", "Zenith Press", "Brochures", { pill: "Printing", tone: "accent" }, "₦180,000"],
            ["JB-1041", "Amaka Stores", "Banners", { pill: "Ready", tone: "success" }, "Settled"],
            ["JB-1039", "Greenfield School", "Exercise books", { pill: "Approval", tone: "warning" }, "₦420,000"],
          ],
        },
        { type: "note", text: "A job is the unit everything hangs from: its stages, its costs, its payments, its approval." },
      ],
    },
    notes: [
      { n: 1, text: "Search by job number, client or product, then narrow by stage or by what is overdue." },
      { n: 2, text: "The stage column is where the job actually is. A job marked Overdue has a due date that has passed and is still open." },
    ],
    admin: [
      "Book work with New job, and open any row to reassign stages, change a due date or cancel.",
      "The balance column comes from payments applied to that job — you do not type it.",
      "Rush jobs are flagged at booking and stand out in the list, so the floor knows what jumps the queue.",
    ],
    staff: [
      "You see every job, not just yours, so you can answer a client at the counter.",
      "You can book a job yourself; it is created with its stages and its invoice in one go.",
      "Changing a stage that is not assigned to you needs the extra permission for it.",
    ],
    gate: "Jobs is open to everyone on the team.",
  },

  {
    id: "new-job",
    num: 5,
    title: "Booking a job: the form, step by step",
    lead: "Three short steps instead of one long page: the customer, the product, then the schedule. Nothing is saved until you press Save job on the last step.",
    screen: {
      path: "jobs / new",
      role: "Everyone",
      body: [
        {
          type: "stepper",
          mark: { n: 1 },
          steps: [
            { label: "Customer", state: "active" },
            { label: "Product", state: "todo" },
            { label: "Schedule", state: "todo" },
          ],
        },
        {
          type: "form",
          title: "Step 1 · Customer",
          fields: [
            { label: "Business name", value: "Zenith Press", mark: { n: 2 } },
            { label: "Contact person", value: "Ada Obi" },
            { label: "Phone", value: "0803 456 7890", mark: { n: 3 } },
            { label: "Email", value: "jobs@zenith.ng" },
            { label: "Address", value: "12 Awolowo Road, Ikoyi", wide: true },
          ],
          actions: [{ label: "Back" }, { label: "Continue", tone: "primary" }],
        },
        { type: "note", text: "Typing “Zen…” already suggests Zenith Press, and any earlier name it was typed under.", mark: { n: 4 } },
      ],
    },
    notes: [
      { n: 1, text: "The step pills show where you are. You can click back to a finished step at any time; the next one only unlocks once this one is valid." },
      { n: 2, text: "Start with the business name. Existing profiles, and names typed on old jobs, are matched as you type." },
      { n: 3, text: "Phone must be a Nigerian number: eleven digits, starting 070, 080, 081, 090 or 091. The form tells you before you continue." },
      { n: 4, text: "Pick a suggestion and the phone, email and address fill themselves in. A new name is kept as a mention until it is linked to a profile." },
    ],
    admin: [
      "Booking from a client's profile (New job on their page) pre-fills the customer and keeps the link, so nothing is retyped.",
      "Step 2 brings the product's spec fields, its default price and its workflow. Set the workflow here if this job needs a different route through the shop.",
      "The job value panel is quantity × unit price. Saving posts the invoice to receivables straight away — no separate invoicing step.",
      "Quantity can never go below one, and a price can never be negative.",
    ],
    staff: [
      "You need three things to book work: who it is for, what it is, and when it is due.",
      "Leave the workflow alone unless the job really differs; the product already knows its stages.",
      "The right-hand panel keeps the running total visible, so you can quote the client before you save.",
    ],
    gate: "Booking is open to everyone; a job you create is yours to correct.",
    demo: {
      title: "Booking a brochure job in three steps",
      frames: [
        {
          caption: "Step 1 — type the customer. Matches appear from the client list and from names typed on earlier jobs; choosing one fills the contact details.",
          screen: {
            path: "jobs / new",
            role: "Everyone",
            body: [
              { type: "stepper", steps: [{ label: "Customer", state: "active" }, { label: "Product", state: "todo" }, { label: "Schedule", state: "todo" }] },
              {
                type: "list",
                title: "Suggestions for “Zen”",
                items: [
                  { title: "Zenith Press", meta: "12 jobs · ₦240,000 outstanding", pill: "Use profile", tone: "primary" },
                  { title: "Zenith Press (typed as “Zenith prs”)", meta: "Seen 2 times", pill: "Link", tone: "muted" },
                ],
              },
              { type: "form", title: "Customer details", fields: [{ label: "Business name", value: "Zenith Press" }, { label: "Phone", value: "0803 456 7890" }, { label: "Email", value: "jobs@zenith.ng" }, { label: "Contact", value: "Ada Obi" }], actions: [{ label: "Continue", tone: "primary" }] },
            ],
          },
        },
        {
          caption: "Step 2 — pick the product. Its spec fields, default price and stage list arrive with it; set the quantity and the price for this run.",
          screen: {
            path: "jobs / new",
            role: "Everyone",
            body: [
              { type: "stepper", steps: [{ label: "Customer", state: "done" }, { label: "Product", state: "active" }, { label: "Schedule", state: "todo" }] },
              { type: "form", title: "Step 2 · Product", fields: [{ label: "Product", value: "A5 Brochures" }, { label: "Spec", value: "Full colour · 130gsm" }, { label: "Quantity", value: "500" }, { label: "Unit price", value: "₦360" }] },
              { type: "panel", title: "Job value", stats: [{ label: "Total", value: "₦180,000" }, { label: "Quantity", value: "500" }, { label: "Workflow", value: "Brochures" }, { label: "Stages", value: "6" }] },
            ],
          },
        },
        {
          caption: "Step 3 — the due date, the priority and any note for the floor. Save job creates the job number, its stages and the invoice together.",
          screen: {
            path: "jobs / new",
            role: "Everyone",
            body: [
              { type: "stepper", steps: [{ label: "Customer", state: "done" }, { label: "Product", state: "done" }, { label: "Schedule", state: "active" }] },
              { type: "form", title: "Step 3 · Schedule", fields: [{ label: "Due date", value: "2026-12-15" }, { label: "Priority", value: "Normal" }, { label: "Workflow", value: "Brochures" }, { label: "Notes", value: "Logo on cover, trim to A5", wide: true }], actions: [{ label: "Back" }, { label: "Save job", tone: "primary" }] },
              { type: "note", text: "Saving posts the invoice to receivables and puts the first stage in front of the person assigned to it." },
            ],
          },
        },
      ],
    },
  },

  {
    id: "job-detail",
    num: 6,
    title: "A job page: moving work through the shop",
    lead: "The job page is the control room. The stage list is the work; the panel beside it is the money and the promise you made.",
    screen: {
      path: "jobs / JB-1042",
      role: "Everyone",
      body: [
        { type: "heading", title: "JB-1042 · Zenith Press", sub: "Brochures · 500 · due 15 Dec" },
        {
          type: "list",
          title: "Stages",
          items: [
            { title: "Design", meta: "Ada Obi · finished 8 Dec", pill: "Done", tone: "success" },
            { title: "Plate making", meta: "Finished 9 Dec", pill: "Done", tone: "success" },
            { title: "Printing", meta: "Assigned to Tunde Bello", pill: "In progress", tone: "accent", mark: { n: 1 } },
            { title: "Finishing", meta: "Starts when Printing is done", pill: "Pending", tone: "muted" },
            { title: "Quality control", meta: "—", pill: "Pending", tone: "muted" },
          ],
        },
        { type: "form", title: "This stage", fields: [{ label: "Assignee", value: "Tunde Bello" }, { label: "Vendor", value: "In house" }, { label: "Stage cost", value: "₦0" }], actions: [{ label: "Mark complete", tone: "primary" }, { label: "Send for approval", mark: { n: 4 } }, { label: "Redo", mark: { n: 3 } }], mark: { n: 2 } },
        { type: "panel", title: "Money", stats: [{ label: "Value", value: "₦180,000" }, { label: "Paid", value: "₦0" }, { label: "Balance", value: "₦180,000" }, { label: "Direct costs", value: "₦22,000" }] },
      ],
    },
    staffScreen: {
      path: "jobs / JB-1042",
      role: "Staff",
      body: [
        { type: "heading", title: "JB-1042 · Zenith Press", sub: "Brochures · 500 · due 15 Dec" },
        {
          type: "list",
          title: "Stages",
          items: [
            { title: "Design", meta: "Ada Obi · finished 8 Dec", pill: "Done", tone: "success" },
            { title: "Printing", meta: "Yours · started today", pill: "In progress", tone: "accent", mark: { n: 1 } },
            { title: "Finishing", meta: "Ngozi Eze · starts after printing", pill: "Pending", tone: "muted" },
            { title: "Quality control", meta: "—", pill: "Pending", tone: "muted" },
          ],
        },
        {
          type: "form",
          title: "Your stage",
          mark: { n: 4 },
          fields: [
            { label: "Stage", value: "Printing" },
            { label: "Assigned to", value: "You" },
          ],
          actions: [
            { label: "I've finished this stage", tone: "primary", mark: { n: 2 } },
            { label: "Send for approval", mark: { n: 3 } },
          ],
        },
        { type: "panel", title: "Money", stats: [{ label: "Value", value: "₦180,000" }, { label: "Paid", value: "₦0" }, { label: "Balance", value: "₦180,000" }] },
        { type: "note", text: "Value, paid and balance are read-only for you: recording money needs Accounting.", mark: { n: 5 } },
      ],
    },
    staffNotes: [
      { n: 1, text: "A stage with your name on it is yours to move. The rest of the list only tells you where the job is." },
      { n: 2, text: "I've finished this stage stamps the date and starts the next person's work. The button only appears on your own stage." },
      { n: 3, text: "Send for approval parks your stage until an admin clears it with the PIN." },
      { n: 4, text: "You do not get the assignee, vendor or stage-cost fields. An admin sets those." },
      { n: 5, text: "The money panel stays visible to everyone; you just cannot record a payment or a cost from here." },
    ],
    notes: [
      { n: 1, text: "Each stage carries its own state: pending, in progress, outsourced, waiting on materials, on hold, done. Only one stage is usually live at a time." },
      { n: 2, text: "Mark complete stamps the date and starts the next stage automatically, so nobody has to remember to begin it." },
      { n: 3, text: "Redo reopens a finished stage without losing its history — the date clears, the work starts again." },
      { n: 4, text: "Send for approval parks the stage until an admin clears it in Approvals with the PIN." },
    ],
    admin: [
      "Assign each stage to a person; that is what fills their My tasks list and their dashboard.",
      "Pin an outsourced stage to a vendor and record the cost, so the job's direct costs stay honest.",
      "An admin can move any stage. Use Redo rather than deleting a stage — the record stays truthful.",
      "Approval is deliberate: finished work goes to Approvals, and clearing it needs the shop PIN.",
    ],
    staff: [
      "You move the stage that is assigned to you, and only that one.",
      "Mark complete when the work is actually done — the next person's task appears because of it.",
      "Add a note if something is short or a colour is off; it travels with the stage.",
      "If a stage was marked done by mistake, tell an admin: Redo is theirs to press.",
    ],
    gate: "Everyone can open a job; moving someone else's stage needs Move any production stage.",
    demo: {
      title: "Printing finished, finishing begins",
      frames: [
        {
          caption: "Open the job and find your stage. Printing is in progress and assigned to you; the stages before it are already done.",
          screen: {
            path: "jobs / JB-1042",
            role: "Everyone",
            body: [
              { type: "heading", title: "JB-1042 · Zenith Press", sub: "Brochures · 500 · due 15 Dec" },
              stageList([
                { title: "Plate making", meta: "Finished 9 Dec", pill: "Done", tone: "success" },
                { title: "Printing", meta: "Assigned to you", pill: "In progress", tone: "accent" },
                { title: "Finishing", meta: "Pending", pill: "Pending", tone: "muted" },
              ]),
            ],
          },
        },
        {
          caption: "Mark complete. The date is stamped, and the next stage starts on its own instead of sitting there until someone notices.",
          screen: {
            path: "jobs / JB-1042",
            role: "Everyone",
            body: [
              { type: "heading", title: "JB-1042 · Zenith Press", sub: "Brochures · 500 · due 15 Dec" },
              stageList([
                { title: "Printing", meta: "Finished today", pill: "Done", tone: "success" },
                { title: "Finishing", meta: "Started automatically · assigned to Ngozi", pill: "In progress", tone: "accent" },
                { title: "Quality control", meta: "Pending", pill: "Pending", tone: "muted" },
              ]),
            ],
          },
        },
        {
          caption: "For work that needs a sign-off, send the stage for approval. It waits in Approvals until an admin clears it with the PIN.",
          screen: {
            path: "jobs / JB-1042",
            role: "Everyone",
            body: [
              { type: "heading", title: "JB-1042 · Zenith Press", sub: "Brochures · 500 · due 15 Dec" },
              stageList([
                { title: "Printing", meta: "Sent for approval · 20 min ago", pill: "Awaiting approval", tone: "warning" },
                { title: "Finishing", meta: "Held until the proof is cleared", pill: "Pending", tone: "muted" },
              ]),
              { type: "note", text: "The job itself is now marked Awaiting approval on the dashboard and in the jobs list." },
            ],
          },
        },
      ],
    },
  },

  {
    id: "tasks",
    num: 7,
    title: "My tasks",
    lead: "The same work as the job page, cut down to one person. If a stage is assigned to you, it is here; if it is not, it is not.",
    screen: {
      path: "tasks",
      role: "Staff",
      body: [
        { type: "heading", title: "My tasks", sub: "2 stages on your bench" },
        {
          type: "list",
          title: "To start",
          mark: { n: 1 },
          items: [
            { title: "JB-1042 · Printing", meta: "Zenith Press · 500 brochures · due tomorrow", pill: "Start", tone: "accent" },
            { title: "JB-1040 · Finishing", meta: "Amaka Stores · 20 banners · due Friday", pill: "Start", tone: "accent" },
          ],
        },
        {
          type: "list",
          title: "Waiting on an admin",
          mark: { n: 2 },
          items: [{ title: "JB-1039 · Quality control", meta: "Sent for approval 1 hr ago", pill: "Awaiting", tone: "warning" }],
        },
        { type: "list", title: "Finished today", items: [{ title: "JB-1041 · Printing", meta: "Cleared by Ada", pill: "Done", tone: "success" }], mark: { n: 3 } },
      ],
    },
    notes: [
      { n: 1, text: "Only stages assigned to you appear here. Nothing to do means nothing is assigned — it is not a place work is hidden." },
      { n: 2, text: "Work you sent for approval waits here, so you can see it is with someone else and not forgotten." },
      { n: 3, text: "Finished work stays visible for the day, which makes it easy to report what you did at handover." },
    ],
    admin: [
      "Use My tasks to see your own bench; use Production to see the whole shop.",
      "Assigning a stage on the job page is what puts a task in front of someone — there is no separate to-do list to maintain.",
    ],
    staff: [
      "Start a task from here; it opens the job at that stage, where you mark it complete or send it for approval.",
      "If you are waiting on materials, put the stage on hold with a note rather than leaving it looking active.",
      "Your list empties as you finish; an empty bench is a correct state, not a broken one.",
    ],
    gate: "Every signed-in team member has My tasks.",
  },

  {
    id: "production",
    num: 8,
    title: "Production board",
    lead: "The floor seen at once: every open job, arranged by the stage it is sitting in. This is the board to glance at when someone asks where their job is.",
    screen: {
      path: "production",
      role: "Everyone",
      body: [
        { type: "heading", title: "Production", sub: "18 open stages across 12 jobs" },
        {
          type: "tiles",
          columns: 3,
          mark: { n: 1 },
          items: [
            { label: "Plate making · 2", meta: "JB-1044 · JB-1046" },
            { label: "Printing · 3", meta: "JB-1042 · JB-1043 · JB-1047" },
            { label: "Finishing · 2", meta: "JB-1040 · JB-1041" },
          ],
        },
        {
          type: "list",
          title: "Printing",
          mark: { n: 2 },
          items: [
            { title: "JB-1042 · Zenith Press", meta: "Tunde Bello · due tomorrow", pill: "In progress", tone: "accent" },
            { title: "JB-1043 · Greenfield School", meta: "Unassigned · due Thursday", pill: "Unassigned", tone: "danger" },
          ],
        },
        { type: "note", text: "Anything unassigned or overdue is the board's real job: it should not stay that way.", mark: { n: 3 } },
      ],
    },
    staffScreen: {
      path: "production",
      role: "Staff",
      body: [
        { type: "heading", title: "Production", sub: "What is on the floor right now, and who has it" },
        {
          type: "list",
          title: "On the floor",
          items: [
            { title: "JB-1042 · Zenith Press", meta: "Printing · yours · promised tomorrow", pill: "In progress", tone: "accent", mark: { n: 1 } },
            { title: "JB-1043 · Greenfield School", meta: "Plate making · Tunde Bello · due Thursday", pill: "In progress", tone: "primary" },
          ],
        },
        {
          type: "form",
          title: "Your stage",
          fields: [
            { label: "Job", value: "JB-1042" },
            { label: "Stage", value: "Printing" },
          ],
          actions: [{ label: "I've finished Printing", tone: "primary", mark: { n: 2 } }],
        },
        {
          type: "list",
          title: "Waiting on approval",
          items: [{ title: "JB-1039 · Greenfield School", meta: "Quality control · sent 1 hr ago", pill: "Waiting on an admin", tone: "warning", mark: { n: 3 } }],
        },
      ],
    },
    staffNotes: [
      { n: 1, text: "Every open job is on the board, with its progress bar and stage chips, so you can answer a client without opening it." },
      { n: 2, text: "The finish button only appears on a stage assigned to you. Anything else belongs to whoever has it." },
      { n: 3, text: "Stages you sent for approval say they are waiting on an admin: you cannot clear your own work." },
    ],
    notes: [
      { n: 1, text: "Each column is a stage, with the jobs currently in it. The count tells you where the queue is building." },
      { n: 2, text: "A card is a job at a stage: who has it, and when it is due." },
      { n: 3, text: "Unassigned stages and past-due dates are called out, because those are the ones that stall quietly." },
    ],
    admin: [
      "Walk the board once a day: move people to the busiest column instead of waiting for a complaint.",
      "An unassigned stage means nobody is doing it. Assign it from the job page.",
      "The board shows work, not money — the numbers live on the dashboard and in Accounting.",
    ],
    staff: [
      "Find the job you are working on and open it from its card.",
      "If a card has no name on it and you can do that stage, tell an admin so it gets assigned to you properly.",
      "The board is read-only in spirit: change work from the job, not from here.",
    ],
    gate: "Production is open to everyone.",
  },

  {
    id: "approvals",
    num: 9,
    requires: "approvals.review",
    title: "Approvals",
    lead: "Finished work does not close itself. It comes here, and an admin clears it with the shop PIN — or sends it back with a note.",
    screen: {
      path: "approvals",
      role: "Admin",
      body: [
        { type: "heading", title: "Approvals", sub: "2 stages waiting for a decision" },
        {
          type: "list",
          title: "Waiting",
          mark: { n: 1 },
          items: [
            { title: "JB-1042 · Printing", meta: "Tunde Bello · sent 20 min ago", pill: "Review", tone: "warning" },
            { title: "JB-1039 · Finishing", meta: "Ngozi Eze · sent 1 hr ago", pill: "Review", tone: "warning" },
          ],
        },
        {
          type: "form",
          title: "Clear JB-1042 · Printing",
          mark: { n: 2 },
          fields: [
            { label: "Approval PIN", value: "••••" },
            { label: "Note", value: "Colours matched, counted 500", wide: true },
          ],
          actions: [{ label: "Send back" }, { label: "Approve", tone: "primary" }],
        },
        { type: "note", text: "Sending back keeps your note on the stage, so the person who did the work knows what to fix.", mark: { n: 3 } },
      ],
    },
    notes: [
      { n: 1, text: "Only stages that were explicitly sent for approval land here — nothing is assumed." },
      { n: 2, text: "The PIN is the admin's signature. Without it the work cannot be cleared, which is what makes the approval mean something." },
      { n: 3, text: "Send back returns the stage to the floor with your note attached; the job's status follows automatically." },
    ],
    admin: [
      "Set the PIN once in Settings → Team, then change it whenever someone leaves the shop.",
      "Approving moves the job on; sending back puts it in front of the same person again.",
      "Approvals only appears for people with Approve or reject completed work — that is usually admins only.",
    ],
    staff: [
      "You cannot approve your own work; you send it and it waits.",
      "If it comes back, the note explains why. Fix it, then send it again.",
      "Approved stages show a green note on the job, so the decision is visible later.",
    ],
    gate: "Needs Approve or reject completed work, or an admin role.",
  },
];