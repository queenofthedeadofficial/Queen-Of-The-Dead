/*:
 * @plugindesc v1.0 | Maximum Level 10 and Maximum EXP 10,569.
 * @author OpenAI
 *
 * @help
 * Designed for RPG Maker MV.
 * Place below all YEP plugins.
 *
 * Maximum Level: 10
 * Maximum EXP: 10,569
 * Excess EXP is discarded.
 *
 * No configuration required.
 */

(function() {
    'use strict';

    var MAX_LEVEL = 10;
    var MAX_EXP = 10569;

    var actor = Game_Actor.prototype;
    var curve = actor.expForLevel;
    var initExp = actor.initExp;
    var changeExp = actor.changeExp;
    var levelUp = actor.levelUp;
    var extract = DataManager.extractSaveContents;

    function capped(value) {
        return Math.min(MAX_EXP, Math.max(0, Number(value) || 0));
    }

    actor.maxLevel = function() {
        return MAX_LEVEL;
    };

    actor.expForLevel = function(level) {
        if (level <= 1) return 0;
        if (level >= MAX_LEVEL) return MAX_EXP;

        var scale = curve.call(this, MAX_LEVEL - 1) >= MAX_EXP ?
            MAX_EXP / Math.max(MAX_EXP, curve.call(this, MAX_LEVEL)) : 1;

        var threshold = 0;

        for (var i = 2; i <= level; i++) {
            var target = Math.round(curve.call(this, i) * scale);

            threshold = Math.min(MAX_EXP - (MAX_LEVEL - i),
                Math.max(threshold + 1, target));
        }

        return threshold;
    };

    actor.initExp = function() {
        this._level = Math.min(MAX_LEVEL, this._level);
        return initExp.apply(this, arguments);
    };

    actor.changeExp = function(exp, show) {
        var args = Array.prototype.slice.call(arguments);
        args[0] = capped(exp);
        return changeExp.apply(this, args);
    };

    actor.levelUp = function() {
        if (this._level < MAX_LEVEL) {
            return levelUp.apply(this, arguments);
        }
    };

    DataManager.extractSaveContents = function(contents) {
        var result = extract.apply(this, arguments);

        $gameActors._data.forEach(function(a) {
            if (!a || !a._exp) return;

            Object.keys(a._exp).forEach(function(id) {
                if (typeof a._exp[id] === 'number') {
                    a._exp[id] = capped(a._exp[id]);
                }
            });

            var oldLevel = a._level;
            a._level = Math.min(a._level, MAX_LEVEL);

            var xp = capped(a.currentExp());

            if (xp < a.currentLevelExp() ||
                (!a.isMaxLevel() && xp >= a.nextLevelExp())) {
                a.changeExp(xp, false);
            } else if (oldLevel !== a._level) {
                a.refresh();
            }
        });

        return result;
    };

})();