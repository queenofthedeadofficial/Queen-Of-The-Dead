/*:
 * @plugindesc v1.04 Enemy gauges show only "HP" and current HP, centered, with no bar.
 * @author Andrew
 *
 * @param Spacing
 * @desc Pixels between the "HP" label and the current HP number.
 * @default 8
 *
 * @param HP Color
 * @desc Color of the "HP" label, as a hex code.
 * @default #0ed145
 *
 * @help
 * Requires YEP_X_VisualHpGauge. The changes are applied at boot, after all
 * plugins have loaded, so they override other gauge styling in any order.
 * Only the floating enemy gauges are changed. Actor gauges and other windows
 * look as before.
 *
 * No plugin commands.
 */

(function() {
    'use strict';

    var filename = document.currentScript.src.split('/').pop().replace(/\.js$/i, '');
    var params = PluginManager.parameters(decodeURIComponent(filename));
    var SPACING = params['Spacing'] ? Number(params['Spacing']) || 0 : 8;

    var LABEL_COLOR = String(params['HP Color'] || '#0ed145');

    function install() {
        if (typeof Window_VisualHPGauge === 'undefined') {
            console.warn(filename + ': YEP_X_VisualHpGauge is not enabled.');
            return;
        }

        var proto = Window_VisualHPGauge.prototype;

        function isEnemyGauge(win) {
            return !!(win._battler && win._battler.isEnemy());
        }

        // No bar under enemy HP.
        var _drawGauge = proto.drawGauge;
        proto.drawGauge = function() {
            if (isEnemyGauge(this)) return;
            _drawGauge.apply(this, arguments);
        };

        // "HP 170" drawn as one group in the middle of the window.
        var _drawActorHp = proto.drawActorHp;
        proto.drawActorHp = function(actor, x, y, width) {
            if (!isEnemyGauge(this)) {
                _drawActorHp.apply(this, arguments);
                return;
            }
            var label = TextManager.hpA;
            var value = (window.Yanfly && Yanfly.Util && Yanfly.Util.toGroup) ?
                Yanfly.Util.toGroup(actor.hp) : String(actor.hp);
            var labelWidth = this.textWidth(label);
            var valueWidth = this.textWidth(value);
            var total = labelWidth + SPACING + valueWidth;
            var left = Math.max(0, Math.floor((this.contentsWidth() - total) / 2));

            this.changeTextColor(LABEL_COLOR);
            this.drawText(label, left, y, labelWidth);
            this.changeTextColor(this.hpColor(actor));
            this.drawText(value, left + labelWidth + SPACING, y, valueWidth);
            this.resetTextColor();
        };
    }

    var _Scene_Boot_start = Scene_Boot.prototype.start;
    Scene_Boot.prototype.start = function() {
        install();
        _Scene_Boot_start.call(this);
    };
})();