/*:
 * @plugindesc v1.00 Temporary: logs each battle action to the F8 console.
 * @author Andrew
 *
 * @help
 * Load at the bottom of the plugin list. Remove after testing.
 */

(function() {
    'use strict';

    function fireSwitches() {
        return [711, 712, 713, 714].filter(function(id) {
            return $gameSwitches.value(id);
        }).join(',') || 'none';
    }

    function log(text) {
        console.log('[FireDebug] ' + text + ' | fire switches on: ' + fireSwitches());
    }

    var _processTurn = BattleManager.processTurn;
    BattleManager.processTurn = function() {
        var subject = this._subject;
        var action = subject && subject.currentAction();
        if (action && action.item()) {
            log('TURN ' + subject.name() + ' -> ' + action.item().name +
                ' (id ' + action.item().id + '), target index ' + action._targetIndex +
                ', usable ' + subject.canUse(action.item()));
        }
        _processTurn.call(this);
    };

    var _startAction = BattleManager.startAction;
    BattleManager.startAction = function() {
        _startAction.call(this);
        var names = (this._targets || []).map(function(t) { return t.name(); });
        log('START targets: ' + (names.join(', ') || 'NONE'));
    };

    var _apply = Game_Action.prototype.apply;
    Game_Action.prototype.apply = function(target) {
        _apply.call(this, target);
        var r = target.result();
        log('APPLY to ' + target.name() + ': hit ' + r.isHit() +
            ', HP damage ' + r.hpDamage);
    };

    var _setValue = Game_Switches.prototype.setValue;
    Game_Switches.prototype.setValue = function(id, value) {
        if (id >= 711 && id <= 714) log('SWITCH ' + id + ' set to ' + value);
        _setValue.call(this, id, value);
    };
})();