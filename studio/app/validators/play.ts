import vine from '@vinejs/vine'

/** Play a flow: how, whether to skip its expectations or replay a past run's mem, and whether a demo moves on by itself. */
export const playValidator = vine.create({
  flow: vine.string().trim().minLength(1),
  mode: vine.enum(['run', 'demo']),
  noExpect: vine.boolean().optional(),
  autoNext: vine.boolean().optional(),
  video: vine.boolean().optional(),
  headed: vine.boolean().optional(),
  /** The values the flow needs, as JSON keyed by name (`--data`). */
  data: vine.string().trim().maxLength(20000).optional(),
  replay: vine
    .string()
    .regex(/^[\w.-]+$/)
    .optional(),
})

/** Play a checked list of flows one after another: how, whether to record each, and whether the browser shows. */
export const batchValidator = vine.create({
  flows: vine.array(vine.string().trim().minLength(1)).minLength(1).maxLength(1000),
  mode: vine.enum(['run', 'demo']),
  video: vine.boolean().optional(),
  headed: vine.boolean().optional(),
  autoNext: vine.boolean().optional(),
})
