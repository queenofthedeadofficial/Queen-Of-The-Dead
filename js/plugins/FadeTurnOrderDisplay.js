//=============================================================================
// Andrew_TurnOrderStatusFade.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_TurnOrderStatusFade = true;
var Andrew = Andrew || {};
Andrew.TurnOrderStatusFade = Andrew.TurnOrderStatusFade || {};
Andrew.TurnOrderStatusFade.version = 1.00;

/*:
 * @plugindesc v1.00 Fades the YEP turn order out while a battle status screen
 * is open and back in when it closes.
 * @author Andrew
 *
 * @param Fade Frames
 * @type number
 * @min 1
 * @desc Length of each fade. 60 = one second.
 * @default 32
 *
 * @param Include Enemy Status
 * @type boolean
 * @desc Also fade for the ADRI_InBattleEnemyStatus screen.
 * @default true
 *
 * @help
 * For YEP_X_TurnOrderDisplay with YEP_X_InBattleStatus. Load below them.
 */

(function() {

    var src = document.currentScript.src;
    var filename = decodeURIComponent(src.split('/').pop()).replace(/\.js$/i, '');
    var params = PluginManager.parameters(filename);
    var frames = Math.max(1, Number(params['Fade Frames'] || 32));
    var enemyToo = params['Include Enemy Status'] !== 'false';

    function isStatusOpen() {
        var scene = SceneManager._scene;
        var lists = [scene._inBattleStateList, scene._inBattleStatusWindow];
        if (enemyToo) lists.push(scene._inBattleEnemyStateList);
        return lists.some(function(win) {
            return !!win && win.visible;
        });
    }

    var _bootStart = Scene_Boot.prototype.start;
    Scene_Boot.prototype.start = function() {
        if (typeof Window_TurnOrderIcon !== 'undefined') {
            var _update = Window_TurnOrderIcon.prototype.update;
            Window_TurnOrderIcon.prototype.update = function() {
                _update.call(this);
                // Fades the whole icon, separately from YEP's own opacity
                var step = 1 / frames;
                this.alpha = isStatusOpen() ?
                    Math.max(0, this.alpha - step) :
                    Math.min(1, this.alpha + step);
            };
        }
        _bootStart.call(this);
    };

})();