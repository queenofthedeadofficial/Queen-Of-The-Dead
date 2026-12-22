//=============================================================================
// Andrew_CursorBesideText.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_CursorBesideText = true;
var Andrew = Andrew || {};
Andrew.CursorBesideText = Andrew.CursorBesideText || {};
Andrew.CursorBesideText.version = 1.22;

/*:
 * @plugindesc v1.22 Places TAA_GameCursor selection cursors on both sides
 * of each option's text. Load below TAA_GameCursor and YEP plugins.
 * @author Andrew
 *
 * @param Gap
 * @desc Pixels between the cursor's right edge and the text. Negative overlaps.
 * @type number
 * @min -100
 * @default 4
 *
 * @param Bounce Speed
 * @desc Frames for each half of the bounce. Lower is faster, 0 stops it.
 * Leave blank to use the cursor pattern's own setting.
 * @default
 *
 * @help
 * Applies to left-side cursor patterns (position 4) in selectable windows.
 * If an option has an icon, the cursor sits left of the icon.
 * Options with no text or icon keep TAA_GameCursor's normal placement.
 * This replaces the pattern's X offset for options with text. Y is unchanged.
 * A mirrored copy sits on the right and moves with the left cursor.
 */

(function() {

    var src = document.currentScript.src;
    var filename = decodeURIComponent(src.split('/').pop()).replace(/\.js$/i, '');
    var params = PluginManager.parameters(filename);
    var gap = Number(params['Gap'] || 4);

    var speedText = String(params['Bounce Speed'] || '').trim();
    var bounceSpeed = speedText === '' || isNaN(speedText) ?
        null : Math.max(0, Math.floor(Number(speedText)));

    function install() {

    // Applies to the selection and portrait cursors, not the mouse cursor. The
    // mirrored copies follow along. The pattern's settings are put back after,
    // because the mouse cursor may share them.
    var _cursorUpdate = TAASpriteCursor.prototype.update;
    TAASpriteCursor.prototype.update = function() {
        var data = this.getCurrentCursorData();
        if (bounceSpeed === null || this._isGlobal || !data ||
                !data._bounceSettings) {
            _cursorUpdate.apply(this, arguments);
            return;
        }
        var original = data._bounceSettings;
        data._bounceSettings = {
            x: original.x, y: original.y, speed: bounceSpeed
        };
        _cursorUpdate.apply(this, arguments);
        data._bounceSettings = original;
    };

    //-------------------------------------------------------------------------
    // Record where text and icons are drawn
    //-------------------------------------------------------------------------

    function addMark(bitmap, x, y, width, height) {
        bitmap._andrewMarks = bitmap._andrewMarks || {};
        var key = [Math.round(x), Math.round(y)].join(',');
        bitmap._andrewMarks[key] = { x: x, y: y, width: width, height: height };
    }

    var _drawText = Bitmap.prototype.drawText;
    Bitmap.prototype.drawText = function(text, x, y, maxWidth, lineHeight, align) {
        _drawText.apply(this, arguments);
        if (text === undefined || text === null || !String(text).trim()) return;
        var width = this.measureTextWidth(String(text));
        if (maxWidth > 0) width = Math.min(width, maxWidth);
        var left = x;
        if (maxWidth > 0 && align === 'center') left += (maxWidth - width) / 2;
        if (maxWidth > 0 && align === 'right') left += maxWidth - width;
        addMark(this, left, y, width, lineHeight);
    };

    // Some windows draw an empty icon as a spacer; it mustn't count as content
    var blankIcons = {};
    function isBlank(source, sx, sy, sw, sh) {
        var key = [sx, sy, sw, sh].join(',');
        if (blankIcons[key] !== undefined) return blankIcons[key];
        if (!source.isReady() || sw <= 0 || sh <= 0) return false;
        var pixels = source.context.getImageData(sx, sy, sw, sh).data;
        for (var i = 3; i < pixels.length; i += 4) {
            if (pixels[i] > 0) return (blankIcons[key] = false);
        }
        return (blankIcons[key] = true);
    }

    var _blt = Bitmap.prototype.blt;
    Bitmap.prototype.blt = function(source, sx, sy, sw, sh, dx, dy, dw, dh) {
        _blt.apply(this, arguments);
        if (source === ImageManager.loadSystem('IconSet') &&
                !isBlank(source, sx, sy, sw, sh)) {
            addMark(this, dx, dy, dw || sw, dh || sh);
        }
    };

    var _clear = Bitmap.prototype.clear;
    Bitmap.prototype.clear = function() {
        _clear.call(this);
        this._andrewMarks = {};
    };

    var _clearRect = Bitmap.prototype.clearRect;
    Bitmap.prototype.clearRect = function(x, y, width, height) {
        _clearRect.apply(this, arguments);
        var marks = this._andrewMarks;
        for (var key in marks) {
            var cx = marks[key].x + marks[key].width / 2;
            var cy = marks[key].y + marks[key].height / 2;
            if (cx >= x && cx < x + width && cy >= y && cy < y + height) {
                delete marks[key];
            }
        }
    };

    function textSpan(win, rect) {
        var marks = win.contents && win.contents._andrewMarks;
        var span = null;
        for (var key in marks) {
            var mark = marks[key];
            var cx = mark.x + mark.width / 2;
            var cy = mark.y + mark.height / 2;
            if (cx >= rect.x && cx < rect.x + rect.width &&
                cy >= rect.y && cy < rect.y + rect.height) {
                var right = mark.x + mark.width;
                span = span || { left: mark.x, right: right };
                span.left = Math.min(span.left, mark.x);
                span.right = Math.max(span.right, right);
            }
        }
        return span;
    }

    //-------------------------------------------------------------------------
    // Move the cursor
    //-------------------------------------------------------------------------

    var activeWindow = null;

    var _updateCursor = Window_Selectable.prototype._updateCursor;
    Window_Selectable.prototype._updateCursor = function() {
        activeWindow = this;
        _updateCursor.call(this);
        activeWindow = null;
    };

    var _sceneUpdateCursor = Scene_Base.prototype.updateCursor;
    Scene_Base.prototype.updateCursor = function(rect, pad) {
        _sceneUpdateCursor.apply(this, arguments);
        var win = activeWindow;
        var cursor = this._taaGameCursor;
        if (!win || !cursor || !rect || !cursor.bitmap) return;
        var data = cursor.getCurrentCursorData();
        cursor._andrewSpan = null;
        if (!data || data._position !== 4) return;
        var span = textSpan(win, rect);
        if (span === null) return;

        var turned = Math.abs(Math.sin(cursor.rotation)) > 0.7;
        var width = turned ? cursor.height : cursor.width;
        var bounce = (cursor._currentX - cursor._centerX) || 0;
        var originX = -win.canvasToLocalX(0) + pad;
        cursor.x = originX + span.left - gap -
            width * (1 - cursor.anchor.x) + bounce;
        cursor._andrewSpan = {
            left: originX + span.left,
            right: originX + span.right,
            x: cursor.x
        };
    };

    //-------------------------------------------------------------------------
    // Mirrored right-hand cursor
    //-------------------------------------------------------------------------

    // Copies its source while being drawn, after the windows have moved the
    // source, so the two are never a frame apart
    function createMirror(source) {
        var mirror = new Sprite();
        mirror.alpha = 0;
        mirror.updateTransform = function() {
            var span = source._andrewSpan;
            var show = !!(source.parent && source.visible &&
                source.bitmap && span);
            // Hide with alpha: PIXI never calls this on an invisible sprite,
            // so setting visible = false here could not be undone
            this.alpha = show ? 1 : 0;
            if (show) {
                if (this.bitmap !== source.bitmap) this.bitmap = source.bitmap;
                this.anchor.x = source.anchor.x;
                this.anchor.y = source.anchor.y;
                this.scale.x = -source.scale.x;
                this.scale.y = source.scale.y;
                this.rotation = -source.rotation;
                var limit = Graphics.width - source.width * source.anchor.x;
                this.x = Math.min(span.left + span.right - span.x, limit);
                this.y = source.y;
            }
            Sprite.prototype.updateTransform.call(this);
        };
        return mirror;
    }

    var _sceneUpdate = Scene_Base.prototype.update;
    Scene_Base.prototype.update = function() {
        _sceneUpdate.call(this);
        var scene = this;
        [this._taaGameCursor, this._andrewPortraitCursor].forEach(function(c) {
            if (c && !c._andrewMirror) {
                c._andrewMirror = createMirror(c);
                scene.addChild(c._andrewMirror);
            }
        });
    };

    }

    var _bootStart = Scene_Boot.prototype.start;
    Scene_Boot.prototype.start = function() {
        install();
        _bootStart.call(this);
    };

})();