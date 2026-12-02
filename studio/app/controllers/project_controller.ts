import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { ProjectService } from '#services/project_service'
import { COMMANDS, CommandService } from '#services/command_service'
import { commandValidator } from '#validators/command'
import type { ProjectOverview } from '#types/project'

/** A session life in the units a person writes it: `15m`, `2h`. */
function ttlWords(ms: number): string {
  if (ms % 3_600_000 === 0) return `${ms / 3_600_000}h`
  if (ms % 60_000 === 0) return `${ms / 60_000}m`
  return `${Math.round(ms / 1000)}s`
}

/** The project itself: its waygraph config (as written, and what it resolves to), and its waygraph commands. */
@inject()
export default class ProjectController {
  constructor(
    protected project: ProjectService,
    protected commands: CommandService
  ) {}

  async show({ inertia }: HttpContext) {
    const dir = this.project.dir
    if (!dir) return inertia.render('setup', { project: null })
    const manifest = await this.project.manifest()
    const config = manifest.config
    const source = config ? await readFile(join(dir, config.file), 'utf8').catch(() => null) : null
    const kinds = new Map<string, number>()
    for (const b of manifest.blocks) kinds.set(b.kind, (kinds.get(b.kind) ?? 0) + 1)
    const sets = manifest.regression?.sets ?? {}
    const overview: ProjectOverview = {
      baseUrl: manifest.project.baseUrl ?? null,
      baseUrls: manifest.project.baseUrls ?? [],
      baseUrlFrom: manifest.project.baseUrlFrom ?? null,
      env: manifest.project.env ?? null,
      counts: [
        { label: 'flows', value: manifest.flows.length },
        { label: 'pages', value: manifest.pages?.length ?? 0 },
        { label: 'blocks', value: manifest.blocks.length },
        ...[...kinds].map(([k, n]) => ({ label: `${k} blocks`, value: n })),
        { label: 'accounts', value: manifest.accounts?.length ?? 0 },
        { label: 'selectors', value: manifest.selectors?.length ?? 0 },
      ],
      labels: manifest.labelList ?? [],
      regression: Object.entries(sets).map(([name, set]) => ({
        name,
        include: set.include ?? [],
        exclude: set.exclude ?? [],
        leftOut: Object.entries(manifest.regression?.leftOut[name] ?? {}).map(([flow, why]) => ({
          flow,
          why,
        })),
      })),
      accounts: (manifest.accountDetails ?? []).map((a) => ({
        name: a.name,
        ttl: a.ttlMs === undefined ? null : ttlWords(a.ttlMs),
        stillIn: (a.stillIn ?? []).map((t) => t.wants ?? t.name),
      })),
    }
    return inertia.render('project', {
      overview,
      project: manifest.project,
      config: config ? { ...config, source } : null,
      commands: Object.entries(COMMANDS).map(([name, { args: _args, ...spec }]) => ({
        name,
        ...spec,
      })),
      job: this.commands.current,
    })
  }

  /** Starts a command (one at a time). */
  async store({ request, response, session }: HttpContext) {
    const { name } = await request.validateUsing(commandValidator)
    try {
      this.commands.start(name)
    } catch (error) {
      session.flash('error', (error as Error).message)
    }
    return response.redirect().toRoute('project.show')
  }

  async destroy({ response }: HttpContext) {
    await this.commands.stop()
    return response.redirect().toRoute('project.show')
  }
}
