// ==UserScript==
// @name         Nc Youtube Helper
// @namespace    http://tampermonkey.net/
// @version      2027-01-01g
// @description  try to take over the world!
// @author       Nc5xb3
// @match        https://www.youtube.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=youtube.com
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// ==/UserScript==

(function() {
    'use strict';

    // Some browsers (e.g. Brave) have no Translator API, but can translate whole pages. So one small window collects
    // messages from every live chat, the user translates that window, and the results are sent back.
    const BRIDGE_PATH = '/yla/translator' // Doesn't exist on youtube, which gives a tiny page on the same origin
    const BRIDGE_CHANNEL = 'yla-translator'

    if (location.pathname === BRIDGE_PATH) {
        if (window.top === window.self) runTranslatorWindow()
        return
    }

    function runTranslatorWindow() {
        const SENTINEL = 'これは翻訳の確認用の文章です。'
        const SETTLE_MS = 400 // Wait for the text to stop changing before reading it
        const GIVE_UP_MS = 20000
        const ROLLCALL_MS = 1500
        const channel = new BroadcastChannel(BRIDGE_CHANNEL)
        const items = new Map() // original text -> { el, settleTimer, giveUpTimer }
        let active = false
        let translatedCount = 0

        // Brave's translator ignores a batch of page changes if any changed element has a class containing
        // "translate", so never edit a "notranslate" element here or new messages won't be noticed
        const create = function(tag, text, translatable) {
            const el = document.createElement(tag)
            el.textContent = text
            el.setAttribute('translate', translatable ? 'yes' : 'no')
            if (!translatable) el.className = 'notranslate'
            return el
        }

        document.title = 'YLA Translator'
        document.documentElement.lang = 'ja' // Helps the browser offer Japanese as the source language
        GM_addStyle('html, body { background: #181818; color: #eee; font: 14px/1.5 Roboto, Arial, sans-serif; margin: 0; } body { padding: 12px; } #yla-tl-status { font-weight: bold; } #yla-tl-status::before { content: attr(data-status); } .yla-tl-item { color: #aad; }')

        const status = document.createElement('div') // Text is drawn by CSS so it's never translated
        status.id = 'yla-tl-status'
        const help = create('div', 'Right-click here and choose "Translate to English". Then keep this window visible: the browser stops translating when it is minimised or covered. It serves every open live chat.', false)
        const sentinel = create('p', SENTINEL, true)
        const list = create('div', '', true)
        document.body.replaceChildren(status, help, sentinel, list)

        const sendStatus = function() {
            // Browsers only translate text that is really drawn, so a covered or minimised window can't be used
            channel.postMessage({ type: 'status', active: active && !document.hidden, hidden: document.hidden })
        }

        const render = function() {
            status.dataset.status = active
                ? 'Translating (' + translatedCount + ' done, ' + items.size + ' waiting)'
                : 'Waiting for you to translate this window'
        }

        const finish = function(text, translation) {
            const item = items.get(text)
            clearTimeout(item.settleTimer)
            clearTimeout(item.giveUpTimer)
            item.el.remove()
            items.delete(text)
            if (translation) translatedCount++
            channel.postMessage({ type: 'result', text: text, translation: translation })
            render()
        }

        // Close this window unless a live chat that still has translations on answers with a ping
        let rollcallTimer = null
        const closeIfUnused = function() {
            clearTimeout(rollcallTimer)
            rollcallTimer = setTimeout(function() { unsafeWindow.close() }, ROLLCALL_MS)
            channel.postMessage({ type: 'rollcall' })
        }

        const giveUpLater = function(text) {
            return setTimeout(function() {
                if (document.hidden) {
                    items.get(text).giveUpTimer = giveUpLater(text) // It will be translated once visible again
                } else {
                    finish(text, '')
                }
            }, GIVE_UP_MS)
        }

        const checkItems = function() {
            items.forEach(function(item, text) {
                const current = item.el.textContent.trim()
                if (current === item.lastText) return
                item.lastText = current
                clearTimeout(item.settleTimer)
                if (current && current !== text.trim()) {
                    item.settleTimer = setTimeout(function() { finish(text, current) }, SETTLE_MS)
                }
            })
        }

        // The browser translates by editing the page, so the edits are what tells us about translations
        new MutationObserver(function() {
            const nowActive = sentinel.textContent.trim() !== SENTINEL
            if (nowActive !== active) {
                active = nowActive
                sendStatus()
                render()
            }
            checkItems()
        }).observe(document.body, { childList: true, characterData: true, subtree: true })

        channel.addEventListener('message', function(ev) {
            const data = ev.data
            if (data.type === 'ping') {
                clearTimeout(rollcallTimer)
                sendStatus()
            } else if (data.type === 'leave') {
                closeIfUnused()
            } else if (data.type === 'translate' && !items.has(data.text)) {
                const el = create('p', data.text, true)
                el.classList.add('yla-tl-item')
                items.set(data.text, {
                    el: el,
                    lastText: data.text.trim(),
                    settleTimer: null,
                    giveUpTimer: giveUpLater(data.text)
                })
                list.prepend(el) // Newest on top so it stays on screen, browsers may skip off-screen text
                render()
            }
        })

        document.addEventListener('visibilitychange', function() {
            if (!document.hidden) {
                // Restart the timers, the browser is only starting to translate these now
                items.forEach(function(item, text) {
                    clearTimeout(item.giveUpTimer)
                    item.giveUpTimer = giveUpLater(text)
                })
            }
            sendStatus()
        })

        window.addEventListener('pagehide', function() {
            channel.postMessage({ type: 'closed' })
        })

        render()
        sendStatus()
        closeIfUnused() // In case translations were turned off again while this was still loading
    }

    let running = false
    let translate = false
    let dividerEnabled = false

    let view = {
        iframe: false,
        document: null
    }
    const table_seen = {
        name: 'yla_seen',
        data: GM_getValue('yla_seen', {}),
        save: function() {
            GM_setValue('yla_seen', table_seen.data);
        }
    }

    function logger(message, css) {
        const prefix = '[YLA' + (view.iframe ? '-iframe' : '') + ']'
        console.log('%c' + prefix + ' ' + message, css ?? 'color: #e6ccf1')
    }
    function loggerObj(message, css) {
        const prefix = '[YLA' + (view.iframe ? '-iframe' : '') + ']'
        console.log('%c' + prefix, css ?? 'color: #e6ccf1', message)
    }

    function determineView() {
        let chatframe = document.getElementById('chatframe')
        if (chatframe) {
            view.iframe = true
            view.document = chatframe.contentDocument
        } else {
            view.iframe = false
            view.document = document
        }
    }

    let translationCheckInterval = null
    let scrollHandlers = [] // Store scroll handlers for cleanup
    const translatingMessages = new Set() // Track messages currently being translated to prevent duplicates
    const failedMessages = new Set() // Track messages that failed to translate so they aren't retried every second

    // Built-in browser translator (runs on the device, no server or quota involved)
    // https://developer.chrome.com/docs/ai/translator-api
    let translator = null
    let translatorLoading = false
    let translatorStatus = '' // Shown in the menu instead of ON/OFF while loading or on failure
    let translateQueue = Promise.resolve()

    const getTranslatorApi = function() {
        // The userscript sandbox may not expose Translator, so also look at the real page window
        const api = typeof Translator !== 'undefined' ? Translator : unsafeWindow.Translator
        return api && typeof api.create === 'function' ? api : null
    }

    const updateTranslateStatus = function() {
        const statusEl = customMenu && customMenu.querySelector('#yla-translate-status')
        if (statusEl) {
            statusEl.textContent = translatorStatus || (translate ? 'ON' : 'OFF')
        }
    }

    // Chat side of the translator window (see runTranslatorWindow)
    let bridge = null

    const createBridge = function() {
        const channel = new BroadcastChannel(BRIDGE_CHANNEL)
        const pending = new Map() // original text -> { resolve, reject }[]
        const cache = new Map() // original text -> translation
        let windowAlive = false
        let windowHidden = false
        let unansweredPings = 0
        let pingInterval = null

        const api = {
            parallel: true, // The window translates everything it shows at once, so don't queue messages
            translate: function(text) {
                if (cache.has(text)) return Promise.resolve(cache.get(text))
                return new Promise(function(resolve, reject) {
                    if (pending.has(text)) {
                        pending.get(text).push({ resolve, reject })
                        return
                    }
                    pending.set(text, [{ resolve, reject }])
                    channel.postMessage({ type: 'translate', text: text })
                })
            }
        }

        const setActive = function(active, hidden) {
            translator = active ? api : null
            translatorStatus = active ? '' : (hidden ? 'Window is hidden' : 'Translate the window')
            windowHidden = Boolean(hidden)
            if (!active) {
                // Empty result removes the placeholder, the message is picked up again once active
                pending.forEach(function(waiting) {
                    waiting.forEach(function(w) { w.resolve('') })
                })
                pending.clear()
            }
        }

        const stop = function() {
            clearInterval(pingInterval)
            pingInterval = null
        }

        const refresh = function() {
            updateTranslateStatus()
            updateButtonIndicator()
            checkAndTranslateVisibleMessages()
        }

        const onClosed = function() {
            windowAlive = false
            stop()
            setActive(false)
            translatorStatus = translate ? 'Window closed' : ''
            translate = false
            refresh()
        }

        const ping = function() {
            if (!translate) return stop()
            if (windowAlive && unansweredPings >= 3) return onClosed()
            unansweredPings++
            channel.postMessage({ type: 'ping' })
        }

        channel.addEventListener('message', function(ev) {
            const data = ev.data
            if (data.type === 'status') {
                windowAlive = true
                unansweredPings = 0
                if (translate && ((translator === api) !== data.active || windowHidden !== data.hidden)) {
                    setActive(data.active, data.hidden)
                    refresh()
                }
            } else if (data.type === 'result') {
                const waiting = pending.get(data.text)
                if (data.translation) {
                    if (cache.size >= 500) cache.delete(cache.keys().next().value)
                    cache.set(data.text, data.translation)
                }
                if (waiting) {
                    pending.delete(data.text)
                    waiting.forEach(function(w) {
                        data.translation ? w.resolve(data.translation) : w.reject(new Error('No translation from the window'))
                    })
                }
            } else if (data.type === 'rollcall') {
                if (translate) channel.postMessage({ type: 'ping' })
            } else if (data.type === 'closed' && windowAlive) {
                onClosed()
            }
        })

        window.addEventListener('pagehide', function() {
            disableTranslation()
        })

        return {
            // The window closes itself once no live chat is using it
            leave: function() {
                stop()
                setActive(false)
                translatorStatus = ''
                channel.postMessage({ type: 'leave' })
            },
            // Reuses a window opened by any other live chat, otherwise opens one (needs a click)
            start: function() {
                windowAlive = false
                unansweredPings = 0
                setActive(false)
                stop()
                ping()
                pingInterval = setInterval(ping, 3000)
                setTimeout(function() {
                    if (windowAlive || !translate) return
                    const opened = window.open(BRIDGE_PATH, 'yla-translator', 'popup,width=420,height=480')
                    if (!opened) {
                        stop()
                        translate = false
                        translatorStatus = 'Popup blocked'
                        refresh()
                    }
                }, 300)
            }
        }
    }

    const disableTranslation = function() {
        translate = false
        if (!translatorLoading) translatorStatus = ''
        if (bridge) bridge.leave()
    }

    // Must be called directly from a click, the browser requires one to download the language pack
    const enableTranslation = function() {
        const api = getTranslatorApi()
        if (!api) {
            logger('No Translator API in this browser, using the translator window')
            translate = true
            failedMessages.clear()
            bridge = bridge || createBridge()
            bridge.start()
            return
        }

        translate = true
        failedMessages.clear()
        if (translator || translatorLoading) return

        translatorLoading = true
        translatorStatus = 'Loading...'
        api.create({
            sourceLanguage: 'ja',
            targetLanguage: 'en',
            monitor(m) {
                m.addEventListener('downloadprogress', function(e) {
                    translatorStatus = 'Downloading ' + Math.round(e.loaded * 100) + '%'
                    updateTranslateStatus()
                })
            }
        }).then(function(created) {
            translator = created
            translatorStatus = ''
        }).catch(function(error) {
            translate = false
            translatorStatus = 'Failed'
            loggerObj('Failed to create translator', error)
        }).finally(function() {
            translatorLoading = false
            updateTranslateStatus()
            updateButtonIndicator()
            checkAndTranslateVisibleMessages()
        })
    }
    let chatDivider = null
    let dividerBottomButton = null
    let dividerAfterNodeId = null // null = bottom-follow, '' = top, otherwise message ID anchor
    let isDragging = false
    let messageIdCounter = 0 // Counter for unique message IDs
    let compactChatOverlay = null
    let compactChatList = null
    let compactChatStickToBottom = true
    let compactChatRefreshInterval = null
    const applyStyles = function() {
        // Style for custom menu
        GM_addStyle('#yla-custom-menu { font-family: "YouTube Noto", Roboto, Arial, Helvetica, sans-serif; font-size: 14px; }');
        GM_addStyle('#yla-custom-menu span { user-select: none; }');
        GM_addStyle('.yla-status-indicator { color: #3ea6ff; font-weight: 500; }');

        // Modal styles
        GM_addStyle('#yla-modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, 0.6); z-index: 20000; display: flex; align-items: center; justify-content: center; }')
        GM_addStyle('#yla-modal { background: #282828; border-radius: 12px; padding: 24px; min-width: 300px; max-width: 500px; box-shadow: 0 8px 32px rgba(0,0,0,0.5); color: #fff; font-family: "YouTube Noto", Roboto, Arial, Helvetica, sans-serif; }')
        GM_addStyle('#yla-modal-title { font-size: 18px; font-weight: 500; margin-bottom: 16px; color: #fff; }')
        GM_addStyle('#yla-modal-message { font-size: 14px; margin-bottom: 20px; color: #e0e0e0; line-height: 1.5; white-space: pre-wrap; max-height: 400px; overflow-y: auto; }')
        GM_addStyle('#yla-modal-buttons { display: flex; gap: 12px; justify-content: flex-end; }')
        GM_addStyle('#yla-modal-button { padding: 10px 20px; border: none; border-radius: 6px; font-size: 14px; font-weight: 500; cursor: pointer; transition: all 0.2s; }')
        GM_addStyle('#yla-modal-button.primary { background: #3ea6ff; color: #fff; }')
        GM_addStyle('#yla-modal-button.primary:hover { background: #2d8ce8; }')
        GM_addStyle('#yla-modal-button.secondary { background: #3f3f3f; color: #fff; }')
        GM_addStyle('#yla-modal-button.secondary:hover { background: #4a4a4a; }')

        // Style for active YLA button indicator
        // Copy of youtube's text button style, their class names change too often to rely on
        GM_addStyle('#yla-menu-button button { position: relative; box-sizing: border-box; height: 40px; margin: 0; padding: 0 16px; border: none; border-radius: 20px; background: none; color: var(--yt-spec-text-primary, var(--yt-live-chat-primary-text-color, #f1f1f1)); font-family: Roboto, Arial, sans-serif; font-size: 14px; font-weight: 500; line-height: 40px; white-space: nowrap; cursor: pointer; }');
        GM_addStyle('#yla-menu-button button:hover { background-color: var(--yt-spec-badge-chip-background, rgba(128, 128, 128, 0.2)); }');
        GM_addStyle('yt-button-shape#yla-menu-button.yla-active button { background-color: rgba(62, 166, 255, 0.2) !important; position: relative; }');
        GM_addStyle('yt-button-shape#yla-menu-button.yla-active button::after { content: ""; position: absolute; top: 4px; right: 4px; width: 6px; height: 6px; background-color: #3ea6ff; border-radius: 50%; z-index: 1; }');

        GM_addStyle('.yla-new { color: red !important; }')

        GM_addStyle('span#timestamp { font-size:70% !important;float:left;position:absolute;top:-2px;color:#666 !important; }')
        GM_addStyle('span#author-name { position:relative;top:2px; }')
        GM_addStyle('yt-live-chat-text-message-renderer.yt-live-chat-item-list-renderer:hover { background-color:#444;opacity:100% !important; }')
        GM_addStyle('yt-live-chat-text-message-renderer.yt-live-chat-item-list-renderer { transition-property:opacity;transition-duration: .5s; }')

        // Divider styles
        GM_addStyle('#yla-chat-divider { position: absolute; left: 0; right: 0; height: 3px; background: linear-gradient(90deg, transparent, #3ea6ff, transparent); cursor: ns-resize; z-index: 1000; opacity: 0.7; transition: opacity 0.2s; }')
        GM_addStyle('#yla-chat-divider:hover { opacity: 1; height: 4px; }')
        GM_addStyle('#yla-chat-divider::before { content: ""; position: absolute; top: -8px; left: 50%; transform: translateX(-50%); width: 40px; height: 8px; background: #3ea6ff; border-radius: 4px 4px 0 0; }')
        GM_addStyle('#yla-chat-divider::after { content: ""; position: absolute; bottom: -4px; left: 50%; transform: translateX(-50%); width: 40px; height: 4px; background: #3ea6ff; border-radius: 0 0 4px 4px; }')
        GM_addStyle('.yla-message-above-divider { opacity: 0.3 !important; }')
        GM_addStyle('.yla-message-below-divider { opacity: 1 !important; }')

        // Dot button to move divider to bottom
        GM_addStyle('#yla-divider-bottom-button { position: fixed; bottom: 10px; left: 10px; width: 12px; height: 12px; background: #3ea6ff; border-radius: 50%; cursor: pointer; z-index: 10001; opacity: 0.6; transition: all 0.2s; border: none; padding: 0; box-shadow: 0 2px 4px rgba(0,0,0,0.3); }')
        GM_addStyle('#yla-divider-bottom-button:hover { opacity: 1; transform: scale(1.2); box-shadow: 0 2px 8px rgba(62, 166, 255, 0.5); }')
        GM_addStyle('#yla-divider-bottom-button:active { transform: scale(1.1); }')

        // Compact chat overlay styles
        GM_addStyle('#yla-compact-chat-overlay { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(19, 19, 19, 0.96), rgba(15, 15, 15, 0.98)); z-index: 11000; display: flex; flex-direction: column; color: #fff; font-family: "YouTube Noto", Roboto, Arial, Helvetica, sans-serif; }')
        GM_addStyle('#yla-compact-chat-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 16px 12px; border-bottom: 1px solid rgba(255, 255, 255, 0.12); }')
        GM_addStyle('#yla-compact-chat-title { font-size: 15px; font-weight: 600; color: #f1f1f1; }')
        GM_addStyle('#yla-compact-chat-close { width: 30px; height: 30px; border: none; border-radius: 50%; background: rgba(255, 255, 255, 0.1); color: #fff; font-size: 18px; line-height: 1; cursor: pointer; }')
        GM_addStyle('#yla-compact-chat-close:hover { background: rgba(255, 255, 255, 0.2); }')
        GM_addStyle('#yla-compact-chat-list { overflow-y: auto; padding: 10px 12px 16px; display: flex; flex-direction: column; gap: 10px; }')
        GM_addStyle('.yla-compact-chat-user { background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px; padding: 10px 12px; }')
        GM_addStyle('.yla-compact-chat-user { transition: opacity 220ms ease, transform 220ms ease; will-change: transform, opacity; }')
        GM_addStyle('.yla-compact-chat-user-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px; }')
        GM_addStyle('.yla-compact-chat-author-wrap { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }')
        GM_addStyle('.yla-compact-chat-avatar { width: 24px; height: 24px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }')
        GM_addStyle('.yla-compact-chat-author-meta { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; }')
        GM_addStyle('.yla-compact-chat-author { font-size: 13px; font-weight: 600; color: #f1f1f1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }')
        GM_addStyle('.yla-compact-chat-author.owner-highlight { display: inline-block; padding: 2px 6px; border-radius: 10px; }')
        GM_addStyle('.yla-compact-chat-badges { display: inline-flex; align-items: center; gap: 4px; }')
        GM_addStyle('.yla-compact-chat-badge-chip { font-size: 10px; line-height: 1; padding: 3px 6px; border-radius: 999px; color: #fff; background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.2); white-space: nowrap; }')
        GM_addStyle('.yla-compact-chat-badge-chip.owner { background: rgba(255, 97, 97, 0.2); border-color: rgba(255, 97, 97, 0.45); }')
        GM_addStyle('.yla-compact-chat-badge-chip.moderator { background: rgba(93, 177, 255, 0.22); border-color: rgba(93, 177, 255, 0.45); }')
        GM_addStyle('.yla-compact-chat-count { font-size: 11px; font-weight: 600; color: #d2e3fc; background: rgba(62, 166, 255, 0.2); border: 1px solid rgba(62, 166, 255, 0.4); border-radius: 999px; padding: 2px 8px; }')
        GM_addStyle('.yla-compact-chat-time { font-size: 11px; color: #aaaaaa; flex-shrink: 0; }')
        GM_addStyle('.yla-compact-chat-fresh { font-size: 11px; margin-right: 4px; vertical-align: middle; }')
        GM_addStyle('.yla-compact-chat-message { font-size: 13px; color: #e6e6e6; line-height: 1.45; white-space: pre-wrap; word-break: break-word; }')
        GM_addStyle('.yla-compact-chat-message-row { margin-top: 6px; padding-top: 6px; border-top: 1px dashed rgba(255, 255, 255, 0.08); }')
        GM_addStyle('.yla-compact-chat-message-row:first-of-type { margin-top: 0; padding-top: 0; border-top: none; }')
        GM_addStyle('.yla-compact-chat-message-row.is-faded { opacity: 0.6; }')
        GM_addStyle('.yla-compact-chat-translation { margin-top: 5px; font-size: 12px; color: #bcd6ff; line-height: 1.4; white-space: pre-wrap; word-break: break-word; padding-left: 8px; border-left: 2px solid rgba(62, 166, 255, 0.5); }')
        GM_addStyle('.yla-compact-chat-move-divider { height: 4px; margin: 8px 6px; border-radius: 999px; background: #d9d9d9; opacity: 1; pointer-events: none; box-shadow: 0 0 0 1px rgba(255,255,255,0.18), 0 0 8px rgba(220,220,220,0.35); }')
        GM_addStyle('#yla-compact-chat-empty { margin: 24px 8px 0; text-align: center; color: #adadad; font-size: 13px; }')
    }

    const ensureMessageSeenAt = function(node) {
        const existing = node.getAttribute('yla-seen-at');
        if (existing) return Number(existing);
        const now = Date.now();
        node.setAttribute('yla-seen-at', String(now));
        return now;
    }

    const getCompactChatOpacity = function(ageMs) {
        if (ageMs >= 4 * 60 * 1000) return 0.2;
        if (ageMs >= 3 * 60 * 1000) return 0.6;
        if (ageMs >= 2 * 60 * 1000) return 0.8;
        if (ageMs >= 1 * 60 * 1000) return 0.9;
        return 1;
    }

    const parseCompactTimestamp = function(rawTimestamp) {
        if (!rawTimestamp) return null;
        const timestamp = rawTimestamp.trim();
        if (!timestamp) return null;

        const absoluteMatch = timestamp.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)$/i);
        if (absoluteMatch) {
            let hour = Number(absoluteMatch[1]);
            const minute = Number(absoluteMatch[2]);
            const second = absoluteMatch[3] ? Number(absoluteMatch[3]) : 0;
            const ampm = absoluteMatch[4].toUpperCase();
            if (ampm === 'PM' && hour < 12) hour += 12;
            if (ampm === 'AM' && hour === 12) hour = 0;

            const now = new Date();
            const parsedDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, second);
            return { mode: 'absolute', value: parsedDate.getTime() };
        }

        const relativeMatch = timestamp.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
        if (relativeMatch) {
            const a = Number(relativeMatch[1]);
            const b = Number(relativeMatch[2]);
            const c = relativeMatch[3] ? Number(relativeMatch[3]) : null;
            const totalSeconds = c === null ? (a * 60 + b) : (a * 3600 + b * 60 + c);
            return { mode: 'relative', value: totalSeconds * 1000 };
        }

        return null;
    }

    const getCompactMessageAgeMs = function(parsedTimestamp, latestRelativeMs, fallbackSeenAtMs) {
        if (parsedTimestamp) {
            if (parsedTimestamp.mode === 'absolute') {
                return Math.max(0, Date.now() - parsedTimestamp.value);
            }
            if (parsedTimestamp.mode === 'relative') {
                return Math.max(0, latestRelativeMs - parsedTimestamp.value);
            }
        }
        return Math.max(0, Date.now() - fallbackSeenAtMs);
    }

    const getCompactMessageTimeMs = function(parsedTimestamp, latestRelativeMs, fallbackSeenAtMs) {
        if (parsedTimestamp) {
            if (parsedTimestamp.mode === 'absolute') {
                return parsedTimestamp.value;
            }
            if (parsedTimestamp.mode === 'relative') {
                return parsedTimestamp.value;
            }
        }
        return fallbackSeenAtMs;
    }

    const getLatestSequentialMessages = function(allMessages, bufferMs = 5000) {
        if (!allMessages || allMessages.length === 0) return [];

        const grouped = [allMessages[allMessages.length - 1]];
        for (let i = allMessages.length - 2; i >= 0; i--) {
            const newer = grouped[0];
            const current = allMessages[i];
            const gap = newer.messageTimeMs - current.messageTimeMs;
            const isBackToBackInChat = (newer.chatIndex - current.chatIndex) === 1;
            if (gap <= bufferMs || isBackToBackInChat) {
                const hasInterruption = (newer.chatIndex - current.chatIndex) > 1;
                grouped.unshift(Object.assign({}, current, { faded: hasInterruption }));
            } else {
                break;
            }
        }
        return grouped;
    }

    const getCompactRole = function(authorNode, chatNode) {
        const classText = ((authorNode && authorNode.className) || '') + ' ' + ((chatNode && chatNode.className) || '');
        if (/owner/i.test(classText) || chatNode.getAttribute('author-type') === 'owner' || chatNode.hasAttribute('author-is-owner')) return 'owner';
        if (/moderator|mod/i.test(classText) || chatNode.getAttribute('author-type') === 'moderator' || chatNode.hasAttribute('author-is-moderator')) return 'moderator';
        return '';
    }

    const closeCompactChatOverlay = function() {
        if (compactChatOverlay) {
            compactChatOverlay.remove();
            compactChatOverlay = null;
            compactChatList = null;
            compactChatStickToBottom = true;
        }
        if (dividerBottomButton && dividerEnabled) {
            dividerBottomButton.style.display = 'block';
        }
        if (compactChatRefreshInterval) {
            clearInterval(compactChatRefreshInterval);
            compactChatRefreshInterval = null;
        }
    }

    const isCompactChatAtBottom = function() {
        if (!compactChatList) return true;
        const threshold = 20;
        return (compactChatList.scrollHeight - compactChatList.scrollTop - compactChatList.clientHeight) <= threshold;
    }

    const getCompactChatData = function() {
        let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer');
        if (!chat) return [];

        const messages = getMessageNodes(chat);
        const normalized = [];
        let latestRelativeMs = 0;

        messages.forEach(function(node, index) {
            const chatInfo = decipherChat(node);
            const author = (chatInfo.author || '').trim();
            let message = (chatInfo.message || '').trim();
            const translationEl = node.querySelector('span.nc-tl');
            const translationText = translationEl ? translationEl.textContent.trim() : '';
            const seenAtMs = ensureMessageSeenAt(node);
            const parsedTimestamp = parseCompactTimestamp(chatInfo.timestamp || '');
            const authorEl = node.querySelector('span#author-name');
            const avatarEl = node.querySelector('img#img');
            const docWindow = view.document.defaultView || window;
            const authorColor = authorEl ? docWindow.getComputedStyle(authorEl).color : '';
            const authorBackgroundColor = authorEl ? docWindow.getComputedStyle(authorEl).backgroundColor : '';
            const authorBorderRadius = authorEl ? docWindow.getComputedStyle(authorEl).borderRadius : '';
            const authorClass = authorEl ? authorEl.className : '';
            const role = getCompactRole(authorEl, node);
            const badgeLabels = Array.from(node.querySelectorAll('yt-live-chat-author-badge-renderer'))
                .map(function(badgeNode) {
                    return badgeNode.getAttribute('aria-label') || badgeNode.getAttribute('title') || badgeNode.textContent.trim();
                })
                .filter(function(label) {
                    return !!label;
                });
            const avatarSrc = avatarEl ? avatarEl.src : '';

            const messageContainer = node.querySelector('span#message, div#message');
            if (messageContainer) {
                const messageClone = messageContainer.cloneNode(true);
                messageClone.querySelectorAll('span.nc-tl').forEach(function(ncTlNode) {
                    ncTlNode.remove();
                });
                message = messageClone.textContent.trim();
            }

            if (parsedTimestamp && parsedTimestamp.mode === 'relative' && parsedTimestamp.value > latestRelativeMs) {
                latestRelativeMs = parsedTimestamp.value;
            }

            normalized.push({
                node: node,
                index: index,
                author: author,
                message: message,
                translationText: translationText,
                seenAtMs: seenAtMs,
                timestamp: chatInfo.timestamp || '',
                parsedTimestamp: parsedTimestamp,
                authorColor: authorColor,
                authorBackgroundColor: authorBackgroundColor,
                authorBorderRadius: authorBorderRadius,
                authorClass: authorClass,
                role: role,
                badgeLabels: badgeLabels,
                avatarSrc: avatarSrc
            });
        });

        const userMap = new Map();
        normalized.forEach(function(item) {
            const author = item.author;
            const message = item.message;

            if (!author || !message) return;

            let entry = userMap.get(author);
            if (!entry) {
                entry = {
                    author: author,
                    messageCount: 0,
                    latestMessage: '',
                    latestTranslation: '',
                    latestTimestamp: '',
                    latestIndex: -1,
                    latestSeenAtMs: 0,
                    latestAgeMs: Number.MAX_SAFE_INTEGER,
                    allMessages: [],
                    streakMessages: [],
                    authorColor: '',
                    authorBackgroundColor: '',
                    authorBorderRadius: '',
                    authorClass: '',
                    role: '',
                    badgeLabels: [],
                    avatarSrc: ''
                };
                userMap.set(author, entry);
            }

            entry.messageCount += 1;
            const messageData = {
                message: message,
                translation: item.translationText,
                seenAtMs: item.seenAtMs,
                messageTimeMs: getCompactMessageTimeMs(item.parsedTimestamp, latestRelativeMs, item.seenAtMs),
                chatIndex: item.index
            };
            entry.allMessages.push(messageData);

            if (item.index >= entry.latestIndex) {
                entry.latestMessage = message;
                entry.latestTranslation = item.translationText;
                entry.latestTimestamp = item.timestamp || '';
                entry.latestIndex = item.index;
                entry.latestSeenAtMs = item.seenAtMs;
                entry.latestAgeMs = getCompactMessageAgeMs(item.parsedTimestamp, latestRelativeMs, item.seenAtMs);
                entry.authorColor = item.authorColor || '';
                entry.authorBackgroundColor = item.authorBackgroundColor || '';
                entry.authorBorderRadius = item.authorBorderRadius || '';
                entry.authorClass = item.authorClass || '';
                entry.role = item.role;
                entry.badgeLabels = item.badgeLabels;
                entry.avatarSrc = item.avatarSrc || '';
            }
        });

        userMap.forEach(function(entry) {
            entry.streakMessages = getLatestSequentialMessages(entry.allMessages, 5000);
        });

        return Array.from(userMap.values())
            .sort(function(a, b) {
                if (b.messageCount !== a.messageCount) {
                    return b.messageCount - a.messageCount;
                }
                return b.latestIndex - a.latestIndex;
            }).sort(function(a, b) {
            return a.latestIndex - b.latestIndex;
        });
    }

    const renderCompactChatRows = function() {
        if (!compactChatList) return;

        const shouldStick = compactChatStickToBottom || isCompactChatAtBottom();
        const rows = getCompactChatData();
        const existingCards = new Map();
        const previousTopMap = new Map();
        const previousOrder = [];
        const persistentDividerIndices = [];
        let cardsSeenBeforeDivider = 0;
        Array.from(compactChatList.children).forEach(function(childNode) {
            if (childNode.classList && childNode.classList.contains('yla-compact-chat-user')) {
                cardsSeenBeforeDivider += 1;
                return;
            }
            if (childNode.classList && childNode.classList.contains('yla-compact-chat-move-divider')) {
                persistentDividerIndices.push(cardsSeenBeforeDivider);
            }
        });
        compactChatList.querySelectorAll('.yla-compact-chat-move-divider').forEach(function(dividerNode) {
            dividerNode.remove();
        });
        compactChatList.querySelectorAll('.yla-compact-chat-user[data-author]').forEach(function(cardNode) {
            const key = cardNode.getAttribute('data-author');
            existingCards.set(key, cardNode);
            previousTopMap.set(key, cardNode.offsetTop);
            previousOrder.push(key);
        });

        if (rows.length === 0) {
            while (compactChatList.firstChild) {
                compactChatList.removeChild(compactChatList.firstChild);
            }
            const empty = view.document.createElement('div');
            empty.setAttribute('id', 'yla-compact-chat-empty');
            empty.textContent = 'No chat messages available yet.';
            compactChatList.appendChild(empty);
            return;
        }

        const existingEmpty = compactChatList.querySelector('#yla-compact-chat-empty');
        if (existingEmpty) {
            existingEmpty.remove();
        }

        const seenAuthors = new Set();
        const renderedCards = new Map();
        const newIndexMap = new Map();
        rows.forEach(function(row) {
            const rowKey = row.author;
            seenAuthors.add(rowKey);
            newIndexMap.set(rowKey, newIndexMap.size);

            let userCard = existingCards.get(rowKey);
            if (!userCard) {
                userCard = view.document.createElement('div');
                userCard.className = 'yla-compact-chat-user';
                userCard.setAttribute('data-author', rowKey);
            }
            userCard.style.opacity = String(getCompactChatOpacity(row.latestAgeMs));
            while (userCard.firstChild) {
                userCard.removeChild(userCard.firstChild);
            }

            const userHeader = view.document.createElement('div');
            userHeader.className = 'yla-compact-chat-user-header';

            const authorWrap = view.document.createElement('div');
            authorWrap.className = 'yla-compact-chat-author-wrap';

            if (row.avatarSrc) {
                const avatar = view.document.createElement('img');
                avatar.className = 'yla-compact-chat-avatar';
                avatar.src = row.avatarSrc;
                avatar.alt = '';
                authorWrap.appendChild(avatar);
            }

            const authorMeta = view.document.createElement('div');
            authorMeta.className = 'yla-compact-chat-author-meta';

            const author = view.document.createElement('div');
            author.className = 'yla-compact-chat-author';
            if (row.authorClass) {
                author.className += ' ' + row.authorClass;
            }
            if (row.role === 'owner') {
                author.className += ' owner-highlight';
                author.style.backgroundColor = row.authorBackgroundColor && row.authorBackgroundColor !== 'rgba(0, 0, 0, 0)' ? row.authorBackgroundColor : '#ffd600';
                author.style.borderRadius = row.authorBorderRadius && row.authorBorderRadius !== '0px' ? row.authorBorderRadius : '10px';
            }
            if (row.authorColor) {
                author.style.color = row.authorColor;
            } else if (row.role === 'owner') {
                author.style.color = '#121212';
            } else if (row.role === 'moderator') {
                author.style.color = '#5db1ff';
            }
            author.textContent = row.author;

            authorMeta.appendChild(author);

            if (row.badgeLabels && row.badgeLabels.length > 0) {
                const badges = view.document.createElement('div');
                badges.className = 'yla-compact-chat-badges';
                row.badgeLabels.forEach(function(label) {
                    const chip = view.document.createElement('span');
                    chip.className = 'yla-compact-chat-badge-chip';
                    if (/owner/i.test(label)) chip.className += ' owner';
                    if (/moderator|mod/i.test(label)) chip.className += ' moderator';
                    chip.textContent = label;
                    badges.appendChild(chip);
                });
                authorMeta.appendChild(badges);
            }

            const count = view.document.createElement('div');
            count.className = 'yla-compact-chat-count';
            count.textContent = row.messageCount + ' msg';

            authorWrap.appendChild(authorMeta);
            authorWrap.appendChild(count);

            const time = view.document.createElement('div');
            time.className = 'yla-compact-chat-time';
            if (row.latestAgeMs <= 5000) {
                const freshIcon = view.document.createElement('span');
                freshIcon.className = 'yla-compact-chat-fresh';
                freshIcon.textContent = '🔥';
                time.appendChild(freshIcon);
            }
            const timeText = view.document.createElement('span');
            timeText.textContent = row.latestTimestamp ? row.latestTimestamp : 'just now';
            time.appendChild(timeText);

            userHeader.appendChild(authorWrap);
            userHeader.appendChild(time);

            userCard.appendChild(userHeader);
            const messagesToShow = (row.streakMessages && row.streakMessages.length > 0) ? row.streakMessages : [{
                message: row.latestMessage,
                translation: row.latestTranslation
            }];

            messagesToShow.forEach(function(item) {
                const messageRow = view.document.createElement('div');
                messageRow.className = 'yla-compact-chat-message-row';
                if (item.faded) {
                    messageRow.className += ' is-faded';
                }

                const message = view.document.createElement('div');
                message.className = 'yla-compact-chat-message';
                message.textContent = item.message;
                messageRow.appendChild(message);

                if (translate && item.translation) {
                    const translation = view.document.createElement('div');
                    translation.className = 'yla-compact-chat-translation';
                    translation.textContent = item.translation;
                    messageRow.appendChild(translation);
                }

                userCard.appendChild(messageRow);
            });
            compactChatList.appendChild(userCard);
            renderedCards.set(rowKey, userCard);
        });

        existingCards.forEach(function(cardNode, key) {
            if (!seenAuthors.has(key)) {
                cardNode.remove();
            }
        });

        const movedDividerIndices = [];
        previousOrder.forEach(function(authorKey, oldIndex) {
            const newIndex = newIndexMap.get(authorKey);
            if (newIndex !== undefined && newIndex > oldIndex) {
                movedDividerIndices.push(oldIndex);
            }
        });
        movedDividerIndices.sort(function(a, b) { return a - b; });

        // Keep old dividers, add new ones, then remove top dividers and collapse adjacent positions.
        const allDividerIndices = persistentDividerIndices.concat(movedDividerIndices);
        const normalizedDividerIndices = [];
        allDividerIndices.sort(function(a, b) { return a - b; });
        allDividerIndices.forEach(function(index) {
            if (index <= 0) return;
            const prev = normalizedDividerIndices[normalizedDividerIndices.length - 1];
            if (prev === undefined || index > prev + 1) {
                normalizedDividerIndices.push(index);
            }
        });

        if (normalizedDividerIndices.length > 0) {
            const cardNodes = Array.from(compactChatList.querySelectorAll('.yla-compact-chat-user[data-author]'));
            normalizedDividerIndices.forEach(function(targetIndex) {
                const divider = view.document.createElement('div');
                divider.className = 'yla-compact-chat-move-divider';
                const anchorNode = cardNodes[targetIndex] || null;
                compactChatList.insertBefore(divider, anchorNode);
            });
        }

        // FLIP animation for reordered cards.
        rows.forEach(function(row) {
            const key = row.author;
            const cardNode = renderedCards.get(key);
            if (!cardNode) return;
            const previousTop = previousTopMap.get(key);
            if (previousTop === undefined) return;
            const deltaY = previousTop - cardNode.offsetTop;
            if (deltaY === 0) return;
            cardNode.style.transition = 'none';
            cardNode.style.transform = 'translateY(' + deltaY + 'px)';
            requestAnimationFrame(function() {
                cardNode.style.transition = 'opacity 220ms ease, transform 220ms ease';
                cardNode.style.transform = 'translateY(0)';
            });
        });

        if (shouldStick) {
            compactChatList.scrollTop = compactChatList.scrollHeight;
            compactChatStickToBottom = true;
        }
    }

    const showCompactChatOverlay = function() {
        closeCompactChatOverlay();

        let chatContainer = view.document.querySelector('yt-live-chat-item-list-renderer');
        if (!chatContainer) {
            showAlert('Chat container not found.', 'Compact Chat');
            return;
        }

        const overlay = view.document.createElement('div');
        overlay.setAttribute('id', 'yla-compact-chat-overlay');

        const header = view.document.createElement('div');
        header.setAttribute('id', 'yla-compact-chat-header');

        const title = view.document.createElement('div');
        title.setAttribute('id', 'yla-compact-chat-title');
        title.textContent = 'Compact Chat';

        const closeButton = view.document.createElement('button');
        closeButton.setAttribute('id', 'yla-compact-chat-close');
        closeButton.textContent = '×';
        closeButton.addEventListener('click', function() {
            closeCompactChatOverlay();
        });

        header.appendChild(title);
        header.appendChild(closeButton);
        overlay.appendChild(header);

        compactChatList = view.document.createElement('div');
        compactChatList.setAttribute('id', 'yla-compact-chat-list');
        compactChatStickToBottom = true;
        compactChatList.addEventListener('scroll', function() {
            compactChatStickToBottom = isCompactChatAtBottom();
        });
        overlay.appendChild(compactChatList);
        chatContainer.style.position = 'relative';
        chatContainer.appendChild(overlay);
        compactChatOverlay = overlay;
        if (dividerBottomButton) {
            dividerBottomButton.style.display = 'none';
        }
        renderCompactChatRows();
        // Force initial open state to bottom after first paint.
        setTimeout(function() {
            if (!compactChatList) return;
            compactChatList.scrollTop = compactChatList.scrollHeight;
            compactChatStickToBottom = true;
        }, 0);
        compactChatRefreshInterval = setInterval(function() {
            if (!compactChatOverlay) return;
            renderCompactChatRows();
        }, 5000);
    }

    const playSound = function(freq = 200, dur = 200, type = 'sine') {
        var context = new AudioContext();

        var oscillator = context.createOscillator();
        var gain = context.createGain();

        oscillator.type = type;
        oscillator.frequency.value = freq;
        oscillator.connect(gain);
        gain.gain.value = .02;
        gain.connect(context.destination);

        oscillator.start(0);

        setTimeout(function() {
            oscillator.disconnect();
            oscillator.stop();
            gain.disconnect();
        }, dur);
    }

    const showModal = function(title, message, buttons) {
        // Remove existing modal if any
        const existingModal = view.document.querySelector('#yla-modal-overlay');
        if (existingModal) {
            existingModal.remove();
        }

        const overlay = view.document.createElement('div');
        overlay.setAttribute('id', 'yla-modal-overlay');
        
        const modal = view.document.createElement('div');
        modal.setAttribute('id', 'yla-modal');
        
        const titleEl = view.document.createElement('div');
        titleEl.setAttribute('id', 'yla-modal-title');
        titleEl.textContent = title;
        
        const messageEl = view.document.createElement('div');
        messageEl.setAttribute('id', 'yla-modal-message');
        messageEl.textContent = message;
        
        const buttonsEl = view.document.createElement('div');
        buttonsEl.setAttribute('id', 'yla-modal-buttons');
        
        buttons.forEach(function(button) {
            const btn = view.document.createElement('button');
            btn.setAttribute('id', 'yla-modal-button');
            btn.className = button.primary ? 'primary' : 'secondary';
            btn.textContent = button.text;
            btn.addEventListener('click', function() {
                if (button.onClick) {
                    button.onClick();
                }
                overlay.remove();
            });
            buttonsEl.appendChild(btn);
        });
        
        modal.appendChild(titleEl);
        modal.appendChild(messageEl);
        modal.appendChild(buttonsEl);
        overlay.appendChild(modal);
        
        // Close on overlay click
        overlay.addEventListener('click', function(e) {
            if (e.target === overlay) {
                overlay.remove();
            }
        });
        
        // Close on Escape key
        const escapeHandler = function(e) {
            if (e.key === 'Escape') {
                overlay.remove();
                view.document.removeEventListener('keydown', escapeHandler);
            }
        };
        view.document.addEventListener('keydown', escapeHandler);
        
        view.document.body.appendChild(overlay);
    }

    const showAlert = function(message, title = 'Notification') {
        showModal(title, message, [
            { text: 'OK', primary: true }
        ]);
    }

    const showConfirm = function(message, title = 'Confirm', onConfirm, onCancel) {
        showModal(title, message, [
            { text: 'Cancel', primary: false, onClick: onCancel },
            { text: 'OK', primary: true, onClick: onConfirm }
        ]);
    }

    const clearYLA = function() {
        table_seen.data = {}
        table_seen.save()
        logger('Cleared!')
        showAlert('Cleared YLA DATA!')
    }

    const addSeen = function(name) {
        if (name in table_seen.data === false) {
            table_seen.data[name] = true
            table_seen.save()
            playSound()
            return true
        }
        return false
    }

    // Create Mutation Observer - https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver

    const decipherChat = function(node) {
        if (node.tagName == 'YT-LIVE-CHAT-TEXT-MESSAGE-RENDERER') {
            const timestampEl = node.querySelector('span#timestamp');
            const authorEl = node.querySelector('span#author-name');
            const messageEl = node.querySelector('span#message');
            const imageEl = node.querySelector('img#img');

            return {
                type: 'text',
                timestamp: timestampEl ? timestampEl.textContent : '',
                author: authorEl ? authorEl.textContent : '',
                message: messageEl ? messageEl.textContent : '',
                image: imageEl ? imageEl.src : '',
                beforeContentButtons: node.querySelector('div#before-content-buttons'),
                badges: node.querySelector('span#chat-badges'),
                deleted: node.querySelector('span#deleted-state'),
                node: node
            }
        } else if (node.tagName == 'YT-LIVE-CHAT-PAID-MESSAGE-RENDERER') {
            const timestampEl = node.querySelector('span#timestamp');
            const authorEl = node.querySelector('span#author-name');
            const messageEl = node.querySelector('div#message');
            const purchaseEl = node.querySelector('div#purchase-amount');

            return {
                type: 'paid',
                timestamp: timestampEl ? timestampEl.textContent : '',
                author: authorEl ? authorEl.textContent : '',
                message: messageEl ? messageEl.textContent : '',
                purchaseAmount: purchaseEl ? purchaseEl.textContent : '',
                node: node
            }
        }
        return {
            type: 'unknown',
            tagName: node.tagName,
            node: node
        }
    }

    const containsJapanese = function(string) {
        const regex = /[\u3040-\u309f\u30a0-\u30ff\uff00-\uff9f\u4e00-\u9faf\u3400-\u4dbf]/g
        return string.match(regex)
    }

    const isElementInViewport = function(element) {
        if (!element) return false;
        const rect = element.getBoundingClientRect();
        const win = view.iframe ? view.document.defaultView : window;

        // Check if element is at least partially visible in viewport
        return (
            rect.top < win.innerHeight &&
            rect.bottom > 0 &&
            rect.left < win.innerWidth &&
            rect.right > 0
        );
    }

    const checkAndTranslateVisibleMessages = function() {
        if (!translate || !view.document) return;

        let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer')
        if (!chat) return;

        chat.querySelectorAll('yt-live-chat-text-message-renderer').forEach(function(node) {
            // Only process messages that are currently visible and need translation
            if (isElementInViewport(node)) {
                const chatInfo = decipherChat(node);
                if (chatInfo.type === 'text') {
                    const message = chatInfo.message;
                    // Skip if message is empty or already has translation
                    if (!message) return;

                    const hasTranslation = node.querySelector('span.nc-tl');

                    // Check if message needs translation (contains Japanese and doesn't have translation yet)
                    if (containsJapanese(message) && !hasTranslation) {
                        processObject(chatInfo);
                    }
                }
            }
        });
    }

    const processObject = function(obj) {
        if (obj.type == 'text') {

            const author = obj.author
            const message = obj.message
            if (translate && translator && containsJapanese(message) && !obj.node.querySelector('span.nc-tl')) {
                // Only translate if the chat message is currently visible in the viewport
                if (isElementInViewport(obj.node)) {
                    // Create a unique key for this message to prevent duplicate requests
                    const messageKey = obj.node.getAttribute('id') || (obj.timestamp + '|' + obj.author + '|' + message.substring(0, 50));

                    // Skip if already translating this message, or it failed before
                    if (translatingMessages.has(messageKey) || failedMessages.has(messageKey)) {
                        return;
                    }

                    // Create placeholder element to show translation is in progress
                    const messageEl = obj.node.querySelector('span#message');
                    if (!messageEl) return; // Safety check

                    let placeholderElement = view.document.createElement('span')
                    placeholderElement.classList.add('nc-tl')
                    placeholderElement.setAttribute('style', 'display: block; font-size: 90%; color: #AAD;')
                    placeholderElement.textContent = '...'
                    messageEl.appendChild(placeholderElement)

                    // Store references to the specific elements to avoid querySelector issues
                    const messageNodeRef = obj.node
                    const placeholderRef = placeholderElement
                    const messageElRef = messageEl

                    // Mark as translating
                    translatingMessages.add(messageKey);

                    // Translate one at a time, skipping messages that scrolled away while queued
                    const translateMessage = async function() {
                        let translation = ''
                        try {
                            if (translate && translator && isElementInViewport(messageNodeRef)) {
                                translation = await translator.translate(message)
                            }
                        } catch (error) {
                            failedMessages.add(messageKey);
                            loggerObj('Failed to translate message', error)
                        }

                        translatingMessages.delete(messageKey);

                        // Verify the placeholder is still the one we created, in the correct message element
                        if (placeholderRef.parentElement === messageElRef && placeholderRef.textContent === '...') {
                            if (translation && translate && isElementInViewport(messageNodeRef)) {
                                placeholderRef.textContent = translation
                            } else {
                                // Failed, turned off or scrolled out of view, remove placeholder
                                placeholderRef.remove()
                            }
                        }
                    };
                    if (translator.parallel) {
                        translateMessage();
                    } else {
                        translateQueue = translateQueue.then(translateMessage);
                    }
                }
            }

            if (running) {
                const added = addSeen(author)
                if (added) {
                    const authorNameEl = obj.node.querySelector('span#author-name');
                    if (authorNameEl) {
                        authorNameEl.classList.add('yla-new');
                    }
                }
            }
        }
    }

    const ensureMessageId = function(node) {
        if (!node.hasAttribute('yla-message-id')) {
            node.setAttribute('yla-message-id', 'yla-msg-' + (++messageIdCounter));
        }
        return node.getAttribute('yla-message-id');
    }

    const getMessageNodes = function(chat) {
        return Array.from(chat.querySelectorAll('yt-live-chat-text-message-renderer, yt-live-chat-paid-message-renderer'));
    }

    const findAnchorForY = function(targetY, chat) {
        if (!chat || !view.document) return null;

        const chatRect = chat.getBoundingClientRect();
        const messages = getMessageNodes(chat);

        if (messages.length === 0) return null;

        let bestAnchor = null;
        let bestDistance = Infinity;

        messages.forEach(function(node, index) {
            const nodeRect = node.getBoundingClientRect();
            const nodeBottom = nodeRect.bottom - chatRect.top;
            const distance = Math.abs(targetY - nodeBottom);
            if (distance < bestDistance) {
                bestDistance = distance;
                bestAnchor = node;
            }

            // Allow snapping to "before first message" by selecting null when dragging near top.
            if (index === 0) {
                const nodeTop = nodeRect.top - chatRect.top;
                const topDistance = Math.abs(targetY - Math.max(0, nodeTop - 6));
                if (topDistance < bestDistance) {
                    bestDistance = topDistance;
                    bestAnchor = null;
                }
            }
        });

        return bestAnchor;
    }

    const updateMessageOpacity = function() {
        if (!chatDivider || !view.document) return;

        let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer')
        if (!chat) return;

        const dividerRect = chatDivider.getBoundingClientRect();
        const chatRect = chat.getBoundingClientRect();
        const dividerTop = dividerRect.top - chatRect.top;

        chat.querySelectorAll('yt-live-chat-text-message-renderer, yt-live-chat-paid-message-renderer').forEach(function(node) {
            ensureMessageId(node); // Ensure all messages have IDs

            const nodeRect = node.getBoundingClientRect();
            const nodeTop = nodeRect.top - chatRect.top;
            const nodeBottom = nodeRect.bottom - chatRect.top;

            node.classList.remove('yla-message-above-divider', 'yla-message-below-divider');

            // If message overlaps or is above divider, it's above
            if (nodeBottom <= dividerTop + 5) {
                node.classList.add('yla-message-above-divider');
            } else {
                node.classList.add('yla-message-below-divider');
            }
        });
    }

    const createDivider = function(chat) {
        if (chatDivider) {
            chatDivider.remove();
        }

        chatDivider = view.document.createElement('div');
        chatDivider.setAttribute('id', 'yla-chat-divider');

        // Start anchored at current last message.
        const initialMessages = getMessageNodes(chat);
        if (initialMessages.length > 0) {
            dividerAfterNodeId = ensureMessageId(initialMessages[initialMessages.length - 1]);
        } else {
            dividerAfterNodeId = null;
        }

        // Make chat itself a containing block for absolute divider positioning.
        const computedStyle = window.getComputedStyle(chat);
        if (computedStyle.position === 'static') {
            chat.style.position = 'relative';
        }

        chat.appendChild(chatDivider);

        // Set initial position
        updateDividerPosition();

        // Add drag handlers
        let startY = 0;
        let startDividerTop = 0;

        chatDivider.addEventListener('mousedown', function(e) {
            isDragging = true;
            startY = e.clientY;
            const chatRect = chat.getBoundingClientRect();
            const dividerRect = chatDivider.getBoundingClientRect();
            startDividerTop = dividerRect.top - chatRect.top;
            e.preventDefault();
            e.stopPropagation();
        });

        const win = view.iframe ? view.document.defaultView : window;

        const mouseMoveHandler = function(e) {
            if (!isDragging || !chatDivider) return;

            let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer')
            if (!chat) return;

            const chatRect = chat.getBoundingClientRect();
            const deltaY = e.clientY - startY;
            const newTop = startDividerTop + deltaY;

            const nearestNode = findAnchorForY(newTop, chat);
            dividerAfterNodeId = nearestNode ? ensureMessageId(nearestNode) : '';
            updateDividerPosition(true);
        };

        const mouseUpHandler = function() {
            if (isDragging) {
                isDragging = false;
                // Final update with opacity when drag ends
                updateMessageOpacity();
            }
        };

        win.addEventListener('mousemove', mouseMoveHandler);
        win.addEventListener('mouseup', mouseUpHandler);

        // Store handlers for cleanup if needed
        chatDivider._mouseMoveHandler = mouseMoveHandler;
        chatDivider._mouseUpHandler = mouseUpHandler;

        // Create bottom button
        createDividerBottomButton();

        updateMessageOpacity();
    }

    const createDividerBottomButton = function() {
        // Remove existing button if any
        if (dividerBottomButton) {
            dividerBottomButton.remove();
        }

        dividerBottomButton = view.document.createElement('button');
        dividerBottomButton.setAttribute('id', 'yla-divider-bottom-button');
        dividerBottomButton.setAttribute('aria-label', 'Move divider to bottom');
        dividerBottomButton.setAttribute('title', 'Move divider to bottom');

        dividerBottomButton.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            moveDividerToBottom();
        });

        view.document.body.appendChild(dividerBottomButton);
    }

    let dividerUpdateTimeout = null;
    let dividerRafId = 0;
    const updateDividerPosition = function(immediate = false) {
        if (!chatDivider) return;

        const updatePosition = function() {
            let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer')
            if (!chat) return;

            if (dividerRafId) {
                cancelAnimationFrame(dividerRafId);
            }
            dividerRafId = requestAnimationFrame(function() {
                const chatRect = chat.getBoundingClientRect();

                // Check if yla-message element exists
                const ylaMessage = chat.querySelector('#yla-message');
                let ylaMessageTop = null;
                if (ylaMessage) {
                    const ylaMessageRect = ylaMessage.getBoundingClientRect();
                    ylaMessageTop = ylaMessageRect.top - chatRect.top;
                }

                if (dividerAfterNodeId === null) {
                    // No anchor available (usually empty chat).
                    const chatHeight = chat.scrollHeight || chatRect.height;
                    let bottomPosition = chatHeight - 10;

                    // If yla-message exists and is near the bottom, position divider before it
                    if (ylaMessageTop !== null && ylaMessageTop < bottomPosition) {
                        bottomPosition = ylaMessageTop - 5;
                    }

                    chatDivider.style.top = bottomPosition + 'px';
                } else if (dividerAfterNodeId === '') {
                    // Explicit top anchor (before first message).
                    const messages = getMessageNodes(chat);
                    if (messages.length > 0) {
                        const firstRect = messages[0].getBoundingClientRect();
                        chatDivider.style.top = Math.max(0, (firstRect.top - chatRect.top) - 6) + 'px';
                    } else {
                        chatDivider.style.top = '0px';
                    }
                } else {
                    const targetNode = chat.querySelector('[yla-message-id="' + dividerAfterNodeId + '"]');
                    if (targetNode) {
                        const nodeRect = targetNode.getBoundingClientRect();
                        const nodeBottom = nodeRect.bottom - chatRect.top;
                        let dividerTop = nodeBottom;

                        // If yla-message exists and is after our target node, position divider before yla-message
                        if (ylaMessageTop !== null && ylaMessageTop > nodeBottom) {
                            dividerTop = ylaMessageTop - 5;
                        }

                        chatDivider.style.top = dividerTop + 'px';
                    } else {
                        const fallbackMessages = getMessageNodes(chat);
                        if (fallbackMessages.length > 0) {
                            const lastMessage = fallbackMessages[fallbackMessages.length - 1];
                            dividerAfterNodeId = ensureMessageId(lastMessage);
                            const lastRect = lastMessage.getBoundingClientRect();
                            chatDivider.style.top = (lastRect.bottom - chatRect.top) + 'px';
                        } else {
                            dividerAfterNodeId = null;
                            const chatHeight = chat.scrollHeight || chatRect.height;
                            let bottomPosition = chatHeight - 10;
                            if (ylaMessageTop !== null && ylaMessageTop < bottomPosition) {
                                bottomPosition = ylaMessageTop - 5;
                            }
                            chatDivider.style.top = bottomPosition + 'px';
                        }
                    }
                }

                // Only update opacity if not dragging (to avoid performance issues during drag)
                if (!isDragging) {
                    updateMessageOpacity();
                }
            });
        };

        // If immediate (during dragging), update right away without debouncing
        if (immediate) {
            if (dividerUpdateTimeout) {
                clearTimeout(dividerUpdateTimeout);
                dividerUpdateTimeout = null;
            }
            updatePosition();
        } else {
            // Debounce updates to prevent jumping when not dragging
            if (dividerUpdateTimeout) {
                clearTimeout(dividerUpdateTimeout);
            }
            dividerUpdateTimeout = setTimeout(updatePosition, 50);
        }
    }

    const moveDividerToTop = function() {
        dividerAfterNodeId = '';
        updateDividerPosition();
    }

    const checkAndRestoreDivider = function() {
        if (!dividerEnabled) return; // Don't restore if divider is disabled

        let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer')
        if (!chat) return;

        // Check if divider exists and is in the DOM
        const existingDivider = chat.querySelector('#yla-chat-divider');
        if (!existingDivider || !chatDivider || !chat.contains(chatDivider)) {
            // Divider is missing, recreate it at the top
            logger('Divider missing, restoring to top');
            createDivider(chat);
            moveDividerToTop();
        }

        // Check if button exists
        const existingButton = view.document.querySelector('#yla-divider-bottom-button');
        if (!existingButton || !dividerBottomButton || !view.document.body.contains(dividerBottomButton)) {
            // Button is missing, recreate it
            createDividerBottomButton();
        }
    }

    const moveDividerToBottom = function() {
        // Anchor at current bottom message once.
        let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer')
        if (chat) {
            const messages = getMessageNodes(chat);
            if (messages.length > 0) {
                dividerAfterNodeId = ensureMessageId(messages[messages.length - 1]);
            } else {
                dividerAfterNodeId = null;
            }
        } else {
            dividerAfterNodeId = null;
        }
        updateDividerPosition();
    }


    const callback = function(mutationList, observer) {
        // Use traditional 'for loops' for IE 11
        for (const mutation of mutationList) {
            let nodes = mutation.addedNodes;
            nodes.forEach(function(node) {
                // Skip if not an element node
                if (node.nodeType !== 1) {
                    return;
                }

                // Only process actual chat message renderers
                if (node.tagName !== 'YT-LIVE-CHAT-TEXT-MESSAGE-RENDERER' &&
                    node.tagName !== 'YT-LIVE-CHAT-PAID-MESSAGE-RENDERER') {
                    return;
                }

                // if there's no child nodes, then skip
                if (node.children.length === 0) {
                    return;
                }

                // get chat info
                const chatInfo = decipherChat(node);

                processObject(chatInfo);

                // Ensure new message has an ID
                if (chatInfo.node) {
                    ensureMessageId(chatInfo.node);
                }

                // Update message opacity and divider position after new message is added
                if (chatDivider && dividerEnabled) {
                    setTimeout(function() {
                        // Check if divider still exists
                        checkAndRestoreDivider();

                        if (dividerAfterNodeId === null) {
                            updateDividerPosition();
                        } else {
                            updateMessageOpacity();
                        }
                    }, 10);
                }

                if (compactChatOverlay) {
                    renderCompactChatRows();
                }
            });
        }
    };

    const ChatObserver = new MutationObserver(callback);

    let attempts = 10

    // Custom context menu
    let customMenu = null
    let menuButton = null

    const toggleAll = function() {
        // Check if at least one toggle is on
        const hasAnyOn = running || translate || dividerEnabled;
        
        if (hasAnyOn) {
            // Turn all off
            running = false;
            disableTranslation();
            dividerEnabled = false;
            
            // Hide divider and button
            if (chatDivider) {
                chatDivider.style.display = 'none';
            }
            if (dividerBottomButton) {
                dividerBottomButton.style.display = 'none';
            }
            
            // Remove translations
            view.document.querySelectorAll('span.nc-tl').forEach(function(node) {
                node.remove();
            });
        } else {
            // Turn all on
            running = true;
            enableTranslation();
            dividerEnabled = true;
            
            // Show/create divider
            let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer');
            if (chat) {
                createDivider(chat);
                // Process existing messages for seen tracking
                chat.querySelectorAll('yt-live-chat-text-message-renderer').forEach(function(node) {
                    const chatInfo = decipherChat(node);
                    processObject(chatInfo);
                });
                // Process existing messages for translations
                chat.querySelectorAll('yt-live-chat-text-message-renderer').forEach(function(node) {
                    if (isElementInViewport(node)) {
                        const chatInfo = decipherChat(node);
                        processObject(chatInfo);
                    }
                });
            }
            if (dividerBottomButton) {
                dividerBottomButton.style.display = 'block';
            } else {
                createDividerBottomButton();
            }
        }
        
        // Update status displays
        if (customMenu) {
            if (customMenu.querySelector('#yla-seen-status')) {
                customMenu.querySelector('#yla-seen-status').textContent = running ? 'ON' : 'OFF';
            }
            updateTranslateStatus();
            if (customMenu.querySelector('#yla-divider-status')) {
                customMenu.querySelector('#yla-divider-status').textContent = dividerEnabled ? 'ON' : 'OFF';
            }
        }
        
        updateButtonIndicator();
    }

    const createCustomMenu = function() {
        // Create menu container
        customMenu = view.document.createElement('div')
        customMenu.setAttribute('id', 'yla-custom-menu')
        customMenu.style.cssText = 'position: fixed; background-color: #282828; border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,0.4); padding: 8px 0; min-width: 200px; z-index: 10000; display: none;'

        // Create Seen Tracking menu item
        let seenItem = view.document.createElement('div')
        seenItem.setAttribute('id', 'yla-menu-seen')
        seenItem.style.cssText = 'padding: 12px 16px; cursor: pointer; display: flex; align-items: center; justify-content: space-between; color: #fff;'

        let seenLabel = view.document.createElement('span')
        seenLabel.textContent = 'Seen Tracking'
        let seenStatus = view.document.createElement('span')
        seenStatus.setAttribute('id', 'yla-seen-status')
        seenStatus.className = 'yla-status-indicator'
        seenStatus.textContent = running ? 'ON' : 'OFF'
        seenItem.appendChild(seenLabel)
        seenItem.appendChild(seenStatus)
        seenItem.addEventListener('click', function(ev) {
            running = !running
            seenItem.querySelector('#yla-seen-status').textContent = running ? 'ON' : 'OFF'
            if (running) {
                let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer')
                if (chat) {
                    chat.querySelectorAll('yt-live-chat-text-message-renderer').forEach(function(node) {
                        const chatInfo = decipherChat(node);
                        processObject(chatInfo);
                    });
                }
            }
            updateButtonIndicator()
            hideMenu()
        })
        seenItem.addEventListener('mouseenter', function() {
            this.style.backgroundColor = '#3f3f3f'
        })
        seenItem.addEventListener('mouseleave', function() {
            this.style.backgroundColor = 'transparent'
        })

        // Create Translation menu item
        let translateItem = view.document.createElement('div')
        translateItem.setAttribute('id', 'yla-menu-translate')
        translateItem.style.cssText = 'padding: 12px 16px; cursor: pointer; display: flex; align-items: center; justify-content: space-between; color: #fff;'

        let translateLabel = view.document.createElement('span')
        translateLabel.textContent = 'Translations'
        let translateStatus = view.document.createElement('span')
        translateStatus.setAttribute('id', 'yla-translate-status')
        translateStatus.className = 'yla-status-indicator'
        translateStatus.textContent = translatorStatus || (translate ? 'ON' : 'OFF')
        translateItem.appendChild(translateLabel)
        translateItem.appendChild(translateStatus)
        translateItem.addEventListener('click', function(ev) {
            if (translate) {
                disableTranslation()
            } else {
                enableTranslation()
            }
            updateTranslateStatus()
            if (translate) {
                let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer')
                if (chat) {
                    chat.querySelectorAll('yt-live-chat-text-message-renderer').forEach(function(node) {
                        if (isElementInViewport(node)) {
                            const chatInfo = decipherChat(node);
                            processObject(chatInfo);
                        }
                    });
                }
            } else {
                view.document.querySelectorAll('span.nc-tl').forEach(function(node) {
                    node.remove()
                });
            }
            updateButtonIndicator()
            hideMenu()
        })
        translateItem.addEventListener('mouseenter', function() {
            this.style.backgroundColor = '#3f3f3f'
        })
        translateItem.addEventListener('mouseleave', function() {
            this.style.backgroundColor = 'transparent'
        })

        // Create Divider toggle menu item
        let dividerItem = view.document.createElement('div')
        dividerItem.setAttribute('id', 'yla-menu-divider')
        dividerItem.style.cssText = 'padding: 12px 16px; cursor: pointer; display: flex; align-items: center; justify-content: space-between; color: #fff;'

        let dividerLabel = view.document.createElement('span')
        dividerLabel.textContent = 'Divider'
        let dividerStatus = view.document.createElement('span')
        dividerStatus.setAttribute('id', 'yla-divider-status')
        dividerStatus.className = 'yla-status-indicator'
        dividerStatus.textContent = dividerEnabled ? 'ON' : 'OFF'
        dividerItem.appendChild(dividerLabel)
        dividerItem.appendChild(dividerStatus)
        dividerItem.addEventListener('click', function(ev) {
            dividerEnabled = !dividerEnabled
            dividerItem.querySelector('#yla-divider-status').textContent = dividerEnabled ? 'ON' : 'OFF'

            // Show/hide divider and button
            if (dividerEnabled) {
                let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer')
                if (chat) {
                    createDivider(chat)
                }
                if (dividerBottomButton) {
                    dividerBottomButton.style.display = 'block'
                } else {
                    createDividerBottomButton()
                }
            } else {
                if (chatDivider) {
                    chatDivider.style.display = 'none'
                }
                if (dividerBottomButton) {
                    dividerBottomButton.style.display = 'none'
                }
            }

            updateButtonIndicator()
            hideMenu()
        })
        dividerItem.addEventListener('mouseenter', function() {
            this.style.backgroundColor = '#3f3f3f'
        })
        dividerItem.addEventListener('mouseleave', function() {
            this.style.backgroundColor = 'transparent'
        })

        // Create "Toggle All" menu item
        let toggleAllItem = view.document.createElement('div')
        toggleAllItem.setAttribute('id', 'yla-menu-toggle-all')
        toggleAllItem.style.cssText = 'padding: 12px 16px; cursor: pointer; color: #fff; font-weight: 500;'
        toggleAllItem.textContent = 'Toggle All'
        toggleAllItem.addEventListener('click', function(ev) {
            toggleAll();
            hideMenu();
        })
        toggleAllItem.addEventListener('mouseenter', function() {
            this.style.backgroundColor = '#3f3f3f'
        })
        toggleAllItem.addEventListener('mouseleave', function() {
            this.style.backgroundColor = 'transparent'
        })

        // Create separator
        let separator = view.document.createElement('div')
        separator.style.cssText = 'height: 1px; background-color: #3f3f3f; margin: 4px 0;'

        // Create "Move Divider to Bottom" menu item
        let moveDividerItem = view.document.createElement('div')
        moveDividerItem.setAttribute('id', 'yla-menu-move-divider')
        moveDividerItem.style.cssText = 'padding: 12px 16px; cursor: pointer; color: #fff;'
        moveDividerItem.textContent = 'Move Divider to Bottom'
        moveDividerItem.addEventListener('click', function(ev) {
            moveDividerToBottom();
            hideMenu()
        })
        moveDividerItem.addEventListener('mouseenter', function() {
            this.style.backgroundColor = '#3f3f3f'
        })
        moveDividerItem.addEventListener('mouseleave', function() {
            this.style.backgroundColor = 'transparent'
        })

        // Create separator 2
        let separator2 = view.document.createElement('div')
        separator2.style.cssText = 'height: 1px; background-color: #3f3f3f; margin: 4px 0;'

        // Create "Compact Chat" menu item
        let compactChatItem = view.document.createElement('div')
        compactChatItem.setAttribute('id', 'yla-menu-compact-chat')
        compactChatItem.style.cssText = 'padding: 12px 16px; cursor: pointer; color: #fff;'
        compactChatItem.textContent = 'Compact Chat'
        compactChatItem.addEventListener('click', function() {
            showCompactChatOverlay();
            hideMenu();
        })
        compactChatItem.addEventListener('mouseenter', function() {
            this.style.backgroundColor = '#3f3f3f'
        })
        compactChatItem.addEventListener('mouseleave', function() {
            this.style.backgroundColor = 'transparent'
        })

        // Create "Clear Seen Data" menu item
        let clearSeenItem = view.document.createElement('div')
        clearSeenItem.setAttribute('id', 'yla-menu-clear-seen')
        clearSeenItem.style.cssText = 'padding: 12px 16px; cursor: pointer; color: #fff;'
        clearSeenItem.textContent = 'Clear Seen Data'
        clearSeenItem.addEventListener('click', function(ev) {
            showConfirm('Clear all seen data?', 'Clear Seen Data', function() {
                clearYLA();
                updateButtonIndicator()
                hideMenu()
            });
        })
        clearSeenItem.addEventListener('mouseenter', function() {
            this.style.backgroundColor = '#3f3f3f'
        })
        clearSeenItem.addEventListener('mouseleave', function() {
            this.style.backgroundColor = 'transparent'
        })

        // Create "Show Seen Names" menu item
        let showNamesItem = view.document.createElement('div')
        showNamesItem.setAttribute('id', 'yla-menu-show-names')
        showNamesItem.style.cssText = 'padding: 12px 16px; cursor: pointer; color: #fff;'
        showNamesItem.textContent = 'Show Seen Names'
        showNamesItem.addEventListener('click', function(ev) {
            let names = Object.keys(table_seen.data);
            if (names.length > 0) {
                showAlert(names.join("\r\n"), 'Seen Names');
            } else {
                showAlert('No seen names yet.', 'Seen Names');
            }
            hideMenu()
        })
        showNamesItem.addEventListener('mouseenter', function() {
            this.style.backgroundColor = '#3f3f3f'
        })
        showNamesItem.addEventListener('mouseleave', function() {
            this.style.backgroundColor = 'transparent'
        })

        customMenu.appendChild(seenItem)
        customMenu.appendChild(translateItem)
        customMenu.appendChild(dividerItem)
        customMenu.appendChild(toggleAllItem)
        customMenu.appendChild(separator)
        customMenu.appendChild(moveDividerItem)
        customMenu.appendChild(separator2)
        customMenu.appendChild(compactChatItem)
        customMenu.appendChild(clearSeenItem)
        customMenu.appendChild(showNamesItem)
        view.document.body.appendChild(customMenu)
    }

    const showMenu = function(buttonElement) {
        if (!customMenu) {
            createCustomMenu()
        }

        // Update status displays
        if (customMenu.querySelector('#yla-seen-status')) {
            customMenu.querySelector('#yla-seen-status').textContent = running ? 'ON' : 'OFF'
        }
        updateTranslateStatus()
        if (customMenu.querySelector('#yla-divider-status')) {
            customMenu.querySelector('#yla-divider-status').textContent = dividerEnabled ? 'ON' : 'OFF'
        }

        // Update button indicator
        updateButtonIndicator()

        // Position menu near button, ensuring it stays within viewport
        const rect = buttonElement.getBoundingClientRect()
        const win = view.iframe ? view.document.defaultView : window

        // Show menu temporarily to get its dimensions
        customMenu.style.display = 'block'
        const menuWidth = customMenu.offsetWidth
        const menuHeight = customMenu.offsetHeight
        const viewportWidth = win.innerWidth
        const viewportHeight = win.innerHeight

        // Calculate initial position (below button, aligned to left)
        let left = rect.left
        let top = rect.bottom + 4

        // Adjust if menu would go off the right edge
        if (left + menuWidth > viewportWidth) {
            left = viewportWidth - menuWidth - 8 // 8px padding from edge
        }

        // Adjust if menu would go off the left edge
        if (left < 8) {
            left = 8
        }

        // Adjust if menu would go off the bottom edge
        if (top + menuHeight > viewportHeight) {
            // Try positioning above button instead
            top = rect.top - menuHeight - 4
            // If still doesn't fit, position at bottom of viewport
            if (top < 8) {
                top = viewportHeight - menuHeight - 8
            }
        }

        // Adjust if menu would go off the top edge
        if (top < 8) {
            top = 8
        }

        customMenu.style.top = top + 'px'
        customMenu.style.left = left + 'px'
    }

    const hideMenu = function() {
        if (customMenu) {
            customMenu.style.display = 'none'
        }
    }

    const updateButtonIndicator = function() {
        if (!menuButton) return;

        // Check if any toggles are active
        const hasActiveToggle = running || translate || dividerEnabled;

        if (hasActiveToggle) {
            menuButton.classList.add('yla-active');
        } else {
            menuButton.classList.remove('yla-active');
        }
    }

    const displayButton = function() {
        let existingButton = view.document.querySelector('yt-button-shape#yla-menu-button, div#yla-menu-button')

        if (existingButton) {
            const location = existingButton.getAttribute('location')
            logger('2/5 button already exists on ' + location)
            if (location === 'iframe') {
                attempts = 0
            } else {
                logger('2/5 removed button to be replaced... ')
                existingButton.remove()
            }
            return false
        } else {
            let chatHeader = view.document.querySelector('yt-live-chat-header-renderer')
            if (!chatHeader) {
                logger('2/5 chat header not found')
                return false
            } else {
                logger('3/5 chat header found, adding button on ' + (view.iframe ? 'embed' : 'popup'))

                let actionButtons = chatHeader.querySelector('div#action-buttons')
                if (!actionButtons) {
                    logger('2/5 action buttons not found')
                    return false
                }

                // Create button using YouTube's button shape
                menuButton = view.document.createElement('yt-button-shape')
                menuButton.setAttribute('id', 'yla-menu-button')
                menuButton.setAttribute('location', view.iframe ? 'iframe' : 'popup')

                let button = view.document.createElement('button')
                button.setAttribute('aria-label', 'YLA Options')
                button.setAttribute('type', 'button')

                let buttonTextWrapper = view.document.createElement('span')

                let buttonText = view.document.createElement('span')
                buttonText.textContent = 'YLA'

                buttonTextWrapper.appendChild(buttonText)
                button.appendChild(buttonTextWrapper)
                menuButton.appendChild(button)

                // Add click handler to show menu
                button.addEventListener('click', function(ev) {
                    ev.stopPropagation()
                    
                    // Ctrl+Click triggers toggle all
                    if (ev.ctrlKey || ev.metaKey) {
                        toggleAll();
                        return;
                    }
                    
                    if (customMenu && customMenu.style.display === 'block') {
                        hideMenu()
                    } else {
                        showMenu(button)
                    }
                })

                // Click outside to close menu
                view.document.addEventListener('click', function(ev) {
                    if (customMenu && customMenu.style.display === 'block') {
                        if (!customMenu.contains(ev.target) && ev.target !== button && !button.contains(ev.target)) {
                            hideMenu()
                        }
                    }
                })

                actionButtons.appendChild(menuButton)

                // Update indicator based on initial state
                updateButtonIndicator()

                return true
            }
        }
    }

    const initYLA = () => {
        determineView()

        if (displayButton()) {
            // find chat then create observer
            let lookForChat = setInterval(function() {
                logger('4/5 looking for chat...')

                let chat = view.document.querySelector('#items.style-scope.yt-live-chat-item-list-renderer')
                if (chat) {
                    logger('5/5 chat found, creating observer')
                    clearInterval(lookForChat)

                    ChatObserver.disconnect();
                    ChatObserver.observe(chat, { childList: true });

                    // Create divider if enabled
                    if (dividerEnabled) {
                        createDivider(chat);

                        // Periodically check if divider is missing and restore it
                        setInterval(function() {
                            if (dividerEnabled) {
                                checkAndRestoreDivider();
                            }
                        }, 2000); // Check every 2 seconds
                    }

                    // Watch for chat height changes to update divider position
                    let resizeObserverTimeout = null;
                    const resizeObserver = new ResizeObserver(function() {
                        // Debounce resize observer to prevent excessive updates
                        if (resizeObserverTimeout) {
                            clearTimeout(resizeObserverTimeout);
                        }

                        resizeObserverTimeout = setTimeout(function() {
                            if (chatDivider) {
                                // Always update position - it will stick after the tracked node or at bottom
                                // This ensures the divider stays in the right place when chat grows
                                updateDividerPosition();
                            }
                        }, 100); // 100ms debounce for resize
                    });
                    resizeObserver.observe(chat);

                    chat.querySelectorAll('yt-live-chat-text-message-renderer, yt-live-chat-paid-message-renderer').forEach(function(node) {
                        // Ensure all messages have IDs
                        ensureMessageId(node);

                        // Only process messages that are currently visible
                        if (isElementInViewport(node)) {
                            // get chat info
                            const chatInfo = decipherChat(node);

                            processObject(chatInfo);
                        }
                    });

                    // Also handle existing messages that might not have been processed
                    chat.querySelectorAll('yt-live-chat-text-message-renderer').forEach(function(node) {
                        const authorNameEl = node.querySelector('span#author-name');
                        if (authorNameEl && !authorNameEl.hasAttribute('yla-click-handled')) {
                            authorNameEl.setAttribute('yla-click-handled', 'true');
                            authorNameEl.addEventListener('click', function(ev) {
                                const target = ev.target;

                                const isClickingAuthorName = (target === authorNameEl ||
                                                             (authorNameEl.contains(target) &&
                                                              !target.closest('button, yt-button-shape, yt-icon-button, [role="button"], a')));

                                if (isClickingAuthorName) {
                                    ev.stopPropagation();
                                    ev.preventDefault();
                                    ev.stopImmediatePropagation();
                                }
                            }, true);
                        }
                    });

                    // Clean up previous intervals and listeners
                    if (translationCheckInterval) {
                        clearInterval(translationCheckInterval);
                        translationCheckInterval = null;
                    }
                    // Remove previous scroll handlers
                    scrollHandlers.forEach(function(handler) {
                        if (handler.element && handler.handler) {
                            handler.element.removeEventListener('scroll', handler.handler);
                        }
                    });
                    scrollHandlers = [];

                    // Add scroll listener to translate messages that scroll into view
                    let scrollTimeout = null;
                    const scrollHandler = function() {
                        if (scrollTimeout) {
                            clearTimeout(scrollTimeout);
                        }
                        scrollTimeout = setTimeout(function() {
                            checkAndTranslateVisibleMessages();
                        }, 100); // Throttle to check every 100ms during scrolling
                    };

                    // Find the scrollable container - try multiple potential containers
                    let scrollContainer = chat.closest('yt-live-chat-item-list-renderer');
                    if (scrollContainer) {
                        scrollContainer.addEventListener('scroll', scrollHandler, { passive: true });
                        scrollHandlers.push({ element: scrollContainer, handler: scrollHandler });
                    }

                    // Also listen to window/document scroll for iframes
                    const win = view.iframe ? view.document.defaultView : window;
                    win.addEventListener('scroll', scrollHandler, { passive: true });
                    scrollHandlers.push({ element: win, handler: scrollHandler });

                    // Also check periodically in case scroll events don't fire (e.g., programmatic scrolling)
                    translationCheckInterval = setInterval(function() {
                        if (translate) {
                            checkAndTranslateVisibleMessages();
                        }
                    }, 1000); // Check every second for messages that need translation

                    view.document.querySelectorAll('div#yla-message').forEach(function(node) {
                        node.remove()
                    });

                    let message = view.document.createElement('div')
                    message.setAttribute('id', 'yla-message')
                    message.setAttribute('style', 'font-size: 12px; padding: 5px 24px; color: #aaa;')
                    message.textContent = 'Observer started'
                    chat.append(message)

                    setTimeout(function() {
                        message.remove();
                    }, 3000);

                    // auto remove annoying message
                    view.document.querySelectorAll('yt-live-chat-viewer-engagement-message-renderer').forEach(function(node) {
                        if (node.textContent.includes('Welcome to live chat!')) {
                            node.remove()
                        }
                    });
                }
            }, 1000)
        } else {
            if (--attempts > 0) {
                logger('2/5 reattempt')
                setTimeout(initYLA, 1000)
            }
        }
    }

    window.addEventListener('yt-navigate-finish', function(event) {
        logger('1/5 yt-navigate-finish detected! Running init')
        attempts = 10
        setTimeout(initYLA, 100)
        applyStyles()
    })

    // load will occur in iframe and therefore applyStyles should guarantee scope
    window.addEventListener('load', function () {
        //logger('1/5 load detected! Running init')
        setTimeout(initYLA, 100)
        applyStyles()
    })

})();
