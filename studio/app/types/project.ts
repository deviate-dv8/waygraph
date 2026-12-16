// What the UI reads from a waygraph project: its manifest and its run logs. Plain types, shared by the server and the
// pages (no imports, so either side can use them). Types, not interfaces, and JSON values only: Inertia page props must
// be plain JSON records.

/** Any JSON value: what a run's mem and a page's read hold. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

/** A Block as the manifest lists it. */
export type ManifestBlock = {
  /** The states it changes when it lands; `on` when that depends on where it lands (waygraph 0.18.0+). */
  sets?: { key: string; value: boolean | string; on?: string }[]
  id: string
  name: string
  exportName: string
  kind: string
  description: string
  from: string[]
  to: string[]
  requires: string[]
  expect: string[]
  file: string
  map?: string
  /** Where a Nav or Page Block goes by url (`/requests/:id` for one built from mem). */
  url?: string
  /** A Page Block that opens itself (a `url` or `click`): a way in, as a Nav is; missing before waygraph 0.18.0. */
  opens?: true
  /** The query params a Page Block keeps in its address: state of the page; missing before waygraph 0.18. */
  query?: string[]
  /** A Block written in a page: its group in it, the page's id and its key; missing before waygraph 0.18.0. */
  group?: 'do' | 'expects' | 'links'
  owner?: string
  key?: string
  /** The lines of `file` that define it; missing before waygraph 0.16.19 (so are `checks` and `selectors`). */
  source?: SourceSpan
  /** What it checks before acting and on arrival; `"dynamic"`: a function builds the checks. */
  checks?: { precondition: ManifestCheck[] | 'dynamic'; verify: ManifestCheck[] | 'dynamic' }
  /** The selector entries its definition reads. */
  selectors?: SelectorEntry[]
  /** The accounts it's given (`for`): who opens a page, has a Method, sees a layout's link; missing: everyone. */
  for?: string[]
}

/** One named thing a page holds: a move, an expectation or a link (waygraph 0.18.0+). */
export type ManifestPageEntry = {
  key: string
  /** The Block it is; missing for a move with params (a function of them). */
  block?: string
  params?: string[]
  description?: string
  to?: string
  selector?: string
  for?: string[]
}

/** A Page Block, with what it holds (waygraph 0.18.0+): how it opens, what it shows, its moves and expectations by key. */
export type ManifestPage = {
  id: string
  name: string
  exportName: string
  file: string
  source?: SourceSpan
  /** Missing for a bare shell. */
  checkpoint?: string
  description: string
  opensBy?: 'url' | 'click' | 'folder'
  /** How the app turns away an account it isn't given (`refused: [Trait…]`), in words (waygraph 0.18.4+). */
  refused?: string[]
  /** The states (mem keys) the app must be in to reach it: its own and its shells' (waygraph 0.18.0+). */
  needs?: string[]
  from: string[]
  query: string[]
  frame?: string
  for?: string[]
  read?: string
  do: ManifestPageEntry[]
  expects: ManifestPageEntry[]
  covers?: 'children' | string[]
  coveredPages: string[]
  coveredBy: string[]
  links: ManifestPageEntry[]
  interrupts: string[]
  bare?: true
}

/** How a Block last went in the runs the UI knows: for the dot beside a move or an expectation. */
export type LastResult = { ok: boolean | null; runId: string; ms: number | null }

/** A layout: the UI many pages share (a menu, a sidebar), the pages it covers, its links and actions. */
export type ManifestLayout = {
  name: string
  id: string
  file: string
  covers: string[]
  /** Each link: the Block it is, where it leads (`parent`: the page above each page), its selector, who sees it. */
  links: { name: string; block: string; to: string; selector?: string; for?: string[] }[]
  actions: { name: string; block: string }[]
  /** Its Read Block's name, when it says what it shows. */
  read?: string
  /** What it handles wherever it shows up (a cookie banner), by name; missing before waygraph 0.18.0. */
  interrupts?: string[]
}

/** The lines a definition spans in its file (1-based, inclusive). */
export type SourceSpan = { line: number; endLine: number }

/** A Trait as the manifest lists it. */
export type ManifestCheck = { name: string; wants?: string; selector?: string }

/** One entry of a selector file (`LoginSel.submit`): its selector, or the code that builds one. */
export type SelectorEntry = {
  name: string
  selector: string
  literal: boolean
  file: string
  line: number
}

/** Lines of a project file, from `from`. */
export type SourceLines = { file: string; from: number; lines: string[] }

