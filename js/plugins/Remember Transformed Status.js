//=============================================================================
// Andrew_KeepTransformState.js
//=============================================================================
// v1.01
//=============================================================================

/*:
 * @plugindesc v1.01 Enemies remember HP, MP and states per form when they
 * transform during battle. Enabled per battle via plugin command.
 * @author Andrew
 *
 * @param Command Name
 * @text Command Name
 * @desc The plugin command word (no spaces).
 * @default KeepTransformState
 *
 * @param Carry States To New Forms
 * @text Carry States To New Forms
 * @type boolean
 * @on Carry over
 * @off Start clean
 * @desc When an enemy transforms into a form it has never been in during
 * this battle, should the old form's states carry over? (Vanilla does.)
 * @default false
 *
 * @help
 * ============================================================================
 * Andrew_KeepTransformState
 * ============================================================================
 * Gives every enemy a separate "health record" for each form it takes during
 * a battle.
 *
 *   - Transforming into a form the enemy has NOT been in this battle:
 *     the new form starts at full HP and full MP (and, by default, with no
 *     states).
 *   - Transforming into a form the enemy HAS been in this battle:
 *     that form returns with the exact HP, MP and states (including
 *     remaining turns) it had when the enemy left it.
 *
 * Example: Enemy A is at 50% HP and transforms into Enemy B. B appears at
 * full HP. When B later transforms back into A, A is at 50% HP again.
 *
 * The record is kept per enemy (per troop member), so two copies of the same
 * enemy each track their own forms independently.
 *
 * ============================================================================
 * Plugin Commands
 * ============================================================================
 * Run this at the START of battle (e.g. a troop event page set to
 * "Battle" span with no condition, or the first page of the troop):
 *
 *   KeepTransformState
 *   KeepTransformState on
 *       Turns the behavior on for the rest of this battle.
 *
 *   KeepTransformState off
 *       Turns it off again (enemies transform the vanilla way).
 *
 * The setting resets at the start of every battle, so the command must be run
 * in each troop that should use it. Only transforms that happen while it is
 * on are tracked.
 *
 * ============================================================================
 * Compatibility / Load Order
 * ============================================================================
 * Standalone. Wraps Game_Enemy.prototype.transform, so it works with the
 * Enemy Transform event command and anything else that calls transform().
 * Load it BELOW the YEP plugins (especially YEP_BattleEngineCore,
 * YEP_BuffsStatesCore and YEP_AutoPassiveStates) so it runs outside their
 * own transform/refresh handling.
 *
 * States are copied directly (not re-applied), so YEP_BuffsStatesCore's
 * apply/remove effects do not fire again on restore. If YEP_BuffsStatesCore
 * is present, its per-state origin data is saved and restored as well.
 *
 * Version history
 *   v1.01  Fixed crash: removed a call to $gameTemp.requestBattleRefresh(),
 *          which does not exist in MV.
 *   v1.00  Initial release.
 */

(function () {
    'use strict';

    window.Andrew = window.Andrew || {};
    Andrew.KTS = Andrew.KTS || {};
    Andrew.KTS.version = '1.01';

    //-------------------------------------------------------------------------
    // Parameters (filename is self-detected so renaming the file is safe)
    //-------------------------------------------------------------------------
    var fileName = (function () {
        var src = (document.currentScript && document.currentScript.src) || '';
        var m = decodeURIComponent(src).match(/([^\/\\]+)\.js(?:\?.*)?$/);
        return m ? m[1] : 'Andrew_KeepTransformState';
    })();
    var params = PluginManager.parameters(fileName);

    var COMMAND_NAME = String(params['Command Name'] || 'KeepTransformState').trim();
    var CARRY_STATES = String(params['Carry States To New Forms']).toLowerCase() === 'true';

    //-------------------------------------------------------------------------
    // Per-battle on/off flag
    //-------------------------------------------------------------------------
    Andrew.KTS.active = function () {
        return !!BattleManager._andrewKeepTransformState;
    };

    Andrew.KTS.setActive = function (value) {
        BattleManager._andrewKeepTransformState = !!value;
    };

    var _BattleManager_initMembers = BattleManager.initMembers;
    BattleManager.initMembers = function () {
        _BattleManager_initMembers.call(this);
        this._andrewKeepTransformState = false;
    };

    //-------------------------------------------------------------------------
    // Plugin command
    //-------------------------------------------------------------------------
    var _Game_Interpreter_pluginCommand = Game_Interpreter.prototype.pluginCommand;
    Game_Interpreter.prototype.pluginCommand = function (command, args) {
        _Game_Interpreter_pluginCommand.call(this, command, args);
        if (String(command).toLowerCase() === COMMAND_NAME.toLowerCase()) {
            var arg = String((args && args[0]) || 'on').toLowerCase();
            Andrew.KTS.setActive(!(arg === 'off' || arg === 'false' || arg === '0'));
        }
    };

    //-------------------------------------------------------------------------
    // Snapshot helpers
    //-------------------------------------------------------------------------
    function takeSnapshot(enemy) {
        return {
            hp: enemy._hp,
            mp: enemy._mp,
            states: enemy._states.slice(),
            turns: Object.assign({}, enemy._stateTurns),
            // YEP_BuffsStatesCore tracks who applied each state
            origin: enemy._stateOrigin ? Object.assign({}, enemy._stateOrigin) : null
        };
    }

    function setStates(enemy, states, turns, origin) {
        enemy._states = states.slice();
        enemy._stateTurns = Object.assign({}, turns);
        if ('_stateOrigin' in enemy) {
            enemy._stateOrigin = origin ? Object.assign({}, origin) : {};
        }
    }

    function restoreSnapshot(enemy, snap) {
        setStates(enemy, snap.states, snap.turns, snap.origin);
        // Set raw values BEFORE refresh so refresh clamps them against the
        // restored form's max values and syncs the death state, without
        // triggering die() (which would wipe the states we just restored).
        enemy._hp = snap.hp;
        enemy._mp = snap.mp;
        enemy.refresh();
    }

    function startFresh(enemy) {
        if (!CARRY_STATES) {
            setStates(enemy, [], {}, null);
        }
        // Keep HP above 0 during the first refresh so no death-state
        // side effects fire, then fill to the new form's real maximums.
        enemy._hp = 1;
        enemy.refresh();
        enemy._hp = enemy.mhp;
        enemy._mp = enemy.mmp;
        enemy.refresh();
    }

    //-------------------------------------------------------------------------
    // Game_Enemy.transform
    //-------------------------------------------------------------------------
    var _Game_Enemy_transform = Game_Enemy.prototype.transform;
    Game_Enemy.prototype.transform = function (enemyId) {
        var track = Andrew.KTS.active() && $gameParty.inBattle() &&
            enemyId !== this._enemyId;

        if (!track) {
            _Game_Enemy_transform.call(this, enemyId);
            return;
        }

        if (!this._andrewFormMemory) this._andrewFormMemory = {};

        // Remember the form being left.
        this._andrewFormMemory[this._enemyId] = takeSnapshot(this);

        // Let vanilla + YEP do the actual transform (name, sprite, actions,
        // passive-state cache refresh, etc.).
        _Game_Enemy_transform.call(this, enemyId);

        // Then apply the target form's record, or start it fresh.
        var snap = this._andrewFormMemory[enemyId];
        if (snap) {
            restoreSnapshot(this, snap);
        } else {
            startFresh(this);
        }
    };
})();