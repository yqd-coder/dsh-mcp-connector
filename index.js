/**
 * Host half of the MCP connector bundle.
 *
 * The plugin's `Config.servers` section is the single source of truth: the
 * settings page (client.js) writes it through the shared settings form, and
 * this Host half reconciles every enabled entry with the built-in MCP manager
 * (`@deepseek-ai/dsh-mcp-manager`), which owns connection, reconnection, and
 * tool registration under `mcp__<name>__<tool>`.
 *
 * A server's bearer token is stored as a DSH credential under
 * `MCP_<SERVER>_TOKEN` and referenced from the manager registration as
 * `Bearer ${credential:MCP_<SERVER>_TOKEN}` with template expansion enabled —
 * the raw value never reaches the profile configuration. An empty `tokenRef`
 * means the server connects without an `Authorization` header.
 *
 * @module @local/dsh-mcp-connector
 */
import z from '@deepseek-ai/schemastery'
import { isCredentialRefName } from '@deepseek-ai/dsh-credentials'

/**
 * Schema of this plugin's configuration.
 *
 * - `servers`: managed servers keyed by server name. Each entry carries the
 *   endpoint `url`, the credential `tokenRef` holding its bearer token (empty
 *   string = no token), and whether the server should run.
 *
 * The section is volatile so the settings page can write it in place and the
 * reconciler below rebuilds connections without a plugin restart.
 */
export const Config = z.object({
  servers: z.dict(z.object({
    /** Streamable HTTP endpoint URL. */
    url: z.string().default(''),
    /** Credential reference holding the bearer token; `''` = no token. */
    tokenRef: z.string().default(''),
    /** Whether this server asks for a running instance. */
    enabled: z.boolean().default(true),
  })).default({}).volatile(),
})

/** Cordis plugin name used by loader diagnostics. */
export const name = 'dsh-mcp-connector'

/** Services this plugin requires; it stays inactive in profiles without them. */
export const inject = ['tools']

/** Build the credential reference one server's token is stored under. */
export function tokenRefOf(name) {
  return 'MCP_' + name.toUpperCase().replace(/[^A-Z0-9_]/g, '_') + '_TOKEN'
}

/**
 * Apply: reconcile configured servers with the MCP manager.
 *
 * Every enabled entry becomes a registered server of the manager for this
 * plugin's lifetime; disabling or removing an entry unregisters it, and a
 * changed entry is rebuilt. Registration runs below this plugin's context, so
 * disposing the plugin withdraws every server.
 *
 * @param ctx - the plugin context.
 * @param config - resolved configuration with live references.
 */
export function apply(ctx, config) {
  /** Live registrations keyed by server name. */
  const registrations = new Map()
  /** Whether the manager became available after the first attempt. */
  let managerWaited = false

  /** Unregister every live registration. */
  const unregisterAll = () => {
    for (const dispose of registrations.values()) dispose()
    registrations.clear()
  }

  /**
   * Reconcile: register enabled entries the manager does not hold yet, and
   * unregister entries that were removed, disabled, or changed.
   */
  const reconcile = () => {
    // `mcpManager` is a required injection, so it is present whenever this
    // plugin is active; the guard keeps a late-mounting composition quiet.
    const manager = ctx.get('mcpManager')
    if (manager === undefined) {
      if (!managerWaited) {
        managerWaited = true
        ctx.logger.warn('mcp-connector: the MCP manager is not available yet; servers will connect when it mounts')
      }
      return
    }
    managerWaited = false
    const servers = config.servers.get()
    // Unregister names that vanished, were disabled, or changed.
    for (const [name, record] of [...registrations]) {
      const entry = servers[name]
      const changed = entry === undefined || !entry.enabled || !sameEntry(record.entry, entry)
      if (changed) {
        record.dispose()
        registrations.delete(name)
      }
    }
    // Register new or changed enabled entries.
    for (const [name, entry] of Object.entries(servers)) {
      if (!entry.enabled || registrations.has(name)) continue
      const headers = {}
      if (entry.tokenRef !== '' && isCredentialRefName(entry.tokenRef)) {
        headers.Authorization = `Bearer \${credential:${entry.tokenRef}}`
      }
      try {
        // The manager's registration schema resolves the remaining fields
        // (timeouts, tool loading) with its own defaults; template expansion
        // and non-strict startup are the manager's own client-config choices.
        const dispose = manager.register(name, {
          transport: 'streamable-http',
          url: entry.url,
          headers,
        })
        registrations.set(name, { entry: { ...entry }, dispose })
        ctx.logger.info('mcp-connector: registered server "%s" (%s)', name, entry.url)
      } catch (error) {
        ctx.logger.warn('mcp-connector: server "%s" was not registered: %s', name, error instanceof Error ? error.message : String(error))
      }
    }
  }

  /** Whether two resolved entries describe the same connection. */
  const sameEntry = (a, b) =>
    a.url === b.url && a.tokenRef === b.tokenRef && a.enabled === b.enabled

  // Reconcile after activation: the manager service is visible to dependents
  // only once its fiber is ACTIVE.
  void ctx.fiber.await().then(reconcile, () => undefined)
  // Reconcile on every configuration change (the settings page writes here).
  ctx.on('internal/config', (fiber) => {
    if (fiber !== ctx.fiber) return
    reconcile()
  })
  // Reconcile when a volatile config value updates in place.
  ctx.on('loader/volatile-update', () => { reconcile() })
  // Withdraw every server when this plugin unloads.
  ctx.effect(unregisterAll, 'mcp-connector: server registrations')
}
