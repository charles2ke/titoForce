# titoForce

**An open-source, agentic CRM, ERP and work platform.** Sales, service, marketing, operations (orders, inventory,
purchasing and accounting), work management and HR run on one metadata-driven core. AI agents work through the same
permissions, approvals and audit trail as people.

titoForce takes ideas from Salesforce, Microsoft Dynamics 365, HubSpot, monday.com and Workday. It is an early
project (v0.1), not a drop-in replacement for any of them. See [What is not there yet](#what-is-not-there-yet).

## Screenshots

All screenshots show the demo company. Select one to see it full size.

### Sales

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/sales-home.png"><img src="docs/screenshots/sales-home.png"
        alt="The Sales home page with pipeline dashboards, open tasks and approvals"></a><br>
      <b>Sales home</b>: dashboards, open tasks and approvals.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/opportunity-board.png"><img src="docs/screenshots/opportunity-board.png"
        alt="The opportunity Kanban board with deals in the Prospecting, Qualification, Needs Analysis and Proposal columns, each with its total"></a><br>
      <b>Kanban board</b>: drag deals between stages. Each column shows its count and total.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/opportunity-record.png"><img src="docs/screenshots/opportunity-record.png"
        alt="The Globex Financial — Service Rollout opportunity with its highlights, a stage path at Proposal, its details and the activity composer"></a><br>
      <b>Record page</b>: highlights, a stage path you can click through, details and the activity composer.
    </td>
    <td valign="top">
      <a href="docs/screenshots/forecast.png"><img src="docs/screenshots/forecast.png"
        alt="The sales forecast with closed won, commit, best case and open pipeline totals, a chart by close month and a breakdown table"></a><br>
      <b>Sales forecast</b>: commit, best case and pipeline by close month or by owner.
    </td>
  </tr>
</table>

### Service and marketing

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/service-home.png"><img src="docs/screenshots/service-home.png"
        alt="The Service home page with open and escalated cases, open cases by priority and new cases over the last 30 days"></a><br>
      <b>Service home</b>: open and escalated cases, cases by priority and new cases.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/case-board.png"><img src="docs/screenshots/case-board.png"
        alt="The case Kanban board with New, Working, Escalated and Closed columns"></a><br>
      <b>Cases</b> on a board by status, with each case's priority and type.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/knowledge-article.png"><img src="docs/screenshots/knowledge-article.png"
        alt="A published knowledge article on fixing API rate limit errors"></a><br>
      <b>Knowledge base</b>: articles for support agents, which AI agents can search too.
    </td>
    <td valign="top">
      <a href="docs/screenshots/marketing-home.png"><img src="docs/screenshots/marketing-home.png"
        alt="The Marketing home page with converted leads, the lead funnel, new leads by month and leads by campaign"></a><br>
      <b>Marketing home</b>: converted leads, the lead funnel, new leads by month and leads by campaign.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/campaign-timeline.png"><img src="docs/screenshots/campaign-timeline.png"
        alt="The campaign timeline with four campaigns as bars from December to February"></a><br>
      <b>Timeline view</b>: campaigns from their start to their end date.
    </td>
    <td valign="top">
      <a href="docs/screenshots/web-form.png"><img src="docs/screenshots/web-form.png"
        alt="A public Contact Sales form with name, email, phone, company, title and description fields"></a><br>
      <b>Web forms</b>: public forms that create leads or cases without signing in.
    </td>
  </tr>
</table>

### Work and people

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/work-home.png"><img src="docs/screenshots/work-home.png"
        alt="The Work home page with overdue work items, projects by status, work items by status and open work by assignee"></a><br>
      <b>Work home</b>: overdue work, projects and work items by status, and open work by assignee.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/work-board.png"><img src="docs/screenshots/work-board.png"
        alt="The work item Kanban board with Backlog, To Do, In Progress and In Review columns"></a><br>
      <b>Work board</b>: work items from the backlog to done.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/project-timeline.png"><img src="docs/screenshots/project-timeline.png"
        alt="The project timeline with four projects as bars from December to February"></a><br>
      <b>Project timeline</b>: a Gantt-style view of projects.
    </td>
    <td valign="top">
      <a href="docs/screenshots/people-home.png"><img src="docs/screenshots/people-home.png"
        alt="The People home page with headcount, open positions, employees by type, headcount by department, the recruiting funnel and two approval requests"></a><br>
      <b>People home</b>: headcount, open positions, the recruiting funnel and approvals waiting for HR.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/org-chart.png"><img src="docs/screenshots/org-chart.png"
        alt="The org chart with the CEO, department heads and their reports"></a><br>
      <b>Org chart</b>: managers and their reports, with search and a department filter.
    </td>
    <td valign="top">
      <a href="docs/screenshots/candidate-pipeline.png"><img src="docs/screenshots/candidate-pipeline.png"
        alt="The candidate Kanban board with Applied, Screening, Interview and Offer columns"></a><br>
      <b>Recruiting</b>: candidates move from applied to offer.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/time-off-calendar.png"><img src="docs/screenshots/time-off-calendar.png"
        alt="The time off calendar for December 2026 with vacation, sick and parental leave"></a><br>
      <b>Calendar view</b>: the team's time off by month.
    </td>
  </tr>
</table>

### Operations (ERP)

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/operations-home.png"><img src="docs/screenshots/operations-home.png"
        alt="The Operations home page with open receivables, open payables, inventory value, invoiced by month and order value by status"></a><br>
      <b>Operations home</b>: open receivables and payables, inventory value, invoicing and orders.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/financials.png"><img src="docs/screenshots/financials.png"
        alt="The Financials page with receivables and payables totals, an aging chart, monthly cash flow and the trial balance"></a><br>
      <b>Financials</b>: receivables and payables with aging, cash flow and a trial balance.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/sales-order-board.png"><img src="docs/screenshots/sales-order-board.png"
        alt="The sales order Kanban board with Draft, Confirmed, In Fulfillment and Shipped columns"></a><br>
      <b>Sales orders</b> on a board from draft to shipped, with each column's total.
    </td>
    <td valign="top">
      <a href="docs/screenshots/sales-order.png"><img src="docs/screenshots/sales-order.png"
        alt="Sales order SO-5001 with its order lines, a delivered shipment and a partially paid invoice"></a><br>
      <b>Order to cash</b>: a delivered sales order with its lines, shipment and invoice.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/low-stock.png"><img src="docs/screenshots/low-stock.png"
        alt="The Low Stock view of inventory items, with two items below their reorder point"></a><br>
      <b>Inventory</b>: items at or below their reorder point.
    </td>
    <td valign="top">
      <a href="docs/screenshots/purchase-order-approval.png"><img src="docs/screenshots/purchase-order-approval.png"
        alt="The finance director's approvals inbox with two purchase orders waiting for approval"></a><br>
      <b>Purchase order approvals</b>: finance approves or rejects orders from the approvals inbox.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/purchase-order-timeline.png"><img src="docs/screenshots/purchase-order-timeline.png"
        alt="The purchase order delivery timeline with six orders as bars"></a><br>
      <b>Purchase orders</b> on a timeline, from the order date to the expected delivery.
    </td>
    <td valign="top">
      <a href="docs/screenshots/invoice.png"><img src="docs/screenshots/invoice.png"
        alt="Invoice INV-7014, partially paid, with its total, amount paid, balance due and payment terms"></a><br>
      <b>Invoices</b>: payments update the amount paid, the balance due and the status.
    </td>
  </tr>
</table>

### AI agents, automation and approvals

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/agent-chat.png"><img src="docs/screenshots/agent-chat.png"
        alt="The Ask AI panel beside the Sales home page, where the copilot breaks down the open pipeline by stage"></a><br>
      <b>Ask AI</b>: chat with an agent beside any page. Without an LLM provider, the offline rules engine answers.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/agents.png"><img src="docs/screenshots/agents.png"
        alt="The AI agents page with seven agents, the copilot's suggested questions and a past conversation"></a><br>
      <b>Agents</b>: every active agent, and your past conversations with them.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/agent-setup.png"><img src="docs/screenshots/agent-setup.png"
        alt="Setup's AI agents page with the provider status and a card for each agent with its autonomy and number of tools"></a><br>
      <b>Agents in Setup</b>: each agent's instructions, tools and autonomy.
    </td>
    <td valign="top">
      <a href="docs/screenshots/automations.png"><img src="docs/screenshots/automations.png"
        alt="Setup's automations with their objects, triggers, conditions and actions"></a><br>
      <b>Automations</b>: actions that run when records are created, updated or deleted.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/approval-processes.png"><img src="docs/screenshots/approval-processes.png"
        alt="Setup's approval processes for job requisitions, purchase orders, quote discounts and time off"></a><br>
      <b>Approval processes</b>: entry criteria, approvers and actions.
    </td>
  </tr>
</table>

### Reports and dashboards

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/dashboard.png"><img src="docs/screenshots/dashboard.png"
        alt="The Sales Overview dashboard with open pipeline, won this quarter, open deals, pipeline by stage and leads by source"></a><br>
      <b>Dashboards</b> built from reports. Every app has one on its home page.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/report.png"><img src="docs/screenshots/report.png"
        alt="The Pipeline by stage report with a bar chart and a data table"></a><br>
      <b>Reports</b>: filter, group and chart, counting only the records you can access.
    </td>
  </tr>
</table>

### Email and integrations

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/email-composer.png"><img src="docs/screenshots/email-composer.png"
        alt="A contact's record page with an email to her being written in the activity composer"></a><br>
      <b>Email</b> from the record page, through a connected mailbox or the organization's relay.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/integrations-setup.png"><img src="docs/screenshots/integrations-setup.png"
        alt="Setup's integrations page with the server address, the email relay, sync settings, and the Google and Microsoft 365 redirect URIs"></a><br>
      <b>Integrations</b>: which email, calendar and phone providers are configured, and the addresses to register with them.
    </td>
  </tr>
</table>

### Platform and security

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/object-fields.png"><img src="docs/screenshots/object-fields.png"
        alt="Setup's Invoice object with its fields, including lookups, picklists, dates, a roll-up, a percent and a formula"></a><br>
      <b>Objects and fields</b>: lookups, picklists, roll-ups and formulas, without code.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/page-layout-editor.png"><img src="docs/screenshots/page-layout-editor.png"
        alt="The page layout editor with a layout assigned to the Marketing role, the list of fields and the record header"></a><br>
      <b>Page layout editor</b>: drag fields into sections and give a team its own layout.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/field-permissions.png"><img src="docs/screenshots/field-permissions.png"
        alt="The Sales Representative role's field permissions for opportunities, with Amount read only and Next Step hidden"></a><br>
      <b>Field permissions</b>: each field is editable, read only or hidden for each role.
    </td>
    <td valign="top">
      <a href="docs/screenshots/sharing-rules.png"><img src="docs/screenshots/sharing-rules.png"
        alt="Setup's sharing rules with a rule that gives sales reps edit access to energy accounts"></a><br>
      <b>Sharing rules</b>: open more records to roles that only see their own.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/single-sign-on.png"><img src="docs/screenshots/single-sign-on.png"
        alt="Setup's single sign-on page with an Okta OpenID Connect provider and the redirect URI to register"></a><br>
      <b>Single sign-on</b> with OpenID Connect or SAML 2.0.
    </td>
    <td valign="top">
      <a href="docs/screenshots/two-factor-setup.png"><img src="docs/screenshots/two-factor-setup.png"
        alt="The sign-in page asking the user to set up two-factor authentication with a QR code"></a><br>
      <b>Two-factor authentication</b>: when a role requires it, users set it up as they sign in.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/apps-setup.png"><img src="docs/screenshots/apps-setup.png"
        alt="Setup's apps: Sales, Service, Marketing, Work, People and Operations"></a><br>
      <b>Apps</b>: each app has its own navigation and home dashboard.
    </td>
  </tr>
</table>

### Languages, collaboration, organizations and mobile

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/japanese.png"><img src="docs/screenshots/japanese.png"
        alt="The opportunity Kanban board with the interface in Japanese"></a><br>
      <b>Six languages</b>: the opportunity board in Japanese.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/translations.png"><img src="docs/screenshots/translations.png"
        alt="Setup Translations page with the Spanish labels of opportunity fields"></a><br>
      <b>Translations</b>: replace the built-in translations or translate your own labels.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/collaboration.png"><img src="docs/screenshots/collaboration.png"
        alt="An edit form showing that someone else changed the same field, with both values and a choice of which to keep"></a><br>
      <b>Real-time collaboration</b>: someone else changed the field you were editing, so you choose which value to keep.
    </td>
    <td valign="top">
      <a href="docs/screenshots/sandbox-deploy.png"><img src="docs/screenshots/sandbox-deploy.png"
        alt="Deploying a sandbox: new fields, a page layout, translations and a sharing rule selected for production"></a><br>
      <b>Sandboxes</b>: choose which changes made in a sandbox to deploy to production.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="docs/screenshots/sign-up.png"><img src="docs/screenshots/sign-up.png"
        alt="The Create your organization page"></a><br>
      <b>Organizations</b>: with sign-up turned on, anyone can create an organization, which gets its own database.
    </td>
    <td valign="top">
      <a href="docs/screenshots/mobile.png"><img src="docs/screenshots/mobile.png"
        alt="Three phone screens: the Sales home, an account and the navigation drawer"></a><br>
      <b>Mobile</b>: the web app on a phone, which also runs as iOS and Android apps.
    </td>
  </tr>
</table>

## Features

### Platform (Salesforce-style metadata)

- **Custom objects and fields** created in Setup, with no code or migrations.
  - Field types: text, long text, email, phone, URL, number, currency, percent, date, date/time, checkbox,
    picklist, multi-select, lookup, user, formula and roll-up summary.
  - Required, default-value and help-text options, plus sensitive fields that only some roles can see.
- **Record pages**:
  - Highlights, plus a stage path you can click through.
  - Inline editing and field sections.
  - Related lists with quick create.
  - An activity composer and a unified timeline of activities, field history and AI actions.
- **Page layouts**, edited with drag and drop in Setup (_Objects_ → an object → _Page layouts_).
  - Drag fields into sections of one or two columns, and arrange the sections, the highlights in the record header
    and the related lists. Buttons and menus do the same without dragging, for keyboards and touch screens.
  - Assign a layout to roles; everyone else gets the object's default layout. Record pages and edit forms follow it.
- **List views**: table, Kanban board (drag to change stage), calendar and timeline (Gantt-style).
  - Kanban columns show their record count and the total of the view's first currency column.
  - Saved views with filters and sorting.
  - Search, bulk edit, and CSV import and export.
- **Security**:
  - Roles with create, read, edit and delete access per object. Read, edit and delete can each be all records,
    own records or none.
  - Field permissions per role: each field can be editable, read only or hidden. Unless a field permission says
    otherwise, sensitive fields are hidden from roles without the permission to view them.
  - Sharing rules give roles read or edit access to records they could not otherwise see: records owned by users with
    chosen roles, or records that match conditions.
  - Two-factor authentication with authenticator apps and recovery codes. Roles can require it.
  - Single sign-on with OpenID Connect or SAML 2.0, optionally creating users on their first sign-in.
  - Setup, automation and agent administration permissions.
- **Apps**: each app has its own navigation, home page and dashboard. Six are included: Sales, Service, Marketing,
  Work, People and Operations.

### Organizations, sandboxes and collaboration

- **Multi-tenancy**: one server can host many organizations. Each has its own database (a SQLite file or a
  PostgreSQL schema), with its own users, configuration and records.
  - People enter their organization's ID on the sign-in page, or use its own address: a subdomain when
    `TITO_BASE_DOMAIN` is set, otherwise one starting with `/org/<ID>`. See [Organizations](#organizations).
  - With `TITO_ALLOW_SIGNUP=true`, anyone can create an organization and becomes its administrator. Operators manage
    organizations with `npm run orgs` (`list`, `create`, `suspend`, `resume` and `delete`).
  - A single-organization install works as before: its organization keeps using `TITO_DATABASE_URL`.
- **Sandboxes**: copies of an organization for building and testing changes, in Setup → _Sandboxes_ (up to 10).
  - _Developer_ sandboxes copy the configuration and users. _Full copy_ sandboxes also copy every record and its
    history. Refreshing a sandbox copies production again.
  - **Deploy** compares a sandbox with production component by component: objects and fields, page layouts,
    translations, apps, automations, approval processes, agents, reports, dashboards, roles (with their field
    permissions) and sharing rules. You choose what to copy to production, and every deployment is recorded.
- **Real-time collaboration**: pages update as soon as someone changes a record, a notification arrives or an
  administrator changes the configuration.
  - Record pages show who else is viewing the record and which field someone is editing. Only people who can read the
    record see who is viewing it, and a field's name is only shown to people who can see that field.
  - Editing a record, in its edit form or inline, never silently overwrites someone else's changes. Their changes to
    other fields are merged into your open form. If you both changed the same field, whoever saves second sees both
    values and chooses which one to keep.

### Languages and mobile

- **Six languages**: the interface is available in English, Spanish, French, German, Portuguese (Brazil) and
  Japanese. Everyone picks a language in _My settings_ (by default, the browser's), and dates, numbers and
  currencies follow it.
- **Translations** (Setup → _Translations_) translate the labels of objects, fields, picklist values, page layout
  sections and apps. Standard objects and apps come with built-in translations, which you can replace.
- **Mobile**: the layout adapts to phones and tablets. On small screens, the navigation moves into a drawer.
  - Browsers can **install titoForce as an app** (a progressive web app). Installed, it opens without a connection
    and shows a retry message until the server is reachable. Data is never stored offline.
  - **iOS and Android apps** wrap the same web app with Capacitor. See [Mobile apps](#mobile-apps).

### Business modules

| Area                     | Included                                                                                                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sales (CRM)              | Accounts, contacts, leads with lead scoring and **lead conversion**, opportunities with stages and forecast categories, products, quotes and quote lines, **sales forecast** (by month or owner) |
| Service                  | Cases with priority and SLA fields, knowledge base                                                                                                                               |
| Marketing                | Campaigns, **public web forms** that create leads or cases (web-to-lead, web-to-case)                                                                                            |
| Work (monday.com-style)  | Projects and work items on boards, calendars and timelines                                                                                                                       |
| People (Workday-style)   | Departments, employees, **org chart**, time off requests with manager approval, performance reviews, job requisitions and candidates                                             |
| Operations (ERP)         | See below                                                                                                                                                                        |

The **Operations** app covers order-to-cash, procure-to-pay and accounting, built from standard objects that can be
customized like any other:

- **Order management**: sales orders with order lines, and shipments. When a shipment ships or is delivered, its
  order's status follows. The order's owner hears when it ships, and finance is asked to invoice delivered orders.
- **Inventory**: warehouses, inventory items with a reorder point, and stock movements (receipts, shipments and
  adjustments). Stock on hand is the sum of the movements, and stock value is on hand times unit cost. The item's
  owner is notified when a movement leaves stock at or below the reorder point, also when a movement's quantity, type
  or item is changed or the movement is deleted. Each item's last movement is refreshed when movements change.
- **Procurement**: vendors, and **purchase orders** with lines that finance approves before they are sent. Goods
  receipts add stock and mark the order partially or fully received. Receipts cannot be edited or deleted.
- **Finance**: customer **invoices** with lines and tax, vendor bills, and payments that mark them paid or partially
  paid. When a payment is deleted or no longer applied to a document, that document goes back to partially paid, or
  to sent (invoices) or approved (bills) if nothing is paid; void documents stay void. Due dates follow the payment
  terms. The general ledger has a chart of accounts and journal entries, which only post when debits equal credits.
  Lines of posted entries cannot be changed.
- **Financials** page: open and overdue receivables and payables, aging, six months of cash flow and a trial
  balance, computed from the records each person can read. A section is omitted if a required object or field is unreadable.
- **Roles**: _Finance_ runs invoicing, payables, payments and the ledger, and approves purchase orders. _Operations_
  runs orders, inventory and purchasing, without access to the ledger. Sales roles manage sales orders, and sales and
  support roles can read stock and customer invoices.

On an older database, Operations installation is skipped with a warning if a custom object uses an Operations API
name or an existing role uses the ID `finance` or `operations`. Free the conflicting names and restart to retry.

### Email, calendars, phone and files

- **Email from the record page**, with attachments. Replies stay in the customer's thread.
  - People connect Gmail, Microsoft 365 or any IMAP mailbox in their settings, and send as themselves.
  - Without a connected mailbox, email goes out through the organization's SMTP relay, and replies go to the sender.
  - An email sent from somewhere else can be logged instead of sent.
- **Email templates** fill in an email's subject and message with the record's fields, the records it refers to, the
  recipient, the record owner and the sender, such as `{{ recipient.first_name }}`. Administrators share templates
  with everyone in Setup › _Email Templates_; people keep their own in My settings. Fields the sender cannot see stay
  empty.
- **Open and click tracking**, off until an administrator turns it on in Setup › _Email, Calendar & Phone_. Senders
  can then turn it off for each email. Opens and clicks are shown under the email on the timeline.
  - Opens are counted when the recipient's mail program loads a tiny image. Some programs load images without anyone
    reading (Apple Mail Privacy Protection, security scanners) and others block them, so opens are estimates.
  - Links in tracked emails go through `TITO_PUBLIC_URL`, which recipients must be able to reach.
- **Inbox sync** logs emails exchanged with contacts, leads, accounts and other records with an email address on their
  timelines, with their attachments.
  - A new mailbox is read from two weeks back.
  - Each person chooses whether mail from unknown senders is ignored, or creates a lead or a case.
- **Shared inboxes** such as support@ or sales@. An administrator connects the mailbox in My settings, then turns it
  into a shared inbox in Setup › _Shared inboxes_, with an owner and members.
  - The mailbox syncs as its owner. Email from known people is logged on their records, and email from unknown
    senders creates a case or a lead owned by the owner.
  - Members work through the email threads as conversations on the _Shared inbox_ page. They assign conversations,
    reply from the inbox's address and mark them done. A new email from the customer reopens a conversation and
    notifies the person it is assigned to.
- **Calendar sync** with Google Calendar and Microsoft 365 imports meetings with people in the CRM, from a month back
  to three months ahead.
  - Meetings scheduled in titoForce can be added to the calendar, with invitations to the attendees.
  - Meetings from any other calendar with an iCal address can be imported the same way, read-only.
  - Each person can create a private calendar link to their meetings, calls and tasks for Google Calendar, Outlook or
    Apple Calendar.
- **Phone calls through Twilio or Telnyx**:
  - Click to call: titoForce rings your phone first, then connects you once you press 1.
  - Calls to the company number ring the owner of the caller's record. A missed call stays open as a call-back
    reminder, and the person it rang is notified.
  - Calls are logged with their direction, outcome and duration.
- **Text messages (SMS)** from the record page, through the same provider and number. Texts are logged as SMS
  activities with their delivery status, and the sender is notified when one is not delivered.
  - A reply is logged on the record last texted at that number, and notifies the person who sent that text. Otherwise
    it goes on the record with that phone number and notifies its owner. Texts from unknown numbers go to the first
    administrator.
  - Numbers that reply STOP (or UNSUBSCRIBE, CANCEL, END, QUIT…) are not texted again until they reply START. Pictures
    and other media in a reply are noted but not saved.
- **Files** can be uploaded to any record and attached to emails. They are kept in the database, or in Amazon S3 or
  other S3-compatible object storage (see [File storage](#file-storage)).

### Automation and approvals

- **Record-triggered automations** run when a record is created, updated, saved or deleted.
  - An automation can watch specific fields and have entry conditions.
  - Actions: update the record, update a related record, create a record, notify users, run an AI agent, call a
    webhook, or submit for approval.
  - Templates such as `{{record.name}}`. Run history for every execution.
- **Approval processes**:
  - Entry criteria.
  - Approver chosen as a fixed user or from a field, for example the employee's manager.
  - Actions on submit, approve and reject.
  - An approvals inbox, plus approve, reject and recall from the record page.

### Analytics

- **Reports**: filter, group by a field or a date interval, then count, sum, average, minimum or maximum.
  - Eight chart types: bar, column, line, pie, donut, KPI, table and funnel.
- **Dashboards** built from reports. Every app has one on its home page.

### AI agents

- **Seven built-in agents**:
  - titoForce Copilot: a general assistant for every app.
  - Lead Qualifier: runs automatically on new leads.
  - Service Triage: runs automatically on new cases.
  - Deal Coach.
  - HR Assistant.
  - Project Manager.
  - Operations Assistant: reports on stock, orders, invoices and bills, and drafts purchase orders, sales orders and
    invoices. Its changes wait for a person's approval.
- **Ask AI** in the header opens an assistant panel on any page. Choose an active agent and chat with it.
  - On a record page, _Ask AI_ and _Summarize with AI_ give the agent the record as context.
  - The panel docks beside the page on screens at least 1280px wide, and overlays it on narrower screens.
  - The **Agents** page keeps your past conversations with each agent.
- **You can build your own agent** in Setup: write its instructions, pick from 17 tools, and set its autonomy.
  - Tools let an agent search, query, aggregate, read the timeline, search knowledge, score leads, create and update
    records, log activities, convert leads, submit approvals and notify people.
- **Autonomy levels**:
  - _Read only_.
  - _Approval required_: write actions wait in the approvals inbox until a person approves them.
  - _Autonomous_.
- **Agents never bypass security**:
  - In chat, an agent acts with the permissions of the user it is helping.
  - When an automation runs an agent, it acts as the dedicated "titoForce AI" user and its role.
  - Every run records its steps and tool calls, and every change appears on the record timeline.
- **Providers**: any OpenAI-compatible API (OpenAI, Azure OpenAI, Ollama, vLLM and others), Anthropic, or AWS Ergo
  (Amazon Ergo 1.0 on Amazon Bedrock). See [AI providers](#ai-providers) for setup.
  - Until a provider is configured, agents use a built-in offline rules engine. It handles common requests such as
    "show open deals over 50k closing this quarter", "total pipeline by stage", "summarize Acme Corporation",
    "qualify all new leads" and "log a call with Acme about renewal". It is useful for demos and tests, but it is not
    a language model.

## Quick start

You need **Node.js 24 or newer**. TypeScript runs natively, so there is no compile step for the server.

```bash
git clone https://github.com/charles2ke/titoForce.git
cd titoForce
npm install
npm run build      # builds the web app
npm start          # http://127.0.0.1:3000
```

On first start, the server creates `data/titoforce.db` (SQLite) and loads a demo company. Every demo user's password
is `titoforce`.

| User                         | Role             | Good for trying                                                   |
| ---------------------------- | ---------------- | ----------------------------------------------------------------- |
| `admin@titoforce.example`    | Administrator    | Setup: objects, fields, roles, apps, automations, agents          |
| `maria@titoforce.example`    | Sales manager    | Pipeline, forecast, approvals for quote discounts                 |
| `james@titoforce.example`    | Sales rep        | Own-record security, deal coaching                                |
| `priya@titoforce.example`    | Sales rep        | A second rep's pipeline, a pending quote discount request         |
| `sofia@titoforce.example`    | Support agent    | Cases, knowledge, service triage                                  |
| `liam@titoforce.example`     | Marketing        | Campaigns and web forms                                           |
| `hannah@titoforce.example`   | HR manager       | Employees, org chart, time off and requisition approvals          |
| `noah@titoforce.example`     | Employee         | Self-service time off, HR assistant                               |
| `benjamin@titoforce.example` | Finance          | Financials, invoices, vendor bills and purchase order approvals   |
| `mateo@titoforce.example`    | Operations       | Sales orders, shipments, stock and purchase orders                |

For development, `npm run dev` starts the API with auto-restart and the Vite dev server on http://localhost:5173,
which forwards `/api` requests to the API on `TITO_PORT`. Set `TITO_WEB_PORT` to run Vite on another port. Run
`npm run db:reset` to delete the local database, and those of any other organizations, and start over.

To try a second organization, create one with demo data, then enter its ID (`acme`) on the sign-in page. The
command prints the administrator's generated password.

```bash
npm run orgs -- create acme --name "Acme Inc" --admin-email ada@acme.example --demo
```

## Configuration

Settings are environment variables, or a `.env` file in the repository root. Variables already set in the environment
take precedence. [`.env.example`](.env.example) documents every server option. The most important ones:

| Variable                                  | Default                                                    | Purpose                                                                                |
| ----------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `TITO_PORT`, `TITO_HOST`                  | `3000`, `127.0.0.1`                                        | Where the server listens (use `0.0.0.0` in containers)                                 |
| `TITO_DATABASE_URL`                       | `data/titoforce.db` in the repository root                 | `sqlite:/path/to/file.db` or `postgres://user:pass@host:5432/db`                       |
| `TITO_SEED_DEMO`                          | `true` unless `NODE_ENV=production`                        | Load the demo company on first start                                                   |
| `TITO_ADMIN_EMAIL`, `TITO_ADMIN_PASSWORD` | `admin@titoforce.example`, `titoforce` (demo) or generated | First administrator, created on first start only. A generated password is printed once |
| `TITO_TRUST_PROXY`                        | `false`                                                    | Set to `true` only when direct server access is blocked and trusted proxies overwrite client-supplied forwarding headers |
| `TITO_PUBLIC_URL`                         | the address of each request                                | Public address of titoForce, such as `https://crm.example.com`, used in single sign-on URLs. With several organizations, the default organization's address: see [Organizations](#organizations) |
| `TITO_SECRET_KEY`                         | none                                                       | Encrypts two-factor secrets and SSO client secrets stored in the database. Keep it stable: changing or removing it makes stored secrets unreadable |
| `TITO_ALLOW_SIGNUP`                       | `false`                                                    | Let anyone create an organization on the sign-up page                                  |
| `TITO_BASE_DOMAIN`                        | none                                                       | Organizations by subdomain: with `crm.example.com`, `acme.crm.example.com` is organization `acme` |
| `TITO_CORS_ORIGINS`                       | none                                                       | Origins that may call the API, such as the [mobile apps](#mobile-apps)                 |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL`       | none, `https://api.openai.com/v1`                          | OpenAI or any OpenAI-compatible endpoint                                               |
| `ANTHROPIC_API_KEY`                       | none                                                       | Anthropic                                                                              |
| `AWS_BEARER_TOKEN_BEDROCK`, `AWS_REGION`  | none, `us-west-2`                                          | AWS Ergo on Amazon Bedrock, with `TITO_AI_PROVIDER=ergo`                               |
| `TITO_AI_PROVIDER`, `TITO_AI_MODEL`       | auto-detected, see [AI providers](#ai-providers)           | Choose `openai`, `anthropic`, `ergo` or `offline`, and the model                       |

To store the SQLite database elsewhere, use an absolute path. Relative paths resolve from the server's working
directory, which is `apps/server` under the npm scripts.

### Organizations

Each organization has an ID, such as `acme`, that appears in its addresses:

- With `TITO_BASE_DOMAIN=crm.example.com`, organization `acme` is at `https://acme.crm.example.com`. DNS and the TLS
  certificate must cover the subdomains (`*.crm.example.com`).
- Otherwise, organizations share the server's address, and people enter their organization's ID on the sign-in page.
  Addresses starting with `/org/<ID>` open a given organization: `https://crm.example.com/org/acme/settings` opens
  _My settings_ in `acme`.
- API clients can also name the organization with the `X-Tito-Org` header or the `org` query parameter.

Addresses given to other systems name the organization the same way. `TITO_PUBLIC_URL` is the default organization's
address, and other organizations, sandboxes included, add `/org/<ID>` to it or use their subdomain:

- **Single sign-on**: register each organization's own redirect URI, or SAML addresses, with its identity provider.
  Setup → _Single sign-on_ shows them. A sandbox copies production's providers, but they only work in the sandbox
  once the identity provider accepts the sandbox's addresses too.
- **Calendar links**, and links to records in calendar invitations, include the organization.
- **Google and Microsoft** are the exception: every organization uses the default organization's redirect URIs, so
  they are registered once. Each sign-in then returns to the organization it started from.

The SMTP relay (`TITO_SMTP_URL`) and the phone number (Twilio or Telnyx) belong to the server's operator, so only the
default organization uses them. In other organizations, people send email through the mailboxes they connect, and
phone calls and text messages are not available.

The default organization's mailboxes and calendars sync in the background all the time. Those of other organizations
sync while the organization is in use: from its first request until nobody has used it for 10 minutes.

### AI providers

Setting `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` switches agents from the offline engine to that provider. If both are
set, OpenAI is used unless `TITO_AI_PROVIDER=anthropic`. AWS Ergo is used only with `TITO_AI_PROVIDER=ergo`, because
other Amazon Bedrock tools read the same key variable. `TITO_AI_PROVIDER=offline` keeps agents offline even when a
key is set. Agents rely on tool calling, so choose a model that supports it.

- **OpenAI**: set `OPENAI_API_KEY`. The model defaults to `gpt-4.1-mini`.
- **Anthropic**: set `ANTHROPIC_API_KEY`. The model defaults to `claude-sonnet-4-5`.
- **AWS Ergo** (Amazon Ergo 1.0 on Amazon Bedrock): set `TITO_AI_PROVIDER=ergo`, `AWS_BEARER_TOKEN_BEDROCK` to an
  Amazon Bedrock API key, and `AWS_REGION` (`AWS_DEFAULT_REGION` also works; the default is `us-west-2`). Requests go
  to Bedrock's OpenAI-compatible API at `https://bedrock-runtime.<region>.amazonaws.com/openai/v1/chat/completions`.
  - **API key**: titoForce reads it at startup. Short-term keys expire within 12 hours, so either restart titoForce
    with a new one before then, or use a long-term key from the Bedrock console (some accounts deactivate those
    automatically, which shows up as authentication errors in agent runs). The key's AWS identity needs
    `bedrock:InvokeModel` and `bedrock:InvokeModelWithResponseStream` on the Amazon Ergo 1.0 inference profiles and
    foundation model. To use AWS credentials, such as an IAM role, instead, see
    [AWS credentials for Amazon Bedrock](#aws-credentials-for-amazon-bedrock).
  - **Model**: `global.amazon.ergo-1.0` by default, which AWS may run in any commercial Region. To keep requests in
    US Regions, set `TITO_AI_MODEL=us.amazon.ergo-1.0`. The base model ID, `amazon.ergo-1.0`, can't be called.
  - **Output limit**: the model always reasons, and reasoning counts toward the output limit. titoForce allows 16,384
    output tokens per call. Bedrock reserves a request's whole limit against the account's quota, so a higher
    `TITO_AI_MAX_TOKENS` lets fewer requests run at once, and below about 8,192 the model can run out before it
    answers.
  - **Reasoning effort**: `TITO_AI_REASONING_EFFORT` can be `low`, `medium` (the model's default), `high`, `xhigh` or
    `max`.
  - **Private network**: set `AWS_ENDPOINT_URL_BEDROCK_RUNTIME` to a Bedrock VPC endpoint, such as
    `https://vpce-<id>.bedrock-runtime.<region>.vpce.amazonaws.com`.
- **Other OpenAI-compatible APIs**, such as vLLM or Azure OpenAI's v1 API
  (`https://<resource>.openai.azure.com/openai/v1`): also set `OPENAI_BASE_URL` and `TITO_AI_MODEL` (on Azure, the
  deployment name). Requests go to `{OPENAI_BASE_URL}/chat/completions`, with the key sent as a bearer token.
- **Local servers without a key**, such as Ollama: set `TITO_AI_PROVIDER=openai`,
  `OPENAI_BASE_URL=http://localhost:11434/v1` and a `TITO_AI_MODEL` the server provides. Without
  `TITO_AI_PROVIDER`, agents stay offline.

- **AWS AI Factories and other Amazon Bedrock models**: see below.

Setup → _Agents_ and Settings show the host that model calls go to, next to the provider and model, so an
administrator can check where prompts are sent.

Two settings apply to every provider that supports them:

- `TITO_AI_MAX_TOKENS` limits the output of each model call, reasoning included. Unset, OpenAI-compatible APIs use their
  own default, Anthropic gets 2,048 and AWS Ergo 16,384. If the limit cuts a response off before it answers or while
  it calls a tool, the run fails with an error that says so, and no tool is called.
- `TITO_AI_REASONING_EFFORT` is sent as `reasoning_effort` to OpenAI-compatible APIs, including AWS Ergo. Leave it
  unset for models that don't reason, since they reject it.

#### AWS credentials for Amazon Bedrock

With `TITO_AI_AUTH=aws-iam`, titoForce signs short-term Amazon Bedrock API keys with AWS credentials instead of
reading a key, using [`@aws/bedrock-token-generator`](https://www.npmjs.com/package/@aws/bedrock-token-generator).
Credentials come from the AWS SDK's default chain: `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`, `AWS_PROFILE` and
shared config (SSO included), web identity, and container or EC2 instance roles. Each token is requested for an hour
and reused until 5 minutes before it, or the temporary credentials that signed it, expire; then a new one is signed,
so agents keep working without a restart. The token is signed for `AWS_REGION` (default `us-west-2`).

It works with `TITO_AI_PROVIDER` set to `ergo`, `anthropic` or `openai`, and must name one of them. Any API key
variable is then ignored, and the providers call Amazon Bedrock unless their base URL is set:

- `ergo`: as above, `{Bedrock endpoint}/openai/v1`.
- `anthropic`: Bedrock's Anthropic Messages API, `{Bedrock endpoint}/anthropic/v1/messages`, with the token in
  `x-api-key`. `ANTHROPIC_BASE_URL` overrides the base URL.
- `openai`: Bedrock's OpenAI-compatible API, `{Bedrock endpoint}/openai/v1/chat/completions`, with the token as a
  bearer token. `OPENAI_BASE_URL` overrides the base URL.

The Bedrock endpoint is `AWS_ENDPOINT_URL_BEDROCK_RUNTIME` if set, otherwise
`https://bedrock-runtime.<AWS_REGION>.amazonaws.com`. The AWS identity needs `bedrock:CallWithBearerToken` as well
as `bedrock:InvokeModel` on the models. Set `TITO_AI_MODEL` to a Bedrock model or inference profile ID, since the
`anthropic` and `openai` defaults are not Bedrock IDs.

#### AWS AI Factories

An [AWS AI Factory](https://aws.amazon.com/about-aws/global-infrastructure/ai-factories/) serves Claude and OpenAI
models through Amazon Bedrock inside your own data center. To keep every agent model call there, point titoForce at
the factory's Bedrock endpoint:

```sh
# Claude, through the Anthropic Messages API
TITO_AI_PROVIDER=anthropic
TITO_AI_AUTH=aws-iam                    # or ANTHROPIC_API_KEY=<Bedrock API key> and ANTHROPIC_BASE_URL=<endpoint>/anthropic/v1
AWS_REGION=<the factory's Region>
AWS_ENDPOINT_URL_BEDROCK_RUNTIME=https://<the factory's Bedrock runtime endpoint>
TITO_AI_MODEL=<Bedrock model ID of a Claude model>
TITO_AI_MAX_TOKENS=4096                 # optional; Anthropic defaults to 2,048

# OpenAI models, through the OpenAI-compatible API
TITO_AI_PROVIDER=openai
TITO_AI_AUTH=aws-iam                    # or OPENAI_API_KEY=<Bedrock API key> and OPENAI_BASE_URL=<endpoint>/openai/v1
AWS_REGION=<the factory's Region>
AWS_ENDPOINT_URL_BEDROCK_RUNTIME=https://<the factory's Bedrock runtime endpoint>
TITO_AI_MODEL=<Bedrock model ID of an OpenAI model>
TITO_AI_MAX_TOKENS=16384                # optional; reasoning models count reasoning toward it
```

Then check that Setup → _Agents_ shows the factory's host as the endpoint. Which APIs Bedrock offers varies by
model, so use the one AWS documents for the model you choose.

- **Private CA**: if the factory's endpoint uses a certificate from a private CA, start titoForce with
  `NODE_EXTRA_CA_CERTS=/path/to/ca.pem` (an environment variable of the process; the `.env` file is read too late for
  it). The built-in `fetch` that makes model calls honours it.
- **AWS Ergo** is not among the models AWS lists for AI Factories. Running it there would mean serving its open
  weights yourself, e.g. with vLLM, and pointing `OPENAI_BASE_URL` at that server.
- **No separate `bedrock` provider**: the `anthropic` and `openai` providers already speak the APIs Bedrock offers
  for these models, so titoForce reuses them rather than adding a provider for Bedrock's own Converse API.

**What was verified**: none of this has been tested against an AWS AI Factory or live Amazon Bedrock. AWS's public AI
Factory pages don't document the endpoint hostnames, API paths or authentication inside a factory, so they are all
configurable. The request URLs, headers and token format, the token refresh and the status display are tested
against mocked APIs and fake AWS credentials. That Node.js's `fetch` trusts a CA added with `NODE_EXTRA_CA_CERTS` was
checked locally against an HTTPS server with a self-signed CA (Node.js 24).

### Email, calendars and phone

Providers are configured with environment variables. **Setup › Email, Calendar & Phone** shows which ones are
configured, and the redirect and webhook URLs to register with each provider. People then connect their own mailboxes
and calendars, and add their phone number, in **My settings**.

| Variable                                                                            | Default                   | Purpose                                                                                                                                                |
| ----------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TITO_PUBLIC_URL`                                                                   | `http://localhost:<port>` | The address people and providers reach titoForce at, such as `https://crm.example.com`. Used in OAuth redirects, webhooks, calendar and tracked links  |
| `TITO_SECRET_KEY`                                                                   | none                      | Encrypts stored credentials. **Required in production**, where accounts cannot be connected without it                                                 |
| `TITO_SMTP_URL`, `TITO_EMAIL_FROM`                                                  | none                      | Organization relay for people without a connected mailbox, such as `smtps://user:pass@smtp.example.com:465` and `crm@example.com`                      |
| `TITO_GOOGLE_CLIENT_ID`, `TITO_GOOGLE_CLIENT_SECRET`                                | none                      | Gmail and Google Calendar                                                                                                                              |
| `TITO_MICROSOFT_CLIENT_ID`, `TITO_MICROSOFT_CLIENT_SECRET`, `TITO_MICROSOFT_TENANT` | none, none, `common`      | Outlook mail and calendar in Microsoft 365                                                                                                             |
| `TITO_TWILIO_ACCOUNT_SID`, `TITO_TWILIO_AUTH_TOKEN`, `TITO_TWILIO_NUMBER`           | none                      | Phone calls and text messages through Twilio. The number is in international format, such as `+14155550100`                                            |
| `TITO_TELNYX_API_KEY`, `TITO_TELNYX_PUBLIC_KEY`, `TITO_TELNYX_NUMBER`               | none                      | Phone calls and text messages through Telnyx: an API key, the public key that checks webhook signatures, and the number                                |
| `TITO_TELNYX_ACCOUNT_SID`, `TITO_TELNYX_APP_ID`                                     | none                      | The Telnyx account ID (a UUID) and the ID of the TeXML application the number is assigned to. Telnyx needs all five                                    |
| `TITO_TELEPHONY_PROVIDER`                                                           | `twilio` if configured    | `twilio` or `telnyx`: when both are configured, the one that places calls and sends texts. Calls and texts to either number are answered               |
| `TITO_SMS`                                                                          | `true`                    | `false` turns text messages off, for example when the number cannot send them                                                                          |
| `TITO_DEFAULT_CALLING_CODE`                                                         | none                      | Country calling code for phone numbers written without one, such as `1` or `44`. Without it, only numbers starting with `+` or `00` can be called      |
| `TITO_SYNC_INTERVAL_MINUTES`                                                        | `5`                       | Minutes between background syncs of mailboxes and calendars. `0` turns background sync off                                                             |
| `TITO_ATTACHMENT_MAX_MB`                                                            | `10`                      | Largest file that can be uploaded or attached. Larger attachments of synced emails are not saved. An email's attachments are limited to 20 MB in total |
| `TITO_ALLOW_PRIVATE_NETWORK`                                                        | `false`                   | Lets people connect mail servers and calendar addresses on private networks. For local testing only                                                    |

- **Secret key**: use a long random value, for example from `openssl rand -base64 32`, and keep it. If it changes,
  stored credentials can no longer be decrypted, and people have to connect their accounts again. Without a key
  outside production, credentials are encrypted with a generated key that is stored in the database.
- **Google**: in Google Cloud, enable the Gmail API and the Google Calendar API. Create an OAuth client of type
  "Web application" with the redirect URI `<TITO_PUBLIC_URL>/api/integrations/oauth/google/callback`. titoForce asks
  for the `gmail.send`, `gmail.readonly` and `calendar.events` scopes. Google treats `gmail.readonly` as a restricted
  scope: unless the OAuth app is internal to your Google Workspace organization, Google has to verify it before it
  can be used widely.
- **Microsoft 365**: register an app in Microsoft Entra ID with a client secret and the Web redirect URI
  `<TITO_PUBLIC_URL>/api/integrations/oauth/microsoft/callback`. Add the delegated permissions `User.Read`,
  `Mail.Read`, `Mail.Send`, `Calendars.ReadWrite` and `offline_access`. The default tenant, `common`, needs an app
  that accepts accounts in any organizational directory. For an app limited to your organization, set
  `TITO_MICROSOFT_TENANT` to your tenant ID. Emails sent through Microsoft 365 can be at most about 3 MB, including
  attachments.
- **IMAP mailboxes** need no server configuration. People enter their IMAP server, and optionally an SMTP server to
  send email, and titoForce signs in to both before saving. Unless `TITO_ALLOW_PRIVATE_NETWORK` is set, passwords are
  only sent over TLS, and only the standard mail ports are allowed: 143 and 993 for IMAP, and 25, 465, 587 and 2525
  for SMTP.
- **Shared inboxes** need no server configuration either. An administrator connects the shared address itself in My
  settings, signed in as support@… through Gmail, Microsoft 365 or IMAP with an SMTP server: titoForce reads and sends
  as that mailbox, not through someone's delegated access. Setup › _Shared inboxes_ then hands the mailbox to the
  owner, who must be able to create activities and the cases or leads for unknown senders. Email from the last two
  weeks is read again with the inbox's rules. Deleting the shared inbox gives the mailbox back to the owner as a
  personal mailbox. Its conversations are deleted, but its email stays on the records.
- **Twilio**: point the "A call comes in" webhook of a voice-capable number at
  `<TITO_PUBLIC_URL>/api/telephony/twilio/voice`, and its "A message comes in" webhook at
  `<TITO_PUBLIC_URL>/api/telephony/twilio/sms` (both HTTP POST). Twilio signs its requests over these URLs, so
  `TITO_PUBLIC_URL` must match the address configured in Twilio exactly.
- **Telnyx**: create a TeXML application whose voice webhook is `<TITO_PUBLIC_URL>/api/telephony/telnyx/voice` and
  status callback is `<TITO_PUBLIC_URL>/api/telephony/telnyx/status` (both POST), and a messaging profile whose inbound
  webhook is `<TITO_PUBLIC_URL>/api/telephony/telnyx/sms`. Assign the number to both.
  - `TITO_TELNYX_APP_ID` is the TeXML application's ID. `TITO_TELNYX_ACCOUNT_SID` is the Telnyx account's ID, a UUID
    (not a Twilio `AC…` SID), and must be the account that owns the API key.
  - `TITO_TELNYX_PUBLIC_KEY` is the base64 public key in Mission Control under _Account Settings › Keys &
    Credentials › Public Key_. Telnyx signs the body of each webhook with it, and webhooks older than 5 minutes are
    refused, so keep the server's clock accurate.
  - Telnyx refuses texts that need more than 10 parts (1,530 characters, or 670 with emoji or letters outside the GSM
    alphabet) unless the messaging profile splits long messages.
- **Phone calls**, through either provider:
  - Click to call rings the person's own phone. Once they press 1, the provider calls the customer from the company
    number.
  - Calls to the company number ring the owner of the caller's record. Unknown callers, and owners without a phone
    number, fall back to the first administrator.
  - If voicemail answers a forwarded call, the call is logged as answered.
- **Text messages** need a number that can send them, and in the United States a number registered for A2P 10DLC
  (or a verified toll-free number): carriers block texts from unregistered local numbers. Each person can send 60
  texts an hour, of up to 1,600 characters.
- **Calendar links** list a person's meetings, calls and tasks from 90 days back to a year ahead. Calendar apps
  refresh subscriptions on their own schedule, often only every few hours.

### File storage

Files are kept in the database unless `TITO_FILE_STORAGE=s3`, which stores new files in a bucket of Amazon S3 or of
an S3-compatible service such as MinIO, Cloudflare R2, Backblaze B2, Wasabi or Ceph.

| Variable                                                                      | Default                                         | Purpose                                                                                                                                        |
| ----------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `TITO_FILE_STORAGE`                                                           | `database`                                      | `database` or `s3`: where new files are stored                                                                                                 |
| `TITO_S3_BUCKET`                                                              | none                                            | The bucket. Required with `s3`                                                                                                                 |
| `TITO_S3_REGION`                                                              | `AWS_REGION`, `AWS_DEFAULT_REGION`, `us-east-1` | The bucket's region. Cloudflare R2 uses `auto`                                                                                                 |
| `TITO_S3_ENDPOINT`                                                            | Amazon S3                                       | The address of an S3-compatible service, such as `http://minio:9000` or `https://<account ID>.r2.cloudflarestorage.com`                        |
| `TITO_S3_FORCE_PATH_STYLE`                                                    | `true` with an endpoint, otherwise `false`      | `true` addresses the bucket in the path (`<endpoint>/<bucket>/…`), `false` in the host name (`<bucket>.<endpoint>/…`)                          |
| `TITO_S3_PREFIX`                                                              | none                                            | A folder for titoForce's objects in a shared bucket, such as `crm`                                                                             |
| `TITO_S3_ACCESS_KEY_ID`, `TITO_S3_SECRET_ACCESS_KEY`, `TITO_S3_SESSION_TOKEN` | none                                            | An access key, with a session token for temporary credentials. Without one, the AWS default credential chain is used, such as an instance role |

- **Objects** are named `<organization ID>/<record ID>/<file ID>` after the prefix, so organizations and sandboxes never
  share or delete each other's objects. titoForce serves every download itself after checking record permissions, so
  the bucket stays private and needs no public access, CORS rules or presigned URLs.
- **Permissions**: `s3:PutObject`, `s3:GetObject` and `s3:DeleteObject` on the objects under the prefix, and
  `s3:ListBucket` on the bucket. Listing finds the files of deleted records and organizations, and a daily sweep
  deletes objects left without a file, such as those of failed uploads, once they are an hour old.
- **Existing files stay where they are.** The server reads files from both places, so new files go to the bucket as
  soon as `TITO_FILE_STORAGE=s3` is set. To move the files already in the database, run
  `npm run files -- migrate --to s3`. To go back, run `npm run files -- migrate --to database` with `TITO_S3_*` still
  set, switch the server to `TITO_FILE_STORAGE=database`, then run the command again for the files uploaded
  meanwhile. Until they are moved back, files in the bucket cannot be opened (HTTP 503).
  - The command moves the files of every organization and sandbox, or of one with `--org <ID>`. Each file is moved
    in its own transaction, so the server can keep running, and the command can be interrupted and run again.
  - Files whose contents are missing, or whose object no longer matches the checksum recorded on upload, are left
    where they are. The command lists them and exits with an error.
- **Sandboxes**: _Full copy_ sandboxes read production's files in the bucket rather than copying them, and never
  delete them. A file deleted in production can no longer be opened in sandboxes copied before. When files move back
  to the database, sandboxes go first and get their own copy: `--org` then includes the organization's sandboxes,
  and the organization waits while one of them is being created or refreshed. If one starts meanwhile, the command
  stops: run it again once the sandbox is ready.

### PostgreSQL

SQLite (built into Node.js) is the default. For PostgreSQL, set `TITO_DATABASE_URL=postgres://…`. The schema is
created on first start, and the same migrations run on both databases. On PostgreSQL, `npm run db:reset` drops every
titoForce table and organization schema, so it only runs when confirmed: `npm run db:reset -- --yes`.

## Mobile apps

**Installable web app.** Production builds (`npm run build`) include a web app manifest and a service worker, so
browsers can install titoForce: _Install app_ in Chrome and Edge, or _Share_ → _Add to Home Screen_ in Safari on iOS.
The service worker caches the app itself, never API data.

**iOS and Android apps.** `apps/mobile` packages the web app with [Capacitor](https://capacitorjs.com). The native
projects are generated on your machine rather than committed. Building them needs Android Studio, or Xcode on macOS.

```bash
npm run build              # in the repository root: build the web app
cd apps/mobile
npx cap add android        # once (or: npx cap add ios)
npm run assets             # app icons and splash screens from apps/mobile/assets
npm run sync               # after each change to the web app: rebuild it and copy it into the native projects
npm run android            # open the project in Android Studio (or: npm run ios, for Xcode)
```

Before publishing your own build, change `appId` and `appName` in `apps/mobile/capacitor.config.json`.

On first launch, the app asks for the server's address, then shows the usual sign-in page. The server must:

- use **HTTPS** with a trusted certificate, because iOS and Android block plain HTTP by default;
- allow the apps' origins: `TITO_CORS_ORIGINS=capacitor://localhost,https://localhost` (iOS, Android).

The apps send bearer tokens instead of cookies, and keep a separate session for each organization. Single sign-on is
not available in the apps yet: people sign in with their password, and their two-factor code if they use one.

## Architecture

```
apps/
  server/   Fastify API (Node.js, native TypeScript)
    src/db/          SQLite and PostgreSQL adapters, schema and versioned migrations
    src/tenancy/     organizations and sandboxes: a database for each, copies and deployments
    src/routes/      HTTP API routes, and the WebSocket for real-time updates
    src/platform/    metadata, records, query builder, users and roles, sharing rules, two-factor
                     authentication, single sign-on (OIDC, SAML), list views, page layouts, translations,
                     CSV import, notifications, real-time updates
    src/automation/  automation engine, actions, approval processes
    src/analytics/   reports, dashboards
    src/ai/          agent runtime, tools, providers (OpenAI-compatible, Anthropic, AWS Ergo), offline rules engine
    src/modules/     lead conversion, forecast, org chart, web forms, financial statements
    src/integrations/ email (Gmail, Microsoft Graph, IMAP/SMTP), templates, open and click tracking, shared inboxes,
                     calendar sync and links, Twilio and Telnyx calls and text messages, files (database or S3)
    src/seed/        standard objects, roles, apps, agents and the demo company
    src/i18n/        built-in translations of the standard objects and apps
    src/cli/         database reset (`npm run db:reset`), organizations (`npm run orgs`) and file storage
                     (`npm run files`)
  web/      React 19, Vite, Tailwind CSS 4, TanStack Query, Recharts; interface text in src/i18n/messages/
  mobile/   Capacitor project for the iOS and Android apps
packages/
  shared/   types and pure logic shared by server and web (formulas, filters, validation)
scripts/    development runner (`npm run dev`)
e2e/        Playwright end-to-end tests
```

- **Records** are stored generically. A `records` table holds a JSON document per record (`JSONB` on PostgreSQL),
  and object and field definitions live in metadata tables.
  - The query builder compiles filters, sorting, search and aggregates into SQL for each database dialect.
  - Formula and roll-up fields are calculated by the platform.
- **Every write goes through one service.** People, automations, approvals and agents all use it, so validation,
  security, field history, automations and timeline entries apply the same way everywhere.
  - An update can name the version it started from (`expectedUpdatedAt`). If someone has changed the same fields
    since, it is refused with their changes; changes to other fields go through.
  - After each change, the server tells the connected users who can read the record, sending only its ID. Their
    browsers then reload what they show.
- **Each organization has its own database.** On SQLite it is a file in a folder next to the main database
  (`titoforce-orgs/` for `titoforce.db`); on PostgreSQL, a schema in the same database.
  - The default organization uses `TITO_DATABASE_URL` itself, which also lists the other organizations.
  - A request's organization comes from an `/org/<ID>` path prefix, the `X-Tito-Org` header or `org` query
    parameter, its subdomain (with `TITO_BASE_DOMAIN`), or its bearer token. Databases unused for 10 minutes are
    closed and reopened on the next request.
- **Agents run as background jobs.** The API returns a run ID straight away and the UI polls for the result. Runs
  are capped at a fixed number of model steps and tool calls, and automation chains have a depth limit, so agents
  and automations cannot trigger each other forever.

## Testing

```bash
npm run typecheck   # all workspaces, plus scripts and e2e
npm test            # unit and integration tests (shared + server, in-memory SQLite)
npm run i18n:check  # translations: placeholders, plural forms and no empty messages
npm run e2e         # builds the web app, then runs Playwright against a fresh demo database
```

- **Translations**: the typecheck makes sure every language has the same messages as English (in
  `apps/web/src/i18n/messages/`). `npm run i18n:check` checks what types cannot.
- **Browsers**: end-to-end tests need a browser. Install one with `npx playwright install chromium`, or set
  `PW_CHANNEL=chrome` to use an installed Google Chrome. Named screenshots of key screens are written to
  `e2e/screenshots/`.
- **PostgreSQL**: to run the server tests or the end-to-end tests against PostgreSQL, set
  `TITO_TEST_DATABASE_URL=postgres://…` or `E2E_DATABASE_URL=postgres://…`. Tests create their own schemas and drop
  them when they finish.
- **Integrations** are tested without the real providers. Server tests replace Google, Microsoft, Twilio, Telnyx and
  S3 with a mocked `fetch`, and mail servers with fakes. End-to-end tests use a local SMTP relay, a local IMAP
  mailbox, a local calendar server and webhooks signed like Twilio's (`e2e/fakes.ts`).
- **CI**: GitHub Actions runs typechecks, the translation check and tests on Node 24 and 26, the server tests on
  PostgreSQL 17, and the Playwright suite. Screenshots and the Playwright report are uploaded as artifacts.

## Security notes

- **Disable demo data in production.** Demo users share a well-known password. The demo company is only loaded
  automatically when `NODE_ENV` is not `production`; set `TITO_SEED_DEMO=false` for any real deployment.
- **Sessions** last 7 days and use HttpOnly, SameSite=Lax cookies, which are Secure in production. API clients can
  sign in with `"issueToken": true` and send the returned token as `Authorization: Bearer <token>`.
- **Two-factor authentication** uses time-based codes (TOTP) from an authenticator app, and 10 single-use recovery
  codes. When a role requires it, its users set it up at their next password sign-in. Turning it on, in settings or
  while signing in, signs the user out everywhere else. Changing a password or deactivating a user ends sign-ins that
  are still waiting for a code. Administrators can reset it for a user who lost their device.
- **Single sign-on**:
  - **Linking accounts:** the first sign-in through a provider links to the user with the same email address,
    including administrators. Only connect identity providers you trust to verify email addresses. Set _Allowed
    domains_ to limit which addresses a provider accepts.
  - **Two-factor authentication** for single sign-on users is up to the identity provider; titoForce does not ask for
    its own second factor. Users created on first sign-in have no password.
  - **Sign-ins must start in titoForce.** SAML sign-ins started at the identity provider are not accepted, and
    signing out does not sign out of the identity provider.
  - **Public address:** set `TITO_PUBLIC_URL` when titoForce runs behind a proxy, so the addresses registered with the
    identity provider match. Each organization, sandboxes included, has its own addresses (see
    [Organizations](#organizations)).
- **Field permissions and sharing** apply everywhere records are read or changed: the API, search, reports, list
  views, related lists, exports and agents. Roles with Setup access ignore field permissions. Changes to roles,
  objects and fields are rejected when they would show a role a hidden value through a record name, a formula or a
  roll-up (including the roll-up's filter and relationship); sensitive fields count as hidden for roles that cannot
  view them. Sharing never grants delete access, edit access also needs the role's own edit permission, and only the
  owner, or a role that can read and edit all records of the object, can change a record's owner.
- **Secrets at rest:** set `TITO_SECRET_KEY` to encrypt two-factor secrets and SSO client secrets in the database.
  Without it they are stored unencrypted, and a production server logs a warning at startup.
- **Organizations are separated by database.** Users, sessions and records live in each organization's own
  database, so a session only works in the organization where it was created.
- **Sign-up is off by default.** With `TITO_ALLOW_SIGNUP=true`, anyone who can reach the server can create an
  organization, and with it a database. Sign-ups are limited to 10 per client IP per hour.
- **Sandboxes copy production's users, including their password hashes, two-factor secrets and single sign-on
  identities**, and _Full copy_ sandboxes copy every record too. Only administrators can create them, but anyone who
  could sign in to production when a sandbox was copied can sign in to it, with the password they had then.
  - Connected mailboxes and calendars, and calendar links, are not copied, so a sandbox never syncs or sends
    anyone's email.
  - Automations run in sandboxes as they do in production, webhook actions included. Change webhook URLs in a
    sandbox when its tests must not reach production systems.
- **Cross-origin requests**, from the mobile apps for example, are only allowed from the origins in
  `TITO_CORS_ORIGINS`, and only with bearer tokens: the server never allows cookies cross-origin.
- **Rate limits** are kept in memory by each server process:
  - Sign-in: 10 failures per account and 50 per client IP in 15 minutes.
  - Two-factor codes, and passwords that confirm two-factor changes: 5 failures per user in 15 minutes.
  - Password changes: 10 failures per user in 15 minutes.
  - Agent chat: 30 messages per user per minute.
  - Public web forms: 10 submissions per client IP per form per minute.
- **Behind a reverse proxy**, set `TITO_TRUST_PROXY=true` only when direct server access is blocked and trusted
  proxies overwrite client-supplied forwarding headers; otherwise clients could fake their IP address.
- **Public web forms** accept submissions without signing in. Only active forms accept them, and a submission can only
  fill in the fields its form lists.
- **Webhook actions can call any HTTP(S) URL**, including internal addresses. Only give the _Manage automations_
  permission to people you trust.
- **When an LLM provider is configured**, prompts that include CRM data are sent to that provider. Use the offline
  engine, or a self-hosted OpenAI-compatible model, if data must stay on your network. With AWS Ergo, the default
  model may run in any commercial AWS Region: see [AI providers](#ai-providers) to keep requests in the US.
- **Connected accounts**: OAuth tokens, mailbox passwords and subscribed calendar addresses are encrypted with
  AES-256-GCM, using a key derived from `TITO_SECRET_KEY`. The generated key used without it outside production sits
  in the same database, so it does not protect a copied database.
- **Mail servers and calendar addresses** that resolve to private, loopback, link-local or other reserved addresses
  are refused, including redirect targets, so people cannot use titoForce to reach internal services.
  `TITO_ALLOW_PRIVATE_NETWORK` lifts this check; do not set it in production.
- **Telephony webhooks** are only accepted with a valid signature: Twilio's, over the URL and the fields, or Telnyx's
  Ed25519 signature over the body and a timestamp less than 5 minutes old.
- **Email tracking** adds an image and links that work without signing in to tracked emails. Each email and link has
  its own random token, and a link only leads to the address written in the email. Opens and clicks are counted at
  most 120 times a minute per client IP. Tell recipients about tracking where the law requires it (in the EU, for
  example, tracking pixels generally need consent).
- **Calendar links** contain a secret token and work without signing in: anyone with a link can see that person's
  schedule. People can replace or turn off their link in My settings.
- **Files** follow record permissions: people see the files of records they can read, and upload or delete files on
  records they can edit. Files are stored in the database, or in S3 storage, where the bucket should stay private:
  titoForce never links to it directly.
- **Shared inboxes**: members see every email of their inboxes, with its sender, text and attachment names, even when
  it is logged on a record their role cannot read. Opening that record or its files, and replying, still need access
  to the record.

## What is not there yet

titoForce covers the core of each product area but none of these products in full. Notable gaps:

- **Lead conversion recovery**: if the server stops during conversion, its database claim remains. Before deleting the
  corresponding row from `lead_conversion_claims`, check the lead and any partially created records.
- **Integrations**: emails and templates are plain text, without formatting or images. Shared inboxes have no
  assignment rules or round robin. Text messages cannot carry pictures, and calls are neither recorded nor made from
  the browser.
- **Sales and finance**: multi-currency, territories, CPQ pricing rules.
- **Operations (ERP)**:
  - Invoices, bills and payments are not posted to the general ledger automatically; journal entries are entered
    by hand.
  - Shipments do not deduct stock; stock movements for them are entered by hand.
  - No sales tax engine, landed costs, lot or serial numbers, manufacturing (MRP) or bank reconciliation.
- **Marketing**: email marketing campaigns and journeys.
- **HR**: payroll, benefits and compensation planning.
- **Security**: single logout, SCIM user provisioning, passkeys, and sharing with individual users or groups.
- **Platform**:
  - Real-time updates only reach people connected to the same server process. Running several processes would
    need a shared message bus.
  - Deployments add and update components in production but never delete them, and they cannot be undone.
  - Organizations are managed with `npm run orgs`; there is no operator console.
  - Only the default organization can use the server's SMTP relay and phone number. The mailboxes and calendars of
    other organizations only sync while the organization is in use (see [Organizations](#organizations)).
- **Mobile**: offline data, push notifications, app store releases, and single sign-on in the iOS and Android apps.
  The iOS and Android projects have not been built and tested on devices yet.
- **Languages**: right-to-left languages. The translations have not yet been reviewed by native speakers.

## License

[AGPL-3.0](LICENSE)
