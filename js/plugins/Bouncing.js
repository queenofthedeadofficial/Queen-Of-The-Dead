/*:
 * @plugindesc v1.00 While a switch is on, the player's actors can't use anything that targets enemies.
 * @author Andrew
 *
 * @param Switch ID
 * @type switch
 * @default 605
 *
 * @param Block Items
 * @desc Also block items that target enemies.
 * @type boolean
 * @default true
 *
 * @help
 * While the switch is on in battle, actors cannot use any skill (including
 * Attack) whose database Scope is an enemy scope. Those commands are greyed
 * out, and ones already queued when the switch turns on do not execute.
 *
 * Skills that target allies or the user, or have no target, work normally.
 * Enemies, event "Force Action" commands and confused actors are unaffected.
 *
 * Load at the bottom of the plugin list.
 * No plugin commands.
 */

(function() {
    'use strict';

    var src = document.currentScript ? document.currentScript.src : '';
    var fileName = src ? decodeURIComponent(src.split('/').pop().replace(/\.js$/i, ''))
                       : 'Invincible';
    var params = PluginManager.parameters(fileName);

    var switchId = Number(params['Switch ID'] || 605);
    var blockItems = String(params['Block Items'] || 'true') !== 'false';

    function isBlocked(battler, item) {
        if (!battler || !item || !battler.isActor()) return false;
        if (!$gameParty.inBattle() || !$gameSwitches.value(switchId)) return false;
        if (battler.isConfused()) return false;
        if (!blockItems && DataManager.isItem(item)) return false;
        // Scopes 1-6 are the enemy scopes.
        return item.scope >= 1 && item.scope <= 6;
    }

    // Covers the Attack command, queued actions and auto-battle.
    var _canUse = Game_BattlerBase.prototype.canUse;
    Game_BattlerBase.prototype.canUse = function(item) {
        if (isBlocked(this, item)) return false;
        return _canUse.call(this, item);
    };

    // The skill and item lists, in case another plugin enables rows its own way.
    var _skillEnabled = Window_BattleSkill.prototype.isEnabled;
    Window_BattleSkill.prototype.isEnabled = function(item) {
        if (isBlocked(this._actor, item)) return false;
        return _skillEnabled.call(this, item);
    };

    var _itemEnabled = Window_BattleItem.prototype.isEnabled;
    Window_BattleItem.prototype.isEnabled = function(item) {
        if (isBlocked(BattleManager.actor(), item)) return false;
        return _itemEnabled.call(this, item);
    };
})();