export type ManifestFlow = {
  id: string
  exportName: string
  file: string
  useCase: { path: string[]; outcome: string }
  source?: SourceSpan
  /** Its labels (the config's labels); missing before waygraph 0.16.20. */
  labels?: string[]
  /** What the flow says about itself (`map({ title, description, ticket, owner })`); missing before waygraph 0.18.0. */
  title?: string
  description?: string
  ticket?: string
  owner?: string
  /** Where its recording is saved (`map({ video })`). */
  video?: string
  steps: string[]
  /** The line of its file each step was written on (waygraph 0.18.0+); null for a step from another file. */
  stepLines?: (number | null)[]
  stepExpects: string[][]
  given?: string[]
  givenGroups?: string[]
  leftOut?: string
  /** The environment it is pinned to (`map({ baseUrl })`), and whether it runs alone there. */
  baseUrl?: string
  exclusive?: boolean
  /** The steps that open a page on purpose to be refused (`.refused()`): the step, the pages it opens, where the app lands (waygraph 0.18.4+). */
  refused?: { step: number; pages: string[]; landing: string }[]
  /** What it needs from whoever plays it: the keys no step or account gives, with the stub's value to start from (waygraph 0.18.0+). */
  inputs?: { key: string; example?: Json; filled: boolean }[]
  settings: Record<string, Json>
  /** Its panes, when it plays on pages side by side; missing before waygraph 0.16.21. */
  panes?: { name: string; as?: string; device?: Json; with?: string }[]
  /** The pane each step plays in. */
  stepPanes?: (string | null)[]
  /** For each entry of `steps` that holds other steps (a fast-forward), what it holds; null for any other. Missing when none does. */
  stepInner?: ({
    kind: 'fast-forward' | 'together'
    steps: string[]
    branches?: string[][]
  } | null)[]
  /** For each entry of `steps` that belongs to a named part (`steps('name', …)`), the part and which play of it; null for any other. */
  stepGroups?: ({ name: string; id: number } | null)[]
}

export type ManifestReadBlock = {
  id: string
  name: string
  exportName: string
  description: string
  from: string[]
  fields: Record<string, Json>
  file: string
  source?: SourceSpan
}

/** What `waygraph manifest` prints: everything a project defines, without running it. */
export type Manifest = {
  version: number
  project: {
    name: string
    dir: string
    waygraph: string
    baseUrl?: string
    baseUrls?: string[]
    baseUrlFrom?: string
    env?: { mode: string; files: string[] }
  }
  /** The config file and what it resolves to (a function shows as a word); missing before waygraph 0.16.18. */
  config?: { file: string; values: Json }
  checkpoints: string[]
  /** The states the project declares, and where each starts (waygraph 0.18.0+). */
  states?: { key: string; initial: boolean | string }[]
  /** The addresses each page is known by (its Navs' urls, the urls its Blocks verify); missing before waygraph 0.16.16. */
  pageUrls?: Record<string, string[]>
  blocks: ManifestBlock[]
  /** Every Page Block (waygraph 0.18.0+); an older manifest has none. */
  pages?: ManifestPage[]
  readBlocks: ManifestReadBlock[]
  flows: ManifestFlow[]
  /** The site map, worked out by waygraph; missing before waygraph 0.16.21. */
  siteTree?: SiteTree
  /** Every entry of the project's selector files; missing before waygraph 0.16.19. */
  selectors?: SelectorEntry[]
  /** The project's accounts, by name; missing before waygraph 0.16.21. */
  accounts?: string[]
  /** Each account's session life and the Traits that say a kept session is still signed in (waygraph 0.18.4+). */
  accountDetails?: { name: string; ttlMs?: number; stillIn?: { name: string; wants?: string }[] }[]
  /** The config's regression sets, and the flows each leaves out with why (waygraph 0.18.4+). */
  regression?: {
    sets: Record<string, { include?: string[]; exclude?: string[] }>
    leftOut: Record<string, Record<string, string>>
  }
  /** Every label, declared in the config (description, the flows it picks) or only carried by flows (waygraph 0.18.4+). */
  labelList?: {
    name: string
    description?: string
    flows?: string[]
    /** The labels it waits for (its own `after` and its ancestors'): its flows start once theirs ended. */
    after?: string[]
    /** The label it sits under (`checkout` for `checkout/guest`). */
    parent?: string
    declared: boolean
    count: number
  }[]
  /** The project's layouts; missing before waygraph 0.16.21. */
  layouts?: ManifestLayout[]
  skipped: { file: string; error: string }[]
}

/** A flow that passes through a page: how it gets there, and how the flow's newest run went. */
export type PageFlow = {
  name: string
  /**
   * `lands`: a step lands on the page; `may land`: a step with several outcomes may (its flow ends there, so nothing
   * says which); `acts`: a step only starts there (something is done on it).
   */
  reach: 'lands' | 'may land' | 'acts'
  /** Its newest run's outcome (null: it never ended); no run yet: no runId. */
  ok: boolean | null
  runId: string | null
}

