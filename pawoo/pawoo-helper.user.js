// ==UserScript==
// @name         Nc Pawoo Helper
// @namespace    https://pawoo.net/
// @version      1.2.4
// @description  Translate posts between Japanese and English, change the panel width and how images are shown
// @author       Nc5xb3
// @match        https://pawoo.net/*
// @match        https://www.pawoo.net/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=pawoo.net
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @require      https://code.jquery.com/jquery-3.6.1.min.js
// ==/UserScript==

/* global $ */

(function() {
    'use strict';

    // ---------------------------------------------------------------- Language

    // Language the user reads, posts in the other language get a translate button. Asked on first use.
    let readLanguage = GM_getValue('read_language', null);

    const TEXTS = {
        en: {
            translatePost: 'Translate Post',
            translated: 'Translated from Japanese by your browser',
            translating: 'Translating...',
            downloading: 'Downloading language pack...',
            translatePage: 'Right-click the page and choose "Translate to English" (only needed once, other posts stay as they are)',
            nothingToTranslate: 'No translatable text found',
            failed: 'Translation failed, click the button to try again:',
            postRemoved: 'the post was removed from the page.',
            notTranslated: 'the browser returned the original text.',
            autoTranslate: 'Auto translate posts as they come into view',
            autoTranslatePage: 'To start auto translate, right-click the page and choose "Translate to English"',
            autoTranslateClick: 'Click anywhere on the page to start auto translate',
            close: 'Close',
            customize: 'Customize Pawoo',
            settings: 'Settings',
            panelWidth: 'Panel Content Width',
            fullImage: 'Display full image',
            zoomImage: 'Zoom image on hover',
            save: 'Save Settings',
            saved: '✓ Saved'
        },
        ja: {
            translatePost: '投稿を翻訳する',
            translated: 'ブラウザによる英語からの翻訳',
            translating: '翻訳中。。。',
            downloading: '言語パックをダウンロード中。。。',
            translatePage: 'ページを右クリックして「日本語に翻訳」を選んでください（最初の一回だけ、他の投稿はそのままです）',
            nothingToTranslate: '翻訳できるテキストがありません',
            failed: '翻訳に失敗しました。ボタンを押してもう一度お試しください：',
            postRemoved: '投稿がページから削除されました。',
            notTranslated: 'ブラウザが翻訳を返しませんでした。',
            autoTranslate: '表示された投稿を自動で翻訳する',
            autoTranslatePage: '自動翻訳を始めるには、ページを右クリックして「日本語に翻訳」を選んでください',
            autoTranslateClick: '自動翻訳を始めるには、ページのどこかをクリックしてください',
            close: '閉じる',
            customize: 'Pawooをカスタマイズ',
            settings: '設定',
            panelWidth: 'パネルの幅',
            fullImage: '画像を全体表示する',
            zoomImage: 'マウスを乗せて画像を拡大する',
            save: '設定を保存',
            saved: '✓ 保存しました'
        }
    };

    function text(key) {
        return TEXTS[readLanguage][key];
    }

    // Written so that either reader understands it without knowing the other language
    function askLanguage() {
        GM_addStyle(`
            .nc-language-overlay { position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0, 0, 0, 0.6); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; }
            .nc-language-dialog { box-sizing: border-box; width: 440px; max-width: 100%; padding: 24px; border-radius: 12px; background: #fff; color: #282c37; text-align: center; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3); }
            .nc-language-dialog h2 { margin: 0 0 4px; font-size: 20px; font-weight: 600; line-height: 1.4; }
            .nc-language-choices { display: flex; flex-wrap: wrap; gap: 12px; margin: 20px 0 16px; }
            .nc-language-choices button { flex: 1 1 170px; padding: 18px 12px; border: 2px solid #d0d1ff; border-radius: 10px; background: #f3f3ff; color: #282c37; font-family: inherit; cursor: pointer; }
            .nc-language-choices button:hover, .nc-language-choices button:focus-visible { border-color: #6364ff; background: #e8e9ff; outline: none; }
            .nc-language-choices strong { display: block; margin-bottom: 6px; color: #4b4cd9; font-size: 22px; font-weight: 600; line-height: 1.3; }
            .nc-language-choices span { display: block; font-size: 14px; line-height: 1.5; word-break: auto-phrase; text-wrap: balance; }
            .nc-language-dialog p { margin: 0; color: #5a6178; font-size: 13px; line-height: 1.6; }
        `);
        return new Promise(function (resolve) {
            const overlay = $('<div/>').addClass('nc-language-overlay');
            function choice(language, name, description) {
                return $('<button/>').attr({ type: 'button', lang: language })
                    .append($('<strong/>').text(name), $('<span/>').text(description))
                    .on('click', function () {
                        GM_setValue('read_language', language);
                        overlay.remove();
                        resolve(language);
                    });
            }
            overlay.append(
                $('<div/>').addClass('nc-language-dialog').attr({ role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'nc-language-title' }).append(
                    $('<div/>').attr('id', 'nc-language-title').append(
                        $('<h2/>').attr('lang', 'ja').text('どちらの言語で読みますか？'),
                        $('<h2/>').attr('lang', 'en').text('Which language do you read?')
                    ),
                    $('<div/>').addClass('nc-language-choices').append(
                        choice('ja', '日本語', '英語の投稿を日本語に翻訳します'),
                        choice('en', 'English', 'Translate Japanese posts into English')
                    ),
                    $('<p/>').attr('lang', 'ja').text('右上の⚙ボタンから、いつでも変更できます。'),
                    $('<p/>').attr('lang', 'en').text('You can change this any time with the ⚙ button at the top right.')
                )
            );
            $('body').append(overlay);
        });
    }

    // ---------------------------------------------------------------- Translation

    var contentIndex = 0;

    GM_addStyle(`
        div.nc-translation.hide { display: none; }
        div.nc-translation:empty { display: none; }

        /* Button and translation are one card: closed it's only the button, open the button is its header.
           See-through colors so it fits both the light and dark theme */
        .nc-card {
            --nc-accent: #9b9cff;
            position: relative;
            box-sizing: border-box;
            width: fit-content;
            max-width: 100%;
            margin: 8px 0;
            overflow: hidden;
            border: 1px solid rgba(99, 100, 255, 0.35);
            border-radius: 8px;
            background: rgba(99, 100, 255, 0.08);
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        }

        .theme-mastodon-light .nc-card { --nc-accent: #4b4cd9; }

        .nc-card:has(> .nc-translation:not(.hide):not(:empty)) { width: 100%; }

        .nc-card > button {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            box-sizing: border-box;
            width: 100%;
            margin: 0;
            padding: 6px 12px;
            border: none;
            background: none;
            color: var(--nc-accent);
            font: inherit;
            font-size: 13px;
            font-weight: 500;
            line-height: 1.5;
            text-align: left;
            cursor: pointer;
            transition: background 0.2s ease;
        }

        .nc-card > button:hover { background: rgba(99, 100, 255, 0.14); }
        .nc-card > button:focus-visible { outline: 2px solid var(--nc-accent); outline-offset: -2px; border-radius: 8px; }

        /* Arrow, points up while open */
        .nc-card > button::after {
            content: "";
            flex: none;
            width: 6px;
            height: 6px;
            margin-top: -3px;
            border: solid currentColor;
            border-width: 0 2px 2px 0;
            transform: rotate(45deg);
            transition: transform 0.2s ease;
        }

        .nc-card:has(> .nc-translation:not(.hide):not(:empty)) > button::after { margin-top: 3px; transform: rotate(225deg); }

        /* Spinner instead of the arrow while translating */
        .nc-card.nc-busy > button { cursor: progress; }
        .nc-card.nc-busy > button::after {
            box-sizing: border-box;
            width: 12px;
            height: 12px;
            margin: 0;
            border: 2px solid currentColor;
            border-right-color: transparent;
            border-radius: 50%;
            transform: none;
            transition: none;
            animation: nc-spin 0.8s linear infinite;
        }
        @keyframes nc-spin { to { transform: rotate(360deg); } }

        .nc-card > .nc-translation {
            padding: 10px 12px 12px;
            border-top: 1px solid rgba(99, 100, 255, 0.2);
            color: inherit;
            font-size: 15px;
            line-height: 1.6;
            overflow-wrap: anywhere;
        }

        /* Same as in the original post: links are coloured, mentions and hashtags look like text */
        .nc-card > .nc-translation a { color: var(--nc-accent); text-decoration: none; }
        .nc-card > .nc-translation a:hover { text-decoration: underline; }
        .nc-card > .nc-translation a.mention,
        .nc-card > .nc-translation a.hashtag,
        .nc-card > .nc-translation a.status-link:not(.unhandled-link) { color: inherit; }

        .nc-card > .nc-translation p { margin: 0 0 12px; }
        .nc-card > .nc-translation p:last-child { margin-bottom: 0; }
    `);

    // Built-in browser translator (runs on the device, no server or quota involved)
    // https://developer.chrome.com/docs/ai/translator-api
    var translatorPromise = null;

    function getTranslatorApi() {
        // The userscript sandbox may not expose Translator, so also look at the real page window
        var api = typeof Translator !== 'undefined' ? Translator : unsafeWindow.Translator;
        return api && typeof api.create === 'function' ? api : null;
    }

    // Must be called directly from a click, the browser requires one to download the language pack
    function getTranslator(onProgress) {
        if (!translatorPromise) {
            translatorPromise = getTranslatorApi().create({
                sourceLanguage: readLanguage === 'en' ? 'ja' : 'en',
                targetLanguage: readLanguage,
                monitor: function (m) {
                    m.addEventListener('downloadprogress', function (e) {
                        onProgress(Math.round(e.loaded * 100));
                    });
                }
            });
            translatorPromise.catch(function () {
                translatorPromise = null; // allow retrying on the next click
            });
        }
        return translatorPromise;
    }

    function translateAll(translator, texts) {
        return Promise.all(texts.map(async function (original) {
            return original.trim() ? (await translator.translate(original)).trim() : '';
        }));
    }

    // Some browsers (e.g. Brave) have no Translator API, but can translate whole pages. There, everything is
    // marked as "don't translate", so when the user translates the page nothing changes by itself. Clicking the
    // button adds a hidden copy of the post that may be translated, which is shown once that is done.
    const usePageTranslation = !getTranslatorApi();

    function isPageTranslated() {
        return /\btranslated-(ltr|rtl)\b/.test(document.documentElement.className);
    }

    function protectOriginals() {
        // Pawoo marks its page as "notranslate" and only the post texts as "translate"
        document.querySelectorAll('.translate:not([translate])').forEach(function (el) {
            el.setAttribute('translate', 'no');
        });
    }

    if (usePageTranslation) {
        // The browser skips text that isn't drawn, so keep the copy tiny and see-through on top of the button
        GM_addStyle('.nc-tl-copy { position: absolute; inset: 0; overflow: hidden; opacity: 0; pointer-events: none; } .nc-tl-copy, .nc-tl-copy * { margin: 0 !important; font-size: 1px !important; line-height: 1 !important; }');
        document.body.setAttribute('translate', 'no');
        protectOriginals();
        new MutationObserver(protectOriginals).observe(document.body, { childList: true, subtree: true });
    }

    // Returns the translated HTML of the post
    function translateInPage(content, card, setStatus) {
        return new Promise(function (resolve, reject) {
            // Note: the browser ignores changes to elements with a class containing "translate", so avoid those
            const copy = document.createElement('div');
            copy.className = 'nc-tl-copy';
            copy.innerHTML = content.html();
            copy.querySelectorAll('button, script, style').forEach(function (el) { el.remove(); });
            copy.querySelectorAll('.translate').forEach(function (el) {
                el.classList.remove('translate');
                el.removeAttribute('translate');
            });
            copy.querySelectorAll('a, code, pre').forEach(function (el) { el.setAttribute('translate', 'no'); });
            copy.setAttribute('translate', 'yes');

            const original = copy.textContent;
            let settleTimer = null;
            let seconds = 0;

            function stop() {
                clearTimeout(settleTimer);
                clearInterval(interval);
                observer.disconnect();
                copy.remove();
            }

            const observer = new MutationObserver(function () {
                clearTimeout(settleTimer);
                if (copy.textContent === original) return;
                // Wait for the text to stop changing before showing it
                settleTimer = setTimeout(function () {
                    const html = copy.innerHTML;
                    stop();
                    resolve(html);
                }, 500);
            });

            const interval = setInterval(function () {
                if (!copy.isConnected) {
                    stop();
                    reject(new Error(text('postRemoved')));
                    return;
                }
                if (!isPageTranslated()) {
                    setStatus(text('translatePage'));
                    seconds = 0;
                    return;
                }
                setStatus(text('translating'));

                // The browser only translates what is on screen
                const rect = copy.getBoundingClientRect();
                if (document.hidden || rect.bottom < 0 || rect.top > window.innerHeight) return;

                seconds++;
                if (seconds >= 15) {
                    stop();
                    reject(new Error(text('notTranslated')));
                } else if (seconds % 4 === 0) {
                    copy.dataset.retry = seconds; // Any change makes the browser look for new text again
                }
            }, 1000);

            setStatus(isPageTranslated() ? text('translating') : text('translatePage'));
            observer.observe(copy, { childList: true, characterData: true, subtree: true });
            card.append(copy);
        });
    }

    function showFailure(translationBlock, error) {
        console.error('Failed to translate', error);
        translationBlock.data('tl-state', 'failed').text(text('failed') + ' ' + error.message).removeClass('hide');
    }

    // All text of the post (excluding links, scripts, etc.)
    function getPlainText(content) {
        return content.clone().find('a, script, style, code, pre').remove().end().text();
    }

    // Function to extract text nodes that should be translated
    function extractTextNodesForTranslation(element) {
        var textNodes = [];
        var textSegments = [];

        // Elements to skip translating
        var skipTags = ['script', 'style', 'code', 'pre'];
        var skipSelectors = skipTags.join(',');

        // Walk through all nodes and collect text nodes that need translation
        function collectTextNodes(node, shouldSkip, parentTag) {
            if (node.nodeType === 3) { // Text node
                var textContent = node.textContent || '';
                var trimmed = textContent.trim();

                if (!trimmed) {
                    // Empty text node, skip
                    return;
                }

                // Check if parent is a link (keep links intact, but log it)
                var parent = node.parentNode;
                var parentIsLink = parent && parent.tagName && parent.tagName.toLowerCase() === 'a';

                if (shouldSkip) {
                    if (sourceRegex().test(textContent)) {
                        console.log('[extractTextNodes] Skipped text node (shouldSkip=true, parent=' + parentTag + '): "' + trimmed.substring(0, 50) + '"');
                    }
                    return;
                }

                if (parentIsLink) {
                    if (sourceRegex().test(textContent)) {
                        console.log('[extractTextNodes] Skipped text node (inside link): "' + trimmed.substring(0, 50) + '"');
                    }
                    return;
                }

                // Check if text contains the language to translate
                if (sourceRegex().test(textContent)) {
                    // Check if it's a hashtag or mention (starts with # or @)
                    // Only skip if it's ONLY a hashtag/mention (e.g., "#hashtag" or "@mention", not "text #hashtag")
                    var isOnlyHashtagMention = trimmed.match(/^[#@]\S+$/);

                    if (!isOnlyHashtagMention) {
                        textNodes.push(node);
                        textSegments.push(textContent);
                        console.log('[extractTextNodes] Found text node to translate: "' + trimmed.substring(0, 50) + (trimmed.length > 50 ? '...' : '') + '"');
                    } else {
                        console.log('[extractTextNodes] Skipping hashtag/mention: "' + trimmed + '"');
                    }
                }
            } else if (node.nodeType === 1) { // Element node
                var tagName = node.tagName ? node.tagName.toLowerCase() : '';
                var isSkipped = shouldSkip || skipTags.indexOf(tagName) !== -1;

                // Check if this element should be skipped
                var $node = $(node);
                if (skipSelectors && $node.is(skipSelectors)) {
                    isSkipped = true;
                }

                // Recursively process children
                for (var i = 0; i < node.childNodes.length; i++) {
                    collectTextNodes(node.childNodes[i], isSkipped, tagName);
                }
            }
        }

        // Collect all text nodes that need translation
        var elementDom = element[0];
        for (var i = 0; i < elementDom.childNodes.length; i++) {
            collectTextNodes(elementDom.childNodes[i], false, 'root');
        }

        // Summary logging
        console.log('[extractTextNodes] Summary: Found ' + textNodes.length + ' text node(s) to translate');

        return {
            textNodes: textNodes,
            textSegments: textSegments
        };
    }

    // Function to apply translations to a cloned HTML element using translation map
    function applyTranslationsToClone(originalElement, translationMap) {
        var clone = originalElement.clone();
        var replacedCount = 0;

        // Elements to skip
        var skipTags = ['script', 'style', 'code', 'pre'];
        var skipSelectors = skipTags.join(',');

        // Walk through clone and replace matching text nodes
        function replaceTextNodes(node, shouldSkip) {
            if (node.nodeType === 3) { // Text node
                var textContent = node.textContent || '';

                if (!shouldSkip && textContent) {
                    var parent = node.parentNode;
                    if (parent && parent.tagName && parent.tagName.toLowerCase() === 'a') {
                        return;
                    }

                    // Check if this text has a translation
                    if (translationMap.hasOwnProperty(textContent)) {
                        var translation = translationMap[textContent];
                        node.textContent = translation;
                        replacedCount++;
                        console.log('[applyTranslationsToClone] Replaced: "' + textContent.substring(0, 30) + '" -> "' + translation.substring(0, 30) + '"');
                    }
                }
            } else if (node.nodeType === 1) { // Element node
                var tagName = node.tagName ? node.tagName.toLowerCase() : '';
                var isSkipped = shouldSkip || skipTags.indexOf(tagName) !== -1;

                var $node = $(node);
                if (skipSelectors && $node.is(skipSelectors)) {
                    isSkipped = true;
                }

                // Recursively process children
                for (var i = 0; i < node.childNodes.length; i++) {
                    replaceTextNodes(node.childNodes[i], isSkipped);
                }
            }
        }

        var cloneDom = clone[0];
        for (var i = 0; i < cloneDom.childNodes.length; i++) {
            replaceTextNodes(cloneDom.childNodes[i], false);
        }

        console.log('[applyTranslationsToClone] Replaced ' + replacedCount + ' text node(s)');

        return clone;
    }

    // Pawoo replaces posts that are scrolled away with an empty box of the same height and builds them again later.
    // So remember the translations, to put them back right away without changing the height of the post.
    const translationCache = new Map(); // post -> { html, open, shown }

    function postKey(content) {
        // Remembered on the element, it can't be worked out anymore once the post is removed from the page
        if (!content.data('nc-key')) {
            const images = content.find('img').map(function () { return this.alt; }).get();
            const postId = content.closest('[data-id]').attr('data-id') || '';
            content.data('nc-key', [postId, content.text(), images.join(' ')].join('\n'));
        }
        return content.data('nc-key');
    }

    // Opening a translation makes the post taller. Doing that while the user scrolls up pushes the page back down,
    // so wait until they stop, and then keep what they are looking at in place.
    const SCROLL_PAUSE_MS = 250;
    const scrollTops = new WeakMap();
    let lastScrollUp = 0;
    let waitingToOpen = [];
    let openTimer = null;

    document.addEventListener('scroll', function (e) {
        const scroller = e.target === document ? document.scrollingElement : e.target;
        if (scroller.scrollTop < scrollTops.get(scroller)) lastScrollUp = Date.now();
        scrollTops.set(scroller, scroller.scrollTop);
    }, { capture: true, passive: true });

    function findScroller(el) {
        for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
            if (parent.scrollHeight > parent.clientHeight && /auto|scroll/.test(getComputedStyle(parent).overflowY)) return parent;
        }
        return document.scrollingElement;
    }

    function openWaiting() {
        clearTimeout(openTimer);
        openTimer = null;
        if (Date.now() - lastScrollUp < SCROLL_PAUSE_MS) {
            openTimer = setTimeout(openWaiting, 100);
            return;
        }
        // Posts that are gone by now are opened when they are built again
        const cards = waitingToOpen.filter(function (waiting) { return waiting.card.isConnected; });
        waitingToOpen = [];

        const byScroller = new Map();
        cards.forEach(function (waiting) {
            const scroller = findScroller(waiting.card);
            byScroller.set(scroller, (byScroller.get(scroller) || []).concat(waiting));
        });
        byScroller.forEach(function (list, scroller) {
            const top = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
            // First post that starts on screen, anything above it may grow upwards out of view
            const steady = $(scroller).find('div[nc-content-id], div.nc-no-translation').get().find(function (el) {
                return el.getBoundingClientRect().top >= top;
            });
            const before = steady && steady.getBoundingClientRect().top;
            scroller.style.overflowAnchor = 'none'; // Otherwise the browser may correct for it a second time
            list.forEach(function (waiting) { waiting.open(); });
            if (steady) {
                const moved = steady.getBoundingClientRect().top - before;
                if (Math.abs(moved) >= 1) scroller.scrollTop += moved;
            }
            scrollTops.set(scroller, scroller.scrollTop);
            requestAnimationFrame(function () {
                requestAnimationFrame(function () { scroller.style.overflowAnchor = ''; });
            });
        });
    }

    function openWhenSteady(card, open) {
        waitingToOpen.push({ card: card, open: open });
        if (!openTimer) openWaiting();
    }

    function rememberOpen(content, open) {
        const remembered = translationCache.get(postKey(content));
        if (remembered) remembered.open = open;
    }

    function showTranslation(remembered, translationButton, translationBlock) {
        remembered.shown = true;
        translationBlock.html(remembered.html).data('tl-state', 'done').toggleClass('hide', !remembered.open);
        if (remembered.open) translationButton.attr('state', 'on').html(text('translated'));
        translationButton.parent().removeClass('nc-busy');
    }

    function restoreTranslation(content, translationButton, translationBlock) {
        const remembered = translationCache.get(postKey(content));
        if (!remembered) return;
        if (remembered.shown) {
            showTranslation(remembered, translationButton, translationBlock);
        } else {
            // Finished after the post was scrolled away, so its box still has the height without translation
            translationBlock.data('tl-state', 'busy');
            openWhenSteady(translationButton.parent()[0], function () {
                showTranslation(remembered, translationButton, translationBlock);
            });
        }
    }

    // Shared flow: check support, create the translator, run translateFn, handle failure
    async function runTranslation(id, translateFn, auto) {
        var logPrefix = '[Translation #' + id + ']';
        var content = $('div[nc-content-id=' + id + ']');
        if (!content.length) {
            console.error(logPrefix + ' Content element not found (nc-content-id=' + id + ')');
            return;
        }

        var translationButton = $('button[nc-button-id="' + id + '"]');
        var translationBlock = $('div[nc-translation-id="' + id + '"]');

        const card = translationButton.parent();
        const key = postKey(content);
        // Stays a button until the translation is there
        function setStatus(message) {
            if (translationButton.text() !== message) translationButton.text(message);
        }

        translationBlock.data('tl-state', 'busy').empty().addClass('hide');
        card.addClass('nc-busy');
        setStatus(text('translating'));
        try {
            if (usePageTranslation) {
                translationBlock.html(await translateInPage(content, card, setStatus));
            } else {
                var translator = await getTranslator(function (percent) {
                    setStatus(text('downloading') + ' ' + percent + '%');
                });
                setStatus(text('translating'));
                await translateFn(translator, content, translationBlock, logPrefix);
            }
            const remembered = { html: translationBlock.html(), open: true, shown: false };
            translationBlock.empty();
            if (translationCache.size >= 300) translationCache.delete(translationCache.keys().next().value);
            translationCache.set(key, remembered);
            const show = function () { showTranslation(remembered, translationButton, translationBlock); };
            if (auto) {
                openWhenSteady(card[0], show);
            } else if (card[0].isConnected) {
                show();
            }
            console.log(logPrefix + ' completed');
        } catch (error) {
            setStatus(text('translatePost'));
            card.removeClass('nc-busy');
            // Posts that are scrolled away are simply tried again next time
            if (card[0].isConnected) showFailure(translationBlock, error);
        }
    }

    // Simple translation function - just translate all text in one call
    function openTranslateSimple(id) {
        return runTranslation(id, async function (translator, content, translationBlock) {
            translationBlock.text((await translateAll(translator, [getPlainText(content)]))[0]);
        });
    }

    // Translate each text node separately so links, line breaks and emojis are preserved
    function openTranslate(id, auto) {
        return runTranslation(id, async function (translator, content, translationBlock, logPrefix) {
            var segments = extractTextNodesForTranslation(content).textSegments;
            if (segments.length === 0) {
                translationBlock.text(text('nothingToTranslate'));
                return;
            }

            // Get unique text segments (to avoid translating duplicates)
            var uniqueSegments = Array.from(new Set(segments));
            console.log(logPrefix + ' Translating ' + uniqueSegments.length + ' unique text segment(s)');

            // Translation map: original text -> translated text
            var translationMap = {};
            (await translateAll(translator, uniqueSegments)).forEach(function (translation, i) {
                translationMap[uniqueSegments[i]] = translation;
            });

            // Apply translations to cloned HTML while preserving structure
            translationBlock.html(applyTranslationsToClone(content, translationMap).html());
        }, auto);
    }

    const jpRegex = /[\u3000-\u303F]|[\u3040-\u309F]|[\u30A0-\u30FF]|[\uFF00-\uFFEF]|[\u4E00-\u9FAF]|[\u2605-\u2606]|[\u2190-\u2195]|\u203B/;
    const enRegex = /[a-zA-Z]/;

    function sourceRegex() {
        return readLanguage === 'en' ? jpRegex : enRegex;
    }

    function needsTranslation(content) {
        if (readLanguage === 'en') return jpRegex.test(content.text());
        // Japanese posts often contain some English words and links, so only pick posts that are mostly English
        const plainText = getPlainText(content).replace(/https?:\/\/\S+/g, '');
        const english = (plainText.match(/[a-zA-Z]/g) || []).length;
        const japanese = (plainText.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9faf]/g) || []).length;
        return english >= 2 && english > japanese * 4; // A Japanese character says about as much as a few letters
    }

    function addGTbuttons() {
        var contents = $('div.status__content:not(.nc-addon)');

        if (contents.length === 0) {
            return;
        }

        console.log('[addGTbuttons] Processing ' + contents.length + ' new post(s)');
        var buttonsAdded = 0;

        contents.each(function (index, element) {
            var el = $(element);
            el.addClass('nc-addon');
            // el.css('background-color', 'red');

            if (needsTranslation(el)) {
                el.attr('nc-content-id', ++contentIndex);

                // seems like they disabled onclick functions, so adding listeners..
                var link = $('<button/>')
                .attr('nc-button-id', contentIndex)
                .attr('state', 'off')
                .html(text('translatePost'))
                .on('click', function(e) {
                    var id = $(this).attr('nc-button-id');
                    var state = $(this).attr('state');
                    var translationBlock = $('div[nc-translation-id="' + id + '"]');
                    var tlState = translationBlock.data('tl-state');
                    if (tlState === 'busy') return;

                    // Check for Ctrl+click (or Cmd+click on Mac)
                    var isCtrlClick = e.ctrlKey || e.metaKey;

                    if (state === 'off') {
                        if (tlState === 'done') {
                            // Show existing translation
                            translationBlock.removeClass('hide');
                            rememberOpen(el, true);
                            console.log('show existing translation', id);
                            $(this).attr('state', 'on').html(text('translated'));
                        } else {
                            // Start new translation
                            if (isCtrlClick) {
                                // Ctrl+click: use simple translation
                                console.log('simple translate', id);
                                openTranslateSimple(id);
                            } else {
                                // Regular click: use complex translation
                                console.log('translate', id);
                                openTranslate(id);
                            }
                        }
                    } else {
                        console.log('hide translation', id);
                        translationBlock.addClass('hide');
                        rememberOpen(el, false);
                        $(this).attr('state', 'off').html(text('translatePost'));
                    }
                });

                // Check if button already exists to prevent duplicates
                var card = $('<div/>').addClass('nc-card');
                var existingButton = $('button[nc-button-id="' + contentIndex + '"]');
                if (existingButton.length === 0) {
                    card.append(link).insertAfter(el);
                    buttonsAdded++;
                } else {
                    console.warn('[addGTbuttons] Button already exists for post ID: ' + contentIndex);
                }

                var tlBlock = $('<div/>')
                .attr('nc-translation-id', contentIndex)
                .addClass('nc-translation hide');

                // Check if translation block already exists
                var existingBlock = $('div[nc-translation-id="' + contentIndex + '"]');
                if (existingBlock.length === 0) {
                    card.append(tlBlock);
                    restoreTranslation(el, link, tlBlock);
                } else {
                    console.warn('[addGTbuttons] Translation block already exists for post ID: ' + contentIndex);
                }
                if (autoTranslate && (usePageTranslation ? isPageTranslated() : translatorPromise || !autoNotice)) autoObserver.observe(element);
            } else {
                el.addClass('nc-no-translation');
            }
        });

        if (buttonsAdded > 0) {
            console.log('[addGTbuttons] Added ' + buttonsAdded + ' translate button(s)');
        }
    };

    // Use MutationObserver to detect new posts as they're added to the DOM
    function setupObserver() {
        // Call addGTbuttons immediately for any existing posts
        addGTbuttons();

        // Create observer instance
        const observer = new MutationObserver(function(mutations) {
            let shouldCheck = false;

            // Check if any mutations added nodes that might be posts
            mutations.forEach(function(mutation) {
                if (mutation.addedNodes.length > 0) {
                    mutation.addedNodes.forEach(function(node) {
                        // Check if the added node is a post or contains posts
                        if (node.nodeType === 1) { // Element node
                            if (node.classList && node.classList.contains('status__content')) {
                                shouldCheck = true;
                            } else if (node.querySelectorAll) {
                                // Check if any child is a post
                                const posts = node.querySelectorAll('.status__content');
                                if (posts.length > 0) {
                                    shouldCheck = true;
                                }
                            }
                        }
                    });
                }
            });

            // Only process if we found potential new posts
            if (shouldCheck) {
                addGTbuttons();
            }
        });

        // Start observing the document body for changes
        observer.observe(document.body, {
            childList: true,    // Watch for added/removed child nodes
            subtree: true       // Watch all descendants, not just direct children
        });

        console.log('MutationObserver setup complete');
    }

    // ---------------------------------------------------------------- Auto translate

    let autoTranslate = GM_getValue('auto_translate', false);
    let autoNotice = null;
    let autoNoticeClosed = false;

    // Each post is translated once when it comes into view, after that the button is up to the user
    const autoObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            autoObserver.unobserve(entry.target);
            const id = entry.target.getAttribute('nc-content-id');
            if (!$('div[nc-translation-id="' + id + '"]').data('tl-state')) openTranslate(id, true);
        });
    }, { rootMargin: '0px 0px 200px 0px' }); // Start slightly early so it's ready when scrolled to

    function hideAutoNotice() {
        if (autoNotice) autoNotice.remove();
        autoNotice = null;
    }

    function showAutoNotice(message) {
        if (autoNoticeClosed) return;
        if (!autoNotice) {
            autoNotice = $('<div/>').addClass('nc-auto-notice').attr('role', 'status').append(
                $('<span/>').addClass('nc-auto-notice-text'),
                // Gives the browser something to translate, so there is always a result
                $('<span/>').addClass('nc-auto-notice-sample').attr({ translate: 'yes', 'aria-hidden': 'true' })
                    .text(readLanguage === 'en' ? 'これは翻訳の確認用の文章です。' : 'This sentence is used to check the translation.'),
                $('<button/>').attr({ type: 'button', title: text('close'), 'aria-label': text('close') }).text('✕').on('click', function (e) {
                    e.stopPropagation();
                    autoNoticeClosed = true;
                    hideAutoNotice();
                })
            );
            $('body').append(autoNotice);
        }
        autoNotice.find('.nc-auto-notice-text').text(message);
    }

    async function canAutoTranslate() {
        if (usePageTranslation) {
            if (isPageTranslated()) return true;
            showAutoNotice(text('autoTranslatePage'));
            return false;
        }
        if (translatorPromise) return true;
        const availability = await getTranslatorApi().availability({
            sourceLanguage: readLanguage === 'en' ? 'ja' : 'en',
            targetLanguage: readLanguage
        });
        if (availability === 'available') return true;
        showAutoNotice(text('autoTranslateClick')); // Downloading the language pack needs a click
        return false;
    }

    async function updateAutoTranslate() {
        autoObserver.disconnect();
        if (!autoTranslate || !(await canAutoTranslate())) {
            if (!autoTranslate) hideAutoNotice();
            return;
        }
        if (!autoTranslate) return; // Turned off in the meantime
        hideAutoNotice();
        document.querySelectorAll('div[nc-content-id]').forEach(function (el) { autoObserver.observe(el); });
    }

    function setupAutoTranslate() {
        GM_addStyle(`
            .nc-auto-notice { position: fixed; left: 50%; bottom: 20px; z-index: 9998; display: flex; align-items: center; gap: 12px; box-sizing: border-box; max-width: calc(100% - 32px); padding: 12px 16px; transform: translateX(-50%); border-radius: 10px; background: #2d2d44; color: #fff; font: 14px/1.5 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3); }
            .nc-auto-notice-sample { position: absolute; left: 0; bottom: 0; opacity: 0; font-size: 8px; pointer-events: none; }
            .nc-auto-notice button { padding: 4px 8px; border: none; border-radius: 6px; background: rgba(255, 255, 255, 0.15); color: #fff; cursor: pointer; }
        `);

        if (usePageTranslation) {
            // The browser marks the page when it's translated or set back to the original
            let wasTranslated = isPageTranslated();
            new MutationObserver(function () {
                if (isPageTranslated() === wasTranslated) return;
                wasTranslated = !wasTranslated;
                updateAutoTranslate();
            }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        } else {
            document.addEventListener('click', function () {
                if (!autoTranslate || translatorPromise || !autoNotice) return;
                getTranslator(function (percent) {
                    showAutoNotice(text('downloading') + ' ' + percent + '%');
                }).then(updateAutoTranslate, function (error) {
                    console.error('Failed to start auto translate', error);
                    showAutoNotice(text('autoTranslateClick'));
                });
            }, true);
        }
        updateAutoTranslate();
    }

    // ---------------------------------------------------------------- Layout and image settings

    const MAX_WIDTH = GM_getValue('custom_panel_width', 800);
    const SHOW_FULL_IMAGE = GM_getValue('show_full_image', false);
    const ZOOM_IMAGE_ON_HOVER = GM_getValue('zoom_image_on_hover', false);

    function updateWidth(width) {
        // Enable advanced web interface: false
        GM_addStyle(`div.columns-area__panels__main { max-width: ${width}px; }`);
        GM_addStyle(`div.columns-area__panels__main > div.columns-area > div.column { max-width: ${width}px; }`);

        // Enable advanced web interface: true
        GM_addStyle(`div.ui > div.columns-area > div.column { width: ${width}px; }`);
    }
    function zoomImage(e) {
        e.target.style.setProperty('--x', (100 * e.offsetX / e.target.offsetWidth) + '%');
        e.target.style.setProperty('--y', (100 * e.offsetY / e.target.offsetHeight) + '%');
    }

    let zoomCss = '--x: 50%; --y: 50%;';
    zoomCss += 'transform: scale(var(--zoom));';
    zoomCss += 'transform-origin: var(--x) var(--y);';
    zoomCss += 'clip-path: inset(';
    zoomCss += 'calc((1 - 1/var(--zoom)) * (var(--y)))';
    zoomCss += 'calc((1 - 1/var(--zoom)) * (100% - var(--x)))';
    zoomCss += 'calc((1 - 1/var(--zoom)) * (100% - var(--y)))';
    zoomCss += 'calc((1 - 1/var(--zoom)) * (var(--x)))';
    zoomCss += ');';

    GM_addStyle('body.nc-show-full-image .media-gallery__item-thumbnail img, body.nc-show-full-image .media-gallery__preview { -o-object-fit: contain; object-fit: contain; background-color: rgba(0, 0, 0, .5); ' + zoomCss + ' }')
    GM_addStyle('body:not(.nc-show-full-image) .media-gallery__item-thumbnail img, body:not(.nc-show-full-image) .media-gallery__preview { -o-object-fit: cover; object-fit: cover; ' + zoomCss + ' }')

    GM_addStyle('body.nc-zoom-image .media-gallery__item-thumbnail img:hover, body.nc-zoom-image .media-gallery__preview:hover { --zoom: 3; }')
    GM_addStyle('body:not(.nc-zoom-image) .media-gallery__item-thumbnail img:hover, body:not(.nc-zoom-image) .media-gallery__preview:hover { --zoom: 1; }')

    function updateConfig(customWidth, showFullImage, zoomOnHover) {
        updateWidth(customWidth)

        $('body').toggleClass('nc-show-full-image', showFullImage)
        $('body').toggleClass('nc-zoom-image', zoomOnHover)

        if (zoomOnHover) {
            $(document).on('mousemove', '.media-gallery__item-thumbnail img', zoomImage)
        } else {
            $(document).off('mousemove', '.media-gallery__item-thumbnail img')
        }
    }

    updateConfig(MAX_WIDTH, SHOW_FULL_IMAGE, ZOOM_IMAGE_ON_HOVER)

    // Widget CSS - Modern and clean styling
    GM_addStyle(`
        .nc-widget-container {
            position: fixed;
            top: 10px;
            right: 10px;
            z-index: 9999;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            font-size: 14px;
        }

        .nc-toggle-button {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 40px;
            height: 40px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 50%;
            color: #fff;
            cursor: pointer;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            transition: all 0.3s ease;
            user-select: none;
            margin-left: auto;
        }

        .nc-toggle-button:hover {
            transform: scale(1.1);
            box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
        }

        .nc-toggle-button i {
            font-size: 18px;
        }

        .nc-panel {
            display: flex;
            flex-direction: column;
            gap: 16px;
            padding: 20px;
            margin-top: 12px;
            background: linear-gradient(135deg, #1e1e2e 0%, #2d2d44 100%);
            border-radius: 12px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
            border: 1px solid rgba(255, 255, 255, 0.1);
            min-width: 280px;
            color: #e0e0e0;
            animation: slideDown 0.3s ease;
        }

        @keyframes slideDown {
            from {
                opacity: 0;
                transform: translateY(-10px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        .nc-panel-title {
            font-size: 16px;
            font-weight: 600;
            color: #fff;
            margin: 0 0 4px 0;
            padding-bottom: 12px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .nc-form-group {
            display: flex;
            flex-direction: column;
            gap: 8px;
        }

        .nc-form-group label {
            font-size: 13px;
            color: #b0b0b0;
            font-weight: 500;
        }

        .nc-input-wrapper {
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .nc-panel select {
            padding: 8px 12px;
            background: #3a3a55;
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 6px;
            color: #fff;
            font-size: 14px;
        }

        .nc-panel input[type="number"] {
            flex: 1;
            padding: 8px 12px;
            background: rgba(255, 255, 255, 0.1);
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 6px;
            color: #fff;
            font-size: 14px;
            transition: all 0.2s ease;
        }

        .nc-panel input[type="number"]:focus {
            outline: none;
            border-color: #667eea;
            background: rgba(255, 255, 255, 0.15);
            box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }

        .nc-panel input[type="number"]::-webkit-inner-spin-button,
        .nc-panel input[type="number"]::-webkit-outer-spin-button {
            opacity: 0.5;
        }

        .nc-input-suffix {
            color: #888;
            font-size: 13px;
        }

        .nc-checkbox-group {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 10px;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 8px;
            transition: background 0.2s ease;
        }

        .nc-checkbox-group:hover {
            background: rgba(255, 255, 255, 0.08);
        }

        .nc-panel input[type="checkbox"] {
            width: 18px;
            height: 18px;
            cursor: pointer;
            accent-color: #667eea;
        }

        .nc-panel input[type="checkbox"] + label {
            flex: 1;
            margin: 0;
            cursor: pointer;
            color: #e0e0e0;
            font-size: 14px;
        }

        .nc-button-group {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 12px;
            margin-top: 8px;
            padding-top: 16px;
            border-top: 1px solid rgba(255, 255, 255, 0.1);
        }

        .nc-button {
            padding: 10px 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border: none;
            border-radius: 8px;
            color: #fff;
            font-size: 14px;
            font-weight: 500;
            cursor: pointer;
            transition: all 0.2s ease;
            user-select: none;
            box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);
        }

        .nc-button:hover {
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }

        .nc-button:active {
            transform: translateY(0);
        }

        .nc-message {
            font-size: 13px;
            color: #4ade80;
            font-weight: 500;
            opacity: 0;
            transition: opacity 0.3s ease;
        }

        .nc-message.show {
            opacity: 1;
        }
    `)

    function addSettingsPanel() {
        // Create toggle button
        const toggleButton = $('<div/>')
            .addClass('nc-toggle-button')
            .attr('title', text('customize'))
            .html($('<i/>').addClass('fa fa-cog'))
            .on('click', function(e) {
                e.stopPropagation()
                $('#nc-pawoo-panel').slideToggle(200)
                $(this).toggleClass('active')
            })

        // Create panel
        const panel = $('<div/>')
            .attr('id', 'nc-pawoo-panel')
            .addClass('nc-panel')
            .html([
                $('<h3/>').addClass('nc-panel-title').html(text('settings')),

                // Always in both languages, in case the wrong one was picked
                $('<div/>').addClass('nc-form-group').html([
                    $('<label/>').attr('for', 'nc-read-language').html('Translation / 翻訳'),
                    $('<select/>').attr('id', 'nc-read-language').append(
                        $('<option/>').val('en').text('日本語 → English'),
                        $('<option/>').val('ja').text('English → 日本語')
                    ).val(readLanguage)
                ]),

                $('<div/>').addClass('nc-checkbox-group').html([
                    $('<input/>')
                        .attr('id', 'nc-auto-translate')
                        .attr('type', 'checkbox')
                        .prop('checked', autoTranslate),
                    $('<label/>')
                        .attr('for', 'nc-auto-translate')
                        .html(text('autoTranslate'))
                ]),

                $('<div/>').addClass('nc-form-group').html([
                    $('<label/>').html(text('panelWidth')),
                    $('<div/>').addClass('nc-input-wrapper').html([
                        $('<input/>')
                            .attr('id', 'nc-panel-width')
                            .attr('type', 'number')
                            .attr('min', '400')
                            .attr('max', '2000')
                            .val(MAX_WIDTH),
                        $('<span/>').addClass('nc-input-suffix').html('px')
                    ])
                ]),

                $('<div/>').addClass('nc-checkbox-group').html([
                    $('<input/>')
                        .attr('id', 'nc-show-full-image')
                        .attr('type', 'checkbox')
                        .prop('checked', SHOW_FULL_IMAGE),
                    $('<label/>')
                        .attr('for', 'nc-show-full-image')
                        .html(text('fullImage'))
                ]),

                $('<div/>').addClass('nc-checkbox-group').html([
                    $('<input/>')
                        .attr('id', 'nc-zoom-image-on-hover')
                        .attr('type', 'checkbox')
                        .prop('checked', ZOOM_IMAGE_ON_HOVER),
                    $('<label/>')
                        .attr('for', 'nc-zoom-image-on-hover')
                        .html(text('zoomImage'))
                ]),

                $('<div/>').addClass('nc-button-group').html([
                    $('<span/>')
                        .attr('id', 'nc-btn-message')
                        .addClass('nc-message'),
                    $('<button/>')
                        .attr('id', 'nc-btn-save')
                        .addClass('nc-button')
                        .html(text('save'))
                        .on('click', function() {
                            const NEW_WIDTH = parseInt($('#nc-panel-width').val()) || MAX_WIDTH
                            const NEW_SHOW_FULL_IMAGE = $('#nc-show-full-image').is(':checked')
                            const NEW_ZOOM_IMAGE_ON_HOVER = $('#nc-zoom-image-on-hover').is(':checked')

                            GM_setValue('custom_panel_width', NEW_WIDTH)
                            GM_setValue('show_full_image', NEW_SHOW_FULL_IMAGE)
                            GM_setValue('zoom_image_on_hover', NEW_ZOOM_IMAGE_ON_HOVER)

                            autoTranslate = $('#nc-auto-translate').is(':checked')
                            GM_setValue('auto_translate', autoTranslate)

                            const NEW_LANGUAGE = $('#nc-read-language').val()
                            if (NEW_LANGUAGE !== readLanguage) {
                                GM_setValue('read_language', NEW_LANGUAGE)
                                location.reload() // Buttons and translations on the page are for the old language
                                return
                            }

                            autoNoticeClosed = false
                            updateAutoTranslate()

                            const message = $('#nc-btn-message')
                            message.html(text('saved')).addClass('show')

                            setTimeout(function() {
                                message.removeClass('show')
                                setTimeout(function() {
                                    message.html('')
                                }, 300)
                            }, 1500)

                            updateConfig(NEW_WIDTH, NEW_SHOW_FULL_IMAGE, NEW_ZOOM_IMAGE_ON_HOVER)
                        })
                ])
            ])
            .hide()
            .on('click', function(e) {
                e.stopPropagation()
            })

        // Create container
        const widget = $('<div/>')
            .addClass('nc-widget-container')
            .append(toggleButton)
            .append(panel)

        $('body').append(widget)

        // Close panel when clicking outside
        $(document).on('click', function(e) {
            if (!widget.is(e.target) && widget.has(e.target).length === 0) {
                if (panel.is(':visible')) {
                    panel.slideUp(200)
                    toggleButton.removeClass('active')
                }
            }
        })
    }

    // ---------------------------------------------------------------- Start

    $(document).ready(async function () {
        if (!TEXTS[readLanguage]) {
            if (window.top !== window.self) return; // Don't ask inside embedded posts
            readLanguage = await askLanguage();
        }
        addSettingsPanel();
        // Wait for page to be ready, then setup observer
        setTimeout(function () {
            setupObserver();
            setupAutoTranslate();
        }, 500);
    });

})();
