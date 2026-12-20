//=============================================================================
// Andrew_SealedSkillLog.js
//=============================================================================

/*:
 * @plugindesc v1.01 Adds a combat log line when a battler tries to use a sealed skill type skill (or a sealed Attack).
 * @author Andrew
 *
 * @param Message
 * @text Log Message
 * @desc Text added to the battle log. %1 = battler name, %2 = skill name.
 * @default %1 tried to use %2, but couldn't!
 *
 * @param Include Attack
 * @text Include Attack
 * @desc Also log when the battler's Attack skill (skill 1 by default) is sealed.
 * @type boolean
 * @default true
 *
 * @param Wait Frames
 * @text Wait Frames
 * @desc Frames to pause after the message is shown (0 = no extra wait).
 * @type number
 * @min 0
 * @default 30
 *
 * @param Debug
 * @text Debug Console Log
 * @desc Print what the plugin sees to the F8 console.
 * @type boolean
 * @default false
 *
 * @help
 * ============================================================================
 * Andrew_SealedSkillLog v1.01
 * ============================================================================
 * When a battler's queued action can't be used because its skill type is
 * sealed (or, with Include Attack on, because the Attack skill itself is
 * sealed), vanilla MV drops the action silently. This plugin adds:
 *
 *   <Battler Name> tried to use <Skill Name>, but couldn't!
 *
 * v1.01:
 * - Attack (skill 1 / the battler's attackSkillId) is now covered. Attack has
 *   no skill type, so it is checked through isSkillSealed instead.
 * - Hooks are installed at Scene_Boot, so load order no longer matters.
 *
 * Forced actions are never blocked by seals, so they never log.
 * No plugin commands.
 */

(function() {
    'use strict';

    var scriptSrc = (document.currentScript && document.currentScript.src) || '';
    var pluginName = decodeURIComponent(scriptSrc.split('/').pop().replace(/\.js$/i, ''));
    var params = PluginManager.parameters(pluginName);
    if (!Object.keys(params).length) {
        params = PluginManager.parameters('Andrew_SealedSkillLog');
    }

    var messageFormat = String(params['Message'] || "%1 tried to use %2, but couldn't!");
    var includeAttack = String(params['Include Attack'] || 'true') === 'true';
    var waitFrames = Math.max(0, Number(params['Wait Frames'] || 0));
    var debug = String(params['Debug'] || 'false') === 'true';

    function dbg() {
        if (!debug) return;
        var args = ['[Andrew_SealedSkillLog]'].concat([].slice.call(arguments));
        console.log.apply(console, args);
    }

    var _processingTurn = false;

    function andrewSealReason(action) {
        var item = action.item();
        var subject = action.subject();
        if (!item || !subject || !DataManager.isSkill(item)) return false;
        if (item.stypeId > 0 && subject.isSkillTypeSealed(item.stypeId)) return true;
        if (includeAttack && item.id === subject.attackSkillId() &&
                subject.isSkillSealed(item.id)) return true;
        return false;
    }

    function andrewLogSealedSkill(action) {
        var item = action.item();
        var subject = action.subject();
        var logWindow = BattleManager._logWindow;
        if (!logWindow) return;
        action._andrewSealLogged = true;
        var text = messageFormat.format(subject.name(), item.name);
        dbg('logging:', text);
        logWindow.push('addText', text);
        if (waitFrames > 0) logWindow.push('wait', waitFrames);
    }

    // Install at Scene_Boot so we wrap the FINAL processTurn / isValid no
    // matter where this plugin sits in the load order.
    var _Scene_Boot_start = Scene_Boot.prototype.start;
    Scene_Boot.prototype.start = function() {
        Andrew_SealedSkillLog_install();
        _Scene_Boot_start.call(this);
    };

    var installed = false;
    function Andrew_SealedSkillLog_install() {
        if (installed) return;
        installed = true;

        var _processTurn = BattleManager.processTurn;
        BattleManager.processTurn = function() {
            _processingTurn = true;
            try {
                _processTurn.call(this);
            } finally {
                _processingTurn = false;
            }
        };

        var _isValid = Game_Action.prototype.isValid;
        Game_Action.prototype.isValid = function() {
            var valid = _isValid.call(this);
            if (_processingTurn && !this._andrewSealLogged) {
                dbg('isValid in processTurn:', this.subject() && this.subject().name(),
                    this.item() && this.item().name, 'valid =', valid);
                if (!valid && andrewSealReason(this)) andrewLogSealedSkill(this);
            }
            return valid;
        };

        var _wait = Window_BattleLog.prototype.wait;
        Window_BattleLog.prototype.wait = function(frames) {
            if (typeof frames === 'number' && frames > 0) {
                this._waitCount = frames;
            } else {
                _wait.call(this);
            }
        };
    }

})();