/*:
 * @plugindesc v1.1 - Disables native window cursor rendering globally.
 * @author Andrew
 *
 * @help
 * RPG Maker MV
 *
 * Designed for compatibility with Yanfly Engine Plugins.
 * Place below all YEP and custom menu cursor plugins.
 *
 * Preserves cursor rectangles, selection logic, and custom
 * cursor positioning without modifying Window.png.
 */

var Imported = Imported || {};
Imported.GlobalTransparentCursor = true;

(function() {
    "use strict";

    function hideNativeCursor(window) {
        var sprite = window._windowCursorSprite;
        if (sprite) {
            sprite.renderable = false;
            sprite.alpha = 0;
        }
    }

    var _createAllParts = Window.prototype._createAllParts;
    Window.prototype._createAllParts = function() {
        _createAllParts.apply(this, arguments);
        hideNativeCursor(this);
    };

    var _refreshCursor = Window.prototype._refreshCursor;
    Window.prototype._refreshCursor = function() {
        _refreshCursor.apply(this, arguments);
        hideNativeCursor(this);
    };

    var _updateTransform = Window.prototype.updateTransform;
    Window.prototype.updateTransform = function() {
        _updateTransform.apply(this, arguments);
        hideNativeCursor(this);
    };

})();