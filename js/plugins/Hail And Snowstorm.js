//=============================================================================
// Andrew_EnemySwitchStates.js
//=============================================================================
/*:
 * @plugindesc v1.01 While a switch is on, all enemies perpetually gain a state. Switches reset at battle end.
 * @author Andrew
 *
 * @param Switch A
 * @type switch
 * @desc While this switch is on, all enemies gain State A.
 * @default 698
 *
 * @param State A
 * @type state
 * @desc State applied to all enemies while Switch A is on.
 * @default 383
 *
 * @param Switch B
 * @type switch
 * @desc While this switch is on, all enemies gain State B.
 * @default 699
 *
 * @param State B
 * @type state
 * @desc State applied to all enemies while Switch B is on.
 * @default 384
 *
 * @param Reset Switches
 * @type boolean
 * @on Yes
 * @off No
 * @desc Turn Switch A and Switch B off at the end of every battle.
 * @default true
 *
 * @param Remove When Off
 * @type boolean
 * @on Yes
 * @off No
 * @desc Remove the state from enemies when its switch is turned off mid-battle.
 * @default false
 *
 * @help
 * Andrew_EnemySwitchStates v1.01 (standalone, YEP-compatible)
 *
 * While Switch A is on, every enemy perpetually has State A. While Switch B
 * is on, every enemy perpetually has State B. "Perpetually" means that if the
 * state is removed (dispelled, expired, etc.) it is re-applied immediately.
 *
 * The states are (re)applied immediately when:
 *  - the switch is turned on mid-battle,
 *  - an enemy transforms,
 *  - an enemy is created, appears, or is revived,
 *  - the battle starts,
 *  - the enemy's states are refreshed for any reason.
 *
 * Both switches are turned off at the end of every battle (victory, defeat,
 * escape, abort).
 *
 * Dead enemies cannot gain states; they get them back if revived.
 * Load below the YEP plugins.
 */

var Andrew = Andrew || {};
Andrew.EnemySwitchStates = Andrew.EnemySwitchStates || {};

(function() {
    'use strict';

    // Self-detecting filename so PluginManager.parameters() always matches.
    var src = (document.currentScript && document.currentScript.src) || '';
    var fileName = decodeURIComponent(src.substring(src.lastIndexOf('/') + 1)).replace(/\.js$/i, '');
    var params = PluginManager.parameters(fileName || 'Andrew_EnemySwitchStates');

    var PAIRS = [
        { switchId: Number(params['Switch A'] || 698), stateId: Number(params['State A'] || 383) },
        { switchId: Number(params['Switch B'] || 699), stateId: Number(params['State B'] || 384) }
    ];
    var RESET_SWITCHES = String(params['Reset Switches'] || 'true') === 'true';
    var REMOVE_WHEN_OFF = String(params['Remove When Off'] || 'false') === 'true';

    //-------------------------------------------------------------------------
    // Core: apply states to one enemy
    //-------------------------------------------------------------------------
    Game_Enemy.prototype.andrewApplySwitchStates = function() {
        if (this._andrewESApplying) return;
        if (!$gameSwitches || !this.isAlive()) return;
        this._andrewESApplying = true;
        try {
            PAIRS.forEach(function(p) {
                if (p.switchId <= 0 || p.stateId <= 0) return;
                var on = $gameSwitches.value(p.switchId);
                if (on && !this.isStateAffected(p.stateId)) {
                    this.addState(p.stateId);
                } else if (!on && REMOVE_WHEN_OFF && this.isStateAffected(p.stateId)) {
                    this.removeState(p.stateId);
                }
            }, this);
        } finally {
            this._andrewESApplying = false;
        }
    };

    Andrew.EnemySwitchStates.refreshAll = function() {
        if (!$gameParty || !$gameParty.inBattle() || !$gameTroop) return;
        $gameTroop.members().forEach(function(enemy) {
            enemy.andrewApplySwitchStates();
        });
    };

    //-------------------------------------------------------------------------
    // Hooks on Game_Enemy
    //-------------------------------------------------------------------------
    // Any refresh (also fired by transform, state removal, revive, etc.)
    var _Game_Enemy_refresh = Game_Enemy.prototype.refresh;
    Game_Enemy.prototype.refresh = function() {
        _Game_Enemy_refresh.call(this);
        this.andrewApplySwitchStates();
    };

    // Transform (explicit, in case another plugin changes the refresh path)
    var _Game_Enemy_transform = Game_Enemy.prototype.transform;
    Game_Enemy.prototype.transform = function(enemyId) {
        _Game_Enemy_transform.call(this, enemyId);
        this.andrewApplySwitchStates();
    };

    // Creation / reinforcement
    var _Game_Enemy_setup = Game_Enemy.prototype.setup;
    Game_Enemy.prototype.setup = function(enemyId, x, y) {
        _Game_Enemy_setup.call(this, enemyId, x, y);
        this.andrewApplySwitchStates();
    };

    // Hidden enemy appearing
    var _Game_Enemy_appear = Game_Enemy.prototype.appear;
    Game_Enemy.prototype.appear = function() {
        _Game_Enemy_appear.call(this);
        this.andrewApplySwitchStates();
    };

    // Battle start
    var _Game_Enemy_onBattleStart = Game_Enemy.prototype.onBattleStart;
    Game_Enemy.prototype.onBattleStart = function() {
        _Game_Enemy_onBattleStart.call(this);
        this.andrewApplySwitchStates();
    };

    //-------------------------------------------------------------------------
    // Switch changes mid-battle apply immediately
    //-------------------------------------------------------------------------
    var _Game_Switches_onChange = Game_Switches.prototype.onChange;
    Game_Switches.prototype.onChange = function() {
        _Game_Switches_onChange.call(this);
        Andrew.EnemySwitchStates.refreshAll();
    };

    //-------------------------------------------------------------------------
    // Reset switches at battle end
    //-------------------------------------------------------------------------
    function resetSwitches() {
        if (!RESET_SWITCHES || !$gameSwitches) return;
        PAIRS.forEach(function(p) {
            if (p.switchId > 0) $gameSwitches.setValue(p.switchId, false);
        });
    }

    // End: victory, defeat, escape and abort all route through endBattle
    var _BattleManager_endBattle = BattleManager.endBattle;
    BattleManager.endBattle = function(result) {
        _BattleManager_endBattle.call(this, result);
        resetSwitches();
    };

})();