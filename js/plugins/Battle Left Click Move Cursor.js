//=============================================================================
// Andrew_ClickActorSelect.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_ClickActorSelect = true;

var Andrew = Andrew || {};
Andrew.ClickActorSelect = Andrew.ClickActorSelect || {};
Andrew.ClickActorSelect.version = 1.00;

/*:
 * @plugindesc v1.00 Left click an actor's status box during command input
 * to move to that actor. Place below YEP plugins.
 * @author Andrew
 *
 * @help
 * While the actor command window is active, left click (or tap) another
 * actor's box in the battle status window to switch command input to them.
 *
 * - Actors who cannot input (dead, asleep, etc.) can't be clicked.
 * - Actions already chosen are kept unless you choose new ones.
 * - Clicks are ignored while a skill, item or target window is open.
 *
 * Load below YEP_BattleEngineCore, YEP_BattleStatusWindow and your other
 * battle input plugins. No parameters or plugin commands.
 */

(function() {

    var _Scene_Battle_update = Scene_Battle.prototype.update;
    Scene_Battle.prototype.update = function() {
        this.andrewUpdateActorClick();
        _Scene_Battle_update.call(this);
    };

    Scene_Battle.prototype.andrewUpdateActorClick = function() {
        if (!TouchInput.isTriggered()) return;
        if (!this.andrewCanClickActor()) return;

        var statusWindow = this._statusWindow;
        var x = statusWindow.canvasToLocalX(TouchInput.x);
        var y = statusWindow.canvasToLocalY(TouchInput.y);
        var index = statusWindow.hitTest(x, y);
        if (index < 0 || index === BattleManager._actorIndex) return;

        var actor = $gameParty.battleMembers()[index];
        if (!actor) return;
        if (!actor.canInput()) {
            SoundManager.playBuzzer();
            return;
        }
        this.andrewSwitchInputActor(index);
    };

    Scene_Battle.prototype.andrewCanClickActor = function() {
        var command = this._actorCommandWindow;
        var status = this._statusWindow;
        return BattleManager.isInputting() &&
            !!BattleManager.actor() &&
            !$gameMessage.isBusy() &&
            command.active && command.isOpen() &&
            status.visible && status.isOpen();
    };

    Scene_Battle.prototype.andrewSwitchInputActor = function(index) {
        var lastActor = BattleManager.actor();
        var lastState = lastActor.inputtingAction() &&
            lastActor._actions.some(function(action) {
                return !!action.item();
            }) ? 'waiting' : 'undecided';

        SoundManager.playCursor();
        BattleManager.changeActor(index, lastState);

        // Start the clicked actor at their first action slot
        BattleManager.actor()._actionInputIndex = 0;

        if (this._helpWindow) this._helpWindow.clear();
        if (BattleManager.stopAllSelection) BattleManager.stopAllSelection();
        this.changeInputWindow();
    };

})();