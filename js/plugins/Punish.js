//=============================================================================
// Andrew_PunishDebuff.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_PunishDebuff = true;

var Andrew = Andrew || {};
Andrew.PunishDebuff = Andrew.PunishDebuff || {};

//=============================================================================
/*:
 * @plugindesc v1.01 <Punish> skills deal bonus typeless damage to enemies
 * that have a <Debuff> state.
 * @author Andrew
 *
 * @param Bonus Damage
 * @desc Typeless damage for a plain <Punish> tag. <Punish X> uses X.
 * @default 1
 *
 * @param Per Debuff State
 * @type boolean
 * @desc false: bonus applies once. true: bonus applies once for each
 * <Debuff> state on the enemy.
 * @default true
 *
 * @help
 * Skill notetag:  <Punish>      (uses Bonus Damage, default 1)
 *                 <Punish X>    (X damage, e.g. <Punish 3>)
 * State notetag:  <Debuff>
 *
 * When a <Punish> skill hits an enemy that has at least one <Debuff> state,
 * the bonus (per <Debuff> state by default) is added after the damage formula, element rate, defense rates,
 * critical, variance and guard, so none of them change it.
 *
 * - Works with HP/MP damage and drain, not recovery.
 * - Each hit of a multi-hit skill gets the bonus.
 * - States are checked at the moment each hit's damage is calculated.
 *
 * Load below the YEP plugins.
 */
//=============================================================================

(function() {

    var script = document.currentScript;
    var filename = script
        ? decodeURIComponent(script.src.split('/').pop()).replace(/\.js$/i, '')
        : 'Andrew_PunishDebuff';
    var params = PluginManager.parameters(filename);

    var bonus = Number(params['Bonus Damage'] || 1);
    var perState = String(params['Per Debuff State']).toLowerCase() !== 'false';

    var punishTag = /<Punish(?:\s+(\d+))?\s*>/i;
    var debuffTag = /<Debuff>/i;

    Andrew.PunishDebuff.bonusFor = function(action, target) {
        var item = action.item();
        if (!item || !DataManager.isSkill(item)) return 0;
        var tag = item.note.match(punishTag);
        if (!tag) return 0;
        var amount = tag[1] ? Number(tag[1]) : bonus;
        if (!target.isEnemy()) return 0;
        if (!action.isDamage() && !action.isDrain()) return 0;
        var count = target.states().filter(function(state) {
            return state && debuffTag.test(state.note);
        }).length;
        if (count === 0) return 0;
        return perState ? amount * count : amount;
    };

    var _Game_Action_makeDamageValue = Game_Action.prototype.makeDamageValue;
    Game_Action.prototype.makeDamageValue = function(target, critical) {
        var value = _Game_Action_makeDamageValue.call(this, target, critical);
        return value + Andrew.PunishDebuff.bonusFor(this, target);
    };

})();