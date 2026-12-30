//=============================================================================
// Andrew_BattlePortraitCursor.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_BattlePortraitCursor = true;
var Andrew = Andrew || {};
Andrew.BattlePortraitCursor = Andrew.BattlePortraitCursor || {};
Andrew.BattlePortraitCursor.version = 1.03;

/*:
 * @plugindesc v1.03 Shows a cursor left of the active actor's portrait during
 * command input. Load below TAA_GameCursor and YEP plugins.
 * @author Andrew
 *
 * @param Gap
 * @desc Pixels between the cursor and the portrait. Negative overlaps.
 * @type number
 * @min -100
 * @default 0
 *
 * @help
 * The cursor appears while the actor command window is active, and hides
 * while you pick a skill, item or target. It uses the TAA_GameCursor pattern
 * set for Scene_Battle / Window_BattleStatus, or your default pattern.
 */

(function() {

    var src = document.currentScript.src;
    var filename = decodeURIComponent(src.split('/').pop()).replace(/\.js$/i, '');
    var gap = Number(PluginManager.parameters(filename)['Gap'] || 0);

    // Record where each portrait is actually drawn
    var _drawFace = Window_BattleStatus.prototype.drawFace;
    Window_BattleStatus.prototype.drawFace = function(name, index, x, y, width, height) {
        _drawFace.apply(this, arguments);
        width = width || Window_Base._faceWidth;
        height = height || Window_Base._faceHeight;
        var face = {
            x: Math.floor(x + Math.max(width - Window_Base._faceWidth, 0) / 2),
            y: Math.floor(y + Math.max(height - Window_Base._faceHeight, 0) / 2),
            width: Math.min(width, Window_Base._faceWidth),
            height: Math.min(height, Window_Base._faceHeight)
        };
        var cx = face.x + face.width / 2;
        for (var i = 0; i < this.maxItems(); i++) {
            var rect = this.itemRect(i);
            if (cx >= rect.x && cx < rect.x + rect.width) {
                this._andrewFaces = this._andrewFaces || [];
                this._andrewFaces[i] = face;
                break;
            }
        }
    };

    var _update = Scene_Battle.prototype.update;
    Scene_Battle.prototype.update = function() {
        _update.call(this);
        this.andrewUpdatePortraitCursor();
    };

    Scene_Battle.prototype.andrewUpdatePortraitCursor = function() {
        var command = this._actorCommandWindow;
        var status = this._statusWindow;
        var show = BattleManager.isInputting() && !!BattleManager.actor() &&
            !$gameMessage.isBusy() && command.active && command.isOpen() &&
            status.visible && status.isOpen();
        var cursor = this._andrewPortraitCursor;
        if (!show) {
            if (cursor) cursor.visible = false;
            return;
        }

        var pattern = $gameSystem.getCustomCursor('Scene_Battle', 'Window_BattleStatus');
        if (!cursor) {
            cursor = this._andrewPortraitCursor = new TAASpriteCursor(pattern);
            cursor.updateBitmap();
        } else {
            cursor.setNewPattern(pattern);
        }

        // Keep it above battle overlays but under the mouse cursor
        if (cursor.parent) this.removeChild(cursor);
        // TAA only raises its mouse cursor while it is enabled. Otherwise it
        // stays under the windows, so it can't be used as the insert point.
        var mouse = this.children.indexOf(this._taaGlobalCursor);
        var windows = this.children.indexOf(this._windowLayer);
        this.addChildAt(cursor, mouse > windows ? mouse : this.children.length);
        cursor.visible = true;

        var index = BattleManager.actor().index();
        var rect = status.itemRect(index);
        var face = (status._andrewFaces || [])[index] || rect;
        var pad = status.standardPadding();
        var faceX = -status.canvasToLocalX(0) + pad + face.x;
        var faceY = -status.canvasToLocalY(0) + pad + face.y;
        cursor.update(faceX, faceY, face.width, face.height);

        if (!cursor.bitmap) return;
        var turned = Math.abs(Math.sin(cursor.rotation)) > 0.7;
        var width = turned ? cursor.height : cursor.width;

        // Take the bounce and animation frame from the menu cursor, which has
        // already updated this frame, so the two always move together
        var master = this._taaGameCursor || cursor;
        var bounce = (master._currentX - master._centerX) || 0;
        cursor.y = cursor._centerY + ((master._currentY - master._centerY) || 0);
        var frames = cursor.getCurrentCursorData()._animatedCacheArray;
        if (master !== cursor && frames && frames.length &&
                master._operatingPattern === cursor._operatingPattern) {
            cursor._animatedCurrentIndex = master._animatedCurrentIndex;
            cursor._animatedCounter = master._animatedCounter;
            cursor.bitmap = frames[cursor._animatedCurrentIndex];
        }
        var x = faceX - gap - width * (1 - cursor.anchor.x) + bounce;
        // Never let the leftmost portrait push it off screen
        cursor.x = Math.max(x, width * cursor.anchor.x);
        // Used by Andrew_CursorBesideText to place the right-hand copy
        cursor._andrewSpan = { left: faceX, right: faceX + face.width, x: x };
    };

})();