/** A flow as the Flows page lists it: what a row shows, nothing more (a project can have hundreds). */
export type FlowRow = {
  id: string
  name: string
  file: string
  group: string
  labels: string[]
  /** Why the default regression set leaves it out of the full run. */
  leftOut?: string
  title?: string
  description?: string
  ticket?: string
  owner?: string
  steps: number
  expectations: number
  /** Every step's name, to find a flow by a step. */
  stepNames: string
  lastRun: { id: string; ok: boolean | null; startedAt: number } | null
}

/** One run, from its log, in a line. */
export type RunSummary = {
  id: string
  startedAt: number
  ms: number | null
  ok: boolean | null
  flows: string[]
  steps: number
  /** The first and last Block it played: what names a run whose log says no flow (a test). */
  firstStep: string | null
  lastStep: string | null
  failedAt: string | null
  error: string | null
  /** Its videos, by their place among the run's artifacts (`runs.artifact` serves them). */
  videos: number[]
  /** The environment node it ran against (`--nodes`), when it ran on one. */
  node: string | null
  /** The `waygraph test` it was part of, and the worker that played it (waygraph 0.18.6+). */
  test: string | null
  worker: number | null
}

/** One step of a run, its events folded together. */
/** An HTTP call a step made, from the run log's `step:call`. `body`: the file in the run's `calls/` folder holding its request and response. */
export type StepCall = {
  source: 'page' | 'api'
  method: string
  url: string
  route: string
  status: number
  ms: number
  size: number | null
  failed: boolean
  external: boolean
  body: string | null
}

/** A live browser session (`waygraph pilot start`, `auto`) on the project, and the page it is on. */
export type LiveSession = { id: string; here: string | null; headless: boolean }

/** A page's calls in the newest runs, and what is wrong with them. */
export type PageNetwork = {
  calls: {
    name: string
    count: number
    ms: number
    samples: number
    status: number
    size: number | null
  }[]
  findings: { kind: string; what: string; detail: string }[]
}

export type RunStep = {
  /** The calls it made, in order. */
  calls: StepCall[]
  index: number
  block: string
  kind: string
  from: string
  to: string | null
  ms: number | null
  status: 'passed' | 'failed' | 'running'
  /** The page's address when the step ended. */
  url: string | null
  error: string | null
  check: { trait: string; wants?: string; saw?: string; when?: string; url?: string } | null
  read: Record<string, Json> | null
  cleanup: boolean
  /** A precondition (`map({ given })`) played before the flow's first step. */
  given: boolean
  /** The step inside a composed Block (a fast-forward) this one is part of. */
  parent: number | null
  /** Its screenshot's file name in the run's folder, when its Block took one (`screenshot: true`). */
  screenshot: string | null
  /** The pane it played in, in a flow with panes or a compared run. */
  pane: string | null
  /** The named part of the flow (`steps('name', …)`) it belongs to, and which play of it. */
  group: { name: string; id: number } | null
  /** In a compared run (`--compare`): where the two sides differed after this step, in words. */
  diffs: string[]
}

export type RunDetail = RunSummary & {
  stepsList: RunStep[]
  mem: { flow: string; values: Record<string, Json> }[]
  artifacts: { kind: string; path: string }[]
}

/** How a flow is played: `waygraph run` (headless) or `waygraph demo` (a browser with the step panel). */
export type PlayMode = 'run' | 'demo'

/** A flow this app started playing. */
export type Play = {
  flow: string
  mode: PlayMode
  command: string
  startedAt: number
  /** The run it's writing, once its log has started. */
  runId: string | null
  /** Null while it's still going. */
  exitCode: number | null
  output: string[]
}

/** A batch of flows played one after another from the Flows page's checklist: each is its own run (and its own video when recording). */
export type Batch = {
  mode: PlayMode
  video: boolean
  startedAt: number
  /** Each flow with how it stands: waiting, playing (its run once it begins), or how it ended. */
  items: {
    flow: string
    status: 'queued' | 'playing' | 'passed' | 'failed' | 'stopped'
    runId: string | null
  }[]
}

/** Playwright's UI mode over the project's flows: where it listens once it started, and what it printed. */
export type PlaywrightUi = {
  url: string | null
  /** Null while it runs. */
  exitCode: number | null
  output: string[]
  /** The one flow it shows (a flow's page opened it), or null for every flow. */
  flow: string | null
}

/** A move between pages on the map: one per (from, to) pair, with every Block that makes it. */
export type MapEdge = {
  id: string
  source: string
  target: string
  blocks: ManifestBlock[]
}

