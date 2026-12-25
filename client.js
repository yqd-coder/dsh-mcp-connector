/**
 * Client half of the MCP connector bundle: the settings page that lists
 * configured MCP servers and edits one server's name, URL, and bearer token.
 *
 * The page registers into the `settings.section` list so it appears under
 * Plugins settings. Reads and writes go through the shared settings form of
 * this plugin's own Host entry (`dsh-mcp-connector`), whose volatile `servers`
 * section is the single source of truth; the Host half reconciles those entries
 * with the MCP manager. The token value itself never rides the configuration:
 * the Host stores it as a credential, and the configuration keeps only a
 * `${credential:…}` reference.
 *
 * @module @local/dsh-mcp-connector/client
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-mcp-connector',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useCallback } = React

    /** The Host entry id whose settings namespace this page edits. */
    const NAMESPACE = 'dsh-mcp-connector'
    /** Server name pattern shared with the Host validation. */
    const SERVER_NAME = /^[A-Za-z0-9_-]{1,32}$/

    /** One server row as the page lists it. */
    function rowOf(name, entry) {
      return { name, url: entry.url ?? '', tokenRef: entry.tokenRef ?? '', enabled: entry.enabled !== false }
    }

    /** Human text for one validation problem code. */
    function problemText(code) {
      switch (code) {
        case 'name-invalid': return 'The name must match [A-Za-z0-9_-]{1,32}.'
        case 'name-taken': return 'Another server already uses this name.'
        case 'url-missing': return 'The URL is required.'
        case 'url-invalid': return 'The URL must be an http(s) address.'
        default: return code
      }
    }

    /** Small themed input row. */
    function Field({ label, children, hint }) {
      return h('div', { style: { display: 'grid', gap: 4, marginBottom: 12 } },
        h('label', { style: { fontSize: 12, color: 'var(--dsw-alias-text-secondary, #666)' } }, label),
        children,
        hint ? h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-text-tertiary, #999)' } }, hint) : null,
      )
    }

    /** One server list row with its switch, edit, and remove controls. */
    function ServerRow({ server, onEdit, onRemove, onToggle }) {
      const [busy, setBusy] = useState(false)
      const run = async (fn) => {
        setBusy(true)
        try { await fn() } finally { setBusy(false) }
      }
      return h('div', {
        style: {
          display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px',
          border: '1px solid var(--dsw-alias-border, #e0e0e0)', borderRadius: 8, marginBottom: 8,
        },
      },
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { style: { fontWeight: 600 } }, server.name),
          h('div', {
            style: {
              fontSize: 12, color: 'var(--dsw-alias-text-secondary, #666)',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            },
          }, server.url),
        ),
        h('span', {
          role: 'status',
          'aria-label': server.tokenRef === '' ? 'No token configured' : 'Token configured',
          title: server.tokenRef === '' ? 'No token configured' : 'Token configured',
          style: {
            fontSize: 11, padding: '2px 8px', borderRadius: 999,
            border: '1px solid var(--dsw-alias-border, #e0e0e0)',
            color: 'var(--dsw-alias-text-secondary, #666)',
          },
        }, server.tokenRef === '' ? 'no token' : 'token'),
        h('button', {
          type: 'button', role: 'switch', 'aria-checked': server.enabled, disabled: busy,
          'aria-label': server.enabled ? 'Disable server' : 'Enable server',
          onClick: () => run(() => onToggle(server.name, !server.enabled)),
          style: {
            padding: '4px 10px', borderRadius: 6, cursor: busy ? 'default' : 'pointer',
            border: '1px solid var(--dsw-alias-border, #e0e0e0)',
            background: server.enabled ? 'var(--dsw-alias-accent, #2f6fed)' : 'transparent',
            color: server.enabled ? '#fff' : 'inherit',
          },
        }, server.enabled ? 'Enabled' : 'Disabled'),
        h('button', {
          type: 'button', disabled: busy, onClick: () => onEdit(server),
          style: { padding: '4px 10px', borderRadius: 6, cursor: 'pointer', border: '1px solid var(--dsw-alias-border, #e0e0e0)', background: 'transparent' },
        }, 'Edit'),
        h('button', {
          type: 'button', disabled: busy, onClick: () => run(() => onRemove(server.name)),
          style: { padding: '4px 10px', borderRadius: 6, cursor: 'pointer', border: '1px solid var(--dsw-alias-border, #e0e0e0)', background: 'transparent', color: 'var(--dsw-alias-danger, #d33)' },
        }, 'Remove'),
      )
    }

    /** The add/edit form for one server. */
    function ServerForm({ initial, taken, onSave, onCancel }) {
      const [name, setName] = useState(initial?.name ?? '')
      const [url, setUrl] = useState(initial?.url ?? '')
      const [token, setToken] = useState('')
      const [clearToken, setClearToken] = useState(false)
      const [enabled, setEnabled] = useState(initial?.enabled !== false)
      const [error, setError] = useState(null)
      const [busy, setBusy] = useState(false)

      const problems = useMemo(() => {
        const list = []
        if (!SERVER_NAME.test(name)) list.push('name-invalid')
        else if (initial === undefined && taken.includes(name)) list.push('name-taken')
        const trimmed = url.trim()
        if (trimmed === '') list.push('url-missing')
        else {
          try {
            const parsed = new URL(trimmed)
            if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') list.push('url-invalid')
          } catch { list.push('url-invalid') }
        }
        return list
      }, [name, url, initial, taken])

      const submit = async () => {
        if (problems.length > 0 || busy) return
        setBusy(true)
        setError(null)
        try {
          await onSave({
            name, previousName: initial?.name, url: url.trim(),
            token, clearToken, enabled,
          })
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e))
        } finally { setBusy(false) }
      }

      return h('div', {
        style: {
          border: '1px solid var(--dsw-alias-border, #e0e0e0)', borderRadius: 8,
          padding: 12, marginBottom: 12,
        },
      },
        h('div', { style: { fontWeight: 600, marginBottom: 8 } }, initial === undefined ? 'Add server' : `Edit ${initial.name}`),
        h(Field, { label: 'Name' },
          h('input', {
            value: name, disabled: initial !== undefined, onChange: (e) => setName(e.target.value),
            placeholder: 'halo', spellCheck: false,
            'aria-label': 'Server name',
            style: { width: '100%', boxSizing: 'border-box', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--dsw-alias-border, #e0e0e0)', background: 'var(--dsw-alias-bg, #fff)', color: 'inherit' },
          }),
        ),
        h(Field, { label: 'URL' },
          h('input', {
            value: url, onChange: (e) => setUrl(e.target.value),
            placeholder: 'https://example.com/mcp', spellCheck: false,
            'aria-label': 'Server URL',
            style: { width: '100%', boxSizing: 'border-box', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--dsw-alias-border, #e0e0e0)', background: 'var(--dsw-alias-bg, #fff)', color: 'inherit' },
          }),
        ),
        h(Field, {
          label: 'Bearer token',
          hint: initial !== undefined && initial.tokenRef !== ''
            ? 'A token is stored. Type a new value to replace it, or check "Remove stored token" to delete it.'
            : 'Optional; leave empty to connect without authentication.',
        },
          h('input', {
            value: token, type: 'password', onChange: (e) => setToken(e.target.value),
            placeholder: initial !== undefined && initial.tokenRef !== '' ? '(stored)' : 'optional',
            autoComplete: 'off',
            'aria-label': 'Bearer token',
            style: { width: '100%', boxSizing: 'border-box', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--dsw-alias-border, #e0e0e0)', background: 'var(--dsw-alias-bg, #fff)', color: 'inherit' },
          }),
          initial !== undefined && initial.tokenRef !== ''
            ? h('label', { style: { display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, fontSize: 12 } },
              h('input', { type: 'checkbox', checked: clearToken, onChange: (e) => setClearToken(e.target.checked) }),
              'Remove stored token',
            )
            : null,
        ),
        h('label', { style: { display: 'flex', gap: 6, alignItems: 'center', marginBottom: 12, fontSize: 12 } },
          h('input', { type: 'checkbox', checked: enabled, onChange: (e) => setEnabled(e.target.checked) }),
          'Enable this server',
        ),
        problems.length > 0
          ? h('div', { role: 'alert', style: { fontSize: 12, color: 'var(--dsw-alias-danger, #d33)', marginBottom: 8 } },
            problems.map(p => h('div', { key: p }, problemText(p))),
          )
          : null,
        error !== null
          ? h('div', { role: 'alert', style: { fontSize: 12, color: 'var(--dsw-alias-danger, #d33)', marginBottom: 8 } }, error)
          : null,
        h('div', { style: { display: 'flex', gap: 8 } },
          h('button', {
            type: 'button', disabled: problems.length > 0 || busy, onClick: submit,
            style: {
              padding: '6px 14px', borderRadius: 6, cursor: problems.length > 0 || busy ? 'default' : 'pointer',
              border: '1px solid var(--dsw-alias-border, #e0e0e0)',
              background: 'var(--dsw-alias-accent, #2f6fed)', color: '#fff',
            },
          }, 'Save'),
          h('button', {
            type: 'button', onClick: onCancel,
            style: { padding: '6px 14px', borderRadius: 6, cursor: 'pointer', border: '1px solid var(--dsw-alias-border, #e0e0e0)', background: 'transparent', color: 'inherit' },
          }, 'Cancel'),
        ),
      )
    }

    /** The settings page body. `configForms` is the settings domain's service face. */
    function McpConnectorPage({ configForms }) {
      const [servers, setServers] = useState(null)
      const [revision, setRevision] = useState(undefined)
      const [writable, setWritable] = useState(false)
      const [editing, setEditing] = useState(undefined) // undefined = closed, null = adding
      const [error, setError] = useState(null)

      // Read the shared settings form for this plugin's entry. The form is
      // created lazily and derives from the settings mirror, so subscribing
      // here is enough to observe every Host-side change.
      useEffect(() => {
        if (configForms === undefined) return undefined
        const form = configForms.get(NAMESPACE)
        if (form === undefined) return undefined
        const load = () => {
          const snapshot = form.getSnapshot()
          setWritable(snapshot.writable)
          setRevision(snapshot.revision)
          if (snapshot.status === 'ready' && snapshot.value !== undefined) {
            const section = snapshot.value.servers ?? {}
            setServers(Object.entries(section).map(([name, entry]) => rowOf(name, entry)))
          } else if (snapshot.status === 'unavailable') {
            setServers([])
          }
        }
        load()
        return form.subscribe(load)
      }, [configForms])

      const write = useCallback(async (mutate) => {
        if (configForms === undefined) throw new Error('the settings form is unavailable')
        const form = configForms.get(NAMESPACE)
        if (form === undefined) throw new Error('the settings form is unavailable')
        // The form fences every write with the latest mirrored revision; pass
        // the rendered one so a stale editor is refused instead of overwriting.
        const ok = await form.mutate(mutate, revision)
        if (!ok) throw new Error('the Host refused the write; reload and try again')
      }, [configForms, revision])

      const save = useCallback(async (draft) => {
        // The token value itself never rides the configuration write: the
        // configuration keeps only the credential reference. The Host stores
        // the value under that reference when the server is (re)registered.
        const tokenRef = 'MCP_' + draft.name.toUpperCase().replace(/[^A-Z0-9_]/g, '_') + '_TOKEN'
        const ops = [{
          op: 'set', path: ['servers', draft.name],
          value: { url: draft.url, tokenRef: draft.clearToken ? '' : tokenRef, enabled: draft.enabled },
        }]
        if (draft.previousName !== undefined && draft.previousName !== draft.name) {
          ops.unshift({ op: 'unset', path: ['servers', draft.previousName] })
        }
        await write(ops)
        setEditing(undefined)
      }, [write])

      const remove = useCallback(async (name) => {
        // Removing the entry unregisters the server; the Host withdraws the
        // credential reference the entry owned.
        await write([{ op: 'unset', path: ['servers', name] }])
      }, [write])

      const toggle = useCallback(async (name, enabled) => {
        const current = servers?.find(s => s.name === name)
        if (current === undefined) return
        await write([{ op: 'set', path: ['servers', name, 'enabled'], value: enabled }])
      }, [write, servers])

      if (servers === null) {
        return h('div', { style: { padding: 16 } }, 'Loading…')
      }
      return h('div', { style: { padding: 16, maxWidth: 720 } },
        h('h2', { style: { margin: '0 0 4px', fontSize: 18 } }, 'MCP servers'),
        h('p', { style: { margin: '0 0 16px', fontSize: 13, color: 'var(--dsw-alias-text-secondary, #666)' } },
          'Servers configured here connect through the MCP manager; their tools appear as mcp__<name>__<tool>.'),
        error !== null
          ? h('div', { role: 'alert', style: { fontSize: 12, color: 'var(--dsw-alias-danger, #d33)', marginBottom: 8 } }, error)
          : null,
        !writable
          ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-text-secondary, #666)', marginBottom: 8 } },
            'This profile does not accept configuration writes.')
          : null,
        servers.length === 0
          ? h('div', { style: { fontSize: 13, color: 'var(--dsw-alias-text-secondary, #666)', marginBottom: 12 } },
            'No MCP servers configured yet. Add one with its URL and, optionally, a bearer token.')
          : servers.map(server => h(ServerRow, {
            key: server.name, server,
            onEdit: setEditing,
            onRemove: (name) => remove(name).catch(e => setError(e instanceof Error ? e.message : String(e))),
            onToggle: (name, enabled) => toggle(name, enabled).catch(e => setError(e instanceof Error ? e.message : String(e))),
          })),
        editing !== undefined
          ? h(ServerForm, {
            initial: editing, taken: servers.map(s => s.name),
            onSave: save, onCancel: () => setEditing(undefined),
          })
          : h('button', {
            type: 'button', disabled: !writable, onClick: () => setEditing(null),
            style: {
              padding: '6px 14px', borderRadius: 6, cursor: writable ? 'pointer' : 'default',
              border: '1px solid var(--dsw-alias-border, #e0e0e0)', background: 'transparent', color: 'inherit',
            },
          }, 'Add server'),
      )
    }

    return {
      inject: ['slots', 'configForms'],
      apply(ctx) {
        // The settings domain provides `configForms`; reading it through the
        // context keeps this bundle free of cross-plugin module imports.
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'dsh-mcp-connector', order: 50, label: 'MCP Connector',
        }, () => h(McpConnectorPage, { configForms: ctx.get('configForms') })))
      },
    }
  },
})
