//=============================================================================
// Andrew_SkillStateBonus.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_SkillStateBonus = true;

//=============================================================================
/*:
 * @plugindesc v1.00 Flat bonus damage for certain skills against enemies
 * that have certain states.
 * @author Andrew
 *
 * @param Skill Bonuses
 * @desc skillId:bonus pairs, separated by commas.
 * @default 406:2, 394:4
 *
 * @param State IDs
 * @desc The enemy needs at least one of these states.
 * @default 68, 69
 *
 * @help
 * The bonus is added once (even with both states), after all damage
 * calculations. Works with HP/MP damage and drain. Each hit of a multi-hit
 * skill gets it. Load below the YEP plugins.
 */
//=============================================================================

(function() {

    var script = document.currentScript;
    var filename = script
        ? decodeURIComponent(script.src.split('/').pop()).replace(/\.js$/i, '')
        : 'Andrew_SkillStateBonus';
    var params = PluginManager.parameters(filename);

    var bonuses = {};
    String(params['Skill Bonuses'] || '406:2, 394:4').split(',').forEach(function(pair) {
        var parts = pair.split(':');
        if (parts.length === 2) bonuses[Number(parts[0])] = Number(parts[1]);
    });

    var stateIds = String(params['State IDs'] || '68, 69').split(',').map(Number);

    var _makeDamageValue = Game_Action.prototype.makeDamageValue;
    Game_Action.prototype.makeDamageValue = function(target, critical) {
        var value = _makeDamageValue.call(this, target, critical);
        var item = this.item();
        if (!item || !DataManager.isSkill(item) || !bonuses[item.id]) return value;
        if (!target.isEnemy() || !(this.isDamage() || this.isDrain())) return value;
        var affected = stateIds.some(function(id) {
            return target.isStateAffected(id);
        });
        return affected ? value + bonuses[item.id] : value;
    };

})();