/** The map's layouts and accounts, as one account sees the project (or everyone). */
export type MapAccess = {
  /** The project's accounts: who the map can be shown as. */
  accounts: string[]
  /** The account the map shows; null: everyone. */
  account: string | null
  /** Each layout, with its node's id on the map; only the links and pages the account is given. */
  layouts: (ManifestLayout & { node: string })[]
  /** Each layout's lines: one to each page its links lead to. */
  lines: MapEdge[]
  /** The layouts each page is under. */
  pageLayouts: Record<string, string[]>
  /** The Blocks that are layouts' links: drawn from their layout, not from each page. */
  links: string[]
  /** The pages the account can't open. */
  closed: string[]
  /** How many Blocks the account isn't given. */
  leftOut: number
  /** Who can open each page that says (its Page Block's `for`). */
  pageGiven: Record<string, string[]>
}

/** A site the project's pages live on: its origin and how the map names it. */
export type Site = {
  id: string
  origin: string
  label: string
}

/** A path segment on the way to pages that's no page of its own: `/platform`, holding `/platform/plant`, `/platform/lines`... */
export type Folder = {
  id: string
  origin: string
  /** Its full path on its site. */
  path: string
  /** Its path past the folder or site it hangs from: `plant/` under `/platform`. */
  label: string
}

/** The site map as the manifest gives it: each page's and folder's parent (a page, a folder or a site). */
export type SiteTree = {
  sites: Site[]
  folders: Folder[]
  paths: Record<string, string>
  parents: Record<string, string>
}

/** Where each page sits in its site, and the dashed edges that hang it there. */
export type SiteMap = {
  sites: Site[]
  folders: Folder[]
  /** Each page's address (its first known one) as it reads on the map: a path on its site. */
  paths: Record<string, string>
  edges: (MapEdge & { site: true })[]
}

/** What a Block's runs say: how often it ran and how, and what it did to the address. */
export type BlockStats = {
  runs: number
  passed: number
  failed: number
  /** Its mean time, in ms. */
  ms: number | null
  /** The paths it went from and to, when its step ended on another path than the page it started on. */
  moves: { from: string; to: string; count: number }[]
  /** How often it stayed on its page but changed the address (the query or hash: a tab, a filter). */
  addressOnly: number
}

/** One of the project's waygraph commands, as the Project page offers it. */
export type CommandSpec = {
  group: string
  label: string
  help: string
  /** It changes the project's files: asked before it runs. */
  writes?: boolean
}

/** A command run from the Project page: what it is, and what it printed. */
export type CommandJob = {
  name: string
  command: string
  startedAt: number
  endedAt: number | null
  /** Null while it runs. */
  exitCode: number | null
  /** Ended by Stop: its exit code doesn't say how it went. */
  stopped: boolean
  output: string[]
}

/** What the Project page's overview shows: the project as `waygraph info` counts it, its labels, regression sets and accounts. */
export type ProjectOverview = {
  baseUrl: string | null
  /** The environments a `baseUrl` list names, in order (a pool for `waygraph test` and `run --label`). */
  baseUrls: string[]
  baseUrlFrom: string | null
  env: { mode: string; files: string[] } | null
  counts: { label: string; value: number }[]
  labels: {
    name: string
    description?: string
    flows?: string[]
    /** The labels it waits for (its own `after` and its ancestors'): its flows start once theirs ended. */
    after?: string[]
    /** The label it sits under (`checkout` for `checkout/guest`). */
    parent?: string
    declared: boolean
    count: number
  }[]
  /** Each regression set, with the flows it leaves out and why. */
  regression: {
    name: string
    include: string[]
    exclude: string[]
    leftOut: { flow: string; why: string }[]
  }[]
  accounts: { name: string; ttl: string | null; stillIn: string[] }[]
}

/** One `waygraph test`, drawn after it ran: its runs on lanes (an environment, or a worker of one), in time. */
export type TestSequence = {
  id: string
  startedAt: number
  /** First start to last end, ms. */
  wall: number
  /** Every flow's own time added up: what one lane would have taken. */
  total: number
  running: boolean
  lanes: {
    name: string
    runs: { id: string; flow: string; start: number; end: number; ok: boolean | null }[]
  }[]
}

/** What `waygraph test --plan --json` says: the lanes before a run, and what each flow needs. */
export type TestPlan = {
  wall: number
  total: number
  stuck: string[]
  workers: number
  lanes: {
    name: string
    environment: string
    slots: { key: string; start: number; end: number; waited: number }[]
  }[]
  flows: {
    key: string
    name: string
    ms: number | null
    waits: string[]
    account: string[]
    given: string[]
    needsData: string[]
    pin?: string
    exclusive?: true
    leftOut?: string
  }[]
}
