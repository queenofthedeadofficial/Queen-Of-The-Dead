//=============================================================================
// Andrew_MarinFirstFightDeathSwitches.js
//=============================================================================

/*:
 * @plugindesc v1.02 Turns on specific switches when named enemies die, only in battles containing an enemy tagged <Marin 1st Fight>.
 * @author Andrew
 *
 * @help
 * ============================================================================
 * Andrew_MarinFirstFightDeathSwitches v1.02
 * ============================================================================
 * Standalone. No plugin parameters.
 *
 * The plugin is only active in a battle where at least one enemy in the
 * troop has this notetag in the Enemy database:
 *
 *   <Marin 1st Fight>
 *
 * While active, when an enemy dies its database name (without the A/B/C
 * letter suffix) is looked up in the table below and the matching switch is
 * turned ON:
 *
 *   Rose's Rat       -> 648
 *   Rose's Slime     -> 647
 *   Rose's Ghost     -> 649
 *   Rose's Firefly   -> 650
 *   Rose's Hyena     -> 652
 *   Rose's Bat       -> 653
 *   Rose's Wisp      -> 654
 *   Marin's Goblin   -> 656
 *   Marin's Lasher   -> 657
 *   Marin's Cirrus   -> 651
 *   Marin's Calcite  -> 655
 *
 * Notes:
 * - Names must match the database exactly (curly apostrophes are treated
 *   as straight ones).
 * - The name used is the enemy's name at the moment it dies, so a later
 *   Enemy Transform does not affect it.
 * - Switches are never turned off by this plugin.
 * - The "active" check is made once when the troop is set up.
 *
 * Debug: set DEBUG to false below to silence the console log (F8 in a
 * playtest opens the console). Every step is logged with the prefix
 * [MarinFF].
 *
 * To change the table, edit DEATH_SWITCHES below.
 */

(function() {
    'use strict';

    var TAG = 'Marin 1st Fight';
    var DEBUG = true;

    function log() {
        if (!DEBUG) return;
        var args = Array.prototype.slice.call(arguments);
        args.unshift('[MarinFF]');
        console.log.apply(console, args);
    }

    var DEATH_SWITCHES = {
        "Rose's Rat":     648,
        "Rose's Slime":   647,
        "Rose's Ghost":   649,
        "Rose's Firefly": 650,
        "Rose's Hyena":   652,
        "Rose's Bat":     653,
        "Rose's Wisp":    654,
        "Marin's Goblin": 656,
        "Marin's Lasher": 657,
        "Marin's Cirrus": 651,
        "Marin's Calcite": 655
    };

    function normalizeName(name) {
        return String(name || '').replace(/[\u2018\u2019]/g, "'").trim();
    }

    //-------------------------------------------------------------------------
    // Game_Troop: decide once per battle whether the tag is present
    //-------------------------------------------------------------------------

    var _Game_Troop_clear = Game_Troop.prototype.clear;
    Game_Troop.prototype.clear = function() {
        _Game_Troop_clear.call(this);
        this._andrewMarinFirstFight = false;
    };

    var _Game_Troop_setup = Game_Troop.prototype.setup;
    Game_Troop.prototype.setup = function(troopId) {
        _Game_Troop_setup.call(this, troopId);
        this._andrewMarinFirstFight = this.members().some(function(enemy) {
            var data = enemy.enemy();
            return !!(data && data.meta && data.meta[TAG]);
        });
        log('Troop', troopId, 'setup. Tag found:', this._andrewMarinFirstFight,
            '| members:', this.members().map(function(e) {
                var d = e.enemy();
                return '"' + e.originalName() + '" meta=' + JSON.stringify(d ? d.meta : null);
            }).join(' ; '));
    };

    //-------------------------------------------------------------------------
    // Game_Enemy: set the switch when the enemy dies
    //-------------------------------------------------------------------------

    function handleDeath(enemy, source, name) {
        var inBattle = $gameParty.inBattle();
        var active = $gameTroop._andrewMarinFirstFight;
        var switchId = DEATH_SWITCHES[name];
        log('Death via', source, '| name: "' + name + '"', '| inBattle:', inBattle,
            '| tag active:', active, '| switch:', switchId);
        if (!inBattle || !active) {
            log('  -> skipped (', !inBattle ? 'not in battle' : 'troop has no <' + TAG + '>', ')');
            return;
        }
        if (!switchId) {
            log('  -> skipped (no switch listed for this name)');
            return;
        }
        $gameSwitches.setValue(switchId, true);
        log('  -> Switch', switchId, 'turned ON. Value now:', $gameSwitches.value(switchId));
    }

    var _Game_Enemy_die = Game_Enemy.prototype.die;
    Game_Enemy.prototype.die = function() {
        var name = normalizeName(this.originalName());
        _Game_Enemy_die.call(this);
        handleDeath(this, 'die()', name);
    };

    // Backup: also react when the death state is added, in case another
    // plugin bypasses die().
    var _Game_Enemy_addNewState = Game_Enemy.prototype.addNewState;
    Game_Enemy.prototype.addNewState = function(stateId) {
        var name = normalizeName(this.originalName());
        _Game_Enemy_addNewState.call(this, stateId);
        if (stateId === this.deathStateId()) {
            handleDeath(this, 'addNewState(' + stateId + ')', name);
        }
    };

})();