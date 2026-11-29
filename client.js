/**
 * SuperGrok sign-in — Client half.
 *
 * Adds a "SuperGrok" card to the Models settings page (and a compact sign-in
 * row to the xAI provider card) that drives the Host routes registered by the
 * companion Host half. The card shows the xAI device code, the page to open,
 * and the resulting signed-in state; all credential work stays on the Host.
 *
 * Both surfaces read one module-level store, so signing in or out in either
 * place is reflected by the other without a reload.
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-supergrok',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** Dictionary namespace owned by this plugin. */
    const NS = 'supergrok'

    /** Browser-relative route base (the Host registers `/supergrok/...`). */
    const BASE = 'supergrok'

    /** How often a live attempt or a pending model route is re-read. */
    const POLL_MS = 2000

    // ---------------------------------------------------------------- copy

    const en = {
      title: 'SuperGrok',
      subtitle: 'xAI subscription · Grok models',
      description: 'Sign in with your SuperGrok or X Premium account to use Grok models here. No API key needed.',
      connected: 'Connected',
      notConnected: 'Not connected',
      checking: 'Checking sign-in status…',
      connect: 'Sign in with SuperGrok',
      connecting: 'Starting sign-in…',
      startingHint: 'xAI usually answers in a few seconds.',
      cancel: 'Cancel',
      signOut: 'Sign out',
      waitingTitle: 'Finish signing in',
      waitingHint: 'Open the xAI page and approve the request, then come back here.',
      codeLabel: 'Verification code',
      openPage: 'Open xAI sign-in page',
      copy: 'Copy code',
      copied: 'Copied',
      signedInHint: 'Signed in. Grok models are available in the model picker.',
      routePendingHint: 'Signed in. Enabling the Grok models…',
      routeMissing: 'Signed in, but the Grok models have not been enabled yet.',
      enable: 'Enable Grok models',
      signedOutRouteNote: 'Grok models stay in the picker while you are signed out. Sign in again to use them, or delete the xAI provider in Settings → Models.',
      unavailableTitle: 'SuperGrok sign-in is unavailable',
      unavailableHint: 'The pi-ai model adapter is not serving xAI in this profile, so its sign-in flow is not registered. Mount and enable the llm-pi-ai plugin first.',
      failedTitle: 'Sign-in failed',
      retry: 'Try again',
      routeWarning: 'Signed in, but Grok models could not be enabled: {error}',
      errorNoCode: 'xAI did not return a sign-in code in time. Check this machine\'s access to auth.x.ai and try again.',
      errorNoFlow: 'xAI sign-in is not registered in this profile. Make sure the llm-pi-ai plugin is mounted and enabled.',
      errorFlow: 'The xAI sign-in did not complete.',
      errorBusy: 'A previous sign-in attempt is still running and could not be withdrawn yet. Wait a few seconds and try again.',
      storageNote: 'The sign-in is stored as an xAI OAuth credential in the DeepSeek Harness credential store. Signing out forgets it locally; your xAI subscription is not changed.',
      extrasSignedIn: 'Signed in with SuperGrok',
      extrasSignIn: 'Use your SuperGrok subscription — no API key needed',
      extrasWaiting: 'Waiting for approval in the browser…',
      extrasFailed: 'Sign-in failed',
      extrasCode: 'Code {code}',
      loadFailed: 'Could not read the sign-in status: {error}',
      actionFailed: 'The request failed: {error}',
      idleHint: 'A browser page and a short code are all this sign-in needs.',
    }

    const zh = {
      title: 'SuperGrok',
      subtitle: 'xAI 订阅 · Grok 模型',
      description: '使用 SuperGrok 或 X Premium 账号登录后，即可在此使用 Grok 模型，无需 API 密钥。',
      connected: '已连接',
      notConnected: '未连接',
      checking: '正在检查登录状态…',
      connect: '使用 SuperGrok 登录',
      connecting: '正在发起登录…',
      startingHint: 'xAI 通常会在几秒内响应。',
      cancel: '取消',
      signOut: '退出登录',
      waitingTitle: '完成登录',
      waitingHint: '打开 xAI 页面并确认请求，然后回到这里。',
      codeLabel: '验证码',
      openPage: '打开 xAI 登录页面',
      copy: '复制验证码',
      copied: '已复制',
      signedInHint: '已登录，Grok 模型已出现在模型选择器中。',
      routePendingHint: '已登录，正在启用 Grok 模型…',
      routeMissing: '已登录，但尚未启用 Grok 模型。',
      enable: '启用 Grok 模型',
      signedOutRouteNote: '退出登录后，Grok 模型仍会留在模型选择器中。重新登录即可使用；如果不再需要，可在“设置 → 模型”中删除 xAI 提供商。',
      unavailableTitle: '当前无法使用 SuperGrok 登录',
      unavailableHint: '此配置中的 pi-ai 模型适配器没有提供 xAI，因此登录流程未注册。请先挂载并启用 llm-pi-ai 插件。',
      failedTitle: '登录失败',
      retry: '重试',
      routeWarning: '登录成功，但无法启用 Grok 模型：{error}',
      errorNoCode: 'xAI 没有及时返回验证码。请检查本机能否访问 auth.x.ai，然后重试。',
      errorNoFlow: '此配置未注册 xAI 登录流程。请确认 llm-pi-ai 插件已挂载并启用。',
      errorFlow: 'xAI 登录未完成。',
      errorBusy: '上一次登录尝试仍在进行中，暂时无法取消。请稍等几秒再试。',
      storageNote: '登录信息以 xAI OAuth 凭据的形式保存在 DeepSeek Harness 凭据库中。退出登录只会清除本机凭据，不会改变你的 xAI 订阅。',
      extrasSignedIn: '已通过 SuperGrok 登录',
      extrasSignIn: '使用 SuperGrok 订阅，无需 API 密钥',
      extrasWaiting: '正在等待浏览器确认…',
      extrasFailed: '登录失败',
      extrasCode: '验证码 {code}',
      loadFailed: '无法读取登录状态：{error}',
      actionFailed: '请求失败：{error}',
      idleHint: '只需打开一个网页并输入短验证码即可完成登录。',
    }

    // ----------------------------------------------------------- transport

    const errorMessage = (error) => {
      if (error instanceof Error && error.message.length > 0) return error.message
      const text = String(error)
      return text.length > 0 ? text : 'Unexpected failure'
    }

    /**
     * Call one Host route and decode its JSON answer.
     * @param path - route below {@link BASE}.
     * @param init - Fetch options; the method defaults to GET.
     * @returns the decoded body.
     */
    const call = async (path, init) => {
      const response = await fetch(`${BASE}/${path}`, {
        cache: 'no-store',
        credentials: 'same-origin',
        ...init,
      })
      let body
      try {
        body = await response.json()
      } catch {
        body = undefined
      }
      if (!response.ok) {
        const detail = body !== null && typeof body === 'object' && typeof body.error === 'string'
          ? body.error
          : ''
        const failure = new Error(detail.length > 0 ? detail : `Request failed (${response.status})`)
        failure.body = body
        throw failure
      }
      return body ?? {}
    }

    const post = (path) => call(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    })

    // -------------------------------------------------------- shared state

    /**
     * One store for the whole plugin: every mounted surface reads the same
     * snapshot, and polling runs only while at least one surface is mounted.
     * Both surfaces therefore agree on connected, waiting, and failed states.
     */
    const createGrokStore = () => {
      let serverState = { status: 'loading' }
      let busy = false
      let actionError
      let copied = false
      let timer
      let copyTimer
      let refs = 0
      const listeners = new Set()

      let view = { ...serverState, busy, actionError, copied }
      const publish = () => {
        view = { ...serverState, busy, actionError, copied }
        for (const listener of [...listeners]) listener()
      }

      /** Whether a snapshot is expected to change without user input. */
      const changing = (state) => state !== null && typeof state === 'object'
        && state.status !== 'error'
        && (state.phase === 'waiting'
          || (state.signedIn === true && state.routePresent !== true && state.warning === undefined))

      const schedule = (delay) => {
        clearTimeout(timer)
        timer = setTimeout(() => { void poll() }, delay)
      }

      const poll = async () => {
        clearTimeout(timer)
        if (refs === 0) return
        try {
          const next = await call('status')
          if (refs === 0) return
          serverState = next
          publish()
          if (changing(next)) schedule(POLL_MS)
        } catch (error) {
          if (refs === 0) return
          serverState = { status: 'error', error: errorMessage(error) }
          publish()
        }
      }

      const refresh = () => { void poll() }

      const onVisibility = () => {
        if (document.visibilityState === 'visible') void poll()
      }

      const subscribe = (listener) => {
        listeners.add(listener)
        if (listeners.size === 1) {
          refs += 1
          window.addEventListener('focus', refresh)
          document.addEventListener('visibilitychange', onVisibility)
          void poll()
        }
        return () => {
          listeners.delete(listener)
          if (listeners.size === 0) {
            refs = 0
            clearTimeout(timer)
            window.removeEventListener('focus', refresh)
            document.removeEventListener('visibilitychange', onVisibility)
          }
        }
      }

      /** A sign-in response that reports someone else's attempt still holds the key. */
      const busyFailure = (answer) => answer !== null && typeof answer === 'object'
        && (answer.errorCode === 'BUSY'
          || (answer.phase === 'failed' && typeof answer.error === 'string'
            && /already in flight|already running|ALREADY_IN_FLIGHT/i.test(answer.error)))

      const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms) })

      /**
       * Open the page the device code will be approved on ahead of the request,
       * so it is a real navigation rather than a pop-up blocked after an await.
       * Returns null when the browser refuses the pop-up.
       */
      const openSignInWindow = () => {
        try {
          const opened = window.open('', '_blank')
          if (opened === null) return null
          try { opened.opener = null } catch { /* not required for the flow */ }
          return opened
        } catch {
          return null
        }
      }

      /**
       * Start a sign-in. A stale attempt from an earlier click can still hold
       * the one-attempt-per-key slot; that is withdrawn and the request retried
       * before the user ever sees an error.
       */
      const signIn = async () => {
        if (busy) return
        busy = true
        actionError = undefined
        publish()
        const opened = openSignInWindow()
        let navigated = false
        try {
          let answer = await post('connect')
          for (let retry = 0; retry < 2 && busyFailure(answer); retry += 1) {
            await post('cancel').catch(() => {})
            await sleep(retry === 0 ? 900 : 1500)
            answer = await post('connect')
          }
          if (busyFailure(answer)) {
            serverState = {
              status: 'ready',
              phase: 'failed',
              errorCode: 'BUSY',
              error: answer !== null && typeof answer === 'object' ? answer.error : undefined,
            }
          } else if (answer !== null && typeof answer === 'object' && answer.ok !== false) {
            serverState = answer
            if (opened !== null && typeof answer.url === 'string' && answer.url.length > 0) {
              try {
                opened.location.replace(answer.url)
                navigated = true
              } catch {
                // The on-page link stays as the fallback.
              }
            }
          }
        } catch (error) {
          const code = error?.body?.errorCode
          if (typeof code === 'string' && code.length > 0) {
            serverState = { status: 'ready', phase: 'failed', errorCode: code, error: errorMessage(error) }
          } else {
            actionError = errorMessage(error)
          }
        } finally {
          if (opened !== null && !navigated) {
            try { opened.close() } catch { /* already gone */ }
          }
          busy = false
          publish()
          void poll()
        }
      }

      const run = async (path) => {
        if (busy) return
        busy = true
        actionError = undefined
        publish()
        try {
          const answer = await post(path)
          if (answer !== null && typeof answer === 'object' && answer.ok !== false) serverState = answer
        } catch (error) {
          actionError = errorMessage(error)
        } finally {
          busy = false
          publish()
          void poll()
        }
      }

      const copy = async (code) => {
        try {
          await navigator.clipboard.writeText(code)
          copied = true
          publish()
          clearTimeout(copyTimer)
          copyTimer = setTimeout(() => { copied = false; publish() }, 1600)
        } catch {
          // A browser without clipboard permission still shows the code on screen.
        }
      }

      return { subscribe, getSnapshot: () => view, signIn, run, refresh, copy }
    }

    const grok = createGrokStore()

    /** Subscribe one component to the shared store. */
    const useGrok = () => React.useSyncExternalStore(grok.subscribe, grok.getSnapshot)

    /** Locate a known Host failure code in the dictionaries. */
    const FAILURE_KEYS = {
      NO_CODE: 'errorNoCode',
      NO_FLOW: 'errorNoFlow',
      FLOW_FAILED: 'errorFlow',
      BUSY: 'errorBusy',
    }

    /**
     * The localized explanation for an attempt failure, plus the raw message
     * when the Host supplied one that the dictionary does not cover.
     * @returns a primary localized line, or the raw error, and an optional detail.
     */
    const describeFailure = (state, t) => {
      const key = state.errorCode === undefined ? undefined : FAILURE_KEYS[state.errorCode]
      if (key !== undefined) {
        const localized = t(key)
        return { primary: localized === key ? state.error : localized, detail: state.error }
      }
      return { primary: state.error, detail: undefined }
    }

    // ---------------------------------------------------------------- styles

    const styles = `
      .sg-card {
        box-sizing: border-box;
        border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l1));
        background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1));
        border-radius: var(--dsw-radius-xl);
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        color: var(--dsw-alias-label-primary);
      }
      .sg-head { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .sg-glyph { flex: none; display: inline-flex; }
      .sg-heading { min-width: 0; display: flex; flex-direction: column; }
      .sg-title { margin: 0; font-size: 14px; line-height: 22px; font-weight: 500; color: var(--dsw-alias-label-primary); }
      .sg-sub { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
      .sg-badge { margin-left: auto; flex: none; display: inline-flex; align-items: center; gap: 6px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
      .sg-dot { box-sizing: border-box; display: inline-block; flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); }
      .sg-dot-ok { background: var(--dsw-alias-state-success-primary); }
      .sg-desc { margin: 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
      .sg-note { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
      .sg-hint { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
      .sg-success { margin: 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-state-success-primary); }
      .sg-error { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-error-primary); }
      .sg-warn { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-warn-primary); }
      .sg-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .sg-body { display: flex; flex-direction: column; gap: 8px; }
      .sg-body:focus { outline: none; }
      .sg-btn {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 32px;
        padding: 0 12px;
        border: 0.5px solid var(--dsw-alias-border-l3);
        border-radius: var(--dsw-radius-md);
        background: transparent;
        color: var(--dsw-alias-label-primary);
        font: inherit;
        font-size: 13px;
        line-height: 20px;
        text-decoration: none;
        cursor: pointer;
      }
      .sg-btn:disabled { opacity: 0.4; cursor: default; }
      .sg-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .sg-btn-primary {
        border: none;
        background: var(--dsw-alias-button-primary-fill);
        color: var(--dsw-alias-label-primary-foreground);
      }
      @media (hover: hover) {
        .sg-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
        .sg-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
      }
      .sg-code {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        padding: 10px 12px;
        border-radius: var(--dsw-radius-lg);
        background: var(--dsw-alias-bg-module-platform);
      }
      .sg-code-value {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 18px;
        line-height: 26px;
        letter-spacing: 1px;
        color: var(--dsw-alias-label-primary);
      }
      .sg-wait { display: flex; flex-direction: column; gap: 8px; }
      .sg-wait-title { margin: 0; font-size: 13px; line-height: 20px; font-weight: 500; color: var(--dsw-alias-label-primary); }
      .sg-extras { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
      .sg-extras-text { min-width: 0; }
      .sg-extras .sg-btn { height: 28px; padding: 0 10px; font-size: 12px; line-height: 18px; border-radius: var(--dsw-radius-sm); }
      .sg-extras-code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; letter-spacing: 1px; color: var(--dsw-alias-label-primary); }
    `

    // ----------------------------------------------------------- components

    const SparkGlyph = () => h('svg', {
      width: 28, height: 28, viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': true,
    }, [
      h('path', {
        key: 'spark',
        d: 'M18 7.5c1.6 5 4.9 8.3 9.9 9.9-5 1.6-8.3 4.9-9.9 9.9-1.6-5-4.9-8.3-9.9-9.9 5-1.6 8.3-4.9 9.9-9.9Z',
        fill: 'url(#sg-spark-gradient)',
      }),
      h('circle', { key: 'dot', cx: 27.5, cy: 9.5, r: 2.2, fill: '#67C7FE' }),
      h('defs', { key: 'defs' }, h('linearGradient', {
        id: 'sg-spark-gradient', x1: 10, y1: 10, x2: 27, y2: 27, gradientUnits: 'userSpaceOnUse',
      }, [
        h('stop', { key: 'a', stopColor: '#67C7FE' }),
        h('stop', { key: 'b', offset: 1, stopColor: '#3F77D8' }),
      ])),
    ])

    const CodeBlock = ({ state, busy, copied, t, onCopy, onCancel }) => h('div', { className: 'sg-wait' }, [
      h('p', { key: 'title', className: 'sg-wait-title' }, t('waitingTitle')),
      state.code
        ? h('div', {
          key: 'code', className: 'sg-code', role: 'group', 'aria-label': t('codeLabel'),
        },
        h('span', { className: 'sg-code-value' }, state.code),
        h('button', {
          type: 'button', className: 'sg-btn', onClick: () => onCopy(state.code), disabled: busy,
        }, copied ? t('copied') : t('copy')))
        : null,
      h('p', { key: 'hint', className: 'sg-hint' }, t('waitingHint')),
      h('div', { key: 'actions', className: 'sg-actions' }, [
        state.url
          ? h('a', {
            key: 'open', className: 'sg-btn sg-btn-primary', href: state.url,
            target: '_blank', rel: 'noreferrer noopener',
          }, t('openPage'))
          : null,
        h('button', {
          key: 'cancel', type: 'button', className: 'sg-btn', disabled: busy, onClick: onCancel,
        }, t('cancel')),
      ]),
    ])

    /**
     * The SuperGrok card on the Models settings page.
     * @param props - slot props; `t` is bound to this plugin's dictionary.
     */
    function SuperGrokCard(props) {
      const t = props.t
      const state = useGrok()
      const { busy, actionError, copied } = state
      const bodyRef = React.useRef(null)
      const wasWaiting = React.useRef(false)
      const phase = state.phase
      const signedIn = state.signedIn === true
      const loading = state.status === 'loading'

      // The focused "Sign in" button disappears when the waiting panel replaces
      // it, so move focus to the panel that carries the next decision.
      React.useEffect(() => {
        if (phase === 'waiting' && !wasWaiting.current) bodyRef.current?.focus?.()
        wasWaiting.current = phase === 'waiting'
      }, [phase])

      const body = []
      if (loading) {
        body.push(h('p', { key: 'loading', className: 'sg-hint' }, t('checking')))
      } else if (state.status === 'error') {
        body.push(h('p', { key: 'load-error', className: 'sg-error', role: 'alert' }, t('loadFailed', { error: state.error })))
        body.push(h('div', { key: 'retry', className: 'sg-actions' },
          h('button', { type: 'button', className: 'sg-btn', onClick: () => { void grok.refresh() } }, t('retry'))))
      } else if (state.available === false) {
        body.push(h('p', { key: 'unavailable-title', className: 'sg-warn', role: 'alert' }, t('unavailableTitle')))
        body.push(h('p', { key: 'unavailable', className: 'sg-hint' }, t('unavailableHint')))
      } else if (phase === 'waiting') {
        body.push(h(CodeBlock, {
          key: 'waiting',
          state,
          busy,
          copied,
          t,
          onCopy: (code) => { void grok.copy(code) },
          onCancel: () => { void grok.run('cancel') },
        }))
      } else if (phase === 'failed') {
        const failure = describeFailure(state, t)
        body.push(h('p', { key: 'failed', className: 'sg-error', role: 'alert' },
          `${t('failedTitle')}: ${failure.primary || ''}`))
        if (failure.detail !== undefined && failure.detail !== failure.primary) {
          body.push(h('p', { key: 'failed-detail', className: 'sg-hint' }, failure.detail))
        }
        body.push(h('div', { key: 'retry', className: 'sg-actions' },
          h('button', {
            type: 'button', className: 'sg-btn sg-btn-primary', disabled: busy, onClick: () => { void grok.signIn() },
          }, t('retry'))))
      } else if (signedIn) {
        if (state.routePresent === true) {
          body.push(h('p', { key: 'signed-in', className: 'sg-success', role: 'status' }, t('signedInHint')))
        } else if (typeof state.warning === 'string' && state.warning.length > 0) {
          body.push(h('p', { key: 'route-warning', className: 'sg-warn', role: 'alert' }, t('routeWarning', { error: state.warning })))
          body.push(h('p', { key: 'route-missing', className: 'sg-hint' }, t('routeMissing')))
        } else {
          body.push(h('p', { key: 'route-pending', className: 'sg-hint', role: 'status' }, t('routePendingHint')))
        }
        body.push(h('div', { key: 'actions', className: 'sg-actions' }, [
          state.routePresent !== true
            ? h('button', {
              key: 'enable', type: 'button', className: 'sg-btn', disabled: busy, onClick: () => { void grok.run('enable') },
            }, t('enable'))
            : null,
          h('button', {
            key: 'sign-out', type: 'button', className: 'sg-btn', disabled: busy, onClick: () => { void grok.run('disconnect') },
          }, t('signOut')),
        ]))
      } else {
        if (state.routePresent === true) {
          body.push(h('p', { key: 'signed-out-route', className: 'sg-warn' }, t('signedOutRouteNote')))
        }
        body.push(h('p', { key: 'idle', className: 'sg-hint' }, t('idleHint')))
        body.push(h('div', { key: 'actions', className: 'sg-actions' }, [
          h('button', {
            key: 'connect', type: 'button', className: 'sg-btn sg-btn-primary', disabled: busy, onClick: () => { void grok.signIn() },
          }, busy ? t('connecting') : t('connect')),
          busy ? h('span', { key: 'starting', className: 'sg-hint' }, t('startingHint')) : null,
        ]))
      }

      if (actionError !== undefined) {
        body.push(h('p', { key: 'action-error', className: 'sg-error', role: 'alert' }, t('actionFailed', { error: actionError })))
      }

      return h('section', { className: 'sg-card', 'aria-label': t('title') }, [
        h('style', { key: 'styles' }, styles),
        h('div', { key: 'head', className: 'sg-head' }, [
          h('span', { key: 'glyph', className: 'sg-glyph' }, h(SparkGlyph)),
          h('div', { key: 'heading', className: 'sg-heading' }, [
            h('h3', { key: 'title', className: 'sg-title' }, t('title')),
            h('p', { key: 'sub', className: 'sg-sub' }, t('subtitle')),
          ]),
          h('span', { key: 'badge', className: 'sg-badge' }, [
            h('span', { key: 'dot', className: `sg-dot${signedIn ? ' sg-dot-ok' : ''}` }),
            signedIn ? t('connected') : t('notConnected'),
          ]),
        ]),
        h('p', { key: 'description', className: 'sg-desc' }, t('description')),
        h('div', {
          key: 'body', className: 'sg-body', tabIndex: -1, ref: bodyRef, 'aria-live': 'polite',
        }, body),
        h('p', { key: 'storage', className: 'sg-note' }, t('storageNote')),
      ])
    }

    /**
     * Compact sign-in row inside the xAI provider card, where the API-key field
     * would otherwise look like the only way to authenticate the route.
     * The wrapper owns the provider test; the row owns the hooks so their order
     * never depends on which provider card rendered.
     * @param props - owner props include the provider directory row.
     */
    function SuperGrokProviderExtras(props) {
      const provider = props?.provider
      if (provider === undefined || provider.provider !== 'xai') return null
      return h(SuperGrokProviderRow, props)
    }

    /** The hook-owning body of {@link SuperGrokProviderExtras}. */
    function SuperGrokProviderRow(props) {
      const t = props.t
      const state = useGrok()
      const { busy, copied, actionError } = state
      const signedIn = state.signedIn === true
      const waiting = state.phase === 'waiting'
      const failed = state.phase === 'failed'

      const action = waiting
        ? h('button', {
          key: 'cancel', type: 'button', className: 'sg-btn', disabled: busy, onClick: () => { void grok.run('cancel') },
        }, t('cancel'))
        : signedIn
          ? h('button', {
            key: 'sign-out', type: 'button', className: 'sg-btn', disabled: busy, onClick: () => { void grok.run('disconnect') },
          }, t('signOut'))
          : h('button', {
            key: 'connect', type: 'button', className: 'sg-btn sg-btn-primary', disabled: busy, onClick: () => { void grok.signIn() },
          }, failed ? t('retry') : t('connect'))

      const line = h('div', { key: 'line', className: 'sg-extras' }, [
        h('style', { key: 'styles' }, styles),
        h('span', { key: 'dot', className: `sg-dot${signedIn ? ' sg-dot-ok' : ''}` }),
        h('span', {
          key: 'text', className: 'sg-extras-text', 'aria-live': 'polite',
        }, waiting ? t('extrasWaiting')
          : signedIn ? t('extrasSignedIn')
            : failed ? t('extrasFailed')
              : t('extrasSignIn')),
        state.available === false ? null : action,
      ])

      const failure = failed ? describeFailure(state, t) : undefined
      const detail = failure === undefined ? undefined : failure.primary
      const rows = [line]
      if (waiting && state.code !== undefined) {
        rows.push(h('div', { key: 'wait', className: 'sg-extras' }, [
          h('span', { key: 'code', className: 'sg-extras-code' }, state.code),
          h('button', {
            type: 'button', className: 'sg-btn', disabled: busy, onClick: () => { void grok.copy(state.code) },
          }, copied ? t('copied') : t('copy')),
          state.url
            ? h('a', {
              key: 'open', className: 'sg-btn sg-btn-primary', href: state.url, target: '_blank', rel: 'noreferrer noopener',
            }, t('openPage'))
            : null,
        ]))
      }
      if (detail !== undefined) rows.push(h('p', { key: 'failure', className: 'sg-error', role: 'alert' }, detail))
      if (actionError !== undefined) {
        rows.push(h('p', { key: 'action-error', className: 'sg-error', role: 'alert' }, t('actionFailed', { error: actionError })))
      }
      return h('div', { key: 'compact', className: 'sg-wait' }, rows)
    }

    // ---------------------------------------------------------- registration

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'supergrok: dictionaries')
        ctx.slots.inject('settings.models.footer', () => ctx.slots.register({
          name: 'settings.models.footer',
          id: 'supergrok',
          order: 20,
          locale: NS,
        }, SuperGrokCard))
        ctx.slots.inject('settings.models.provider-card', () => ctx.slots.register({
          name: 'settings.models.provider-card',
          key: 'llm-pi-ai',
          locale: NS,
        }, SuperGrokProviderExtras))
      },
    }
  },
})
