(function() {
"use strict";

const TARGET_PARAM = 2;
const TARGET_ACTORS = [14, 15];
const CHECK_STATE = 241;

window.StatModifiers = window.StatModifiers || [];

window.StatModifiers.push(function(battler, paramId, value) {

    if (paramId !== TARGET_PARAM) return value;
    if (!battler.isActor()) return value;
    if (!TARGET_ACTORS.includes(battler.actorId())) return value;

    const hasState = $gameParty.members().some(m =>
        m.isStateAffected(CHECK_STATE)
    );

    if (hasState) return value + 2;

    return value;
});

})();