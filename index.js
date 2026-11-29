/**
 * SuperGrok sign-in — Host half.
 *
 * The mounted pi-ai adapter (`llm-pi-ai`) already registers an authorization
 * flow for every provider it ships, including xAI's device-code grant under the
 * credential record `llm-pi-ai/xai`. Nothing in the Web client can run that
 * flow yet, so this plugin supplies the missing surface: a small set of
 * authenticated routes on the web carrier that start one attempt, report the
 * device code xAI answered with, and expose the stored sign-in state.
 *
 * The credential itself is obtained and committed by the pi-ai adapter through
 * the authorization and credential seams; this plugin never reads, writes, or
 * refreshes a token. It also asks the adapter's user-settings section to add
 * the `xai` provider route, which is what puts Grok models in the picker.
 *
 * Routes (all under `/supergrok/`):
 * - `GET  status`     — current sign-in and route facts.
 * - `POST connect`    — add the route, then begin one device-code sign-in.
 * - `POST enable`     — add the route without starting a sign-in.
 * - `POST cancel`     — withdraw the running attempt.
 * - `POST disconnect` — delete the stored sign-in record.
 */

/** pi-ai provider route this plugin signs in and enables. */
const PROVIDER = 'xai'

/** Credential record the mounted pi-ai adapter reads and writes for that route. */
const RECORD_KEY = 'llm-pi-ai/xai'

/** Path prefix of this plugin's routes. */
const PREFIX = '/supergrok'

/** How long a connect request waits for xAI to answer with a device code. */
const FIRST_NOTICE_TIMEOUT_MS = 30_000

/** Longest provider or network message echoed to the page. */
const MAX_MESSAGE = 600

/** Web carrier is the only requirement to mount; the rest activate below. */
export const inject = ['webServer']

/**
 * Register the sign-in surface once every service it speaks through exists.
 * @param ctx - plugin context.
 */
