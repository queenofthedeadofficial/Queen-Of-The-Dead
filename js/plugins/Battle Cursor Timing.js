//=============================================================================
// Andrew_CursorTiming.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_CursorTiming = true;
var Andrew = Andrew || {};
Andrew.CursorTiming = Andrew.CursorTiming || {};
Andrew.CursorTiming.version = 1.00;

/*:
 * @plugindesc v1.00 Times TAA_GameCursor bounce and animation by the clock, so
 * all scenes run at the same speed. Load below TAA_GameCursor.
 * @author Andrew
 *
 * @help
 * Uses each pattern's bounce and animation speed settings, counted as 60ths
 * of a second. No parameters or plugin commands.
 */

(function() {

    function tick() {
        return Math.floor(performance.now() * 60 / 1000);
    }

    var _update = TAASpriteCursor.prototype.update;
    TAASpriteCursor.prototype.update = function(x, y, width, height, rect) {
        var data = this.getCurrentCursorData();
        var speed = data && data._bounceSettings ?
            Number(data._bounceSettings.speed) : 0;
        if (speed > 0) {
            // One full bounce is (2 * speed + 1) steps in TAA_GameCursor
            this._bounceCounter = tick() % (2 * speed + 1);
        }
        _update.apply(this, arguments);
    };

    TAASpriteCursor.prototype.updateAnimation = function() {
        var data = this.getCurrentCursorData();
        if (!data || data._type !== 2) return;
        var frames = data._animatedCacheArray;
        if (!frames || !frames.length) return;
        var speed = Math.max(1, Number(this._animatedSpeed) || 1);
        var count = data._animatedMaxFrames || frames.length;
        this._animatedCurrentIndex = Math.floor(tick() / speed) % count;
        this.bitmap = frames[this._animatedCurrentIndex];
    };

})();