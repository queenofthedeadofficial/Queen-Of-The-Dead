//=============================================================================
// Andrew_CursorBesideText.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_CursorBesideText = true;
var Andrew = Andrew || {};
Andrew.CursorBesideText = Andrew.CursorBesideText || {};
Andrew.CursorBesideText.version = 1.30;

/*:
 * @plugindesc v1.30 Places TAA_GameCursor selection cursors on both sides
 * of each option's text. Load below TAA_GameCursor and YEP plugins.
 * @author Andrew
 *
 * @param Gap
 * @desc Pixels between the cursor's right edge and the text. Negative overlaps.
 * @type number
 * @min -100
 * @default 4
 *
 * @param Portrait Gap
 * @desc Pixels between each cursor and the portrait in actor lists.
 * Negative moves the cursors into the portrait.
 * @type number
 * @min -100
 * @default 0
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
 * In the menu actor list the pair surrounds the actor's portrait instead.
 * While you are in a sub menu, a pair stays on the option that led there.
 */

(function() {

    var src = document.currentScript.src;
    var filename = decodeURIComponent(src.split('/').pop()).replace(/\.js$/i, '');
    var params = PluginManager.parameters(filename);
    var gap = Number(params['Gap'] || 4);

    var portraitGap = Number(params['Portrait Gap'] || 0);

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

    // Window_MenuActor inherits this too
    var _drawFace = Window_MenuStatus.prototype.drawFace;
    Window_MenuStatus.prototype.drawFace = function(name, index, x, y, width, height) {
        _drawFace.apply(this, arguments);
        var faceWidth = Window_Base._faceWidth;
        var faceHeight = Window_Base._faceHeight;
        width = width || faceWidth;
        height = height || faceHeight;
        var face = {
            x: Math.floor(x + Math.max(width - faceWidth, 0) / 2),
            y: Math.floor(y + Math.max(height - faceHeight, 0) / 2),
            width: Math.min(width, faceWidth),
            height: Math.min(height, faceHeight)
        };
        var faces = this.contents._andrewFaces =
            this.contents._andrewFaces || {};
        faces[face.x + ',' + face.y] = face;
    };

    var _clear = Bitmap.prototype.clear;
    Bitmap.prototype.clear = function() {
        _clear.call(this);
        this._andrewMarks = {};
        this._andrewFaces = {};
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

    function faceSpan(win, rect) {
        var faces = win.contents && win.contents._andrewFaces;
        for (var key in faces) {
            var face = faces[key];
            var cx = face.x + face.width / 2;
            var cy = face.y + face.height / 2;
            if (cx >= rect.x && cx < rect.x + rect.width &&
                cy >= rect.y && cy < rect.y + rect.height) {
                return { left: face.x, right: face.x + face.width };
            }
        }
        return null;
    }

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

    // TAA lets any active window move or hide the cursor, even one the player
    // can't see or that has nothing selected
    function ignored() {
        var win = activeWindow;
        return !!win && (!win.visible || !win.isOpen() || win.index() < 0);
    }

    ['hideTaaCursor', 'showTaaCursor'].forEach(function(name) {
        var original = Scene_Base.prototype[name];
        Scene_Base.prototype[name] = function() {
            if (!ignored()) original.apply(this, arguments);
        };
    });

    var _sceneUpdateCursor = Scene_Base.prototype.updateCursor;
    Scene_Base.prototype.updateCursor = function(rect, pad) {
        if (ignored()) return;
        _sceneUpdateCursor.apply(this, arguments);
        var win = activeWindow;
        var cursor = this._taaGameCursor;
        if (!win || !cursor || !rect || !cursor.bitmap) return;
        var data = cursor.getCurrentCursorData();
        cursor._andrewSpan = null;
        if (!data || data._position !== 4) return;
        var face = faceSpan(win, rect);
        var span = face || textSpan(win, rect);
        var spacing = face ? portraitGap : gap;
        if (span === null) return;

        var turned = Math.abs(Math.sin(cursor.rotation)) > 0.7;
        var width = turned ? cursor.height : cursor.width;
        var bounce = (cursor._currentX - cursor._centerX) || 0;
        var originX = -win.canvasToLocalX(0) + pad;
        cursor.x = originX + span.left - spacing -
            width * (1 - cursor.anchor.x) + bounce;
        cursor._andrewSpan = {
            left: originX + span.left,
            right: originX + span.right,
            x: cursor.x
        };
        // Keep it on screen beside text at the edge (the mirrored copy still
        // uses the unclamped position, so it stays put)
        cursor.x = Math.max(cursor.x, width * cursor.anchor.x);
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

    // Done as the scene is drawn, not in Scene_Base.update: some scenes never
    // run TAA's update step, which leaves the cursors under the windows
    var _sceneDraw = Scene_Base.prototype.updateTransform;
    Scene_Base.prototype.updateTransform = function() {
        this.andrewArrangeCursors();
        _sceneDraw.apply(this, arguments);
    };

    //-------------------------------------------------------------------------
    // Cursors left behind on parent menus
    //-------------------------------------------------------------------------

    var TRAIL_PAIRS = 3;

    function usable(win) {
        return win.visible && win.isOpen() && win.index() >= 0;
    }

    // True if a window drawn later sits over the selected option
    function covered(layer, win) {
        var rect = win.itemRect(win.index());
        var pad = win.standardPadding();
        var x = layer.x + win.x + pad + rect.x + rect.width / 2;
        var y = layer.y + win.y + pad + rect.y + rect.height / 2;
        var above = layer.children.slice(layer.children.indexOf(win) + 1);
        return above.some(function(other) {
            var left = layer.x + other.x;
            var top = layer.y + other.y;
            return other.visible && other.openness >= 255 &&
                x >= left && x < left + other.width &&
                y >= top && y < top + other.height;
        });
    }

    // The trail is the chain of windows focused to get to the current one
    Scene_Base.prototype.andrewUpdateTrail = function() {
        var layer = this._windowLayer;
        if (!layer) return;
        var trail = this._andrewTrail = this._andrewTrail || [];
        var focused = layer.children.filter(function(win) {
            return win instanceof Window_Selectable && win.active && usable(win);
        }).pop();
        if (focused) {
            var at = trail.indexOf(focused);
            if (at >= 0) {
                trail.length = at + 1;    // went back: drop what came after
            } else {
                trail.push(focused);
            }
        }
        this._andrewParents = trail.filter(function(win) {
            return win.parent === layer && !win.active && usable(win) &&
                win.isCursorVisible() && !covered(layer, win);
        }).slice(-TRAIL_PAIRS);
    };

    function createTrailSprite(scene, slot, mirrored) {
        var sprite = new Sprite();
        sprite.alpha = 0;
        sprite.updateTransform = function() {
            this.alpha = 0;
            var source = scene._taaGameCursor;
            var win = (scene._andrewParents || [])[slot];
            var data = source && source.bitmap && source.getCurrentCursorData();
            if (win && data && data._position === 4) {
                var rect = win.itemRect(win.index());
                var face = faceSpan(win, rect);
                var span = face || textSpan(win, rect);
                if (span) {
                    var turned = Math.abs(Math.sin(source.rotation)) > 0.7;
                    var width = turned ? source.height : source.width;
                    var a = source.anchor.x;
                    var pad = win.standardPadding();
                    var originX = -win.canvasToLocalX(0) + pad;
                    var originY = -win.canvasToLocalY(0) + pad;
                    var x = originX + span.left - (face ? portraitGap : gap) -
                        width * (1 - a) +
                        ((source._currentX - source._centerX) || 0);
                    var other = originX * 2 + span.left + span.right - x;
                    var offsetY = Number(data._offsetData &&
                        data._offsetData.y) || 0;
                    this.bitmap = source.bitmap;
                    this.anchor.x = a;
                    this.anchor.y = source.anchor.y;
                    this.scale.x = mirrored ? -source.scale.x : source.scale.x;
                    this.scale.y = source.scale.y;
                    this.rotation = mirrored ? -source.rotation : source.rotation;
                    this.x = mirrored ?
                        Math.min(other, Graphics.width - width * a) :
                        Math.max(x, width * a);
                    this.y = originY + rect.y + Math.floor(rect.height / 2) +
                        offsetY + ((source._currentY - source._centerY) || 0);
                    this.alpha = 1;
                }
            }
            Sprite.prototype.updateTransform.call(this);
        };
        return sprite;
    }

    Scene_Base.prototype.andrewArrangeCursors = function() {
        var scene = this;
        var layer = this._windowLayer;
        this.andrewUpdateTrail();
        if (layer && this._taaGameCursor && !this._andrewTrailSprites) {
            this._andrewTrailSprites = [];
            for (var i = 0; i < TRAIL_PAIRS * 2; i++) {
                var sprite = createTrailSprite(this, Math.floor(i / 2), i % 2 === 1);
                this._andrewTrailSprites.push(sprite);
                this.addChild(sprite);
            }
        }
        function raise(sprite) {
            if (layer && sprite && sprite.parent === scene &&
                    scene.children.indexOf(sprite) <
                    scene.children.indexOf(layer)) {
                scene.addChild(sprite);
            }
        }
        (this._andrewTrailSprites || []).forEach(raise);
        [this._taaGameCursor, this._andrewPortraitCursor].forEach(function(c) {
            if (!c) return;
            if (!c._andrewMirror) {
                c._andrewMirror = createMirror(c);
                scene.addChild(c._andrewMirror);
            }
            raise(c);
            raise(c._andrewMirror);
        });
        // The mouse cursor belongs on top of both
        if ($gameSystem && $gameSystem.isGlobalCursorEnabled()) {
            raise(this._taaGlobalCursor);
        }
    };

    }

    var _bootStart = Scene_Boot.prototype.start;
    Scene_Boot.prototype.start = function() {
        install();
        _bootStart.call(this);
    };

})();