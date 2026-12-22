
/*:
 * @plugindesc Force removes expired end-of-turn states from actors
 * outside the active party.
 * @author Andrew
 *
 * @help
 * Processes end-of-turn state expiration for all actors,
 * including actors not currently in the party.
 *
 * Active battle members are excluded because RPG Maker MV
 * already processes their turn-end state removal normally.
 */

(function() {

    var _BattleManager_endTurn = BattleManager.endTurn;

    BattleManager.endTurn = function() {

        _BattleManager_endTurn.call(this);

        forceRemoveGlobalTurnStates();

    };

    function forceRemoveGlobalTurnStates() {

        var activeMembers = $gameParty.battleMembers();

        for (var i = 1; i < $gameActors._data.length; i++) {

            var actor = $gameActors._data[i];

            if (!actor) continue;

            // Active battle members are already processed normally.
            if (activeMembers.indexOf(actor) >= 0) continue;

            var states = actor.states().slice();

            states.forEach(function(state) {

                if (!state) return;

                if (state.autoRemovalTiming !== 2) return;

                // Only remove states whose duration has expired.
                if (actor.isStateExpired(state.id)) {
                    actor.removeState(state.id);
                }

            });

        }

    }

})();
