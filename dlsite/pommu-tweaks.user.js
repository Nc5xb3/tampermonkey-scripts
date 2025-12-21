// ==UserScript==
// @name         DLsite Pommu Tweaks
// @namespace    https://ch.dlsite.com/
// @version      0.3.0
// @description  Increase main content width on DLsite Pommu
// @author       Nc5xb3
// @match        https://ch.dlsite.com/pommu/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=dlsite.com
// @grant        GM_addStyle
// @grant        GM_setValue
// @grant        GM_getValue
// @require      https://code.jquery.com/jquery-3.6.1.min.js
// ==/UserScript==

/* global $ */

(function() {
    'use strict';

    const DEFAULT_WIDTH = 0; // 0 means no override
    const MAX_WIDTH = GM_getValue('custom_content_width', DEFAULT_WIDTH);
    const SHOW_FULL_IMAGE = GM_getValue('show_full_image', false);
    const ZOOM_IMAGE_ON_HOVER = GM_getValue('zoom_image_on_hover', false);
    const GRID_HEIGHT = GM_getValue('grid_height', 0); // 0 means no override, value in rem

    // Add width styles - only applies when body has nc-custom-width class
    GM_addStyle(`
        body.nc-custom-width div[class*="max-w-screen-lg"] {
            max-width: var(--nc-container-width) !important;
        }
        body.nc-custom-width div[class*="max-w-screen"] {
            max-width: var(--nc-container-width) !important;
        }
        body.nc-custom-width div.relative.mx-auto[class*="max-w"] {
            max-width: var(--nc-container-width) !important;
        }
        body.nc-custom-width div.min-h-dvh.w-full.bg-surface[class*="pc:w-120"] {
            width: var(--nc-content-width) !important;
            max-width: var(--nc-content-width) !important;
            min-width: var(--nc-content-width) !important;
        }
    `);

    function updateWidth(width) {
        // Update width of content area
        // When width > 0: add body class and set CSS variables
        // When width = 0: remove body class so no style is applied
        if (width > 0) {
            // Calculate a wider container width to accommodate the content
            // Add extra space for padding/margins (typically 40-60px on each side)
            const containerWidth = width + 120;
            
            $('body').addClass('nc-custom-width');
            document.documentElement.style.setProperty('--nc-content-width', width + 'px');
            document.documentElement.style.setProperty('--nc-container-width', containerWidth + 'px');
        } else {
            $('body').removeClass('nc-custom-width');
            document.documentElement.style.removeProperty('--nc-content-width');
            document.documentElement.style.removeProperty('--nc-container-width');
        }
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

    // Image display and zoom styles for DLsite Pommu
    // Target images with object-cover class (the actual post images)
    // Also target images within post content areas (ul.grid structures)
    GM_addStyle('body.nc-show-full-image img[class*="object-cover"], body.nc-show-full-image ul.grid img, body.nc-show-full-image div.min-w-0.flex-auto img { -o-object-fit: contain; object-fit: contain; background-color: rgba(0, 0, 0, .5); ' + zoomCss + ' }')
    GM_addStyle('body:not(.nc-show-full-image) img[class*="object-cover"], body:not(.nc-show-full-image) ul.grid img, body:not(.nc-show-full-image) div.min-w-0.flex-auto img { -o-object-fit: cover; object-fit: cover; ' + zoomCss + ' }')

    GM_addStyle('body.nc-zoom-image img[class*="object-cover"]:hover, body.nc-zoom-image ul.grid img:hover, body.nc-zoom-image div.min-w-0.flex-auto img:hover { --zoom: 3; }')
    GM_addStyle('body:not(.nc-zoom-image) img[class*="object-cover"]:hover, body:not(.nc-zoom-image) ul.grid img:hover, body:not(.nc-zoom-image) div.min-w-0.flex-auto img:hover { --zoom: 1; }')

    // Add the grid height style - only applies when body has nc-grid-height class
    GM_addStyle(`
        body.nc-grid-height ul.grid[class*="h-42.5"],
        body.nc-grid-height ul.grid[class*="h-56"],
        body.nc-grid-height ul.grid[class*="pc:h-56"],
        body.nc-grid-height figure[class*="h-42.5"],
        body.nc-grid-height figure[class*="h-56"],
        body.nc-grid-height figure[class*="pc:h-56"] {
            height: var(--nc-grid-height-value) !important;
        }
    `);

    function updateGridHeight(heightRem) {
        // Update height of ul.grid containers
        // When heightRem > 0: add body class and set CSS variable
        // When heightRem = 0: remove body class so no style is applied
        if (heightRem > 0) {
            $('body').addClass('nc-grid-height');
            document.documentElement.style.setProperty('--nc-grid-height-value', heightRem + 'rem');
        } else {
            $('body').removeClass('nc-grid-height');
            document.documentElement.style.removeProperty('--nc-grid-height-value');
        }
    }

    function updateConfig(customWidth, showFullImage, zoomOnHover, gridHeight) {
        updateWidth(customWidth)
        updateGridHeight(gridHeight)

        $('body').toggleClass('nc-show-full-image', showFullImage)
        $('body').toggleClass('nc-zoom-image', zoomOnHover)

        if (zoomOnHover) {
            $(document).on('mousemove', 'img[class*="object-cover"], ul.grid img, div.min-w-0.flex-auto img', zoomImage)
        } else {
            $(document).off('mousemove', 'img[class*="object-cover"], ul.grid img, div.min-w-0.flex-auto img')
        }
    }

    updateConfig(MAX_WIDTH, SHOW_FULL_IMAGE, ZOOM_IMAGE_ON_HOVER, GRID_HEIGHT);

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
        
        .nc-preset-buttons {
            display: flex;
            gap: 8px;
            margin-top: 8px;
        }
        
        .nc-preset-button {
            flex: 1;
            padding: 6px 12px;
            background: rgba(255, 255, 255, 0.1);
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 6px;
            color: #e0e0e0;
            font-size: 12px;
            font-weight: 500;
            cursor: pointer;
            transition: all 0.2s ease;
            user-select: none;
            text-align: center;
        }
        
        .nc-preset-button:hover {
            background: rgba(255, 255, 255, 0.15);
            border-color: rgba(255, 255, 255, 0.3);
            transform: translateY(-1px);
        }
        
        .nc-preset-button:active {
            transform: translateY(0);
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

    $(document).ready(function() {
        // Create toggle button
        const toggleButton = $('<div/>')
            .addClass('nc-toggle-button')
            .attr('title', 'Customize DLsite Pommu')
            .html('⚙')
            .on('click', function(e) {
                e.stopPropagation()
                $('#nc-dlsite-panel').slideToggle(200)
                $(this).toggleClass('active')
            })

        // Create panel
        const panel = $('<div/>')
            .attr('id', 'nc-dlsite-panel')
            .addClass('nc-panel')
            .html([
                $('<h3/>').addClass('nc-panel-title').html('Settings'),
                
                $('<div/>').addClass('nc-form-group').html([
                    $('<label/>').html('Content Width (0 = default)'),
                    $('<div/>').addClass('nc-input-wrapper').html([
                        $('<input/>')
                            .attr('id', 'nc-content-width')
                            .attr('type', 'number')
                            .attr('min', '0')
                            .attr('max', '2000')
                            .val(MAX_WIDTH),
                        $('<span/>').addClass('nc-input-suffix').html('px')
                    ]),
                    $('<div/>').addClass('nc-preset-buttons').html([
                        $('<button/>')
                            .addClass('nc-preset-button')
                            .html('Default')
                            .attr('data-width', '0')
                            .on('click', function() {
                                $('#nc-content-width').val(0)
                            }),
                        $('<button/>')
                            .addClass('nc-preset-button')
                            .html('750')
                            .attr('data-width', '750')
                            .on('click', function() {
                                $('#nc-content-width').val(750)
                            }),
                        $('<button/>')
                            .addClass('nc-preset-button')
                            .html('1000')
                            .attr('data-width', '1000')
                            .on('click', function() {
                                $('#nc-content-width').val(1000)
                            })
                    ])
                ]),
                
                $('<div/>').addClass('nc-form-group').html([
                    $('<label/>').html('Image Grid Height (0 = default)'),
                    $('<div/>').addClass('nc-input-wrapper').html([
                        $('<input/>')
                            .attr('id', 'nc-grid-height')
                            .attr('type', 'number')
                            .attr('min', '0')
                            .attr('max', '100')
                            .attr('step', '0.5')
                            .val(GRID_HEIGHT),
                        $('<span/>').addClass('nc-input-suffix').html('rem')
                    ]),
                    $('<div/>').addClass('nc-preset-buttons').html([
                        $('<button/>')
                            .addClass('nc-preset-button')
                            .html('Default')
                            .attr('data-height', '0')
                            .on('click', function() {
                                $('#nc-grid-height').val(0)
                            }),
                        $('<button/>')
                            .addClass('nc-preset-button')
                            .html('30rem')
                            .attr('data-height', '30')
                            .on('click', function() {
                                $('#nc-grid-height').val(30)
                            })
                    ])
                ]),
                
                $('<div/>').addClass('nc-checkbox-group').html([
                    $('<input/>')
                        .attr('id', 'nc-show-full-image')
                        .attr('type', 'checkbox')
                        .prop('checked', SHOW_FULL_IMAGE),
                    $('<label/>')
                        .attr('for', 'nc-show-full-image')
                        .html('Display full image')
                ]),
                
                $('<div/>').addClass('nc-checkbox-group').html([
                    $('<input/>')
                        .attr('id', 'nc-zoom-image-on-hover')
                        .attr('type', 'checkbox')
                        .prop('checked', ZOOM_IMAGE_ON_HOVER),
                    $('<label/>')
                        .attr('for', 'nc-zoom-image-on-hover')
                        .html('Zoom image on hover')
                ]),
                
                $('<div/>').addClass('nc-button-group').html([
                    $('<span/>')
                        .attr('id', 'nc-btn-message')
                        .addClass('nc-message'),
                    $('<button/>')
                        .attr('id', 'nc-btn-save')
                        .addClass('nc-button')
                        .html('Save Settings')
                        .on('click', function() {
                            const NEW_WIDTH = parseInt($('#nc-content-width').val()) || 0
                            const NEW_SHOW_FULL_IMAGE = $('#nc-show-full-image').is(':checked')
                            const NEW_ZOOM_IMAGE_ON_HOVER = $('#nc-zoom-image-on-hover').is(':checked')
                            const NEW_GRID_HEIGHT = parseFloat($('#nc-grid-height').val()) || 0

                            GM_setValue('custom_content_width', NEW_WIDTH)
                            GM_setValue('show_full_image', NEW_SHOW_FULL_IMAGE)
                            GM_setValue('zoom_image_on_hover', NEW_ZOOM_IMAGE_ON_HOVER)
                            GM_setValue('grid_height', NEW_GRID_HEIGHT)

                            const message = $('#nc-btn-message')
                            message.html('✓ Saved').addClass('show')
                            
                            setTimeout(function() {
                                message.removeClass('show')
                                setTimeout(function() {
                                    message.html('')
                                }, 300)
                            }, 1500)

                            updateConfig(NEW_WIDTH, NEW_SHOW_FULL_IMAGE, NEW_ZOOM_IMAGE_ON_HOVER, NEW_GRID_HEIGHT)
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
    })

})();

