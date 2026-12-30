/*:
 * @plugindesc v1.06 Makes the battle help window transparent while it shows an enemy's name or during any target selection.
 * @author Andrew
 *
 * @help
 * In battle, when the top help window is showing only an enemy's name, its
 * background and frame are hidden. The name text stays visible.
 * For any other text (skill descriptions, actor names and so on) the window
 * looks as normal.
 *
 * The window is also always transparent while you choose targets for a
 * skill, item or attack (single, all enemies, all allies and so on),
 * whatever text the help window is showing at that point.
 *
 * Screens opened from the party command list (enemy scanner, status) keep
 * the normal window background.
 *
 * Load below the YEP plugins.
 * No plugin parameters or plugin commands.
 *
 * Debugging: set DEBUG to true in the script to log target-selection state
 * changes to the console (F8).
 */

(function() {
    'use strict';

    var DEBUG = false;

    function isEnemyName(text) {
        if (!(SceneManager._scene instanceof Scene_Battle)) return false;
        // Strip text codes such as \C[2] or \I[5] before comparing.
        var plain = String(text)
            .replace(/(\\|\x1b)[A-Za-z]+(\[[^\]]*\]|<[^>]*>)?/g, '')
            .trim();
        if (!plain) return false;
        return $gameTroop.members().some(function(enemy) {
            return enemy.name() === plain;
        });
    }

    // True while the player is picking targets for any action. The target
    // windows are only shown or active during selection, so either signal
    // counts. Does not depend on the skill scope.
    var _lastTargeting = false;
    function isTargetSelection() {
        var scene = SceneManager._scene;
        var result = false;
        if (scene instanceof Scene_Battle) {
            var enemyWin = scene._enemyWindow;
            var actorWin = scene._actorWindow;
            result = !!((enemyWin && (enemyWin.active || enemyWin.visible)) ||
                        (actorWin && (actorWin.active || actorWin.visible)));
        }
        if (DEBUG && result !== _lastTargeting) {
            _lastTargeting = result;
            console.log('[Nameplate] target selection:', result,
                'enemy', scene._enemyWindow && scene._enemyWindow.active,
                scene._enemyWindow && scene._enemyWindow.visible,
                'actor', scene._actorWindow && scene._actorWindow.active,
                scene._actorWindow && scene._actorWindow.visible);
        }
        return result;
    }

    // True on the party command list and in any screen opened from it,
    // because no actor is selected for input then.
    function isPartyCommandScreen() {
        return SceneManager._scene instanceof Scene_Battle &&
            BattleManager.isInputting() && !BattleManager.actor();
    }

    function shouldBeTransparent(win) {
        return !!(win._andrewNameplate || isTargetSelection()) &&
            !isPartyCommandScreen();
    }

    function applyBackground(win, text) {
        if (!(win instanceof Window_Help)) return;
        win._andrewNameplate = isEnemyName(text);
    }

    var _Window_Help_drawText = Window_Help.prototype.drawText;
    Window_Help.prototype.drawText = function(text) {
        applyBackground(this, text);
        _Window_Help_drawText.apply(this, arguments);
    };

    var _Window_Help_drawTextEx = Window_Help.prototype.drawTextEx;
    Window_Help.prototype.drawTextEx = function(text) {
        applyBackground(this, text);
        return _Window_Help_drawTextEx.apply(this, arguments);
    };

    // Status and enemy scanner screens: force them opaque right before they
    // are drawn, so this wins over other plugins that clear their background.
    var statusClass = /InBattleStatus|EnemyBattle|EnemyStatus/;

    function isStatusWindow(win) {
        // State lists are drawn on top of a status window, so YEP keeps
        // them transparent. Leave them alone.
        var name = win.constructor.name;
        return statusClass.test(name) && !/StateList/.test(name);
    }

    function isStatusScreenOpen(node) {
        return (node.children || []).some(function(child) {
            if (!child.visible) return false;
            if (isStatusWindow(child) && child.openness > 0) return true;
            return isStatusScreenOpen(child);
        });
    }

    // Runs right before drawing, so the result wins over any other plugin
    // that changes the window's opacity or background type in between.
    // The transparent rule is checked first, so a status-style window that
    // happens to be open can't make the help box opaque during targeting.
    var _Window_Base_updateTransform = Window_Base.prototype.updateTransform;
    Window_Base.prototype.updateTransform = function() {
        var scene = SceneManager._scene;
        if (scene instanceof Scene_Battle) {
            if (this instanceof Window_Help && shouldBeTransparent(this)) {
                this.opacity = 0;
                this._andrewCleared = true;
            } else if (this instanceof Window_Help && this._andrewCleared &&
                    !isStatusScreenOpen(scene)) {
                // Give back the normal look once the transparent case ends.
                this._andrewCleared = false;
                this.opacity = 255;
            } else if (isStatusWindow(this) ||
                    (this instanceof Window_Help && isStatusScreenOpen(scene))) {
                this.opacity = 255;
            }
        }
        _Window_Base_updateTransform.apply(this, arguments);
    };
})();