export function apply(ctx) {
  ctx.inject(['connection', 'authorization', 'credentials', 'settings', 'llm'], (scope) => {
    /** The one attempt this process knows about; a reload keeps it. */
    let attempt

    /** Short, single-line description of a failure, safe to render. */
    const reasonOf = (error) => {
      const raw = error instanceof Error ? error.message : String(error)
      const single = raw.replace(/\s+/g, ' ').trim()
      if (single.length === 0) return 'Unexpected failure'
      return single.length > MAX_MESSAGE ? `${single.slice(0, MAX_MESSAGE)}…` : single
    }

    const sendJson = (res, status, payload) => {
      res.statusCode = status
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.setHeader('cache-control', 'no-store')
      res.end(JSON.stringify(payload))
    }

    /** True when the request was refused by the browser-trust fence. */
    const refused = (req, res) => {
      const check = scope.connection?.requestRejection
      // Fail closed if a future carrier stops offering the check: these routes
      // run sign-ins, so an unauthenticated request must never reach them.
      if (typeof check !== 'function') {
        res.statusCode = 403
        res.end()
        return true
      }
      const rejection = check.call(scope.connection, req)
      if (rejection === undefined) return false
      res.statusCode = rejection
      res.end()
      return true
    }

    /** Coarse sign-in / route facts shared by every route. */
    const snapshot = async () => {
      const flow = scope.authorization.describe(RECORD_KEY)
      let stored
      try {
        stored = await scope.credentials.describeRecord(RECORD_KEY)
      } catch {
        // A credential provider without record support simply has none stored.
        stored = undefined
      }
      let directory = []
      try {
        directory = scope.llm.listConfigurableProviders()
      } catch {
        directory = []
      }
      let providers = []
      try {
        providers = scope.llm.listProviders()
      } catch {
        providers = []
      }
      const adapter = directory.some(entry => entry.provider === PROVIDER)
      return {
        available: flow !== undefined,
        adapter,
        signedIn: stored?.configured === true && stored.kind === 'grant',
        routePresent: providers.some(provider => provider.id === PROVIDER),
        phase: attempt?.phase ?? 'idle',
        message: attempt?.message,
        code: attempt?.code,
        url: attempt?.url,
        error: attempt?.error,
        errorCode: attempt?.errorCode,
        warning: attempt?.warning,
      }
    }

    const ok = async (extra = {}) => ({
      status: 200,
      body: { ok: true, ...(await snapshot()), ...extra },
    })

    /**
     * Add the pi-ai provider route for xAI through the adapter's own settings
     * section. Route presence is read from the live registry so an existing
     * profile (a `cordis.patch.yml` route, or an earlier add) is never restated.
     */
    const ensureRoute = async () => {
      let providers
      try {
        providers = scope.llm.listProviders()
      } catch {
        providers = []
      }
      if (providers.some(provider => provider.id === PROVIDER)) return
      const entry = scope.llm
        .listConfigurableProviders()
        .find(candidate => candidate.provider === PROVIDER)
      if (entry === undefined) {
        throw new Error(
          'The pi-ai model adapter (llm-pi-ai) is not serving provider routes in this profile, '
          + 'so the xAI route cannot be added.',
        )
      }
      await scope.settings.mutate(entry.settingsNs, [
        { op: 'set', path: [...entry.settingsPath], value: {} },
      ])
    }

    /** Whether the authorization seam has released the one-attempt slot. */
    const waitReleased = async (limitMs) => {
      const deadline = Date.now() + limitMs
      for (;;) {
        if (scope.authorization.describe(RECORD_KEY)?.inFlight !== true) return true
        if (Date.now() >= deadline) return false
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }

    /**
     * Add the xAI provider route after the grant exists, so a cancelled or
     * failed sign-in never leaves Grok models listed without a way to use them.
     * A failure stays on the attempt as a warning the card can act on.
     * @param target - the attempt whose page should learn the outcome.
     */
    const enableModels = async (target) => {
      try {
        await ensureRoute()
        if (attempt === target) target.warning = undefined
      } catch (error) {
        if (attempt === target) target.warning = reasonOf(error)
      }
    }

    /** The body of one connect request. */
    const startAttempt = async () => {
      const flow = scope.authorization.describe(RECORD_KEY)
      if (flow === undefined) {
        return {
          status: 409,
          body: {
            ok: false,
            available: false,
            errorCode: 'NO_FLOW',
            error: 'xAI sign-in is not available in this profile: the pi-ai model adapter did not register '
              + 'its authorization flow. Make sure the llm-pi-ai plugin is mounted and enabled.',
          },
        }
      }

      if (flow.inFlight === true) {
        // A previous attempt can outlive the surface that started it (a lost
        // response, a page reloaded while the device grant was polling). The
        // seam allows one attempt per key, so withdraw that attempt and wait for
        // the slot before asking xAI for a fresh code.
        scope.authorization.cancel(RECORD_KEY)
        if (!(await waitReleased(3000))) {
          return {
            status: 409,
            body: {
              ok: false,
              errorCode: 'BUSY',
              error: 'A previous xAI sign-in attempt is still shutting down. Wait a few seconds and try again.',
            },
          }
        }
      }

      let stored
      try {
        stored = await scope.credentials.describeRecord(RECORD_KEY)
      } catch {
        stored = undefined
      }
      if (stored?.configured === true && stored.kind === 'grant') {
        // A second surface may still show its pre-sign-in snapshot; starting a
        // new device grant there would only make the user approve twice.
        return ok({ alreadySignedIn: true })
      }

      /** The attempt whose notices this page renders. */
      const local = {
        phase: 'waiting',
        message: 'Contacting xAI…',
        code: undefined,
        url: undefined,
        error: undefined,
        errorCode: undefined,
        warning: undefined,
        startedAt: Date.now(),
      }
      attempt = local

      let wake
      const noticed = new Promise(resolve => { wake = resolve })
      const interaction = {
        notify(notice) {
          if (attempt !== local) return
          if (typeof notice.code === 'string' && notice.code.length > 0) local.code = notice.code
          if (typeof notice.url === 'string' && notice.url.length > 0) local.url = notice.url
          if (typeof notice.message === 'string' && notice.message.length > 0) local.message = notice.message
          if (local.code !== undefined || local.url !== undefined) wake()
        },
        prompt(prompt) {
          // The device-code grant never asks the surface anything; a branch
          // that did cannot be answered here, so it must fail rather than hang.
          const asked = typeof prompt?.message === 'string' ? prompt.message : 'unknown prompt'
          return Promise.reject(new Error(`xAI sign-in asked a question this page cannot answer: ${asked}`))
        },
      }

      scope.authorization.begin({ key: RECORD_KEY, interaction }).then((outcome) => {
        if (attempt !== local) return
        if (outcome.status === 'authorized') {
          local.phase = 'authorized'
          local.message = 'Signed in to SuperGrok.'
          local.code = undefined
          local.url = undefined
          void enableModels(local)
        } else {
          local.phase = 'cancelled'
          local.message = 'Sign-in cancelled.'
          local.code = undefined
          local.url = undefined
        }
        wake()
      }).catch((error) => {
        if (attempt !== local) return
        const busy = error?.code === 'ALREADY_IN_FLIGHT'
          || /already in flight|already running/i.test(reasonOf(error))
        local.phase = 'failed'
        local.errorCode = busy ? 'BUSY' : 'FLOW_FAILED'
        local.error = reasonOf(error)
        if (busy) {
          scope.authorization.cancel(RECORD_KEY)
          void waitReleased(2000)
        }
        wake()
      })

      const timeout = setTimeout(wake, FIRST_NOTICE_TIMEOUT_MS)
      await noticed
      clearTimeout(timeout)

      if (attempt === local && local.phase === 'waiting' && local.code === undefined && local.url === undefined) {
        scope.authorization.cancel(RECORD_KEY)
        local.phase = 'failed'
        local.errorCode = 'NO_CODE'
        local.error = 'xAI did not return a sign-in code in time. Check this machine\'s network access to auth.x.ai and try again.'
        // Do not hand the next click a still-busy key.
        await waitReleased(2000)
      }

      return ok()
    }

    /** Set while one connect request owns the start sequence. */
    let connecting

    /**
     * Start one device-code attempt, or report the one already starting.
     * @returns route outcome with the attempt facts.
     */
    const connect = async () => {
      if (attempt?.phase === 'waiting') return ok({ alreadyWaiting: true })
      if (connecting !== undefined) return ok({ alreadyStarting: true })
      const task = startAttempt()
      connecting = task
      try {
        return await task
      } finally {
        connecting = undefined
      }
    }

    const cancel = () => {
      scope.authorization.cancel(RECORD_KEY)
      if (attempt?.phase === 'waiting') {
        attempt.phase = 'cancelled'
        attempt.message = 'Sign-in cancelled.'
        attempt.code = undefined
        attempt.url = undefined
      }
    }

    /** One authenticated JSON route; a handler returns the response it wants. */
    const route = (method, path, handle) => {
      scope.effect(() => scope.webServer.register({
        kind: 'exact',
        path: `${PREFIX}${path}`,
        handler: async (req, res) => {
          if (refused(req, res)) return
          if (req.method !== method) {
            res.statusCode = 405
            res.setHeader('allow', method)
            res.end()
            return
          }
          if (method === 'POST') req.resume()
          try {
            const { status, body } = await handle(req)
            sendJson(res, status, body)
          } catch (error) {
            sendJson(res, 500, { ok: false, error: reasonOf(error) })
          }
        },
      }), `supergrok: ${method} ${PREFIX}${path}`)
    }

    route('GET', '/status', () => ok())
    route('POST', '/connect', () => connect())
    route('POST', '/enable', async () => {
      try {
        await ensureRoute()
        if (attempt !== undefined) attempt.warning = undefined
        return ok()
      } catch (error) {
        return { status: 409, body: { ok: false, error: reasonOf(error), ...(await snapshot()) } }
      }
    })
    route('POST', '/cancel', async () => {
      cancel()
      return ok()
    })
    route('POST', '/disconnect', async () => {
      cancel()
      await scope.credentials.deleteRecord(RECORD_KEY)
      attempt = undefined
      return ok()
    })
  })
}
