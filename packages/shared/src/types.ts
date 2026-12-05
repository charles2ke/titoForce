// Shared domain types for the titoForce platform (used by server and web).

export const FIELD_TYPES = [
  'text',
  'longtext',
  'email',
  'phone',
  'url',
  'number',
  'currency',
  'percent',
  'date',
  'datetime',
  'checkbox',
  'picklist',
  'multipicklist',
  'lookup',
  'user',
  'formula',
  'rollup',
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const PALETTE = ['gray', 'blue', 'green', 'yellow', 'orange', 'red', 'purple', 'pink', 'teal', 'indigo'] as const;
export type PaletteColor = (typeof PALETTE)[number];

export interface PicklistOption {
  value: string;
  color?: PaletteColor;
  /** Display text in the requester's language (set by the server when a translation exists; `value` is what is stored). */
  label?: string;
}

export type FormulaResultType = 'number' | 'currency' | 'percent' | 'text' | 'date' | 'checkbox';
export type RollupFunction = 'count' | 'sum' | 'min' | 'max' | 'avg';

export interface RollupDef {
  childObject: string;
  relationshipField: string;
  fn: RollupFunction;
  field?: string;
  filter?: FilterGroup | null;
}

export interface FieldDef {
  apiName: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: PicklistOption[];
  /** Target object for lookups. '*' means polymorphic (any object). */
  referenceTo?: string | null;
  /** Master-detail behaviour: deleting the parent deletes this child. */
  cascadeDelete?: boolean;
  formula?: string;
  formulaType?: FormulaResultType;
  rollup?: RollupDef;
  defaultValue?: unknown;
  helpText?: string;
  /** Hidden from roles without the viewSensitive permission, unless a role's field permissions say otherwise. */
  sensitive?: boolean;
  precision?: number;
  section?: string;
  sortOrder?: number;
  isCustom?: boolean;
}

export interface ObjectDef {
  apiName: string;
  label: string;
  pluralLabel: string;
  description?: string;
  icon: string;
  color: string;
  keyPrefix: string;
  /** Field holding the record name; ignored when nameTemplate is set. */
  nameField: string;
  /** e.g. "{first_name} {last_name}" */
  nameTemplate?: string;
  /** Picklist driving the path bar and default kanban grouping. */
  statusField?: string;
  /** Default date field for calendar views. */
  dateField?: string;
  /** Start/end date fields for timeline (gantt) views. */
  timeline?: { start: string; end: string } | null;
  highlightFields?: string[];
  listFields?: string[];
  /** Error-condition formulas evaluated on save (true = reject with message), as in Salesforce validation rules. */
  validationRules?: ValidationRule[];
  /** Fields checked for case-insensitive duplicates on save (e.g. email). */
  duplicateFields?: string[];
  isCustom: boolean;
  fields: FieldDef[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ValidationRule {
  name: string;
  /** Formula that returns true when the record is INVALID. */
  condition: string;
  message: string;
  active?: boolean;
}

export const SYSTEM_FIELDS = ['id', 'name', 'owner_id', 'created_at', 'updated_at', 'created_by', 'updated_by'] as const;
export type SystemField = (typeof SYSTEM_FIELDS)[number];

export type RecordData = Record<string, unknown>;

export interface CrmRecord {
  id: string;
  object: string;
  name: string;
  ownerId: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
  fields: RecordData;
  /** What the signed-in user may do with this record, including access granted by sharing rules. */
  access?: RecordAccess;
}

export interface RecordAccess {
  edit: boolean;
  delete: boolean;
}

/** Display names for referenced records and users, keyed by id. */
export type RefMap = Record<string, { name: string; object: string }>;

export interface RecordResponse {
  record: CrmRecord;
  refs: RefMap;
}

export interface QueryResponse {
  records: CrmRecord[];
  total: number;
  page: number;
  pageSize: number;
  refs: RefMap;
}

export const FILTER_OPERATORS = [
  'eq',
  'neq',
  'contains',
  'not_contains',
  'starts_with',
  'gt',
  'gte',
  'lt',
  'lte',
  'in',
  'not_in',
  'is_empty',
  'is_not_empty',
] as const;
export type FilterOperator = (typeof FILTER_OPERATORS)[number];

export interface FilterRule {
  field: string;
  op: FilterOperator;
  value?: unknown;
}

export interface FilterGroup {
  match: 'all' | 'any';
  rules: FilterRule[];
}

export interface SortSpec {
  field: string;
  dir: 'asc' | 'desc';
}

export interface RecordQuery {
  filters?: FilterGroup | null;
  /** Additional groups ANDed with `filters`. */
  andFilters?: (FilterGroup | null)[];
  /** API only: the list view whose filters (and default sort) apply. */
  viewId?: string | null;
  sort?: SortSpec | null;
  page?: number;
  pageSize?: number;
  q?: string;
}

export type ViewType = 'table' | 'kanban' | 'calendar' | 'timeline';

export interface ListViewDef {
  id: string;
  object: string;
  name: string;
  ownerId: string | null;
  shared: boolean;
  filters: FilterGroup | null;
  sort: SortSpec | null;
  columns: string[] | null;
  viewType: ViewType;
  groupBy?: string | null;
}

// ---------- Users & security ----------

export type AccessLevel = 'all' | 'own' | 'none';

export interface ObjectPermission {
  read: AccessLevel;
  create: boolean;
  edit: AccessLevel;
  delete: AccessLevel;
}

/** Field-level security: `edit` (read and write), `read` (read only) or `none` (hidden). */
export type FieldAccess = 'edit' | 'read' | 'none';

export interface RolePermissions {
  setup: boolean;
  viewSensitive: boolean;
  manageAutomations: boolean;
  manageAgents: boolean;
  /** Users with this role must use a second factor when they sign in with a password. */
  requireMfa?: boolean;
  /** Keyed by object api name; '*' is the default for unlisted objects. */
  objects: Record<string, ObjectPermission>;
  /**
   * Field permissions keyed by object, then field api name. Unlisted fields are editable, except sensitive fields,
   * which are hidden from roles without viewSensitive. Ignored for roles with setup access.
   */
  fields?: Record<string, Record<string, FieldAccess>>;
}

export interface RoleDef {
  id: string;
  name: string;
  description: string;
  permissions: RolePermissions;
}

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  title: string | null;
  roleId: string;
  roleName: string;
  active: boolean;
  isAgent: boolean;
  avatarColor: string;
  /** Phone used to bridge click-to-call and forward inbound calls. */
  phone?: string | null;
  /** Preferred UI language (null = browser default). */
  locale: string | null;
  createdAt: string;
  /** Only included for administrators. */
  mfaEnabled?: boolean;
}

export interface SessionInfo {
  user: UserDTO;
  permissions: RolePermissions;
  organization: OrganizationInfo;
}

/** Response of POST /api/auth/login: a session, or a second step. */
export type LoginResponse =
  | (SessionInfo & { token?: string })
  | { mfaRequired: true; challenge: string }
  | { mfaSetupRequired: true; challenge: string };

export interface MfaStatus {
  enabled: boolean;
  /** The user's role requires a second factor. */
  required: boolean;
  recoveryCodesLeft: number;
  enabledAt: string | null;
  /** Users without a password sign in with single sign-on, where the identity provider handles MFA. */
  hasPassword: boolean;
}

/** A new authenticator secret, shown once while the user sets up MFA. */
export interface MfaEnrollment {
  secret: string;
  /** otpauth:// URI for QR codes. */
  uri: string;
}

// ---------- Sharing rules ----------

export type SharingRuleType = 'owner' | 'criteria';

/** Opens records to roles whose object access is limited to their own records. */
export interface SharingRule {
  id: string;
  object: string;
  name: string;
  description: string;
  type: SharingRuleType;
  /** Owner rules: records owned by users with these roles. */
  ownerRoles: string[];
  /** Criteria rules: records matching these conditions. */
  criteria: FilterGroup | null;
  /** Roles that get access. */
  shareWith: string[];
  /** Edit access also needs the role's own edit permission on the object. Sharing never grants delete. */
  access: 'read' | 'edit';
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------- Single sign-on ----------

export type SsoProviderType = 'oidc' | 'saml';

export interface OidcSettings {
  issuer: string;
  clientId: string;
  /** Space-separated; must include openid. */
  scopes: string;
  tokenAuthMethod: 'client_secret_basic' | 'client_secret_post';
}

export interface SamlSettings {
  /** Identity provider single sign-on URL (HTTP-Redirect binding). */
  entryPoint: string;
  /** Expected issuer of responses; not checked when empty. */
  idpIssuer: string | null;
  /** Identity provider signing certificate(s), PEM or base64. */
  idpCert: string;
  /** Service provider entity ID; defaults to the metadata URL. */
  spEntityId: string | null;
  /** Attribute holding the email address when the NameID is not one. */
  emailAttribute: string | null;
  nameAttribute: string | null;
}

export interface SsoProvider {
  id: string;
  type: SsoProviderType;
  name: string;
  enabled: boolean;
  config: OidcSettings | SamlSettings;
  /** Whether an OIDC client secret is stored. It is never returned. */
  hasSecret: boolean;
  /** Create a user on first sign-in when no account matches. */
  jit: boolean;
  /** Role for users created on first sign-in. */
  defaultRole: string | null;
  /** Only accept these email domains; empty accepts any. */
  allowedDomains: string[];
  /** Values to register with the identity provider. */
  urls: { redirect?: string; acs?: string; entityId?: string; metadata?: string };
  createdAt: string;
  updatedAt: string;
}

export interface SsoProviderList {
  providers: SsoProvider[];
  /** Public address of titoForce that provider URLs start with. */
  baseUrl: string;
}

/** Enabled providers, as listed on the sign-in page. */
export interface PublicSsoProvider {
  id: string;
  name: string;
  type: SsoProviderType;
}

/** Why a single sign-on attempt failed; sent back to the sign-in page as `?sso_error=`. */
export type SsoErrorReason =
  | 'expired'
  | 'denied'
  | 'failed'
  | 'disabled'
  | 'no_email'
  | 'unverified_email'
  | 'domain_not_allowed'
  | 'not_provisioned'
  | 'inactive'
  | 'rate_limited';

// ---------- Apps ----------

export type AppPage = 'home' | 'forecast' | 'org-chart' | 'reports' | 'finance';

export type AppNavItem =
  | { type: 'object'; object: string; label?: string; view?: ViewType }
  | { type: 'page'; page: AppPage; label: string; icon: string };

export interface AppDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  nav: AppNavItem[];
  dashboardId: string | null;
  sortOrder: number;
}

// ---------- Automation ----------

export type TriggerType = 'created' | 'updated' | 'saved' | 'deleted';

export type AutomationAction =
  | { type: 'update_record'; fields: Record<string, unknown> }
  | { type: 'update_related'; lookupField: string; fields: Record<string, unknown> }
  | { type: 'create_record'; object: string; fields: Record<string, unknown> }
  | { type: 'notify'; to: string; title: string; body?: string }
  | { type: 'run_agent'; agentId: string; prompt: string }
  | { type: 'webhook'; url: string; method?: 'POST' | 'PUT' }
  | { type: 'submit_approval'; processId?: string; comment?: string };

export type AutomationActionType = AutomationAction['type'];

export interface AutomationDef {
  id: string;
  name: string;
  description: string;
  object: string;
  trigger: { type: TriggerType; watchFields?: string[] };
  conditions: FilterGroup | null;
  actions: AutomationAction[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
  stats?: { runs: number; failures: number; lastRunAt: string | null };
}

export interface AutomationRun {
  id: string;
  automationId: string;
  automationName: string;
  recordId: string | null;
  status: 'success' | 'failed' | 'skipped';
  detail: unknown;
  error: string | null;
  createdAt: string;
}

// ---------- Approvals ----------

export type ApproverSpec = { type: 'user'; userId: string } | { type: 'field'; path: string; fallbackUserId?: string };

export interface ApprovalProcessDef {
  id: string;
  name: string;
  description: string;
  object: string;
  entryConditions: FilterGroup | null;
  approver: ApproverSpec;
  onSubmit: AutomationAction[];
  onApprove: AutomationAction[];
  onReject: AutomationAction[];
  active: boolean;
}

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'recalled';

export interface ApprovalRequest {
  id: string;
  processId: string;
  processName: string;
  recordId: string;
  object: string;
  recordName: string;
  submittedBy: string;
  submittedByName: string;
  approverId: string;
  approverName: string;
  status: ApprovalStatus;
  comment: string | null;
  decisionComment: string | null;
  createdAt: string;
  decidedAt: string | null;
}

// ---------- AI agents ----------

export type AgentAutonomy = 'read_only' | 'approval_required' | 'autonomous';

export interface AgentDef {
  id: string;
  name: string;
  description: string;
  instructions: string;
  tools: string[];
  autonomy: AgentAutonomy;
  icon: string;
  color: string;
  active: boolean;
  builtIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ToolInfo {
  name: string;
  description: string;
  kind: 'read' | 'write';
  parameters: Record<string, unknown>;
}

export type AgentStepStatus = 'ok' | 'error' | 'pending_approval' | 'rejected';

export interface AgentStep {
  type: 'tool_call' | 'message' | 'error';
  at: string;
  tool?: string;
  args?: unknown;
  result?: unknown;
  status?: AgentStepStatus;
  text?: string;
  durationMs?: number;
  actionId?: string;
}

export type AgentTrigger = 'chat' | 'automation' | 'record_action' | 'api';

export interface AgentRun {
  id: string;
  agentId: string;
  agentName: string;
  trigger: AgentTrigger;
  status: 'running' | 'completed' | 'failed';
  input: string;
  output: string | null;
  provider: string;
  model: string | null;
  steps: AgentStep[];
  userId: string | null;
  recordId: string | null;
  conversationId: string | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export type AgentActionStatus = 'pending' | 'executed' | 'rejected' | 'failed';

export interface AgentAction {
  id: string;
  runId: string;
  agentId: string;
  agentName: string;
  tool: string;
  args: Record<string, unknown>;
  summary: string;
  status: AgentActionStatus;
  result: unknown;
  /** User who may approve (besides agent managers). */
  approverId: string | null;
  recordId: string | null;
  requestedAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
}

export interface AiStatus {
  provider: 'openai' | 'anthropic' | 'ergo' | 'offline';
  model: string | null;
  /** Host (and port) of the API that model calls go to; null for the offline rules engine. */
  endpoint: string | null;
  /** True when an LLM provider is configured; false means the offline rules engine is used. */
  configured: boolean;
  note: string;
}

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  at: string;
  runId?: string;
}

export interface Conversation {
  id: string;
  agentId: string;
  title: string;
  messages: ConversationMessage[];
  createdAt: string;
  updatedAt: string;
}

// ---------- Analytics ----------

export type ChartType = 'bar' | 'column' | 'line' | 'pie' | 'donut' | 'kpi' | 'table' | 'funnel';
export type DateInterval = 'day' | 'month' | 'quarter' | 'year';
export type MetricFn = 'count' | 'sum' | 'avg' | 'min' | 'max';

export interface ReportDef {
  id: string;
  name: string;
  description: string;
  object: string;
  filters: FilterGroup | null;
  groupBy: { field: string; interval?: DateInterval } | null;
  metric: { fn: MetricFn; field?: string };
  chart: ChartType;
  sort: 'natural' | 'label' | 'value_desc' | 'value_asc';
  limit: number | null;
  app: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReportRow {
  key: string | null;
  label: string;
  value: number;
  color?: PaletteColor;
}

export interface ReportResult {
  rows: ReportRow[];
  total: number;
  metricLabel: string;
  format: 'number' | 'currency' | 'percent';
}

export interface DashboardWidget {
  reportId: string;
  title?: string;
  size?: 1 | 2 | 3;
}

export interface DashboardDef {
  id: string;
  name: string;
  description: string;
  app: string | null;
  widgets: DashboardWidget[];
  createdAt: string;
  updatedAt: string;
}

// ---------- Misc ----------

export interface NotificationDTO {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export interface TimelineItem {
  id: string;
  kind: 'activity' | 'history' | 'agent';
  at: string;
  title: string;
  body?: string | null;
  actorName?: string | null;
  actorType?: 'user' | 'agent' | 'automation' | 'system' | 'approval';
  recordId?: string;
  activityType?: string;
  status?: string;
  dueDate?: string | null;
  changes?: { field: string; label: string; from: unknown; to: unknown }[];
  /** Activities logged from email, calls, text messages and meetings carry their details. */
  email?: EmailDetails;
  call?: CallDetails;
  sms?: SmsDetails;
  meeting?: MeetingDetails;
  attachments?: AttachmentRef[];
}

// ---------- Integrations ----------

export type IntegrationProvider = 'google' | 'microsoft' | 'imap' | 'ics';

/** What to do with synced mail from senders that match no record. */
export type UnmatchedMailAction = 'ignore' | 'lead' | 'case';

export interface ConnectedAccountSettings {
  syncEmail: boolean;
  syncCalendar: boolean;
  unmatched: UnmatchedMailAction;
  /** IMAP/SMTP server settings (the password is stored encrypted, never returned). */
  imapHost?: string;
  imapPort?: number;
  imapSecure?: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  username?: string;
  /** Host of a subscribed calendar URL (the full URL is a secret and stored encrypted). */
  feedHost?: string;
}

export interface ConnectedAccountDTO {
  id: string;
  provider: IntegrationProvider;
  label: string;
  address: string | null;
  /** What this account can do: send and sync mail, sync calendars. */
  capabilities: { sendEmail: boolean; syncEmail: boolean; calendar: boolean; exportEvents: boolean };
  settings: ConnectedAccountSettings;
  status: 'active' | 'error';
  syncing: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
  createdAt: string;
  /** The shared inbox this mailbox is (its settings are changed in Setup, and it can't be disconnected meanwhile). */
  inbox: { id: string; name: string } | null;
}

export interface MailSyncStats {
  logged: number;
  duplicates: number;
  skipped: number;
}

export interface CalendarSyncStats {
  imported: number;
  updated: number;
  skipped: number;
}

/** What one sync of a connected account did (null: that part was not synced). */
export interface SyncResult {
  mail: MailSyncStats | null;
  calendar: CalendarSyncStats | null;
  error: string | null;
}

export interface SyncResponse {
  account: ConnectedAccountDTO;
  result: SyncResult;
}

export interface IntegrationStatus {
  /** How mail sent by the current user is delivered: their own connected account, the organization relay, or only logged. */
  email: { mode: 'account' | 'relay' | 'log'; accountId: string | null; from: string | null };
  oauth: { google: boolean; microsoft: boolean };
  /**
   * Click-to-call needs a telephony provider (Twilio or Telnyx) on the server and the user's own phone number; text
   * messages need only the provider.
   */
  telephony: { provider: TelephonyProvider | null; phone: string | null; ready: boolean; number: string | null; sms: boolean };
  /** The organization lets emails be sent with open and click tracking. */
  emailTracking: boolean;
  /** Shared inboxes the user works in (they can send from them). */
  inboxes: SharedInboxRef[];
  calendarFeed: { enabled: boolean };
  syncIntervalMinutes: number;
  attachmentMaxBytes: number;
  allowPrivateNetwork: boolean;
}

export type TelephonyProvider = 'twilio' | 'telnyx';
export type FileStorageBackend = 'database' | 's3';

export interface AdminIntegrationStatus {
  publicUrl: string;
  secretKey: boolean;
  smtpRelay: { configured: boolean; from: string | null };
  google: boolean;
  microsoft: boolean;
  /** The provider of click-to-call and text messages; inbound calls and messages reach either configured provider. */
  telephonyProvider: TelephonyProvider | null;
  twilio: { configured: boolean; number: string | null; inboundWebhook: string; statusWebhook: string; smsWebhook: string };
  telnyx: { configured: boolean; number: string | null; voiceWebhook: string; statusWebhook: string; smsWebhook: string };
  sms: boolean;
  emailTracking: boolean;
  /** Where new files are stored, and how many files each backend holds. */
  fileStorage: { backend: FileStorageBackend; bucket: string | null; endpoint: string | null; files: Record<FileStorageBackend, number> };
  oauthRedirects: { google: string; microsoft: string };
  syncIntervalMinutes: number;
  attachmentMaxBytes: number;
  accounts: { provider: IntegrationProvider; total: number; failing: number }[];
}

export interface IntegrationSettingsInput {
  emailTracking?: boolean;
}

export interface AttachmentRef {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
}

export interface AttachmentDTO extends AttachmentRef {
  recordId: string;
  source: 'upload' | 'email';
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
  /** Set when the file belongs to an activity of the record (e.g. an email attachment) rather than to the record itself. */
  activity: { id: string; name: string } | null;
}

export interface EmailDetails {
  direction: 'inbound' | 'outbound';
  /** sent: delivered to the mail server; received: synced from a mailbox; logged: recorded only, not delivered. */
  status: 'sent' | 'received' | 'logged';
  from: string;
  fromName: string | null;
  to: string[];
  cc: string[];
  subject: string;
  sentAt: string;
  messageId: string | null;
  provider: string;
  /** Opens and clicks of an email sent with tracking (null: not tracked). */
  tracking?: EmailTracking | null;
  /** The shared inbox the email was sent from or received in. */
  inbox?: SharedInboxRef | null;
}

/**
 * Opens are counted when the recipient's mail program loads the email's images; some load them for privacy or security
 * scanning without anyone reading (opens and clicks are then too high), others never do.
 */
export interface EmailTracking {
  opens: number;
  firstOpenedAt: string | null;
  lastOpenedAt: string | null;
  clicks: number;
  links: { url: string; clicks: number; lastClickedAt: string | null }[];
}

export type CallStatus = 'queued' | 'ringing' | 'in-progress' | 'completed' | 'busy' | 'no-answer' | 'failed' | 'canceled' | 'logged';

export interface CallDetails {
  id: string;
  direction: 'inbound' | 'outbound';
  status: CallStatus;
  provider: TelephonyProvider | 'manual';
  from: string | null;
  to: string | null;
  durationSeconds: number | null;
  outcome: string | null;
  startedAt: string;
  endedAt: string | null;
}

/** queued → sent → delivered on the way out (or undelivered/failed); received for inbound messages. */
export type SmsStatus = 'queued' | 'sent' | 'delivered' | 'undelivered' | 'failed' | 'received';

export interface SmsDetails {
  id: string;
  direction: 'inbound' | 'outbound';
  status: SmsStatus;
  provider: TelephonyProvider;
  from: string;
  to: string;
  /** Why the message was not delivered. */
  error: string | null;
  sentAt: string;
}

export interface SendSmsRequest {
  recordId: string;
  /** The number to text (international format, or national with the server's default calling code). */
  to: string;
  body: string;
}

export interface SendSmsResult {
  activityId: string;
  sms: SmsDetails;
}

/** Longest text message accepted (providers split longer texts into several billed segments). */
export const SMS_MAX_LENGTH = 1600;

export interface MeetingDetails {
  start: string | null;
  end: string | null;
  location: string | null;
  attendees: string[];
  /** Calendar the meeting is synced with, if any. */
  calendar: { provider: IntegrationProvider; direction: 'import' | 'export' } | null;
}

export const CALL_OUTCOMES = ['Connected', 'Left voicemail', 'No answer', 'Busy', 'Wrong number'] as const;

export interface UploadFile {
  fileName: string;
  contentType?: string | null;
  /** Base64 (a data: URL is accepted). */
  data: string;
}

export interface SendEmailRequest {
  /** The record the email is logged against. */
  recordId: string;
  to: string[];
  cc?: string[];
  subject: string;
  body: string;
  /** Mailbox to send from (default: the user's first mailbox that can send, then the organization relay); may be a shared inbox's. */
  accountId?: string | null;
  /** Activity id of the email being answered (sets the threading headers). */
  inReplyTo?: string | null;
  files?: UploadFile[];
  /** Files already attached to records the user can read. */
  attachmentIds?: string[];
  /** Record the email without sending it. */
  logOnly?: boolean;
  /** Count opens and clicks (only when the organization allows tracking; default: on when allowed). */
  track?: boolean;
  /** The template the email was written from. */
  templateId?: string | null;
}

export interface SendEmailResult {
  activityId: string;
  status: 'sent' | 'logged';
  via: 'account' | 'relay' | 'log';
  from: string;
  tracked: boolean;
}

// ---------- Email templates ----------

export interface EmailTemplateDTO {
  id: string;
  name: string;
  /** Object whose fields the template uses ({{ record.field }}); null: any record. */
  object: string | null;
  subject: string;
  body: string;
  /** Organization templates are managed in Setup and offered to everyone; the others are the user's own. */
  shared: boolean;
  ownerId: string | null;
  canEdit: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmailTemplateInput {
  name: string;
  /** Omitted when updating: unchanged. */
  object?: string | null;
  subject: string;
  body: string;
  /** Create an organization template (needs Setup access). Cannot change later. */
  shared?: boolean;
}

/**
 * A template filled in for a record: {{ record.* }}, {{ related.<lookup field>.* }}, {{ owner.* }}, {{ user.* }} and
 * {{ recipient.* }} are replaced (fields the user cannot see stay empty).
 */
export interface RenderedEmailTemplate {
  subject: string;
  body: string;
}

// ---------- Shared inboxes ----------

export interface SharedInboxRef {
  id: string;
  name: string;
  address: string | null;
  accountId: string;
}

export interface SharedInboxDTO extends SharedInboxRef {
  provider: IntegrationProvider;
  status: 'active' | 'error';
  lastSyncAt: string | null;
  lastError: string | null;
  /** Mail is synced as the owner, who also owns the leads or cases created for unknown senders (not while deactivated). */
  owner: { id: string; name: string; active: boolean };
  /** Senders matching no record become a lead or a case. */
  unmatched: 'lead' | 'case';
  members: { id: string; name: string }[];
  openConversations: number;
  createdAt: string;
}

export interface SharedInboxInput {
  name: string;
  ownerId: string;
  unmatched: 'lead' | 'case';
  memberIds: string[];
}

export interface CreateSharedInboxRequest extends SharedInboxInput {
  /** One of the user's own connected mailboxes; it is moved to the organization. */
  accountId: string;
}

export type ConversationStatus = 'open' | 'done';

export interface InboxConversationDTO {
  id: string;
  inbox: { id: string; name: string };
  subject: string;
  /** The outside party of the conversation. */
  counterpart: string | null;
  counterpartName: string | null;
  status: ConversationStatus;
  assignee: { id: string; name: string } | null;
  /** The record the messages are logged on (null when it was deleted or the user can't see it). */
  record: { id: string; object: string; name: string } | null;
  messageCount: number;
  lastDirection: 'inbound' | 'outbound';
  lastMessageAt: string;
}

export interface InboxMessageDTO {
  id: string;
  /** The email activity (deleted emails leave the conversation). */
  activityId: string;
  direction: 'inbound' | 'outbound';
  from: string;
  fromName: string | null;
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  sentAt: string;
  attachments: AttachmentRef[];
}

export interface InboxConversationDetail extends InboxConversationDTO {
  messages: InboxMessageDTO[];
  /** Who the conversation can be assigned to: the inbox's owner and members who are active. */
  assignees: { id: string; name: string }[];
}

export interface ConversationUpdate {
  status?: ConversationStatus;
  /** null unassigns. */
  assigneeId?: string | null;
}

export interface ConversationQuery {
  inboxId?: string;
  status?: ConversationStatus;
  /** me: assigned to the current user; none: unassigned. */
  assignee?: 'me' | 'none' | 'any';
  /** The next page: conversations whose last message is older than this (100 per page, newest first). */
  before?: string;
  /** With `before`: the id of the last conversation listed, so that those with the same time are not skipped. */
  beforeId?: string;
}

/** Answers the customer from the inbox's address (the reply goes to the sender of the latest message from outside). */
export interface InboxReplyRequest {
  body: string;
  cc?: string[];
  attachmentIds?: string[];
  track?: boolean;
  /** Also marks the conversation done. */
  done?: boolean;
}

export interface ImapAccountRequest {
  label?: string | null;
  address: string;
  /** Defaults to the address. */
  username?: string | null;
  password: string;
  imapHost: string;
  imapPort: number;
  imapSecure: boolean;
  /** Without SMTP settings the mailbox is only synced, not used for sending. */
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpSecure?: boolean | null;
  syncEmail?: boolean;
  unmatched?: UnmatchedMailAction;
}

export interface MeetingRequest {
  recordId: string;
  subject: string;
  start: string;
  end: string;
  location?: string | null;
  description?: string | null;
  attendees?: string[];
  /** Calendar account to add the meeting to (none: only logged in the CRM). */
  accountId?: string | null;
  /** Email invitations to the attendees. */
  sendInvites?: boolean;
}

export interface MeetingResult {
  activityId: string;
  /** The calendar the meeting was added to. */
  calendar: { accountId: string; provider: IntegrationProvider } | null;
  /** Set when the meeting was logged but the calendar did not accept it. */
  calendarError: string | null;
}

export interface CalendarFeedResult {
  /** Subscription link; only shown once (a new link replaces the old one). */
  url: string;
}

export interface StartCallRequest {
  recordId: string;
  /** The number to call (international format, or national with the server's default calling code). */
  phone: string;
}

/** A call and the activity it is logged on (outbound calls are logged once the user answers their phone). */
export interface CallState {
  call: CallDetails;
  activityId: string | null;
}

export interface CallLogRequest {
  recordId: string;
  direction: 'inbound' | 'outbound';
  subject?: string | null;
  outcome?: (typeof CALL_OUTCOMES)[number] | null;
  durationSeconds?: number | null;
  notes?: string | null;
  phone?: string | null;
  /** When the call took place (default: now). */
  at?: string | null;
}

export interface SearchResultGroup {
  object: string;
  label: string;
  records: { id: string; name: string; subtitle?: string }[];
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}

// ---------- Organizations (multi-tenancy) and sandboxes ----------

export type OrganizationKind = 'production' | 'sandbox';
export type SandboxType = 'developer' | 'full';
export type OrganizationStatus = 'active' | 'provisioning' | 'refreshing' | 'suspended' | 'failed';

export interface OrganizationInfo {
  id: string;
  /** Used to sign in ("organization" field, `?org=` or subdomain). */
  slug: string;
  name: string;
  kind: OrganizationKind;
  /** Developer sandboxes copy configuration and users only; full sandboxes also copy all records. */
  sandboxType: SandboxType | null;
  parentId: string | null;
  parentSlug: string | null;
  parentName: string | null;
  status: OrganizationStatus;
  createdAt: string;
  refreshedAt: string | null;
}

/** A sandbox as listed in Setup → Sandboxes. */
export interface SandboxInfo extends OrganizationInfo {
  /** Why the last copy failed, if it did. */
  error: string | null;
  createdByName: string | null;
}

/** `GET /api/sandboxes`: `enabled` is false outside a production organization of a multi-organization server. */
export interface SandboxList {
  enabled: boolean;
  sandboxes: SandboxInfo[];
  max: number;
}

/** Bootstrap data for the sign-in page (`GET /api/config`). */
export interface PublicConfig {
  demo: boolean;
  demoLogins: { email: string; name: string; title: string; roleId: string }[];
  demoPassword: string | null;
  /** Single sign-on providers of the organization, offered on its sign-in page. */
  sso: PublicSsoProvider[];
  organization: Pick<OrganizationInfo, 'slug' | 'name' | 'kind' | 'parentName'>;
  /** More than one organization exists, so the sign-in page asks which one. */
  multiOrg: boolean;
  /** Organizations are addressed by subdomain (`acme.<baseDomain>`) rather than typed in; null when they are not. */
  baseDomain: string | null;
  /** Self-service sign-up for new organizations is enabled. */
  signup: boolean;
}

export type DeployComponentType =
  | 'object'
  | 'layout'
  | 'translation'
  | 'app'
  | 'automation'
  | 'approval_process'
  | 'agent'
  | 'report'
  | 'dashboard'
  | 'role'
  | 'sharing_rule';
export type DeployComponentStatus = 'new' | 'changed' | 'unchanged' | 'production_only';

/** A piece of configuration as compared between a sandbox and its production organization. */
export interface DeployComponent {
  type: DeployComponentType;
  /** Object API name, layout/app/automation/... id, or the locale of a set of translations. */
  id: string;
  label: string;
  /** The object a layout, automation, approval process or report belongs to. */
  object: string | null;
  objectLabel: string | null;
  /** Only new and changed components can be deployed; deployments never delete anything in production. */
  status: DeployComponentStatus;
  /** Objects: fields; translations: labels. Production-only items are kept when deploying. */
  items?: { added: number; changed: number; productionOnly: number };
}

export interface DeployResult {
  deployment: DeploymentRecord;
  /** The comparison after deploying. */
  components: DeployComponent[];
}

export interface DeploymentRecord {
  id: string;
  sourceId: string;
  sourceName: string;
  targetId: string;
  deployedBy: string;
  components: { type: DeployComponentType; id: string; label: string }[];
  status: 'succeeded' | 'failed';
  error: string | null;
  createdAt: string;
}

// ---------- Page layouts ----------

export interface LayoutSection {
  id: string;
  title: string;
  columns: 1 | 2;
  /** Field api names in display order. */
  fields: string[];
}

export interface PageLayoutDef {
  id: string;
  object: string;
  name: string;
  /** Used by roles without an assigned layout. Exactly one layout per object is the default. */
  isDefault: boolean;
  /** Fields shown in the record header (max 6). */
  highlights: string[];
  sections: LayoutSection[];
  /** Related lists in display order, as `<childObject>.<lookupField>`. */
  relatedLists: string[];
  /** Roles that see this layout. */
  roleIds: string[];
  createdAt?: string;
  updatedAt?: string;
}

/** A related list that can be placed on a layout. */
export interface RelatedListOption {
  id: string;
  object: string;
  field: string;
  label: string;
}

// ---------- Translations ----------

export const SUPPORTED_LOCALES = ['en', 'es', 'fr', 'de', 'pt', 'ja'] as const;
export type LocaleCode = (typeof SUPPORTED_LOCALES)[number];

export type TranslationCategory = 'object' | 'field' | 'picklist' | 'layout' | 'app';

/** One translatable metadata label (Setup → Translations). */
export interface TranslationEntry {
  key: string;
  category: TranslationCategory;
  /** Object api name the label belongs to (null for apps). */
  object: string | null;
  /** Where the label appears, e.g. "Opportunity · Stage · Closed Won". */
  context: string;
  /** Current label in the base language (English). */
  source: string;
  /** Override saved by an administrator. */
  value: string | null;
  /** Built-in translation of the standard label, used when there is no override. */
  builtIn: string | null;
}

// ---------- Real-time collaboration ----------

export interface PresenceViewer {
  userId: string;
  name: string;
  avatarColor: string;
  /** Field api name being edited, '*' for the whole record form, null when just viewing. */
  editing: string | null;
}

export type RealtimeServerMessage =
  | { type: 'ready'; userId: string }
  | { type: 'records'; object: string; ids: string[]; action: 'created' | 'updated' | 'deleted'; by: string | null }
  | { type: 'notification'; notification: NotificationDTO }
  | { type: 'metadata' }
  | { type: 'presence'; recordId: string; viewers: PresenceViewer[] }
  | { type: 'pong' }
  | { type: 'error'; message: string };

export type RealtimeClientMessage =
  | { type: 'auth'; token: string }
  | { type: 'watch'; recordId: string | null }
  | { type: 'editing'; recordId: string; field: string | null }
  | { type: 'ping' };

/** `details` of a 409 `edit_conflict`: fields someone else changed since the record was loaded. */
export interface EditConflictDetails {
  updatedAt: string;
  fields: { apiName: string; label: string; value: unknown; by: string | null; at: string }[];
}
