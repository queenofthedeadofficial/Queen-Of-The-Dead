//=============================================================================
// Andrew_TransformLetterFix.js
//=============================================================================
// v1.00
//=============================================================================

/*:
 * @plugindesc v1.00 Stops enemy transforms from generating extra name
 * letters (B, C, ...) in the Turn Order Display and the combat logs.
 * @author Andrew
 *
 * @help
 * ============================================================================
 * Andrew_TransformLetterFix
 * ============================================================================
 * Companion to Andrew_KeepTransformState (works with vanilla transforms too).
 *
 * The problem
 * -----------
 * MV hands out enemy name letters (A, B, C) from a per-name counter that only
 * ever goes up. Every time an enemy transforms into a form with a different
 * name, its letter is cleared and the new name takes the NEXT letter from
 * that counter, even if no other enemy shares the name. After a couple of
 * transforms back and forth, "Cultist" becomes "Cultist B", then "Cultist C",
 * and the Turn Order Display (which draws the same letter) shows B, C, ...
 * on the enemy's icon.
 *
 * The fix
 * -------
 * Letters now reflect who is actually in the battle:
 *   - A new letter is the first one not already held by an enemy with that
 *     name (instead of "next number from a counter that never goes down").
 *   - The letter counter is rebuilt from the enemies that really hold
 *     letters, so only enemies that genuinely share a name get letters shown.
 *   - After a transform that changes the enemy's name, letters are refreshed
 *     right away and the Turn Order Display is redrawn.
 *
 * Results
 *   - A lone enemy that transforms keeps showing no letter, however many
 *     times it transforms.
 *   - An enemy that transforms away and back reclaims the letter it freed
 *     (A, B, A, B ... instead of A, B, C, D ...).
 *   - Battle setup produces exactly the same letters as vanilla.
 *   - As in vanilla, an enemy that was already showing a letter keeps it
 *     when other enemies change form.
 *
 * Because the Turn Order Display and the battle log both read the enemy's
 * normal name/letter data, nothing else needs changing.
 *
 * No parameters and no plugin commands. Active in every battle.
 *
 * Load Order
 * Load below YEP_X_TurnOrderDisplay and Andrew_KeepTransformState.
 *
 * Version history
 *   v1.00  Initial release.
 */

(function () {
    'use strict';

    window.Andrew = window.Andrew || {};
    Andrew.TLF = Andrew.TLF || {};
    Andrew.TLF.version = '1.00';

    //-------------------------------------------------------------------------
    // Letter assignment based on the current population
    //-------------------------------------------------------------------------
    function firstFreeLetter(table, used, count) {
        for (var i = 0; i < table.length; i++) {
            if (!used[table[i]]) return table[i];
        }
        // More enemies than letters: cycle, as vanilla does.
        return table[count % table.length];
    }

    function assignLetters(troop) {
        var table = troop.letterTable();
        var groups = {};
        troop.members().forEach(function (enemy) {
            var name = enemy.originalName();
            if (!groups[name]) groups[name] = [];
            groups[name].push(enemy);
        });

        // Rebuild the counter from who actually holds a letter right now.
        troop._namesCount = {};
        Object.keys(groups).forEach(function (name) {
            var group = groups[name];
            var used = {};
            var holders = 0;
            group.forEach(function (enemy) {
                if (!enemy.isLetterEmpty()) {
                    used[enemy._letter] = true;
                    holders++;
                }
            });
            group.forEach(function (enemy) {
                if (enemy.isAlive() && enemy.isLetterEmpty()) {
                    var letter = firstFreeLetter(table, used, holders);
                    enemy.setLetter(letter);
                    used[letter] = true;
                    holders++;
                }
            });
            troop._namesCount[name] = holders;
        });
    }

    // Letters are assigned first; the original function then only has to set
    // the plural flag (it reads the counter we just rebuilt), and any other
    // plugin's changes to makeUniqueNames still run.
    var _Game_Troop_makeUniqueNames = Game_Troop.prototype.makeUniqueNames;
    Game_Troop.prototype.makeUniqueNames = function () {
        assignLetters(this);
        _Game_Troop_makeUniqueNames.call(this);
    };

    //-------------------------------------------------------------------------
    // Refresh right after a name-changing transform
    //-------------------------------------------------------------------------
    function refreshTurnOrderDisplay() {
        var scene = SceneManager._scene;
        if (!scene || !scene._turnOrderDisplay) return;
        if (typeof BattleManager.refreshTurnOrderDisplay !== 'function') return;
        BattleManager.refreshTurnOrderDisplay();
    }

    var _Game_Enemy_transform = Game_Enemy.prototype.transform;
    Game_Enemy.prototype.transform = function (enemyId) {
        var oldName = this.originalName();
        _Game_Enemy_transform.apply(this, arguments);
        if (typeof $gameParty === 'undefined' || !$gameParty.inBattle()) return;
        if (this.originalName() === oldName) return;
        // Vanilla cleared this enemy's letter because the name changed.
        $gameTroop.makeUniqueNames();
        refreshTurnOrderDisplay();
    };
})();