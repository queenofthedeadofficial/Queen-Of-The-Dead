/*:
 * @plugindesc Re-check actor input after <Instant Cast> and after command selection.
 * Skips dead battlers (State ID 1).
 */

(function() {
    'use strict';

    const DEATH_STATE_ID = 1;

    function isInstantCast(action) {
        if (!action || !action.item()) return false;

        const item = action.item();

        return item.meta &&
               item.meta["Instant Cast"] !== undefined;
    }

    function isDead(actor) {
        return actor && actor.isStateAffected(DEATH_STATE_ID);
    }

    function actorHasValidAction(actor) {
        if (!actor) return false;

        // Dead actors should never require input
        if (isDead(actor)) return true;

        const action = actor.currentAction();

        return action && action.item();
    }

    function findFirstActorNeedingInput() {
        const members = $gameParty.battleMembers();

        for (let i = 0; i < members.length; i++) {

            const actor = members[i];

            // Skip dead battlers entirely
            if (isDead(actor)) continue;

            if (!actorHasValidAction(actor)) {
                return i;
            }
        }

        return -1;
    }

    function forceActorInput(index) {

        const actor = $gameParty.battleMembers()[index];

        if (!actor) return;

        // Extra safety
        if (isDead(actor)) return;

        BattleManager._phase = 'input';

        BattleManager._actorIndex = index;

        BattleManager._currentActor = actor;

        actor.clearActions();

        SceneManager._scene.startActorCommandSelection();
    }

    //--------------------------------------------------------------------------
    // After Instant Cast resolves
    //--------------------------------------------------------------------------

    const _endAction = BattleManager.endAction;

    BattleManager.endAction = function() {

        const subject = this._subject;

        const action =
            subject ? subject.currentAction() : null;

        _endAction.call(this);

        if (!isInstantCast(action)) return;

        const index = findFirstActorNeedingInput();

        if (index >= 0) {
            forceActorInput(index);
        }
    };

    //--------------------------------------------------------------------------
    // After command selection
    //--------------------------------------------------------------------------

    const _selectNextCommand =
        BattleManager.selectNextCommand;

    BattleManager.selectNextCommand = function() {

        _selectNextCommand.call(this);

        const index = findFirstActorNeedingInput();

        if (index >= 0 && index !== this._actorIndex) {
            forceActorInput(index);
        }
    };

})();